import { lazy, Suspense, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { fmt, grouped, mean, useFeeds, atlas } from './data'
import { latest, pollutants, type Pollutant } from '../shared/domain'
import cultivable from './cultivable.json'
import type { Layer } from './MapPanel'
const Trend = lazy(() => import('./Trend'))
const byRegion: Record<string, number[]> = cultivable
export default function Analysis({
  layer,
  state,
  metric,
}: {
  layer: Layer
  state: string
  metric: Pollutant
}) {
  const { data } = useFeeds()
  const list = useMemo(() => {
    if (layer === 'air')
      return grouped(
        latest((data.air?.rows || []).filter((r) => r.metric === metric)),
        (r) => r.name.split(', ').pop()?.split(' - ')[0] || r.state,
      )
        .map(([label, rows]) => ({
          label,
          value: +mean(rows.map((r) => r.value)).toFixed(2),
          n: rows.length,
        }))
        .sort((a, b) => a.label.localeCompare(b.label))
    if (layer === 'fire' || layer === 'combined')
      return grouped(data.fire?.rows || [], (r) => r.state)
        .map(([label, rows]) => ({ label, value: rows.length, n: rows.length }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 6)
    return []
  }, [data, metric, layer])
  if (layer === 'land' || layer === 'forest' || layer === 'vegetation') {
    const hist = byRegion[state || 'India']
    return (
      <div className="panel">
        <h3>Cultivable land · {state || 'India'}</h3>
        <p className="meta">
          Thousand hectares · Includes land under crops and fallow land. The 2024–25 figure is
          provisional.
        </p>
        <Suspense>
          <Trend
            data={hist.map((value, i) => ({ label: 2020 + i + '–' + (21 + i), value }))}
            unit="thousand ha"
          />
        </Suspense>
        <p className="meta">
          Area changed by {fmt((hist[4] - hist[0]) * 1000)} hectares across these five reports. The
          totals do not identify which land uses changed.
        </p>
        <a
          className="more mt-3"
          href="https://www.pib.gov.in/PressReleasePage.aspx?PRID=2298040&lang=1&reg=3"
        >
          Land Use Statistics · 2024–25 ↗
        </a>
      </div>
    )
  }
  if (layer === 'water') {
    const stressed = Object.keys(atlas).filter((s) => atlas[s].stage > 100)
    return (
      <div className="panel">
        <h3>Where withdrawals exceed supply</h3>
        <p className="meta">
          {stressed.join(', ')} exceeded 100% extraction in the 2025 assessment. This comparison flags
          areas for further investigation. Local water conditions vary within each state.
        </p>
      </div>
    )
  }
  if (!list.length) return null
  const air = layer === 'air'
  return (
    <div className="panel">
      <h3>{air ? 'City samples · ' + pollutants[metric] : 'Concentrations of satellite detections'}</h3>
      <p className="meta">
        {air
          ? 'Mean of the latest value per reporting station, in µg/m³. Samples reflect the available sites and may cover different times.'
          : 'Six states with the most heat detections in the seven-day file. Counts are affected by area and satellite coverage. They do not measure fire risk.'}
      </p>
      <div className="ranklist">
        {list.map((r) => (
          <Link
            key={r.label}
            to={
              air
                ? '/air-monitoring?metric=' +
                  metric +
                  '&state=' +
                  encodeURIComponent(data.air?.rows.find((s) => s.name.includes(r.label))?.state || '')
                : '/map?layer=fire&state=' + encodeURIComponent(r.label)
            }
          >
            <span>
              {r.label}
              {air && ' · ' + r.n + (r.n === 1 ? ' site' : ' sites')}
            </span>
            <div>
              <i
                style={{ width: (100 * r.value) / (Math.max(...list.map((d) => d.value)) || 1) + '%' }}
              />
            </div>
            <b>{fmt(r.value, 2)}</b>
          </Link>
        ))}
      </div>
    </div>
  )
}
