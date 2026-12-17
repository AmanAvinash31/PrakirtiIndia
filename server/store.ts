import { DatabaseSync } from 'node:sqlite'
import { mkdirSync, readFileSync, existsSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { ingest } from '../shared/ingest.ts'
import { providers, type Provider, type Feed } from '../shared/domain.ts'
import { submission, receipt, decision, decodeImage } from '../shared/submissions.ts'
const base = process.env.PB_DATA_DIR || '.data'
mkdirSync(base, { recursive: true, mode: 0o700 })
const db = new DatabaseSync(base + '/prakirti.sqlite')
db.exec(`pragma journal_mode=WAL;
create table if not exists feeds(provider text primary key,snapshot text not null);
create table if not exists executions(id integer primary key,provider text,details text);
create table if not exists submissions(id text primary key,kind text,body text,photo blob,submitted text,status text default 'pending',reviewed text);
`)
function save(p: Provider, f: Feed) {
  db.exec('begin immediate')
  try {
    db.prepare('insert or replace into feeds values(?,?)').run(p, JSON.stringify(f))
    db.prepare('insert into executions(provider,details) values(?,?)').run(p, JSON.stringify(f.run))
    db.exec('commit')
  } catch (err) {
    db.exec('rollback')
    throw err
  }
}
const cached = new Map<Provider, Feed>()
export function read(p: Provider) {
  if (!cached.has(p)) {
    const prev = db.prepare('select snapshot from feeds where provider=?').get(p)
    const snapshot = existsSync(base + '/' + p + '.json')
      ? readFileSync(base + '/' + p + '.json', 'utf8')
      : gunzipSync(readFileSync('public/' + p + '.json.gz')).toString()
    const f: Feed = JSON.parse(String(prev?.snapshot || snapshot))
    if (!prev) save(p, f)
    cached.set(p, f)
  }
  return cached.get(p)!
}
const refreshing = new Set<Provider>()
const attempts = new Map<Provider, number>()
export async function handle(
  path: string,
  method: string,
  body: unknown,
  admin = false,
): Promise<[number, unknown]> {
  const provider = path.split('/')[2] as Provider
  if (path === '/feed/' + provider && providers.includes(provider)) {
    if (method === 'GET') return [200, read(provider)]
    if (method === 'POST') {
      if (refreshing.has(provider)) return [429, { error: 'Refresh in progress. Please wait.' }]
      const wait = Math.ceil(((attempts.get(provider) || 0) + 120000 - Date.now()) / 1000)
      if (wait > 0) return [429, { error: 'Refresh available again in ' + wait + ' seconds.' }]
      attempts.set(provider, Date.now())
      refreshing.add(provider)
      try {
        const f = await ingest(provider, read(provider), process.env.OPENAQ_API_KEY)
        save(provider, f)
        cached.set(provider, f)
        return [200, f]
      } finally {
        refreshing.delete(provider)
      }
    }
  }
  if (path === '/submissions' && method === 'POST') {
    const parsed = submission.safeParse(body)
    if (!parsed.success) return [400, { error: parsed.error.issues[0].message }]
    const { image, ...fields } = parsed.data
    let bytes = null
    try {
      bytes = image ? decodeImage(image) : null
    } catch {
      return [400, { error: 'Invalid JPEG image.' }]
    }
    const id = crypto.randomUUID(),
      submitted = new Date().toISOString()
    db.prepare('insert into submissions(id,kind,body,photo,submitted) values(?,?,?,?,?)').run(
      id,
      fields.kind,
      JSON.stringify(fields),
      bytes,
      submitted,
    )
    return [201, { id, submitted, status: 'pending' }]
  }
  if (path === '/status' && method === 'POST') {
    const id = receipt.safeParse((body as { id?: string })?.id)
    const row = id.success
      ? db.prepare('select id,submitted,status from submissions where id=?').get(id.data)
      : undefined
    return row ? [200, row] : [404, { error: 'Receipt not found.' }]
  }
  if (path === '/evidence' && method === 'POST') {
    if (!admin) return [403, { error: 'Moderator access required.' }]
    const id = receipt.safeParse((body as { id?: string })?.id)
    const row = id.success
      ? db.prepare("select photo from submissions where id=? and status='pending'").get(id.data)
      : undefined
    return row?.photo instanceof Uint8Array
      ? [200, { image: 'data:image/jpeg;base64,' + Buffer.from(row.photo).toString('base64') }]
      : [404, { error: 'No photo.' }]
  }
  if (path === '/moderate') {
    if (!admin) return [403, { error: 'Moderator access required.' }]
    if (method === 'GET')
      return [
        200,
        db
          .prepare(
            "select id,kind,body,submitted,photo is not null as has_photo from submissions where status='pending' order by submitted limit 50",
          )
          .all(),
      ]
    const v = decision.safeParse(body)
    if (!v.success) return [400, { error: 'Invalid review.' }]
    const result = db
      .prepare("update submissions set status=?,reviewed=? where id=? and status='pending'")
      .run(v.data.status, new Date().toISOString(), v.data.id)
    return result.changes ? [200, v.data] : [409, { error: 'No pending receipt.' }]
  }
  return [404, { error: 'Unknown endpoint.' }]
}
