import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { MapContainer, TileLayer, CircleMarker, Popup } from "react-leaflet";
import HeatLayer from "../HeatLayer";
import { Wind, CloudSun, Activity, Leaf, Flame, ArrowRight, ArrowUpRight, Droplets, TreePine, Menu, X, Layers3, MapPin, Clock3 } from "lucide-react";

type R = Record<string, any>;
const INDIA = { south: 6, north: 38, west: 68, east: 98 };
const stamp = (v: any) => v ? new Date(v).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "Update time unavailable";

export default function HomeV2({ useData, useOpenAQ, setMeta }: { useData: any; useOpenAQ: any; setMeta: () => void }) {
  useEffect(() => { setMeta(); }, []);
  const [mapMode, setMapMode] = useState<"heat" | "points">("heat");
  const air = useData("air_quality_readings"), weather = useData("weather_readings"), events = useData("natural_events", "event_date"), bio = useData("biodiversity_observations"), fires = useData("fire_detections", "detected_at"), openaq = useOpenAQ();
  const airPoints: R[] = air.data.filter((r: R) => Number.isFinite(Number(r.latitude)) && Number.isFinite(Number(r.longitude)));
  const latestAir: R | undefined = air.data[0], latestWeather: R | undefined = weather.data[0];
  const indiaEvents = events.data.filter((r: R) => +r.latitude >= INDIA.south && +r.latitude <= INDIA.north && +r.longitude >= INDIA.west && +r.longitude <= INDIA.east).length;
  const heatPoints = useMemo(() => airPoints.slice(0, 1500).map((r: R) => [Number(r.latitude), Number(r.longitude), Math.max(.12, Math.min(1, Number(r.us_aqi || 0) / 250))] as [number, number, number]), [air.data]);
  const metrics = [
    { Icon: Wind, label: "Air quality · modelled", value: latestAir?.us_aqi != null ? Number(latestAir.us_aqi).toFixed(0) : "—", unit: "US AQI", note: latestAir ? stamp(latestAir.observed_at) : "No current reading stored", tone: "air" },
    { Icon: CloudSun, label: "Weather signals", value: latestWeather?.temperature_c != null ? Number(latestWeather.temperature_c).toFixed(1) + "°" : "—", unit: "Latest temperature", note: latestWeather ? stamp(latestWeather.observed_at) : "No current reading stored", tone: "weather" },
    { Icon: Leaf, label: "Biodiversity", value: bio.loading ? "…" : bio.data.length.toLocaleString("en-IN"), unit: "Stored observations", note: "GBIF occurrence records", tone: "bio" },
    { Icon: Activity, label: "Natural events", value: events.loading ? "…" : String(indiaEvents), unit: "India-region records", note: "NASA EONET / USGS feeds", tone: "events" }
  ];
  return (
    <main id="main-content" className="pb-editorial-home">
      <section className="pe-hero">
        <div className="pe-hero-image" />
        <div className="pe-hero-overlay" />
        <div className="pe-hero-content">
          <div className="pe-kicker">REAL DATA. DEEPER INSIGHTS.<i /></div>
          <h1>Understanding<br/>the Changing<br/>Environment of <em>India</em></h1>
          <p>Explore environmental signals, discover emerging patterns and understand what is changing across the country.</p>
          <div className="pe-hero-actions"><Link to="/insights/">Explore the Atlas <ArrowRight size={16}/></Link><Link className="pe-text-link" to="/about/"><span className="pe-play">▶</span> Our approach</Link></div>
        </div>
        <aside className="pe-hero-stat">
          <div className="pe-stat-top"><span><Wind size={17}/></span>Latest modelled air quality</div>
          <strong>{latestAir?.us_aqi != null ? Number(latestAir.us_aqi).toFixed(0) : "—"}</strong>
          <b>US AQI</b>
          <small>{latestAir ? "Observed " + stamp(latestAir.observed_at) : "No current modelled reading available"}</small>
          <small className="pe-stat-caveat">Modelled estimate · not a ground-monitor reading or official alert.</small>
        </aside>
        <div className="pe-scroll">SCROLL TO EXPLORE <span>↓</span></div>
      </section>

      <section className="pe-pulse">
        <div className="pe-section-heading"><div><span className="pe-section-mark"/> <div><h2>National Environmental Pulse</h2><p>Live insights from available environmental datasets</p></div></div><span className="pe-fresh"><i/> Source updates vary</span></div>
        <div className="pe-metric-grid">{metrics.map(({Icon,label,value,unit,note,tone})=><article className={"pe-metric pe-"+tone} key={label}><Icon/><div><span>{label}</span><strong>{value}</strong><small>{unit}</small><small className="pe-note">{note}</small></div><ArrowUpRight className="pe-card-arrow"/></article>)}</div>
      </section>

      <section className="pe-atlas-section">
        <div className="pe-atlas-image" />
        <div className="pe-atlas-copy"><span className="pe-kicker">INDIA ENVIRONMENTAL ATLAS <i/></span><h2>Explore. Analyse.<br/>Understand.</h2><p>Interactive maps, environmental data and geographic patterns across India.</p><Link to="/insights/">Open the Atlas <ArrowRight size={16}/></Link><div className="pe-layer-icons"><span><Wind/>Air</span><span><CloudSun/>Weather</span><span><Leaf/>Biodiversity</span><span><Activity/>Events</span><span><Flame/>Fires</span></div></div>
        <div className="pe-map-workspace">
          <div className="pe-map-toolbar"><span><Layers3 size={14}/> MAP LAYERS</span><div><button className={mapMode==="heat"?"active":""} onClick={()=>setMapMode("heat")}>AQI Heatmap</button><button className={mapMode==="points"?"active":""} onClick={()=>setMapMode("points")}>Monitor points</button><Link to="/insights/">All layers <ArrowUpRight size={13}/></Link></div></div>
          <div className="pe-map"><MapContainer center={[22.8,79]} zoom={4} scrollWheelZoom={true}><TileLayer attribution="&copy; OpenStreetMap contributors &copy; CARTO" url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"/>{mapMode==="heat"?<HeatLayer points={heatPoints}/>:airPoints.map((p,i)=><CircleMarker key={p.id||i} center={[Number(p.latitude),Number(p.longitude)]} radius={6} pathOptions={{color:"#f6f1df",weight:1,fillColor:"#c5ee52",fillOpacity:.9}}><Popup><b>{p.location_name||"Air-quality observation"}</b><br/>Modelled US AQI: {p.us_aqi??"Not supplied"}<br/>{stamp(p.observed_at)}</Popup></CircleMarker>)}</MapContainer><div className="pe-map-count"><MapPin size={13}/>{air.loading?"Loading observations…":airPoints.length+" mapped modelled-air locations"}</div><div className="pe-map-zoom">+<br/>−</div><div className="pe-map-legend"><i/>Good <span/> <i/>Elevated <span/> <i/>High</div></div>
        </div>
      </section>

      <section className="pe-stories">
        <div className="pe-stories-head"><div><span className="pe-kicker-dark">ENVIRONMENTAL PERSPECTIVES</span><h2>Insights &amp; Stories</h2></div><Link to="/issues/">Explore all issues <ArrowRight size={15}/></Link></div>
        <div className="pe-story-grid">
          <Link to="/issues/" className="pe-story"><img src="https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=1000&q=85" alt="Dense green forest landscape"/><div><span>FORESTS &amp; LAND</span><h3>India's forests are more than green cover</h3><p>Explore the ecosystems that sustain biodiversity, water and livelihoods.</p><small>Explore the issue <ArrowUpRight size={13}/></small></div></Link>
          <Link to="/issues/" className="pe-story"><img src="https://images.unsplash.com/photo-1472396961693-142e6e269027?auto=format&fit=crop&w=1000&q=85" alt="Wildlife in a forest habitat"/><div><span>BIODIVERSITY</span><h3>The living networks that keep nature resilient</h3><p>Discover species, habitats and the evidence behind conservation.</p><small>Explore the issue <ArrowUpRight size={13}/></small></div></Link>
          <Link to="/issues/" className="pe-story"><img src="https://images.unsplash.com/photo-1509391366360-2e959784a276?auto=format&fit=crop&w=1000&q=85" alt="Renewable energy infrastructure"/><div><span>ENERGY TRANSITION</span><h3>How India is reshaping its energy future</h3><p>Understand the shift to cleaner energy and the challenges ahead.</p><small>Explore the issue <ArrowUpRight size={13}/></small></div></Link>
        </div>
      </section>
    </main>
  );
}
