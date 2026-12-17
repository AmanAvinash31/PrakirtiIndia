import { createRoot } from 'react-dom/client'
import { useState, useEffect, lazy, Suspense } from 'react'
import { BrowserRouter, Link, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { AnimatePresence, motion, MotionConfig } from 'framer-motion'
import { Search, ArrowUpRight, ChevronDown, Menu, X, Radio, ArrowRight } from 'lucide-react'
import * as Dialog from '@radix-ui/react-dialog'
import Home from './Home'
import { nav, modules } from './common'
import { FeedProvider, states } from './data'
import '@fontsource-variable/dm-sans/index.css'
import '@fontsource/instrument-serif/latin-400-italic.css'
import './styles.css'
const Pages = lazy(() => import('./Pages'))
function Brand() {
  return (
    <Link className="brand" to="/">
      <img width="44" height="44" src={`${import.meta.env.BASE_URL}mark.svg`} alt="" />
      Prakirti Bharat
    </Link>
  )
}
function Header() {
  const [active, set] = useState(''),
    [query, search] = useState('')
  const { pathname } = useLocation()
  useEffect(() => {
    set('')
    search('')
  }, [pathname])
  const results = [
    ...nav,
    ...modules.map((m) => [m.to, m.title]),
    ['/operations', 'Ingestion monitoring'],
    ['/get-involved/report', 'Report an issue'],
    ['/get-involved/volunteer', 'Volunteer'],
    ...states.map((s) => ['/map?state=' + encodeURIComponent(s), s]),
  ].filter(([, s]) => s.toLowerCase().includes(query.toLowerCase()))
  return (
    <header
      onKeyDown={(e) => {
        if (e.key === 'Escape') set('')
      }}
    >
      <div className="wrap toolbar">
        <Brand />
        <nav>
          {nav.map(([path, title]) => (
            <div
              key={path}
              onMouseEnter={() => path === '/map' && set('menu')}
              onMouseLeave={() => active === 'menu' && set('')}
              onBlur={(e) => {
                if (active === 'menu' && !e.currentTarget.contains(e.relatedTarget)) set('')
              }}
            >
              <NavLink to={path}>{title}</NavLink>
              {path === '/map' && (
                <>
                  <button
                    className="caret"
                    aria-label="Monitoring pages"
                    aria-expanded={active === 'menu'}
                    onClick={(e) => set(active === 'menu' && e.detail === 0 ? '' : 'menu')}
                  >
                    <ChevronDown size={14} />
                  </button>
                  <AnimatePresence>
                    {active === 'menu' && (
                      <motion.div
                        className="drop"
                        initial={{ opacity: 0, y: 7 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                      >
                        {modules.map((m) => (
                          <Link key={m.key} to={m.to} onClick={() => set('')}>
                            <m.icon size={18} />
                            {m.title}
                          </Link>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </>
              )}
            </div>
          ))}
        </nav>
        <div className="tools">
          <Dialog.Root open={active === 'search'} onOpenChange={(v) => set(v ? 'search' : '')}>
            <Dialog.Trigger className="search" aria-label="Search">
              <Search size={21} />
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="veil" />
              <Dialog.Content aria-describedby={undefined} className="dialog">
                <Dialog.Title>Search Prakirti Bharat</Dialog.Title>
                <Dialog.Close className="close" aria-label="Close">
                  <X />
                </Dialog.Close>
                <input
                  placeholder="Find a state, project page or monitoring tool"
                  aria-label="Search term"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
                <div className="results">
                  {results.length ? (
                    results.map(([to, s]) => (
                      <Link key={to} to={to} onClick={() => set('')}>
                        {s}
                        <ArrowUpRight size={16} />
                      </Link>
                    ))
                  ) : (
                    <p>No matching pages or places.</p>
                  )}
                </div>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
          <Link to="/live-feeds" className="live">
            <Radio size={18} />
            Live Feeds
          </Link>
          <button
            className="mobileMenu"
            aria-expanded={active === 'mobile'}
            aria-label="Navigation"
            onClick={() => set(active === 'mobile' ? '' : 'mobile')}
          >
            {active === 'mobile' ? <X /> : <Menu />}
          </button>
        </div>
      </div>
      <AnimatePresence>
        {active === 'mobile' && (
          <motion.div
            className="mobilelinks"
            initial={{ height: 0 }}
            animate={{ height: 'auto' }}
            exit={{ height: 0 }}
          >
            {[...nav, ...modules.slice(0, 6).map((m) => [m.to, m.title])].map(([p, t]) => (
              <Link key={p} onClick={() => set('')} to={p}>
                {t}
                <ArrowRight size={16} />
              </Link>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}
function Footer() {
  return (
    <footer>
      <div className="wrap footer">
        <div>
          <Brand />
          <p>
            India’s Environmental Intelligence
            <br />& Action Platform
          </p>
        </div>
        <div>
          {nav.slice(1).map(([p, t]) => (
            <Link to={p} key={p}>
              {t}
            </Link>
          ))}
        </div>
        <div>
          {modules.slice(0, 5).map((m) => (
            <Link key={m.key} to={m.to}>
              {m.title}
            </Link>
          ))}
        </div>
        <div>
          <Link to="/projects">Projects</Link>
          <Link to="/live-feeds">Live feeds</Link>
          <Link to="/operations">Data operations</Link>
          <Link to="/about#sources">Sources & methodology</Link>
        </div>
      </div>
    </footer>
  )
}
function App() {
  const loc = useLocation()
  useEffect(() => {
    if (!loc.hash) window.scrollTo({ top: 0, behavior: 'instant' })
    else setTimeout(() => document.getElementById(loc.hash.slice(1))?.scrollIntoView(), 400)
    const title =
      [...nav, ...modules.map((m) => [m.to, m.title]), ['/operations', 'Data operations']].find(
        ([k]) => loc.pathname === k,
      )?.[1] ||
      loc.pathname.split('/').pop()?.replaceAll('-', ' ') ||
      'Environmental intelligence'
    document.title = title.charAt(0).toUpperCase() + title.slice(1) + ' · Prakirti Bharat'
  }, [loc.pathname, loc.hash])
  return (
    <MotionConfig reducedMotion="user">
      <FeedProvider>
        <a href="#content" className="skip">
          Skip to content
        </a>
        <Header />
        <main id="content">
          <motion.div
            key={loc.pathname}
            initial={{ opacity: 0.4 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.26 }}
          >
            <Suspense
              fallback={
                <div className="wrap loadingmap" role="status">
                  Loading…
                </div>
              }
            >
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="*" element={<Pages />} />
              </Routes>
            </Suspense>
          </motion.div>
        </main>
        <Footer />
      </FeedProvider>
    </MotionConfig>
  )
}
createRoot(document.getElementById('root')!).render(
  <BrowserRouter basename={import.meta.env.BASE_URL}>
    <App />
  </BrowserRouter>,
)
