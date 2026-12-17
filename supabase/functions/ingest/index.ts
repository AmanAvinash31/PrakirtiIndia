import { createClient } from 'npm:@supabase/supabase-js@2.118.0'
import { ingest } from '../../../shared/ingest.ts'
import { type Provider, providers } from '../../../shared/domain.ts'
import { submission, decodeImage, decision, receipt } from '../../../shared/submissions.ts'
const env = (s: string) => Deno.env.get(s) || ''
const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), {
  auth: { persistSession: false, autoRefreshToken: false },
})
const siteUrl = env('SITE_URL') || 'https://amanavinash31.github.io'
const cors = {
  'Access-Control-Allow-Origin': siteUrl,
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-cron-secret',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
  Vary: 'Origin',
}
function send(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { ...cors, 'Cache-Control': 'no-store' } })
}
const error = (message: string, code = 400) => send({ error: message }, code)
async function rpc(fn: string, params: Record<string, unknown>) {
  const { data, error } = await db.rpc(fn, params)
  if (error) throw Error(fn + ' failed: ' + error.code)
  return data
}
Deno.serve(async (req) => {
  try {
    const origin = req.headers.get('origin')
    if (origin && origin !== siteUrl) return error('Origin denied', 403)
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors })
    const path = new URL(req.url).pathname.split('/ingest').pop()!
    const provider = path.split('/')[2] as Provider
    const token = req.headers.get('authorization')?.replace(/^Bearer /, '')
    const cron = !!env('CRON_SECRET') && req.headers.get('x-cron-secret') === env('CRON_SECRET')
    if (path === '/feed/' + provider && providers.includes(provider)) {
      if (req.method === 'GET') return send(await rpc('pb_feed', { p: provider }))
      if (req.method !== 'POST') return error('Method not allowed', 405)
      if (!cron && (!origin || origin !== siteUrl)) return error('Invalid refresh origin', 403)
      if (!(await rpc('pb_claim', { p: provider })))
        return error('Refresh already requested. Try again in two minutes.', 429)
      const prev = await rpc('pb_feed', { p: provider })
      const f = await ingest(provider, prev?.run ? prev : undefined, env('OPENAQ_API_KEY'))
      await rpc('pb_apply', { p: provider, execution: f.run, observations: f.run.error ? [] : f.rows })
      return send(cron ? f.run : f)
    }
    if (!token) return error('Sign in to access private records.', 401)
    const {
      data: { user },
      error: authError,
    } = await db.auth.getUser(token)
    if (!user || authError) return error('Please sign in again.', 401)
    const admin = user.app_metadata?.role === 'moderator'
    if (path === '/moderate' && !admin) return error('Moderator required.', 403)
    if (path === '/moderate' && req.method === 'GET') {
      const { data, error: e } = await db
        .from('pb_submissions')
        .select('id,kind,body,image_path,submitted')
        .eq('status', 'pending')
        .order('submitted')
        .limit(50)
      if (e) throw Error('Queue read failed')
      return send(
        await Promise.all(
          data.map(async (row) => ({
            ...row,
            photo: row.image_path
              ? (await db.storage.from('pb-evidence').createSignedUrl(row.image_path, 180)).data
                  ?.signedUrl
              : null,
          })),
        ),
      )
    }
    if (req.method !== 'POST') return error('Method not allowed', 405)
    if (Number(req.headers.get('content-length')) > 3000000) return error('Request too large', 413)
    const raw = await req.text()
    if (raw.length > 3000000) return error('Request too large', 413)
    const body = JSON.parse(raw)
    if (path === '/status') {
      if (!receipt.safeParse(body.id).success) return error('Invalid receipt')
      const { data } = await db
        .from('pb_submissions')
        .select('id,submitted,status')
        .eq('owner', user.id)
        .eq('id', body.id)
        .maybeSingle()
      return data ? send(data) : error('Receipt not found.', 404)
    }
    if (path === '/moderate' && admin) {
      const v = decision.safeParse(body)
      if (!v.success) return error('Invalid decision')
      const { data } = await db
        .from('pb_submissions')
        .update({ status: v.data.status, reviewer: user.id, reviewed_at: new Date().toISOString() })
        .eq('id', v.data.id)
        .eq('status', 'pending')
        .select('id,status')
        .maybeSingle()
      return data ? send(data) : error('No pending receipt.', 409)
    }
    if (path !== '/submissions') return error('Unknown route', 404)
    const parsed = submission.safeParse(body)
    if (!parsed.success) return error('Please check the submission fields.')
    const { count, error: lim } = await db
      .from('pb_submissions')
      .select('id', { count: 'exact', head: true })
      .eq('owner', user.id)
      .gte('submitted', new Date(Date.now() - 3600000).toISOString())
    if (lim) throw Error('Cannot check submission interval')
    if ((count || 0) >= 10) return error('Hourly submission limit reached.', 429)
    const { image, ...fields } = parsed.data,
      id = crypto.randomUUID()
    const image_path = image ? user.id + '/' + id + '.jpg' : null
    if (image && image_path) {
      let bytes
      try {
        bytes = decodeImage(image)
      } catch {
        return error('Invalid image.')
      }
      const { error: e } = await db.storage
        .from('pb-evidence')
        .upload(image_path, bytes, { contentType: 'image/jpeg', upsert: false })
      if (e) throw Error('Upload failed')
    }
    const { data, error: e } = await db
      .from('pb_submissions')
      .insert({ id, owner: user.id, body: fields, kind: fields.kind, image_path })
      .select('id,submitted,status')
      .single()
    if (e) {
      if (image_path) await db.storage.from('pb-evidence').remove([image_path])
      throw Error('Unable to save receipt.')
    }
    return send(data, 201)
  } catch (e) {
    console.error(e instanceof Error ? e.message : 'Request failed')
    return error('Service unavailable. Try again.', 503)
  }
})
