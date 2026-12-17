import shapes from './states.json' with { type: 'json' }
import { booleanPointInPolygon } from '@turf/boolean-point-in-polygon'
import { type Observation, type Provider, pollutants, type Execution, type Feed } from './domain.ts'
const states = shapes.features as unknown as Array<
  GeoJSON.Feature<GeoJSON.MultiPolygon | GeoJSON.Polygon, { state: string }>
>
const boxes = states.map((f) => {
  const coords = f.geometry.coordinates.flat(4) as number[]
  let l = 180,
    b = 90,
    r = -180,
    t = -90
  for (let i = 0; i < coords.length; i += 2) {
    l = Math.min(l, coords[i])
    b = Math.min(b, coords[i + 1])
    r = Math.max(r, coords[i])
    t = Math.max(t, coords[i + 1])
  }
  return { f, l, b, r, t }
})
export function stateAt(lon: number, lat: number) {
  return boxes.find(
    ({ l, b, r, t, f }) =>
      lon >= l && lon <= r && lat >= b && lat <= t && booleanPointInPolygon([lon, lat], f),
  )?.f.properties.state
}
export const stationIds = [235, 5607, 10851, 5599, 5655, 6965, 5626, 5574, 10633, 11611, 11581, 352465]
const archive = 'https://openaq-data-archive.s3.amazonaws.com/'
export const urls = {
  fire: 'https://firms.modaps.eosdis.nasa.gov/data/active_fire/viirs-noaa20/csv/J1_VIIRS_C2_South_Asia_7d.csv',
  quake: 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_month.geojson',
}
export async function request(url: string, headers: Record<string, string> = {}) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url, { headers, signal: AbortSignal.timeout(18000) })
      if (r.ok) return r
      if (r.status >= 400 && r.status < 500) throw Error('Provider returned HTTP ' + r.status)
      throw Error('Upstream server HTTP ' + r.status)
    } catch (e) {
      if (i >= 2 || String(e).includes('HTTP 4')) throw e
      await new Promise((r) => setTimeout(r, 600 * (i + 1)))
    }
  }
}
function csv(raw: string) {
  const lines = raw.trim().split(/\r?\n/)
  const parse = (s: string) =>
    s.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map((v) => v.replace(/^"|"$/g, ''))
  const fields = parse(lines.shift()!)
  return lines.map((l) => Object.fromEntries(parse(l).map((v, i) => [fields[i], v])))
}
const airUrl = (id: string) => 'https://explore.openaq.org/locations/' + id
function normalise(k: string) {
  return k.toLowerCase().replace('.', '')
}
async function station(id: number, key: string, history: boolean) {
  const root = 'https://api.openaq.org/v3/locations/' + id,
    headers = { 'X-API-Key': key }
  if (key) {
    const [info, res] = await Promise.all(
      [root, root + '/latest'].map(async (u) => (await request(u, headers)).json()),
    )
    const site = info.results[0]
    if (!site || !Array.isArray(res.results)) throw Error('Unexpected OpenAQ response')
    return res.results.map((v: any) => {
      const s = site.sensors.find((s: any) => s.id === v.sensorsId)
      return {
        location_id: id,
        location: site.name,
        lat: v.coordinates?.latitude,
        lon: v.coordinates?.longitude,
        parameter: s?.parameter.name,
        units: s?.parameter.units,
        value: v.value,
        datetime: v.datetime.utc,
      }
    })
  }
  const prefix = 'records/csv.gz/locationid=' + id + '/'
  const since = new Date(Date.now() - 1000 * 3600 * 24 * 18)
  const after =
    prefix +
    'year=' +
    since.getUTCFullYear() +
    '/month=' +
    since.toISOString().slice(5, 7) +
    '/location-' +
    id +
    '-' +
    since.toISOString().slice(0, 10).replaceAll('-', '') +
    '.csv.gz'
  const xml = await (
    await request(archive + '?list-type=2&prefix=' + prefix + '&start-after=' + after)
  ).text()
  const paths = Array.from(xml.matchAll(/<Key>([^<]+\.csv.gz)<\/Key>/g), (m) => m[1]).slice(
    history ? -5 : -1,
  )
  const rows = []
  for (const path of paths) {
    const data = await request(archive + path)
    const body = await data.arrayBuffer()
    const raw =
      new Uint8Array(body)[0] === 31
        ? await new Response(
            new Blob([body]).stream().pipeThrough(new DecompressionStream('gzip')),
          ).text()
        : new TextDecoder().decode(body)
    if (!raw.includes('location_id')) throw Error('Unexpected OpenAQ archive schema')
    rows.push(...csv(raw))
  }
  return rows
}
function number(v: unknown) {
  return v == null || String(v).trim() === '' ? NaN : Number(v)
}
export async function ingest(provider: Provider, old?: Feed, key = '', history = false): Promise<Feed> {
  const start = Date.now()
  const origin =
    provider === 'air'
      ? key
        ? 'OpenAQ v3'
        : 'OpenAQ archive · CPCB'
      : provider === 'fire'
        ? 'FIRMS · NOAA-20 VIIRS · 7 days'
        : 'USGS · 30 days'
  const run: Execution = {
    provider,
    time: new Date().toISOString(),
    lastSuccess: old?.run.lastSuccess ?? null,
    latest: old?.run.latest ?? null,
    origin,
    inserted: 0,
    updated: 0,
    failed: 0,
    fetched: 0,
    duration: 0,
  }
  const found = new Map<string, Observation>()
  function add(row: Omit<Observation, 'state' | 'kind'>) {
    const { lat, lon, value, at } = row
    if (
      ![lat, lon, value, Date.parse(at)].every(Number.isFinite) ||
      Date.parse(at) > Date.now() + 600000 ||
      Math.abs(lat) > 90 ||
      Math.abs(lon) > 180 ||
      !row.name ||
      (provider !== 'quake' && value < 0) ||
      (provider === 'quake' && (value < -3 || value > 10))
    ) {
      run.failed++
      return
    }
    const state = row.site === '235' && stateAt(lon, lat) ? 'Delhi' : stateAt(lon, lat)
    if (!state) return
    const flag =
      provider === 'air' && value > (row.metric === 'co' ? 50000 : 1000)
        ? 'High reading · review'
        : undefined
    found.set(row.id, { ...row, at: new Date(at).toISOString(), kind: provider, state, flag })
  }
  try {
    if (provider === 'fire') {
      const raw = await (await request(urls.fire)).text()
      if (!raw.startsWith('latitude,longitude') || !raw.includes('acq_time'))
        throw Error('Unexpected FIRMS schema')
      for (const v of csv(raw)) {
        const lat = number(v.latitude),
          lon = number(v.longitude)
        const hm = v.acq_time?.padStart(4, '0') || ''
        const at = v.acq_date + 'T' + hm.slice(0, 2) + ':' + hm.slice(2, 4) + ':00Z'
        add({
          lat,
          lon,
          at,
          id: ['fire', at, lat, lon, v.satellite].join('_'),
          metric: 'frp',
          value: number(v.frp),
          unit: 'MW',
          name: 'VIIRS thermal detection',
          detail: 'Confidence ' + (v.confidence || 'unavailable') + ' · NOAA-20 · Fire radiative power',
          url: 'https://firms.modaps.eosdis.nasa.gov/map/#d:7days;@' + lon + ',' + lat + ',9z',
        })
      }
    } else if (provider === 'quake') {
      const data = await (await request(urls.quake)).json()
      if (!Array.isArray(data.features)) throw Error('Unexpected USGS schema')
      for (const f of data.features) {
        const [lon, lat, depth] = f.geometry?.coordinates || [],
          v = f.properties
        if (v?.type !== 'earthquake') continue
        if (!(lon >= 67 && lon <= 98 && lat >= 6 && lat <= 38)) continue
        if (!f.id || !Number.isFinite(v.time)) {
          run.failed++
          continue
        }
        add({
          lat,
          lon,
          at: new Date(v.time).toISOString(),
          id: 'quake_' + f.id,
          metric: 'magnitude',
          value: number(v.mag),
          unit: 'M',
          name: v.place || 'Earthquake',
          detail: 'Depth ' + depth + ' km · ' + v.magType,
          url: 'https://earthquake.usgs.gov/earthquakes/eventpage/' + encodeURIComponent(f.id),
        })
      }
    } else {
      let received = 0,
        problem = ''
      for (let i = 0; i < stationIds.length; i += 4) {
        const batch = await Promise.allSettled(
          stationIds.slice(i, i + 4).map((id) => station(id, key, history)),
        )
        for (const s of batch) {
          if (s.status === 'rejected') {
            problem = s.reason?.message
            run.failed++
            continue
          }
          received++
          for (const v of s.value) {
            const metric = normalise(v.parameter || '')
            if (!Object.hasOwn(pollutants, metric)) continue
            const time = Date.parse(v.datetime)
            const unit = String(v.units).replace('μ', 'µ').replace('ug', 'µg').replace('m3', 'm³')
            if (!Number.isFinite(time) || !['µg/m³', 'mg/m³'].includes(unit)) {
              run.failed++
              continue
            }
            add({
              lat: number(v.lat),
              lon: number(v.lon),
              at: v.datetime,
              id: ['air', v.location_id, metric, time].join('_'),
              site: String(v.location_id),
              metric,
              value: number(v.value) * (unit === 'mg/m³' ? 1000 : 1),
              unit: 'µg/m³',
              name: String(v.location).replace(/-\d+$/, ''),
              detail: origin,
              url: airUrl(v.location_id),
            })
          }
        }
      }
      if (!received) throw Error(problem || 'Station requests failed')
    }
    const prior = new Map(old?.rows.map((r) => [r.id, r]))
    run.fetched = found.size
    if (!found.size && run.failed) throw Error('No valid observations returned')
    for (const row of found.values()) {
      if (prior.has(row.id)) run.updated++
      else run.inserted++
    }
    const rows = [...found.values()]
    run.latest = rows.reduce((a, r) => (r.at > a ? r.at : a), '') || null
    run.lastSuccess = new Date().toISOString()
    if (provider === 'air' && rows.length) {
      for (const r of rows) prior.set(r.id, r)
      const cutoff = Date.now() - 30 * 86400000
      return { rows: [...prior.values()].filter((r) => Date.parse(r.at) >= cutoff), run }
    }
    return { rows, run }
  } catch (e) {
    run.error = e instanceof Error ? e.message : 'Source unavailable'
    return { rows: old?.rows || [], run }
  } finally {
    run.duration = Date.now() - start
  }
}
