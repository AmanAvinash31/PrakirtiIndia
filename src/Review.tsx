import { useState, type FormEvent } from 'react'
import { call, cloud, date } from './data'
import { Heading } from './common'
type Row = {
  id: string
  kind: string
  body: string | Record<string, string>
  photo?: string
  has_photo?: boolean
  submitted: string
}
export function Review() {
  const [rows, set] = useState<Row[]>(),
    [token, auth] = useState(''),
    [msg, report] = useState(''),
    [busy, waiting] = useState(false)
  const [photos, show] = useState<Record<string, string>>({})
  async function open(e: FormEvent) {
    e.preventDefault()
    waiting(true)
    report('')
    try {
      const key = cloud
        ? (await (await import('./auth')).auth.auth.getSession()).data.session?.access_token
        : token
      if (!key) throw Error('Sign in with a moderator account through a contribution form first.')
      set(await call('/moderate', undefined, key))
      auth(key)
    } catch (e) {
      report((e as Error).message)
    } finally {
      waiting(false)
    }
  }
  async function review(id: string, status: string) {
    waiting(true)
    report('')
    try {
      await call('/moderate', { id, status }, token)
      set((old) => old?.filter((r) => r.id !== id))
      report('Review recorded. The receipt now shows ' + status + '.')
    } catch (e) {
      report((e as Error).message)
    } finally {
      waiting(false)
    }
  }
  return (
    <div className="content">
      <Heading
        label="Private workspace"
        title="Submission review"
        text="Review evidence before verifying a record. Verification changes the receipt status. Publication is a separate editorial decision."
      />
      <div className="wrap">
        {!rows ? (
          <form className="panel max-w-lg" onSubmit={open}>
            {!cloud && (
              <label>
                Local moderator token
                <input
                  type="password"
                  value={token}
                  required
                  onChange={(e) => auth(e.target.value)}
                  autoComplete="off"
                />
              </label>
            )}
            <button className="btn mt-3" disabled={busy}>
              Open review queue
            </button>
          </form>
        ) : (
          <>
            <button
              className="more"
              onClick={() => {
                set(undefined)
                auth('')
                show({})
                report('')
              }}
            >
              Close private queue
            </button>
            {!rows.length && <p className="intro">No pending records.</p>}
            {rows.map((r) => {
              const fields: Record<string, string> =
                typeof r.body === 'string' ? JSON.parse(r.body) : r.body
              return (
                <div className="panel" key={r.id}>
                  <p className="eyebrow">
                    {r.kind} · {date(r.submitted)}
                  </p>
                  <h3>{fields.name || fields.category}</h3>
                  {Object.entries(fields)
                    .filter(([k]) => k !== 'kind' && k !== 'name')
                    .map(([k, v]) => (
                      <p className="meta break-words" key={k}>
                        <b>{k}</b> · {v}
                      </p>
                    ))}
                  {r.has_photo && !photos[r.id] && (
                    <button
                      className="more mt-4"
                      onClick={async () => {
                        try {
                          const { image } = await call('/evidence', { id: r.id }, token)
                          show({ ...photos, [r.id]: image })
                        } catch {
                          report('Unable to open evidence.')
                        }
                      }}
                    >
                      View evidence
                    </button>
                  )}
                  {(r.photo || photos[r.id]) && (
                    <img
                      className="max-h-80 mt-4"
                      alt="Private submission evidence"
                      src={r.photo || photos[r.id]}
                    />
                  )}
                  <div className="actions">
                    <button className="btn" disabled={busy} onClick={() => review(r.id, 'verified')}>
                      Verify
                    </button>
                    <button className="more" disabled={busy} onClick={() => review(r.id, 'rejected')}>
                      Reject
                    </button>
                  </div>
                </div>
              )
            })}
          </>
        )}
        <p role="status">{msg}</p>
      </div>
    </div>
  )
}
