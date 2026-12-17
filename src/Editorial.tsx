import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowUpRight } from 'lucide-react'
import { Cards } from './Features'
import { Heading, More, photo } from './common'
import { stories } from './catalog'
import { auth } from './auth'
import { cloud } from './data'
import { links } from './data'
import { Missing } from './Community'
import MapPanel, { type Layer } from './MapPanel'
import photos from './photos.json'
export function Insights() {
  const { slug } = useParams()
  const [items, setItems] = useState(stories)
  useEffect(() => {
    if (!cloud) return
    let active = true
    void auth.from('pb_insights').select('record').order('published_at', { ascending: false }).then(({ data, error }) => {
      if (active && !error && data?.length) setItems(data.map((row) => row.record as (typeof stories)[number]))
    })
    return () => { active = false }
  }, [])
  if (slug) {
    const s = items.find((s) => s.id === slug)
    if (!s) return <Missing />
    return (
      <article className="wrap article content">
        <Link className="more" to="/insights">
          <ArrowLeft size={17} /> All insights
        </Link>
        <div className="reading">
          <p className="eyebrow">{s.tag}</p>
          <h1>{s.headline}</h1>
          <p className="intro">{s.intro}</p>
        </div>
        <img src={photo(s.image)} alt={s.tag} className="banner" />
        <div className="reading">
          <h2>What the data shows</h2>
          <p>{s.finding}</p>
        </div>
        <MapPanel initial={s.id as Layer} restrict={[s.id as Layer]} story />
        <div className="reading">
          <h2>How we compared the data</h2>
          <p>{s.method}</p>
          <a className="more" href={s.source}>
            {s.credit} ↗
          </a>
          <Link className="btn mt-6" to={s.to}>
            {s.action}
            <ArrowUpRight size={17} />
          </Link>
        </div>
      </article>
    )
  }
  return (
    <div className="content">
      <Heading
        label="Field notes & analysis"
        title="Environmental insights"
        text="Follow the evidence from a national pattern to a local story."
      />
      <div className="wrap">
        <Link className="leadstory" to="/insights/forest">
          <img src={photo('hills')} alt="Tea plantations in Kerala" />
          <div>
            <p className="eyebrow">Land & forests</p>
            <h2>{items[0].headline}</h2>
            <p>{items[0].intro}</p>
            <span className="more">
              Read the story <ArrowUpRight size={17} />
            </span>
          </div>
        </Link>
        <Cards items={items.slice(1)} />
      </div>
    </div>
  )
}
export function About() {
  return (
    <div className="content">
      <Heading
        label="About Prakirti Bharat"
        title="India’s environment, in context."
        text="We bring public observations and research together so people can investigate local changes, compare evidence and act in their communities."
      />
      <div className="wrap">
        <img className="banner" src={photo('river0')} alt="Rishikesh and the Ganga river" />
        <div className="reading" id="sources">
          <h2>Sources and methods</h2>
          <p>
            Observation times are shown in IST. A record can be old even when a provider is reachable.
            The dashboard reports the latest observation separately from the last successful check. No
            missing measurement is replaced with zero.
          </p>
          <h3>Air and satellite observations</h3>
          <p>
            We follow 12 selected CPCB sites across six cities via the{' '}
            <a href={links.archive}>OpenAQ archive</a> or the{' '}
            <a href="https://docs.openaq.org/resources/latest">OpenAQ v3 API</a>. National overview
            concentrations are the simple mean of each reporting station’s most recent value. They
            describe this sample only. We normalise units to µg/m³, reject negative concentrations and
            flag unusually high concentrations for review. We do not calculate AQI.
          </p>
          <p>
            <a href="https://firms.modaps.eosdis.nasa.gov/active_fire/">NASA FIRMS</a> provides a
            rolling seven-day NOAA-20 VIIRS file. The heatmap shows relative point density. PM2.5 and
            other air layers weight samples by concentration divided by 150, capped at one. This visual
            scale has no regulatory meaning. Heat sources may be industrial, agricultural or wildland.
            Only{' '}
            <a href="https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_month.geojson">
              USGS earthquakes
            </a>{' '}
            inside the mapped boundary are shown.
          </p>
          <p>
            Stale labels start after 12 hours for air and thermal observations and 72 hours for the
            latest earthquake. These are platform display rules, not assessments of danger. Air and fire
            sparklines use the most recent 20 occupied hours. Water and forest lines compare states and
            territories in alphabetical order.
          </p>
          <h3>Water and land</h3>
          <p>
            <a href={links.water}>CGWB 2025</a> reports extraction relative to extractable annual
            groundwater. <a href={links.river}>CPCB</a> identifies selected stretches of the Ganga.
            Reach pins are approximate geographic references. Forest figures come from{' '}
            <a href={links.forest}>the comparable ISFR 2021 and 2023 series</a> and{' '}
            <a href={stories[5].source}>the 2023 area and tree cover table</a>. Jammu and Kashmir and
            Ladakh share one area denominator in the source, so separate forest percentages are omitted.
            Land degradation uses the <a href={links.land}>ISRO 2018–19 assessment</a>.
          </p>
          <p>
            <a href={links.shape}>India Maps</a> provides simplified geographical boundaries of mixed
            vintages. Districts can be missing or outdated. State assignment uses the mapped point, with
            OpenAQ’s Delhi designation for the border site at Anand Vihar. These boundaries are
            indicative only.
          </p>
          <h3>Contributions and privacy</h3>
          <p>
            Community records wait in a private review queue. A moderator can check evidence and mark a
            record verified or rejected. Registration does not guarantee placement or notify the
            organiser. The published directory links to primary sources and does not automatically
            publish submissions. Please keep contact details and identifiable people out of report
            photos.
          </p>
          <More to="/operations">Review ingestion activity</More>
          <h3>Development roadmap</h3>
          <p>
            Additional work includes higher-resolution land-use change, satellite vegetation health,
            expanded water stations and flood, cyclone and landslide feeds. Future risk summaries will
            distinguish derived patterns from measured observations and document missing coverage.
          </p>
          <details>
            <summary>Photography credits</summary>
            {Object.entries(photos).map(([k, [name, src]]) => (
              <a key={k} href={src}>
                {name} · Unsplash ↗<br />
              </a>
            ))}
          </details>
        </div>
      </div>
    </div>
  )
}
