import { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useFeeds, atlas, states, mean, fmt } from './data'
import { latest } from '../shared/domain'
import { initiatives } from './catalog'
export function Scorecards() {
  const { data } = useFeeds()
  const [sort, set] = useState('State or UT')
  const heads = [
    'State or UT',
    'PM2.5 · µg/m³',
    'Sites',
    'Water use · %',
    'Forest · %',
    'Change · km²',
    'Tree cover · km²',
    'Degraded · ha',
    'Heat detections',
    'Projects',
  ]
  const rows = useMemo(() => {
    const sites = latest((data.air?.rows || []).filter((r) => r.metric === 'pm25'))
    return states.map((s) => {
      const a = atlas[s],
        ps = sites.filter((r) => r.state === s)
      return [
        s,
        mean(ps.map((r) => r.value)),
        ps.length || NaN,
        a.stage,
        a.area ? (a.f23 * 100) / a.area : NaN,
        a.f23 - a.f21,
        a.tree,
        a.degraded ?? NaN,
        data.fire?.rows.length ? data.fire.rows.filter((r) => r.state === s).length : NaN,
        initiatives.filter((r) => r.state === s).length,
      ]
    })
  }, [data])
  const ix = heads.indexOf(sort)
  return (
    <div className="panel">
      <div className="sectionline">
        <h3>State scorecards</h3>
        <select
          className="field"
          aria-label="Sort comparison"
          value={sort}
          onChange={(e) => set(e.target.value)}
        >
          {heads.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>
      <p className="meta">
        Compare individual indicators. A dash means unavailable coverage. No composite score is
        assigned.
      </p>
      <div className="tablebox">
        <table>
          <thead>
            <tr>
              {heads.map((s) => (
                <th key={s}>{s}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[...rows]
              .sort((a, b) =>
                ix
                  ? (Number.isFinite(b[ix]) ? +b[ix] : -Infinity) -
                    (Number.isFinite(a[ix]) ? +a[ix] : -Infinity)
                  : 0,
              )
              .map((r) => (
                <tr key={r[0]}>
                  {r.map((v, i) => (
                    <td key={i}>
                      {typeof v === 'string' ? (
                        <Link to={'/map?state=' + encodeURIComponent(v)}>{v}</Link>
                      ) : (
                        fmt(v, 2)
                      )}
                    </td>
                  ))}
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      <p className="meta">
        PM2.5 averages the latest reading at each included station. Water use is the 2025 extraction
        ratio. Forest change compares 2021 and 2023. Tree cover is from 2023 and degradation from
        2018–19. Fire counts use the FIRMS seven-day file. Projects are directory entries.{' '}
        <Link to="/about#sources">Review sources ↗</Link>
      </p>
    </div>
  )
}
