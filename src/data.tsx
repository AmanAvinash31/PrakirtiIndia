import { createContext, useContext, useEffect, useState, type ReactNode, useCallback } from 'react'
import { providers, type Provider, type Data, type Feed, type Observation } from '../shared/domain'
import source from './atlas.json'
export const atlas: Record<
  string,
  {
    center: number[]
    bounds: number[]
    area: number | null
    f21: number
    f23: number
    stage: number
    tree: number
    resource: number
    recharge: number
    pumped: number
    degraded?: number
  }
> = source
export const states = Object.keys(atlas)
export { links } from './sources'
export const date = (s?: string | null, time = true) =>
  s
    ? new Date(s).toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        ...(time ? { hour: '2-digit', minute: '2-digit', hour12: false } : {}),
      }) + (time ? ' IST' : '')
    : 'Unavailable'
export function fmt(x?: number | null, d = 1) {
  return x == null || !Number.isFinite(x)
    ? '—'
    : x.toLocaleString('en-IN', { maximumFractionDigits: d })
}
export const mean = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : NaN)
export function grouped<T>(rows: T[], by: (v: T) => string) {
  const groups = new Map<string, T[]>()
  for (const row of rows) {
    const k = by(row)
    if (!groups.has(k)) groups.set(k, [])
    groups.get(k)!.push(row)
  }
  return Array.from(groups.entries())
}
export function series(rows: Observation[], hour = false) {
  return grouped(rows, (r) =>
    new Date(Date.parse(r.at) + 19800000).toISOString().slice(0, hour ? 13 : 10),
  )
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, rs]) => ({
      label: k.slice(8, 10) + '/' + k.slice(5, 7) + (hour ? ' ' + k.slice(11) + ':00' : ''),
      value: rs[0].kind === 'air' ? +mean(rs.map((r) => r.value)).toFixed(2) : rs.length,
    }))
}
export const cloud = !!(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY)
export const local = import.meta.env.DEV || ['localhost', '127.0.0.1'].includes(location.hostname)
export const api = cloud
  ? import.meta.env.VITE_SUPABASE_URL + '/functions/v1/ingest'
  : import.meta.env.DEV
    ? '/api'
    : import.meta.env.BASE_URL + 'api'
export async function call(path: string, body?: unknown, token?: string) {
  const res = await fetch(api + path, {
    method: body ? 'POST' : 'GET',
    headers: {
      ...(cloud ? { apikey: import.meta.env.VITE_SUPABASE_ANON_KEY } : {}),
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!res.headers.get('content-type')?.includes('json'))
    throw Error('Backend unavailable. The stored observations remain accessible.')
  const result = await res.json()
  if (!res.ok) throw Error(result.error || 'Unable to complete the request')
  return result
}
async function snapshot(p: Provider): Promise<Feed> {
  const res = await fetch(import.meta.env.BASE_URL + p + '.json.gz')
  if (!res.ok) throw Error('Snapshot unavailable')
  const bytes = await res.arrayBuffer()
  return new Uint8Array(bytes)[0] === 31
    ? new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json()
    : JSON.parse(new TextDecoder().decode(bytes))
}
type Ctx = {
  data: Data
  loading: Partial<Record<Provider, boolean>>
  messages: Partial<Record<Provider, string>>
  refresh: (p: Provider) => void
}
const FeedContext = createContext<Ctx>(null!)
export const useFeeds = () => useContext(FeedContext)
export function FeedProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Data>({})
  const [loading, setLoading] = useState<Ctx['loading']>({ air: true, fire: true, quake: true })
  const [messages, setMessages] = useState<Ctx['messages']>({})
  const load = useCallback(async (p: Provider, force = false) => {
    setLoading((b) => ({ ...b, [p]: true }))
    setMessages((b) => ({ ...b, [p]: '' }))
    let f: Feed | undefined,
      msg = ''
    try {
      if (!cloud && !local) throw Error('Stored snapshot · refresh requires the ingestion service')
      f = await call('/feed/' + p, force ? { refresh: true } : undefined)
      if (!f?.run) throw Error('No collection available')
      if (force) msg = f.run.error || 'Refresh complete · ' + date(f.run.lastSuccess)
    } catch (e) {
      msg = (e as Error).message
      if (!force) {
        try {
          f = await snapshot(p)
        } catch {
          msg = 'Unable to load observations. Please retry.'
        }
      }
    }
    if (f) setData((d) => ({ ...d, [p]: f }))
    setMessages((b) => ({ ...b, [p]: msg }))
    setLoading((b) => ({ ...b, [p]: false }))
  }, [])
  useEffect(() => {
    for (const p of providers) void load(p)
  }, [load])
  return (
    <FeedContext.Provider value={{ data, loading, messages, refresh: (p) => load(p, true) }}>
      {children}
    </FeedContext.Provider>
  )
}
