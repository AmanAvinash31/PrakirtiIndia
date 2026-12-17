import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  ArrowRight,
  MapPin,
  Radio,
  ChevronDown,
  Wind,
  Trees,
  Droplets,
  Flame,
  Activity,
  MapPinned,
} from 'lucide-react'
import { motion, useReducedMotion } from 'framer-motion'
import type { ReactNode } from 'react'
import { states } from './data'
export const photo = (id: string) => import.meta.env.BASE_URL + 'photos/' + id + '.webp'
export const nav = [
  ['/', 'Home'],
  ['/map', 'Map & Analytics'],
  ['/insights', 'Insights'],
  ['/get-involved', 'Get Involved'],
  ['/about', 'About'],
]
export const modules = [
  { key: 'air', to: '/air-monitoring', title: 'Air monitoring', icon: Wind },
  { key: 'water', to: '/water-monitoring', title: 'Water monitoring', icon: Droplets },
  { key: 'forest', to: '/land-and-forests', title: 'Land & forests', icon: Trees },
  { key: 'fire', to: '/forest-fires', title: 'Forest fires', icon: Flame },
  { key: 'quake', to: '/natural-calamities', title: 'Natural calamities', icon: Activity },
  { key: 'projects', to: '/projects', title: 'Projects', icon: MapPinned },
  { key: 'feeds', to: '/live-feeds', title: 'Live feeds', icon: Radio },
]
export function Reveal({ children, cls = '' }: { children: ReactNode; cls?: string }) {
  const quiet = useReducedMotion()
  return (
    <motion.div
      className={cls}
      initial={quiet ? false : { opacity: 0, y: 22 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px 35px' }}
      transition={{ duration: 0.6, ease: [0.22, 0.76, 0.25, 1] }}
    >
      {children}
    </motion.div>
  )
}
export function More({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link className="more" to={to}>
      {children} <ArrowUpRight size={17} />
    </Link>
  )
}
export function Heading({
  label,
  title,
  text,
  children,
}: {
  label: string
  title: string
  text?: string
  children?: ReactNode
}) {
  return (
    <div className="pagehead wrap">
      <div>
        <p className="eyebrow">{label}</p>
        <h1>{title}</h1>
        {text && <p className="intro">{text}</p>}
      </div>
      {children}
    </div>
  )
}
export function AreaSelect({
  value,
  set,
  options = states,
  label = 'All India',
}: {
  value: string
  set: (s: string) => void
  options?: string[]
  label?: string
}) {
  return (
    <label className="select">
      <MapPin size={16} />
      <select aria-label="State or union territory" value={value} onChange={(e) => set(e.target.value)}>
        <option value="">{label}</option>
        {options.map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
      <ChevronDown size={15} />
    </label>
  )
}
export function ActionBand() {
  return (
    <section className="callout">
      <img loading="lazy" src={photo('seed2')} alt="Hands holding a young plant" />
      <div className="wrap">
        <div className="eyebrow">Community action</div>
        <h2>What’s changing where you live?</h2>
        <p>Share an observation, report an issue or join a local project.</p>
        <Link className="btn lime" to="/get-involved">
          Get Involved <ArrowRight size={18} />
        </Link>
      </div>
    </section>
  )
}
