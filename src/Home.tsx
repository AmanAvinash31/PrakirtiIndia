import Flock from './Flock'
import { useState, lazy, Suspense, useMemo, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  ArrowLeft,
  MapPin,
  Wind,
  Droplets,
  Trees,
  Flame,
  CloudFog,
  ArrowUpRight,
  Map as MapIcon,
  Pause,
  Play,
} from 'lucide-react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { latest, type Observation } from '../shared/domain'
import { AreaSelect, More, Reveal, photo, ActionBand } from './common'
import { atlas, states, mean, fmt, series, date, useFeeds } from './data'
const MapPanel = lazy(() => import('./MapPanel'))
const Features = lazy(() => import('./Features'))
const slides = [
  ['mist', 'Munnar, Kerala', 'Sunlight breaking through clouds above the tea fields of Munnar'],
  ['river0', 'Rishikesh, Uttarakhand', 'The Ganga runs through the wooded hills of Rishikesh'],
  ['peak0', 'Tosh, Himachal Pradesh', 'Sunrise on the Himalayan peaks near Tosh'],
]
function Hero() {
  const reduced = useReducedMotion()
  const [index, set] = useState(0),
    [playing, play] = useState(!reduced)
  const [img, location, alt] = slides[index]
  const { data } = useFeeds()
  const connected = Object.values(data).some((f) => f?.rows.length)
  useEffect(() => {
    if (!playing) return
    const timer = setTimeout(() => set((index + 1) % 3), 18000)
    return () => clearTimeout(timer)
  }, [playing, index])
  function change(n: number) {
    set((n + 3) % 3)
    play(false)
  }
  return (
    <section className={playing ? 'hero' : 'hero paused'} aria-label="India’s landscapes">
      <AnimatePresence initial={false}>
        <motion.div
          aria-hidden
          key={img}
          className="scenery"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduced ? 0 : 1.15 }}
        >
          <img className={'scene ' + img} fetchPriority="high" src={photo(img)} alt={alt} />
        </motion.div>
      </AnimatePresence>
      <div className="shade" />
      {index === 0 && playing && <Flock />}
      <div className="wrap hero-inner">
        <motion.div
          className="hero-copy"
          initial="wait"
          animate="in"
          variants={{ in: { transition: { staggerChildren: 0.09 } } }}
        >
          {[
            <Link className="signal" to="/live-feeds">
              <i className={'pulse ' + (connected ? '' : 'pending')} />
              Environmental monitoring
            </Link>,
            <h1>
              A Cleaner, Greener
              <br />
              Tomorrow with
              <br />
              <em>Environmental Intelligence</em>
            </h1>,
            <p>
              Explore India’s environmental health through interactive maps, live environmental
              monitoring and meaningful insights. Understand the challenges. Discover solutions. Take
              action.
            </p>,
            <div className="actions">
              <Link className="btn lime" to="/map">
                <MapIcon size={19} />
                Explore the Map
              </Link>
              <Link className="btn ghost" to="/get-involved">
                Get Involved <ArrowUpRight size={19} />
              </Link>
            </div>,
          ].map((child, i) => (
            <motion.div
              key={i}
              variants={{
                wait: { opacity: 0, y: reduced ? 0 : 18 },
                in: { opacity: 1, y: 0, transition: { duration: 0.62, ease: [0.2, 0.7, 0.22, 1] } },
              }}
            >
              {child}
            </motion.div>
          ))}
        </motion.div>
        <div className="slidebar">
          <div className="progress">
            <span>0{index + 1}</span>
            <div>
              {slides.map((s, i) => (
                <button
                  key={i}
                  aria-label={'Show ' + s[1]}
                  onClick={() => change(i)}
                  className={index === i ? 'current' : ''}
                >
                  <i className={index === i && playing ? 'growline' : ''} />
                </button>
              ))}
            </div>
            <span>03</span>
            <button
              className="play"
              onClick={() => play(!playing)}
              aria-label={playing ? 'Pause slideshow' : 'Play slideshow'}
            >
              {playing ? (
                <Pause size={13} fill="currentColor" />
              ) : (
                <Play size={13} fill="currentColor" />
              )}
            </button>
          </div>
          <div className="place">
            <motion.span key={location} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }}>
              <MapPin size={16} />
              {location}
            </motion.span>
            <button
              className="circle"
              aria-label="Previous landscape"
              onClick={() => change(index - 1)}
            >
              <ArrowLeft />
            </button>
            <button className="circle" aria-label="Next landscape" onClick={() => change(index + 1)}>
              <ArrowRight />
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
function Spark({ values, id }: { values: number[]; id: string }) {
  const a = values.filter(isFinite)
  if (a.length < 2) return null
  const low = Math.min(...a),
    high = Math.max(...a),
    pts = a.map((v, i) => [(i * 88) / (a.length - 1), 29 - ((v - low) / (high - low || 1)) * 24])
  let d = 'M' + pts[0].join(',')
  pts.slice(1).forEach(([x, y], i) => {
    const [x0, y0] = pts[i],
      mid = (x0 + x) * 0.5
    d += ' C' + mid + ' ' + y0 + ',' + mid + ' ' + y + ',' + x + ' ' + y
  })
  return (
    <svg className="spark" viewBox="0 0 90 36" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".23" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={d + ' L88 36 L0 36Z'} fill={'url(#' + id + ')'} />
      <motion.path
        d={d}
        stroke="currentColor"
        fill="none"
        strokeWidth="1.7"
        strokeLinecap="round"
        initial={{ pathLength: 0 }}
        whileInView={{ pathLength: 1 }}
        transition={{ duration: 1.4 }}
      />
    </svg>
  )
}
function Count({ value, digits }: { value: number; digits: number }) {
  const ref = useRef<HTMLSpanElement>(null),
    reduce = useReducedMotion()
  useEffect(() => {
    if (reduce || !isFinite(value)) return
    let id = 0
    const start = performance.now()
    function tick(t: number) {
      const f = Math.min(1, (t - start) / 850)
      if (ref.current) ref.current.textContent = fmt(value * (1 - (1 - f) ** 3), digits)
      if (f < 1) id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [value, digits, reduce])
  return <span ref={ref}>{fmt(value, digits)}</span>
}
function Overview() {
  const [state, set] = useState('')
  const { data, loading } = useFeeds()
  const metrics = useMemo(() => {
    const include = (r: Observation) => !state || r.state === state
    const air = data.air?.rows.filter(include) || [],
      fire = data.fire?.rows.filter(include) || []
    const a = atlas[state]
    const byState = states.map((k) => atlas[k])
    function pollutant(m: string) {
      const obs = air.filter((r) => r.metric === m),
        sites = latest(obs)
      return {
        value: mean(sites.map((r) => r.value)),
        unit: 'µg/m³',
        digits: 1,
        trend: series(obs, true)
          .slice(-20)
          .map((r) => r.value),
        detail: sites.length
          ? sites.length + ' sites · ' + date(sites[0].at, false)
          : 'No station data',
        title:
          'Mean of the latest concentration at each sampled station. The line shows hourly sample means, in IST.',
        to: '/air-monitoring?metric=' + m,
        busy: loading.air,
      }
    }
    return [
      { ...pollutant('pm25'), id: 'pm25', name: 'PM2.5', icon: Wind, color: '#19876d' },
      { ...pollutant('pm10'), id: 'pm10', name: 'PM10', icon: CloudFog, color: '#d58a1b' },
      {
        id: 'water',
        name: 'Groundwater use',
        icon: Droplets,
        color: '#2589bd',
        value: a?.stage ?? 60.63,
        unit: '%',
        digits: 2,
        trend: state ? [] : byState.map((d) => d.stage),
        detail: 'CGWB · 2025',
        title:
          'Extraction as a share of annual extractable groundwater. Line compares states and UTs alphabetically.',
        to: '/water-monitoring',
      },
      {
        id: 'forest',
        name: 'Forest cover',
        icon: Trees,
        color: '#498838',
        value: a ? (a.area ? (a.f23 / a.area) * 100 : NaN) : (715342.61 / 3287469) * 100,
        unit: '%',
        digits: 2,
        trend: state ? [] : byState.flatMap((d) => (d.area ? [(d.f23 / d.area) * 100] : [])),
        detail: 'ISFR · 2023',
        title:
          'Share of geographical area. Line compares states and UTs alphabetically where area is available.',
        to: '/land-and-forests',
      },
      {
        id: 'fire',
        name: 'Fire detections',
        icon: Flame,
        color: '#df6328',
        value: data.fire?.rows.length ? fire.length : NaN,
        digits: 0,
        unit: '',
        trend: series(fire, true)
          .slice(-20)
          .map((r) => r.value),
        detail: data.fire?.run.latest
          ? '7 days to ' + date(data.fire.run.latest, false)
          : 'No detections available',
        title:
          'NOAA-20 satellite heat detections, including non-forest sources. Line shows counts by occupied hour.',
        to: '/forest-fires',
        busy: loading.fire,
      },
    ]
  }, [data, state, loading])
  return (
    <section className="wrap overview">
      <div className="sectionline">
        <h2>{state || 'National overview'}</h2>
        <div className="flex items-center gap-6">
          <AreaSelect value={state} set={set} />
          <More to={'/map' + (state ? '?state=' + encodeURIComponent(state) : '')}>View analytics</More>
        </div>
      </div>
      <div className="metrics">
        {metrics.map(({ icon: Icon, ...m }) => (
          <Link
            key={m.id}
            to={
              m.to +
              (state ? (m.to.includes('?') ? '&' : '?') + 'state=' + encodeURIComponent(state) : '')
            }
            className="metric"
            title={m.title}
            style={{ '--accent': m.color } as React.CSSProperties}
          >
            <div className="metric-label">
              <Icon size={21} />
              {m.name}
            </div>
            {'busy' in m && m.busy && !isFinite(m.value) ? (
              <div className="skeleton" />
            ) : (
              <>
                <div className="numline">
                  <strong>
                    <Count value={m.value} digits={m.digits} />
                    <small>{isFinite(m.value) && m.unit}</small>
                  </strong>
                  <Spark id={m.id} values={m.trend} />
                </div>
                <p>{m.detail}</p>
              </>
            )}
          </Link>
        ))}
      </div>
    </section>
  )
}
export default function Home() {
  return (
    <>
      <Hero />
      <Overview />
      <div className="wrap">
        <Reveal>
          <Suspense fallback={<div className="loadingmap" />}>
            <MapPanel home />
          </Suspense>
        </Reveal>
        <Suspense>
          <Features />
        </Suspense>
      </div>
      <ActionBand />
    </>
  )
}
