export const sources = {
  air: { name: 'OpenAQ', topic: 'Air quality', lag: 12, mins: 60, url: 'https://explore.openaq.org/' },
  fire: {
    name: 'NASA FIRMS',
    topic: 'Forest fires',
    lag: 12,
    mins: 30,
    url: 'https://firms.modaps.eosdis.nasa.gov/active_fire/',
  },
  quake: {
    name: 'USGS',
    topic: 'Earthquakes',
    lag: 72,
    mins: 15,
    url: 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php',
  },
}
export type Provider = keyof typeof sources
export const providers = Object.keys(sources) as Provider[]
export const pollutants = { pm25: 'PM2.5', pm10: 'PM10', no2: 'NO₂', o3: 'Ozone', so2: 'SO₂', co: 'CO' }
export type Pollutant = keyof typeof pollutants
export type Observation = {
  id: string
  kind: Provider
  name: string
  state: string
  lat: number
  lon: number
  at: string
  value: number
  unit: string
  metric: string
  detail: string
  url: string
  site?: string
  flag?: string
}
export type Execution = {
  provider: Provider
  time: string
  lastSuccess: string | null
  fetched: number
  inserted: number
  updated: number
  failed: number
  duration: number
  error?: string
  origin: string
  latest: string | null
}
export type Feed = { rows: Observation[]; run: Execution }
export type Data = Partial<Record<Provider, Feed>>
export function latest(rows: Observation[]) {
  const sorted = [...rows].sort((a, b) => b.at.localeCompare(a.at))
  const sites = new Set<string>()
  return sorted.filter((r) => {
    if (!r.site) return true
    const key = r.site + '-' + r.metric
    if (sites.has(key)) return false
    sites.add(key)
    return true
  })
}
export function status(run?: Execution) {
  if (!run) return 'Unavailable'
  if (run.error) return 'Error'
  if (!run.latest) return 'No observations'
  return Date.now() - Date.parse(run.latest) > sources[run.provider].lag * 3600000
    ? 'Stale'
    : 'Available'
}
