import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, MapPin } from 'lucide-react'
import { initiatives, stories } from './catalog'
import { auth } from './auth'
import { cloud } from './data'
import { More, photo, Reveal } from './common'
export function Cards({
  items,
}: {
  items: ((typeof initiatives)[number] | (typeof stories)[number])[]
}) {
  return (
    <div className="cards">
      {items.map((item) => {
        const project = 'name' in item
        return (
          <Reveal key={item.id}>
            <Link className="card" to={(project ? '/projects/' : '/insights/') + item.id}>
              <div className="cardimage">
                <img loading="lazy" src={photo(item.image)} alt={project ? item.tags[0] : item.tag} />
                <span>
                  <ArrowUpRight size={19} />
                </span>
              </div>
              <p className="eyebrow">{project ? item.tags[0] : item.tag}</p>
              <h3>{project ? item.name : item.headline}</h3>
              {project && (
                <>
                  <p className="meta flex items-center gap-1">
                    <MapPin size={14} />
                    {item.city}, {item.state} · {item.org}
                  </p>
                  <p>{item.text}</p>
                </>
              )}
            </Link>
          </Reveal>
        )
      })}
    </div>
  )
}
export default function Features() {
  const [projects, setProjects] = useState(initiatives)
  const [insights, setInsights] = useState(stories)
  useEffect(() => {
    if (!cloud) return
    let active = true
    void Promise.all([
      auth.from('pb_projects').select('record').not('verified_at', 'is', null),
      auth.from('pb_insights').select('record').order('published_at', { ascending: false }),
    ]).then(([projectResult, insightResult]) => {
      if (!active) return
      if (!projectResult.error && projectResult.data?.length) setProjects(projectResult.data.map((row) => row.record as (typeof initiatives)[number]))
      if (!insightResult.error && insightResult.data?.length) setInsights(insightResult.data.map((row) => row.record as (typeof stories)[number]))
    })
    return () => { active = false }
  }, [])
  return (
    <>
      <section className="feature">
        <div className="sectionline">
          <h2>Environmental insights</h2>
          <More to="/insights">All insights</More>
        </div>
        <Cards items={insights.slice(0, 3)} />
      </section>
      <section className="feature">
        <div className="sectionline">
          <h2>Featured projects</h2>
          <More to="/projects">All projects</More>
        </div>
        <Cards items={projects.slice(0, 3)} />
      </section>
    </>
  )
}
