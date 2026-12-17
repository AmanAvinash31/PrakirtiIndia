import { useState, useEffect, type FormEvent } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import {
  ArrowUpRight,
  MapPin,
  HandHeart,
  Flag,
  Leaf,
  ClipboardPlus,
  ListChecks,
  CheckCircle,
  ArrowLeft,
} from 'lucide-react'
import { Heading, More, photo, AreaSelect } from './common'
import { call, cloud, local, date } from './data'
import { initiatives } from './catalog'
import { auth } from './auth'
import { Cards } from './Features'
const projectCategories = Array.from(new Set(initiatives.flatMap((p) => p.tags))).sort()
export function Projects() {
  const { slug } = useParams(),
    [params, set] = useSearchParams()
  const [area, change] = useState(params.get('state') || '')
  const [items, setItems] = useState(initiatives)
  useEffect(() => {
    if (!cloud) return
    let active = true
    void auth.from('pb_projects').select('record').not('verified_at', 'is', null).then(({ data, error }) => {
      if (active && !error && data?.length) setItems(data.map((row) => row.record as (typeof initiatives)[number]))
    })
    return () => { active = false }
  }, [])
  const categories = Array.from(new Set(items.flatMap((p) => p.tags))).sort()
  const category = params.get('category') || ''
  const results = items.filter(
    (p) => (!area || area === p.state) && (!category || p.tags.includes(category)),
  )
  if (slug) {
    const p = items.find((i) => i.id === slug)
    if (!p) return <Missing />
    return (
      <div className="content wrap article">
        <Link className="more" to="/projects">
          <ArrowLeft size={17} /> All projects
        </Link>
        <div className="split">
          <img className="cover" src={photo(p.image)} alt={p.tags.join(' and ')} />
          <div>
            <div className="eyebrow">{p.tags.join(' · ')}</div>
            <h1>{p.name}</h1>
            <p className="intro">
              {p.org} · {p.city}, {p.state}
            </p>
            <p>{p.text}</p>
            <h3>Impact and participation</h3>
            <p>{p.impact}</p>
            <p>{p.action}</p>
            <p className="meta">
              Documented by the organiser · Current recruitment unconfirmed. Image illustrates the
              theme.
            </p>
            <div className="actions">
              <Link className="btn" to={'/get-involved/volunteer?project=' + p.id}>
                Register interest
              </Link>
              <a href={p.join || p.url} className="more">
                Visit organiser <ArrowUpRight size={17} />
              </a>
            </div>
            <a className="more mt-5" href={p.url}>
              Project record ↗
            </a>
          </div>
        </div>
      </div>
    )
  }
  return (
    <div className="content">
      <Heading
        label="Local action"
        title="Environmental projects"
        text="Find initiatives documented by their organisers. Check the project record for current activities and ways to help."
      >
        <Link className="btn" to="/get-involved/project">
          Submit a project <ArrowUpRight size={17} />
        </Link>
      </Heading>
      <div className="wrap">
        <div className="tabs">
          <AreaSelect value={area} set={change} />
          <select
            aria-label="Category"
            value={category}
            onChange={(e) => set(e.target.value ? { category: e.target.value } : {})}
          >
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <More to={'/map?layer=projects&state=' + encodeURIComponent(area)}>Map view</More>
        </div>
        {results.length ? (
          <Cards items={results} />
        ) : (
          <div className="panel">
            <h3>No listed projects match.</h3>
            <button
              className="more mt-3"
              onClick={() => {
                set({})
                change('')
              }}
            >
              Show all projects
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
const actions = [
  ['volunteer', 'Volunteer', 'Tell us where and how you’d like to help.', HandHeart],
  ['report', 'Report an issue', 'Document pollution, waste or habitat damage.', Flag],
  ['observation', 'Share an observation', 'Record a change you noticed in your environment.', Leaf],
  ['project', 'Submit a project', 'List an initiative for editorial verification.', ClipboardPlus],
  ['status', 'Track a submission', 'Check a private receipt for its latest review status.', ListChecks],
] as const
type Receipt = { id: string; status: string; submitted: string }
async function imageData(file: File) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024)
    throw Error('Choose a JPEG, PNG or WebP under 5 MB.')
  const img = await createImageBitmap(file)
  try {
    const scale = Math.min(1, 1400 / Math.max(img.width, img.height))
    const canvas = document.createElement('canvas')
    canvas.width = img.width * scale
    canvas.height = img.height * scale
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/jpeg', 0.8)
  } finally {
    img.close()
  }
}
function Registration({ kind }: { kind: (typeof actions)[number][0] }) {
  const [result, show] = useState<Receipt>(),
    [busy, loading] = useState(false),
    [error, fail] = useState(''),
    [token, login] = useState('')
  const [params] = useSearchParams()
  const project = kind === 'project',
    volunteer = kind === 'volunteer',
    status = kind === 'status'
  const info = actions.find((a) => a[0] === kind)!
  useEffect(() => {
    if (cloud)
      import('./auth').then(async ({ auth }) =>
        login((await auth.auth.getSession()).data.session?.access_token || ''),
      )
  }, [])
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    loading(true)
    fail('')
    const fd = new FormData(event.currentTarget)
    try {
      if (cloud && !token) {
        const { auth } = await import('./auth')
        const { error } = await auth.auth.signInWithOtp({
          email: String(fd.get('email')),
          options: { emailRedirectTo: location.href },
        })
        if (error) throw error
        fail('Check your email for a sign-in link, then return here.')
        return
      }
      const file = fd.get('image')
      fd.delete('image')
      const body: Record<string, unknown> = { kind, ...Object.fromEntries(fd) }
      if (file instanceof File && file.size) body.image = await imageData(file)
      const received = await call(
        status ? '/status' : '/submissions',
        status ? { id: fd.get('id') } : body,
        token,
      )
      show(received)
    } catch (e) {
      fail((e as Error).message)
    } finally {
      loading(false)
    }
  }
  const choices = project
    ? projectCategories
    : volunteer
      ? ['Any local initiative', ...initiatives.map((p) => p.name)]
      : kind === 'report'
        ? ['Waste dumping', 'Water pollution', 'Air pollution', 'Habitat damage', 'Other']
        : ['Trees and wildlife', 'River or lake', 'Air and visibility', 'Land use', 'Other']
  return (
    <div className="content wrap formpage">
      <div>
        <Link className="more" to="/get-involved">
          <ArrowLeft size={16} /> Get involved
        </Link>
        <h1>{info[1]}</h1>
        <p>{info[2]}</p>
        <p className="meta">
          {cloud
            ? 'Your contribution goes to a private review queue.'
            : local
              ? 'Local mode · Records stay on this computer. They are not sent to organisations or authorities.'
              : 'Submissions require a connected service.'}
        </p>
      </div>
      {result ? (
        <div className="panel receipt">
          <CheckCircle size={34} />
          <h3>{status ? 'Submission status' : 'Submission received'}</h3>
          <b>{result.status}</b>
          <p>{date(result.submitted)}</p>
          <p>Save this private tracking code</p>
          <code>{result.id}</code>
          <div className="actions">
            <button className="btn" onClick={() => show(undefined)}>
              {status ? 'Check another' : 'New submission'}
            </button>
            <More to="/get-involved">Done</More>
          </div>
        </div>
      ) : (
        <form className="panel" onSubmit={send}>
          {cloud && !token ? (
            <label>
              Sign in to contribute
              <input required type="email" name="email" placeholder="Email address" />
            </label>
          ) : status ? (
            <label>
              Tracking code
              <input required name="id" autoComplete="off" maxLength={36} />
            </label>
          ) : (
            <>
              {(project || volunteer) && (
                <>
                  <label>
                    {project ? 'Project title' : 'Your name'}
                    <input required name="name" minLength={2} maxLength={130} />
                  </label>
                  <label>
                    Contact email
                    <input required type="email" name="email" maxLength={254} />
                  </label>
                </>
              )}
              {project && (
                <>
                  <label>
                    Organisation
                    <input required name="organisation" minLength={2} maxLength={150} />
                  </label>
                  <label>
                    Project website
                    <input
                      required
                      type="url"
                      name="url"
                      placeholder="https://"
                      pattern="https://.*"
                      maxLength={500}
                    />
                  </label>
                </>
              )}
              <label>
                {volunteer ? 'Preferred initiative' : 'Category'}
                <select
                  name="category"
                  defaultValue={
                    volunteer
                      ? initiatives.find((p) => p.id === params.get('project'))?.name
                      : undefined
                  }
                >
                  {choices.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label>
                Location
                <input
                  name="location"
                  required
                  minLength={2}
                  maxLength={150}
                  placeholder="City or district, state"
                />
              </label>
              <label>
                {project
                  ? 'Objectives and involvement opportunities'
                  : volunteer
                    ? 'Skills and availability'
                    : 'Description'}
                <textarea
                  rows={4}
                  name="details"
                  minLength={10}
                  maxLength={2500}
                  required
                  placeholder="Include at least 10 characters"
                />
              </label>
              {!volunteer && !project && (
                <label>
                  Photo (optional)
                  <input type="file" accept="image/jpeg,image/png,image/webp" name="image" />
                  <small>
                    JPEG, PNG or WebP, up to 5 MB. Avoid identifiable people, addresses and personal
                    details.
                  </small>
                </label>
              )}
              <p className="meta">
                Reviewed privately before any follow-up. This service does not dispatch emergency
                assistance.
              </p>
            </>
          )}
          <button className="btn" disabled={busy || (!local && !cloud)}>
            {busy
              ? 'Working…'
              : cloud && !token
                ? 'Email sign-in link'
                : status
                  ? 'Check status'
                  : volunteer
                    ? 'Register interest'
                    : 'Submit for review'}
          </button>
          {error && <p role="alert">{error}</p>}
        </form>
      )}
    </div>
  )
}
export function Community() {
  const { slug } = useParams(),
    item = actions.find((a) => a[0] === slug)
  if (slug) return item ? <Registration key={slug} kind={item[0]} /> : <Missing />
  return (
    <div className="content">
      <Heading
        title="Get involved"
        label="Community action"
        text="Choose a local initiative or share what you’ve seen in your neighbourhood."
      />
      <div className="wrap split involve">
        <div className="actionimage">
          <img className="cover" src={photo('seed0')} alt="A grower holding a seedling" />
          <Link className="btn lime" to="/projects">
            <MapPin size={17} />
            Discover local projects
          </Link>
        </div>
        <div>
          {actions.map(([id, title, text, Icon]) => (
            <Link key={id} className="actionrow" to={'/get-involved/' + id}>
              <Icon />
              <div>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
              <ArrowUpRight size={20} />
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}
export function Missing() {
  return (
    <div className="content wrap py-24">
      <h2>Page not found</h2>
      <More to="/">Back to home</More>
    </div>
  )
}
