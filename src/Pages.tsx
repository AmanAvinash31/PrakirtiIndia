import { Review } from './Review'
import { Projects, Community } from './Community'
import { Insights, About } from './Editorial'
import { Route, Routes, Link } from 'react-router-dom'
import { modules, Heading, More } from './common'
import { Operations } from './Feeds'
import MapPanel, { type Layer } from './MapPanel'
import { Scorecards } from './Scorecards'
function Monitor({
  title,
  initial,
  restrict,
  text,
}: {
  title: string
  initial: Layer
  restrict?: Layer[]
  text: string
}) {
  return (
    <section className="content">
      <Heading label="Environmental intelligence" title={title} text={text}>
        <More to="/operations">Data operations</More>
      </Heading>
      <div className="wrap">
        <MapPanel initial={initial} restrict={restrict} />
        {initial === 'water' && <Water />}
        {initial !== 'combined' && <Scorecards />}
      </div>
    </section>
  )
}
import { links } from './data'
function Water() {
  return (
    <div className="panel">
      <h3>River quality · Ganga</h3>
      <p className="meta">
        CPCB reported 112 manual monitoring locations along the main stem across five states in 2024.
        The map identifies selected stretches from its 2023 assessment. Biochemical oxygen demand (BOD)
        describes oxygen used in breaking down organic matter.
      </p>
      <p className="meta">
        Bhagalpur was listed among Priority IV locations (6–10 mg/L) in the 2022 assessment using 2019
        and 2021 data. The downstream reach was Priority V (3–6 mg/L) in 2023. Reach definitions changed
        between assessments. Current lake and station readings are unavailable.
      </p>
      <a className="more" href={links.river}>
        CPCB parliamentary response ↗
      </a>
    </div>
  )
}
export default function Pages() {
  return (
    <Routes>
      <Route
        path="/map"
        element={
          <Monitor
            title="Map & Analytics"
            initial="forest"
            text="Select a layer, explore a state or inspect an observation on the map."
          />
        }
      />
      <Route
        path="/live-feeds"
        element={
          <Monitor
            title="Live environmental feeds"
            initial="combined"
            restrict={['combined', 'air', 'fire', 'quake']}
            text="Inspect provider records and refresh individual feeds. All times are in India Standard Time."
          />
        }
      />
      {modules.slice(0, 5).map((m, i) => (
        <Route
          key={m.key}
          path={m.to}
          element={
            <Monitor
              title={m.title}
              initial={m.key as Layer}
              restrict={i === 2 ? ['forest', 'vegetation', 'land'] : [m.key as Layer]}
              text={
                [
                  'Explore concentrations across selected CPCB stations. Archive observations can lag by several days.',
                  'Compare groundwater withdrawals with available resources and inspect reported Ganga river stretches.',
                  'Compare forest and tree cover with mapped land degradation across states and union territories.',
                  'Explore NOAA-20 satellite heat detections. They may include non-forest sources and are not confirmed ground fires.',
                  'Review earthquakes from the USGS monthly catalogue. Floods, storms and landslides are not covered.',
                ][i]
              }
            />
          }
        />
      ))}
      <Route path="/projects/:slug?" element={<Projects />} />
      <Route path="/insights/:slug?" element={<Insights />} />
      <Route path="/get-involved/:slug?" element={<Community />} />
      <Route path="/about" element={<About />} />
      <Route path="/review" element={<Review />} />
      <Route path="/operations" element={<Operations />} />
      <Route
        path="*"
        element={
          <div className="wrap notfound py-24">
            <h1>Page unavailable</h1>
            <Link className="more mt-5" to="/">
              Back to home
            </Link>
          </div>
        }
      />
    </Routes>
  )
}
