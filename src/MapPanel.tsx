import Analysis from './Analysis'
import { useEffect, useMemo, useState, lazy, Suspense } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Wind,
  Flame,
  Droplets,
  Trees,
  Sprout,
  Activity,
  MapPinned,
  Mountain,
  Layers,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react'
import { booleanPointInPolygon } from '@turf/boolean-point-in-polygon'
import { AreaSelect, More, modules } from './common'
import { useFeeds, atlas, states, fmt, date, mean, series, links } from './data'
import { latest, pollutants, type Provider, type Observation, type Pollutant } from '../shared/domain'
import { FeedStrip } from './Feeds'
import MapView, { type Point } from './MapView'
import { initiatives } from './catalog'
const Trend = lazy(() => import('./Trend'))
const layers = {
  forest: ['Forest cover', Trees],
  air: ['Air quality', Wind],
  water: ['Water', Droplets],
  vegetation: ['Vegetation', Sprout],
  land: ['Land degradation', Mountain],
  fire: ['Forest fires', Flame],
  quake: ['Earthquakes', Activity],
  projects: ['Projects', MapPinned],
  combined: ['Air + fires', Layers],
} as const
export type Layer = keyof typeof layers
const keys = Object.keys(layers) as Layer[]
const opts: Record<string, { unit: string; title: string; source: string; description: string }> = {
  forest: {
    unit: '%',
    title: 'Forest cover',
    source: links.forest,
    description:
      'Share of geographical area covered by forest. The chart compares the two assessments in km².',
  },
  water: {
    unit: '%',
    title: 'Groundwater extraction',
    source: links.water,
    description:
      'Annual extraction divided by annual extractable groundwater. Values above 100% indicate withdrawals exceed assessed supply.',
  },
  vegetation: {
    unit: 'km²',
    title: 'Tree cover',
    source: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2100254&lang=2&reg=48',
    description:
      'Tree cover outside mapped forest cover. This is an area measure, not a real-time index of vegetation health.',
  },
  land: {
    unit: 'ha',
    title: 'Degraded land',
    source: links.land,
    description:
      'Area under land degradation in the 2018–19 satellite assessment. States without a published value remain unshaded.',
  },
}
const sourcesText: Record<Layer, string> = {
  air: 'OpenAQ · Selected sites only. Concentrations in µg/m³, not AQI.',
  fire: 'FIRMS · Heat detections can include agricultural and industrial sources. Ground fires are unconfirmed.',
  quake: 'USGS · Earthquakes with epicentres inside the displayed India outline.',
  projects: 'Initiative locations are approximate city or regional references.',
  combined:
    'OpenAQ stations and NASA FIRMS thermal detections. Each source has a separate reporting window.',
  water: 'CGWB · 2025',
  forest: 'Forest Survey of India',
  land: 'ISRO · 2018–19',
  vegetation: 'ISFR · 2023',
}
const gradient = ['#236544', '#378956', '#6bab55', '#a2ce66', '#d3ef8c']
const warm = ['#377566', '#7fb770', '#e9cd61', '#eb9141', '#ed6240']
const reaches = [
  ['Varanasi to Tarighat', 'Uttar Pradesh', 25.32, 83.01],
  ['Bhagalpur downstream', 'Bihar', 25.25, 86.98],
  ['Dakshineshwar to Diamond Harbour', 'West Bengal', 22.65, 88.36],
] as const
function pointColor(r: Observation) {
  return r.kind === 'fire' ? '#fb9045' : r.kind === 'air' ? '#82d9f3' : '#ffdc63'
}
function StatDetail({ row, onClose }: { row: Observation; onClose: () => void }) {
  return (
    <div className="detail">
      <button aria-label="Close observation" onClick={onClose}>
        <X size={16} />
      </button>
      <b>{row.name}</b>
      <strong>
        {fmt(row.value, 2)} {row.unit}
      </strong>
      <p>
        {row.detail} · {row.state}
      </p>
      <p>{date(row.at)}</p>
      <p>
        {row.lat.toFixed(4)}° N, {row.lon.toFixed(4)}° E
      </p>
      {row.flag && <p>{row.flag}</p>}
      <a target="_blank" rel="noreferrer" href={row.url}>
        Source ↗
      </a>
    </div>
  )
}
function Table({ rows, pick }: { rows: Observation[]; pick: (s: string) => void }) {
  const [page, set] = useState(0)
  useEffect(() => set(0), [rows])
  if (!rows.length) return null
  return (
    <div className="panel">
      <div className="sectionline">
        <h3>Observation records</h3>
        <span className="meta">{fmt(rows.length)} records</span>
      </div>
      <div className="tablebox">
        <table>
          <thead>
            <tr>
              <th>Location</th>
              <th>Measurement</th>
              <th>Observed</th>
              <th>Coordinates</th>
              <th>Details</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(page * 8, page * 8 + 8).map((r) => (
              <tr key={r.id}>
                <td>
                  <button
                    onClick={() => {
                      pick(r.id)
                      document.querySelector('.mapbox')?.scrollIntoView({ block: 'center' })
                    }}
                  >
                    {r.kind === 'fire' ? r.state : r.name} ↗
                  </button>
                </td>
                <td>
                  {fmt(r.value, 2)} {r.unit}
                </td>
                <td>{date(r.at)}</td>
                <td>
                  {r.lat.toFixed(4)}, {r.lon.toFixed(4)}
                </td>
                <td>
                  {r.detail} {r.flag}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="pagination">
        <button aria-label="Previous records" disabled={!page} onClick={() => set(page - 1)}>
          <ChevronLeft />
        </button>
        {page + 1} / {Math.ceil(rows.length / 8)}
        <button
          aria-label="Next records"
          disabled={(page + 1) * 8 >= rows.length}
          onClick={() => set(page + 1)}
        >
          <ChevronRight />
        </button>
      </div>
    </div>
  )
}
export default function MapPanel({
  home = false,
  initial = 'forest',
  restrict,
  story = false,
}: {
  home?: boolean
  initial?: Layer
  restrict?: Layer[]
  feeds?: boolean
  story?: boolean
}) {
  const [q] = useSearchParams()
  const menu = restrict || keys
  const preferred = q.get('layer') as Layer
  const [layer, choose] = useState<Layer>(menu.includes(preferred) ? preferred : initial)
  const [state, setState] = useState(states.includes(q.get('state') || '') ? q.get('state')! : '')
  const [districts, setDistricts] = useState<GeoJSON.FeatureCollection>()
  const [district, setDistrict] = useState(''),
    [picked, pick] = useState(''),
    [days, setDays] = useState(0),
    [heat, setHeat] = useState(false),
    [site, setSite] = useState('')
  const [showAir, airVisible] = useState(true),
    [showFire, fireVisible] = useState(true)
  const [year, setYear] = useState('2023')
  const [metric, setMetric] = useState<Pollutant>(
    Object.hasOwn(pollutants, q.get('metric') || '') ? (q.get('metric') as Pollutant) : 'pm25',
  )
  const [boundaryError, setBoundaryError] = useState(false)
  const { data, loading } = useFeeds()
  useEffect(() => {
    if (state && !districts)
      fetch('/districts.json')
        .then((r) => r.json())
        .then(setDistricts)
        .catch(() => setBoundaryError(true))
  }, [state, districts])
  function changeState(s: string) {
    setState(s)
    pick('')
    setDistrict('')
    setSite('')
  }
  useEffect(() => {
    if (menu.includes(preferred)) choose(preferred)
    if (Object.hasOwn(pollutants, q.get('metric') || '')) setMetric(q.get('metric') as Pollutant)
    changeState(states.includes(q.get('state') || '') ? q.get('state')! : '')
  }, [q])
  const districtList = useMemo(
    () => districts?.features.filter((f) => f.properties?.state === state) ?? [],
    [districts, state],
  )
  const region = districtList.find((f) => f.properties?.district === district)
  const stat = opts[layer],
    year21 = year === '2021'
  const provider = (['air', 'fire', 'quake'].includes(layer) ? layer : null) as Provider | null
  const time = !!provider || layer === 'combined'
  const bucket = state ? atlas[state] : null
  const obs = useMemo(() => {
    const get = (p: Provider) => {
      const f = data[p]
      if (!f) return []
      const cutoff = days && f.run.latest ? Date.parse(f.run.latest) - days * 86400000 : 0
      return f.rows.filter(
        (r) =>
          (!state || r.state === state) &&
          (!region ||
            booleanPointInPolygon([r.lon, r.lat], region as GeoJSON.Feature<GeoJSON.Polygon>)) &&
          (!cutoff || Date.parse(r.at) > cutoff) &&
          (p !== 'air' ||
            (r.metric === (layer === 'combined' ? 'pm25' : metric) && (!site || r.site === site))),
      )
    }
    const list =
      layer === 'combined'
        ? [...(showAir ? get('air') : []), ...(showFire ? get('fire') : [])]
        : provider
          ? get(provider)
          : []
    return list.sort((a, b) => b.at.localeCompare(a.at))
  }, [data, layer, provider, metric, days, state, site, region, showAir, showFire])
  const pins = useMemo(() => latest(obs), [obs])
  const aqs = useMemo(
    () =>
      latest(
        (data.air?.rows || []).filter((r) => r.metric === metric && (!state || r.state === state)),
      ),
    [data.air, metric, state],
  )
  const projects = initiatives.filter((p) => !state || p.state === state)
  const waterpins = reaches.filter((r) => !state || r[1] === state)
  const points: Point[] = useMemo(
    () =>
      layer === 'projects'
        ? projects.map((p) => ({ ...p, color: '#ffe293', weight: 1 }))
        : layer === 'water'
          ? waterpins.map((p) => ({ id: p[0], lat: p[2], lon: p[3], weight: 1, color: '#62caff' }))
          : pins.map((r) => ({
              id: r.id,
              lat: r.lat,
              lon: r.lon,
              color: pointColor(r),
              weight: r.kind === 'air' ? Math.min(1, r.value / 150) : 0.28,
            })),
    [pins, state, layer],
  )
  const colors = useMemo(
    () =>
      Object.fromEntries(
        states.map((s) => {
          const a = atlas[s]
          const ratio =
            layer === 'forest'
              ? a.area
                ? (year21 ? a.f21 : a.f23) / a.area
                : null
              : layer === 'land'
                ? a.degraded != null
                  ? a.degraded / 15000000
                  : null
                : layer === 'vegetation'
                  ? a.tree / 10000
                  : layer === 'water'
                    ? a.stage / 125
                    : null
          return [
            s,
            ratio == null
              ? state === s
                ? '#36745b'
                : '#1c493d'
              : (layer === 'land' || layer === 'water' ? warm : gradient)[
                  Math.min(4, Math.floor(ratio * 5))
                ],
          ]
        }),
      ),
    [state, layer, year21],
  )
  const selected = obs.find((r) => r.id === picked),
    project = projects.find((r) => r.id === picked)
  const f21 = bucket?.f21 ?? 715186.2,
    f23 = bucket?.f23 ?? 715342.61
  const value =
    layer === 'water'
      ? (bucket?.stage ?? 60.63)
      : layer === 'forest'
        ? bucket && !bucket.area
          ? null
          : ((year21 ? f21 : f23) / (bucket?.area ?? 3287468.88)) * 100
        : layer === 'vegetation'
          ? (bucket?.tree ?? 112014.34)
          : layer === 'land'
            ? bucket
              ? bucket.degraded
              : 97854851
            : layer === 'air'
              ? mean(pins.map((p) => p.value))
              : layer === 'projects'
                ? projects.length
                : pins.length
  const unit =
    stat?.unit ||
    (layer === 'air'
      ? 'µg/m³'
      : layer === 'projects'
        ? 'initiatives'
        : layer === 'quake'
          ? 'events'
          : layer === 'fire'
            ? 'detections'
            : 'map points')
  const chart = useMemo(
    () =>
      layer === 'combined' && !showFire
        ? series(obs)
        : layer === 'forest' || layer === 'vegetation'
          ? [
              { label: '2021', value: f21 },
              { label: '2023', value: f23 },
            ]
          : layer === 'water'
            ? state
              ? [
                  { label: 'Recharge', value: bucket!.recharge },
                  { label: 'Available', value: bucket!.resource },
                  { label: 'Used', value: bucket!.pumped },
                ]
              : [
                  { label: '2024', value: 60.47 },
                  { label: '2025', value: 60.63 },
                ]
            : layer === 'land'
              ? [
                  { label: '2011–13', value: 96.4 },
                  { label: '2018–19', value: 97.85 },
                ]
              : series(layer === 'combined' ? obs.filter((r) => r.kind === 'fire') : obs),
    [layer, f21, f23, state, obs, showFire],
  )
  const chartTitle =
    layer === 'air' || (layer === 'combined' && !showFire)
      ? 'Daily sample mean · µg/m³'
      : layer === 'quake'
        ? 'Earthquakes by day'
        : layer === 'water'
          ? state
            ? 'Annual water volumes · billion m³'
            : 'National extraction · %'
          : layer === 'land'
            ? 'India · million hectares'
            : stat
              ? 'Forest area · km²'
              : 'Heat detections by day'
  const chartUnit = chartTitle.split(' · ')[1]
  const empty = !points.length && !stat
  const busy = provider ? loading[provider] : layer === 'combined' && (loading.air || loading.fire)
  const label =
    stat?.title || (layer === 'air' ? pollutants[metric] + ' · station mean' : layers[layer][0])
  const target = modules.find((m) => m.key === layer)?.to || '/map'
  const targetQuery = new URLSearchParams()
  if (target === '/map') targetQuery.set('layer', layer)
  if (state) targetQuery.set('state', state)
  if (layer === 'air') targetQuery.set('metric', metric)
  const scale =
    layer === 'water'
      ? '0 · 25 · 50 · 75 · 100%+'
      : layer === 'land'
        ? '0 · 3 · 6 · 9 · 12M+ ha'
        : layer === 'vegetation'
          ? '0 · 2 · 4 · 6 · 8k+ km²'
          : '0 · 20 · 40 · 60 · 80%+'
  return (
    <div className="mapmodule">
      <div className="mapbox">
        <div className="sectionline">
          <h2>
            {home ? 'Explore India’s environment' : story ? 'Explore the data' : 'Environmental map'}
          </h2>
          {home ? (
            <More to={'/map?layer=' + layer + '&state=' + state}>Full map</More>
          ) : (
            <AreaSelect value={state} set={changeState} />
          )}
        </div>
        <div className="layers">
          {menu.map((k) => {
            const [name, Icon] = layers[k]
            return (
              <button
                aria-pressed={k === layer}
                key={k}
                onClick={() => {
                  choose(k)
                  pick('')
                  setDays(0)
                  setSite('')
                  setHeat(false)
                  setDistrict('')
                }}
              >
                <Icon size={16} />
                {name}
              </button>
            )
          })}
        </div>
        {layer === 'combined' && (
          <div className="checks">
            <label>
              <input
                type="checkbox"
                checked={showAir}
                onChange={(e) => {
                  airVisible(e.target.checked)
                  pick('')
                }}
              />{' '}
              OpenAQ · PM2.5
            </label>
            <label>
              <input
                type="checkbox"
                checked={showFire}
                onChange={(e) => {
                  fireVisible(e.target.checked)
                  pick('')
                }}
              />{' '}
              NASA FIRMS · VIIRS
            </label>
          </div>
        )}
        <div className="mapgrid">
          <div className="mapstage">
            <MapView
              {...{ colors, points, state, heat, districts, district }}
              selected={picked}
              onState={changeState}
              onPoint={pick}
            />
            <div className="maptop">
              {home && <AreaSelect value={state} set={changeState} />}
              {state && time && (
                <select
                  aria-label="District"
                  value={district}
                  onChange={(e) => {
                    setDistrict(e.target.value)
                    pick('')
                  }}
                >
                  <option value="">All districts</option>
                  {[...new Set(districtList.map((f) => f.properties?.district as string))]
                    .sort()
                    .map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                </select>
              )}
              {layer === 'forest' && (
                <select value={year} aria-label="Report year" onChange={(e) => setYear(e.target.value)}>
                  <option>2023</option>
                  <option>2021</option>
                </select>
              )}
              {time && (
                <select
                  value={days}
                  aria-label="Observation window"
                  onChange={(e) => {
                    setDays(+e.target.value)
                    pick('')
                  }}
                >
                  <option value="0">All records</option>
                  {[1, 3, 7, 30].map((n) => (
                    <option key={n} value={n}>
                      {n}d to latest
                    </option>
                  ))}
                </select>
              )}
              {time && layer !== 'quake' && (
                <button aria-pressed={heat} onClick={() => setHeat(!heat)}>
                  Heatmap
                </button>
              )}
            </div>
            <div className="legend">
              {stat ? (
                <>
                  <span className="swatches">
                    {(layer === 'water' || layer === 'land' ? warm : gradient).map((c) => (
                      <i key={c} style={{ background: c }} />
                    ))}
                  </span>
                  {scale}
                  {layer === 'water' && <span> · Blue pins — Ganga reaches</span>}
                </>
              ) : heat ? (
                'Relative density · green to red'
              ) : layer === 'combined' ? (
                [showAir ? 'Blue · PM2.5' : '', showFire ? 'Orange · Heat detections' : '']
                  .filter(Boolean)
                  .join(' / ') || 'Layers hidden'
              ) : layer === 'projects' ? (
                'Regional project locations'
              ) : layer === 'air' ? (
                'Station · ' + pollutants[metric]
              ) : layer === 'fire' ? (
                'VIIRS · heat detection'
              ) : (
                'Earthquake epicentre'
              )}
            </div>
            <a className="attribution" href={links.shape} target="_blank" rel="noreferrer">
              India Maps ↗
            </a>
            {busy && !points.length && <div className="mapbusy">Loading observations…</div>}
          </div>
          <aside className="summary" aria-live="polite">
            <div className="eyebrow">{district || state || 'All India'}</div>
            {layer === 'air' && (
              <div className="filters">
                <select
                  value={metric}
                  aria-label="Pollutant"
                  onChange={(e) => {
                    setMetric(e.target.value as Pollutant)
                    setSite('')
                    pick('')
                  }}
                >
                  {Object.entries(pollutants).map(([p, t]) => (
                    <option key={p} value={p}>
                      {t}
                    </option>
                  ))}
                </select>
                <select
                  value={site}
                  aria-label="Monitoring station"
                  onChange={(e) => {
                    setSite(e.target.value)
                    pick('')
                  }}
                >
                  <option value="">All sites</option>
                  {aqs.map((r) => (
                    <option value={r.site} key={r.site}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {selected ? (
              <StatDetail row={selected} onClose={() => pick('')} />
            ) : project ? (
              <div className="detail">
                <b>{project.name}</b>
                <p>{project.text}</p>
                <More to={'/projects/' + project.id}>View project</More>
              </div>
            ) : layer === 'water' && picked ? (
              <div className="detail">
                <b>{picked}</b>
                <p>
                  Ganga · CPCB 2023 · Priority V. BOD range 3–6 mg/L. Approximate reach reference, not a
                  station reading.
                </p>
                <a href={links.river}>Assessment ↗</a>
              </div>
            ) : (
              <>
                <h3>{label}</h3>
                {layer === 'combined' && (
                  <p>
                    {fmt(pins.filter((p) => p.kind === 'air').length)} air sites ·{' '}
                    {fmt(pins.filter((p) => p.kind === 'fire').length)} detections
                  </p>
                )}
                <div className="bigstat">
                  {empty ? '—' : fmt(value, 2)} <span>{!empty && unit}</span>
                </div>
                <p>
                  {empty
                    ? 'No matching observations. Try another region or time window.'
                    : stat?.description || sourcesText[layer]}
                </p>
                {stat && (
                  <p>
                    {sourcesText[layer]} {layer === 'forest' ? year : ''} ·{' '}
                    <a href={stat.source} target="_blank" rel="noreferrer">
                      Source ↗
                    </a>
                  </p>
                )}
                {time && obs.length > 0 && (
                  <p>
                    Latest · {date(obs[0].at)}
                    <br />
                    {fmt(pins.length)} mapped · {fmt(obs.length)} observations
                  </p>
                )}
                {layer === 'forest' && (
                  <div className="forestbars">
                    {chart.map((c) => (
                      <div key={c.label}>
                        <p>
                          {c.label} · {fmt(c.value, 2)} km²
                        </p>
                        <i style={{ width: (c.value / Math.max(f21, f23)) * 100 + '%' }} />
                      </div>
                    ))}
                    <p>Net change · {fmt(f23 - f21, 2)} km²</p>
                  </div>
                )}
                {layer === 'water' && <p>{waterpins.length} Ganga reach references · CPCB 2023</p>}
                {boundaryError && <p>District outlines unavailable.</p>}
                {layer === 'projects' &&
                  projects.slice(0, 3).map((p) => (
                    <More to={'/projects/' + p.id} key={p.id}>
                      {p.name}
                    </More>
                  ))}
              </>
            )}
            {home && (
              <More to={target + (targetQuery.size ? '?' + targetQuery.toString() : '')}>
                Explore {layers[layer][0].toLowerCase()}
              </More>
            )}
          </aside>
        </div>
        {home && <FeedStrip compact />}
      </div>
      {!home && (
        <>
          {time && (
            <p className="meta">
              Time filters count back from each source’s latest observation. Pins show the latest
              station value or individual events. Larger circles indicate clusters. Select one to zoom.
            </p>
          )}
          {!story && <FeedStrip only={provider ?? undefined} />}
          {layer !== 'projects' && (
            <div className="panel">
              <h3>{chartTitle}</h3>
              <Suspense fallback={<div className="skeleton" />}>
                <Trend data={chart} unit={chartUnit} bars={!!stat || layer !== 'air'} />
              </Suspense>
              {layer === 'water' && !state && (
                <a
                  className="more"
                  href="https://www.pib.gov.in/Pressreleaseshare.aspx?PRID=2089039&lang=2&reg=48"
                >
                  2024 assessment ↗
                </a>
              )}
              {layer === 'land' && (
                <a
                  className="more"
                  href="https://www.pib.gov.in/PressReleasePage.aspx?PRID=1607339&lang=2&reg=48"
                >
                  Earlier assessment ↗
                </a>
              )}
            </div>
          )}
          {!story && <Analysis {...{ state, layer, metric }} />}
          {!story && time && <Table rows={obs} pick={pick} />}
        </>
      )}
    </div>
  )
}
