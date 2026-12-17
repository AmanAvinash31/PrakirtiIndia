import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { MapContainer, TileLayer, CircleMarker, Popup } from "react-leaflet";
import HeatLayer from "../HeatLayer";
import { Wind, CloudSun, Activity, Leaf, Flame, ArrowRight, ArrowUpRight, Layers3, MapPin, Database, AlertCircle, Droplets, TreePine, ShieldCheck } from "lucide-react";

type Row = Record<string, any>;
const INDIA = { south: 6, north: 38, west: 68, east: 98 };
const stamp = (value: unknown) => {
  if (!value) return "Timestamp not supplied";
  const date = new Date(String(value));
  return Number.isNaN(date.getTime()) ? "Timestamp unavailable" : date.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
};
const fmt = (value: unknown, digits = 0) => Number.isFinite(Number(value)) ? Number(value).toLocaleString("en-IN", { maximumFractionDigits: digits }) : "—";

export default function HomeV2({ useData, setMeta }: { useData: any; useOpenAQ?: any; setMeta: () => void }) {
  useEffect(() => { setMeta(); }, [setMeta]);
  const [mapMode, setMapMode] = useState<"heat" | "points">("heat");
  const air = useData("air_quality_readings");
  const weather = useData("weather_readings");
  const events = useData("natural_events", "event_date");
  const bio = useData("biodiversity_observations");
  const water = useData("water_quality_observations", "sampled_at");
  const forest = useData("forest_cover_assessments", "forest_cover_2023_km2", 100);
  const fires = useData("fire_detections", "detected_at");
  const airPoints: Row[] = air.data.filter((row: Row) =>
    row.latitude != null && row.longitude != null &&
    Number.isFinite(Number(row.latitude)) && Number.isFinite(Number(row.longitude)) &&
    Number(row.latitude) >= INDIA.south && Number(row.latitude) <= INDIA.north &&
    Number(row.longitude) >= INDIA.west && Number(row.longitude) <= INDIA.east
  );
  const latestAir: Row | undefined = air.data[0];
  const latestWeather: Row | undefined = weather.data[0];
  const nationalForest: Row | undefined = forest.data.find((row: Row) => row.is_national_total);
  const indiaEvents = events.data.filter((row: Row) =>
    row.latitude != null && row.longitude != null &&
    Number.isFinite(Number(row.latitude)) && Number.isFinite(Number(row.longitude)) &&
    Number(row.latitude) >= INDIA.south && Number(row.latitude) <= INDIA.north &&
    Number(row.longitude) >= INDIA.west && Number(row.longitude) <= INDIA.east
  ).length;
  const heatPoints = useMemo(
    () => airPoints.slice(0, 1500).map((row: Row) => [Number(row.latitude), Number(row.longitude), Math.max(.12, Math.min(1, Number(row.us_aqi || 0) / 250))] as [number, number, number]),
    [air.data]
  );
  const metrics = [
    { Icon: Wind, label: "Air quality · modelled", value: air.loading ? "…" : air.error ? "Unavailable" : latestAir?.us_aqi != null ? fmt(latestAir.us_aqi) : "—", unit: "US AQI · latest stored estimate", note: latestAir ? stamp(latestAir.observed_at) : "No reading in the current query window", tone: "air", error: air.error, href: "/air-monitoring/" },
    { Icon: TreePine, label: "Forest cover · FSI", value: forest.loading ? "…" : forest.error ? "Unavailable" : fmt(nationalForest?.forest_cover_2023_km2), unit: "km² · India State of Forest Report 2023", note: "Historical assessment · not live monitoring", tone: "forest", error: forest.error, href: "/land-forests/" },
    { Icon: Droplets, label: "Water measurements", value: water.loading ? "…" : water.error ? "Unavailable" : fmt(water.data.length), unit: "Rows in latest query window", note: "CPCB sample measurements · not real-time", tone: "water", error: water.error, href: "/water-monitoring/" },
    { Icon: Activity, label: "Natural events", value: events.loading ? "…" : events.error ? "Unavailable" : fmt(indiaEvents), unit: "India-region records in latest query window", note: "EONET / USGS · provider records, not impact", tone: "events", error: events.error, href: "/natural-calamities/" }
  ];

  return (
    <main id="main-content" className="pb-editorial-home">
      <section className="pe-hero">
        <div className="pe-hero-image" role="img" aria-label="Aerial view of a forested Indian wetland and river channels" />
        <div className="pe-hero-overlay" />
        <div className="pe-hero-content">
          <div className="pe-kicker">THE INDIA ENVIRONMENT BRIEF</div>
          <h1>A living picture<br/>of India’s<br/><em>environment.</em></h1>
          <p>Understand the changing landscapes, ecosystems and environmental signals shaping our future — through trusted data and human stories.</p>
          <div className="pe-hero-actions"><Link to="/map/">Explore environmental intelligence <ArrowRight size={16}/></Link><Link className="pe-text-link" to="/insights/">Discover the stories <ArrowUpRight size={15}/></Link></div>
        </div>
        <aside className="pe-hero-sidecar" aria-label="Environmental intelligence snapshot">
          <div className="pe-sidecar-top"><span><Activity size={13}/> PRAKIRTI / SIGNAL DESK</span><i>DATA SNAPSHOT</i></div>
          <div className="pe-sidecar-feature">
            <small>Latest modelled air estimate</small>
            <strong>{air.loading ? "…" : air.error ? "Unavailable" : latestAir?.us_aqi != null ? fmt(latestAir.us_aqi) : "—"}</strong>
            <span>US AQI · {latestAir ? stamp(latestAir.observed_at) : "No observation returned"}</span>
          </div>
          <div className="pe-sidecar-grid">
            <div><small>India event records</small><b>{events.loading ? "…" : events.error ? "—" : fmt(indiaEvents)}</b></div>
            <div><small>Species records</small><b>{bio.loading ? "…" : bio.error ? "—" : fmt(bio.data.length)}</b></div>
          </div>
          <div className="pe-sidecar-foot"><ShieldCheck size={13}/> Source-aware · Coverage varies by dataset</div>
        </aside>
        <div className="pe-hero-caption">INDIA’S LIVING LANDSCAPES</div>
      </section>

      <section className="pe-intro">
        <div><span className="pe-kicker-dark">THE BIG PICTURE</span><h2>From scattered signals<br/>to shared understanding.</h2></div>
        <p>Environmental information is everywhere. We bring trusted sources together, explain what they mean, and make it easier to see where action matters.</p>
        <div className="pe-principles"><span>01 <b>Monitor</b></span><span>02 <b>Understand</b></span><span>03 <b>Discover</b></span><span>04 <b>Act</b></span></div>
      </section>

      <section className="pe-pulse" aria-labelledby="pe-pulse-title">
        <div className="pe-section-heading"><div><span className="pe-kicker-dark">ENVIRONMENTAL INTELLIGENCE</span><h2 id="pe-pulse-title">See the systems.<br/>Understand the shifts.</h2></div><Link to="/map/">Explore all monitoring <ArrowUpRight size={15}/></Link></div>
        <div className="pe-metric-grid">{metrics.map(({Icon,label,value,unit,note,tone,error,href})=>
          <Link to={href} className={"pe-metric pe-"+tone} key={label}>
            <Icon/><div><span>{label}</span><strong>{value}</strong><small>{unit}</small><small className="pe-note">{note}</small>{error && <small className="pe-metric-error"><AlertCircle size={11}/> Data could not be loaded</small>}</div><ArrowUpRight className="pe-card-arrow"/>
          </Link>
        )}</div>
        <p className="pe-data-note">Figures reflect the latest query window or the stated assessment edition. Coverage and update frequency vary by source; missing data is not treated as zero.</p>
      </section>

      <section className="pe-intelligence" aria-labelledby="pe-intelligence-title">
        <div className="pe-intelligence-heading">
          <div><span className="pe-kicker-dark">THE INTELLIGENCE WORKSPACE</span><h2 id="pe-intelligence-title">A clearer read on the signals.</h2></div>
          <p>Connected environmental datasets, brought into one calm workspace. These are live database snapshots, not AI-generated forecasts or verified impact estimates.</p>
        </div>
        <div className="pe-widget-grid">
          <article className="pe-widget pe-widget-feature">
            <div className="pe-widget-top"><span><Activity size={14}/> DATA PULSE</span><i>CONNECTED SOURCES</i></div>
            <strong>{[air,weather,events,bio,water,forest,fires].filter((x:any)=>!x.loading&&!x.error).length}<small> / 7</small></strong>
            <h3>Dataset queries available</h3>
            <p>Availability reflects successful page queries in this session. It does not certify provider freshness or national coverage.</p>
            <Link to="/live-feeds/">Review source health <ArrowUpRight size={14}/></Link>
          </article>
          <article className="pe-widget">
            <div className="pe-widget-top"><span><Leaf size={14}/> BIODIVERSITY</span><i>GBIF</i></div>
            <strong>{bio.loading ? "…" : bio.error ? "—" : fmt(bio.data.length)}</strong>
            <h3>Occurrence records</h3>
            <p>Rows returned in the current query window. Records are not a census of species.</p>
            <Link to="/biodiversity/">Explore biodiversity <ArrowUpRight size={14}/></Link>
          </article>
          <article className="pe-widget">
            <div className="pe-widget-top"><span><Flame size={14}/> SATELLITE FIRE</span><i>NASA FIRMS</i></div>
            <strong>{fires.loading ? "…" : fires.error ? "—" : fmt(fires.data.length)}</strong>
            <h3>Detection records</h3>
            <p>Thermal anomalies are satellite detections, not ground-confirmed fire incidents.</p>
            <Link to="/forest-fires/">Open fire monitoring <ArrowUpRight size={14}/></Link>
          </article>
        </div>
      </section>

      <section className="pe-stories">
        <div className="pe-stories-head"><div><span className="pe-kicker-dark">FIELD NOTES &amp; EXPLAINERS</span><h2>The stories behind<br/>the signals.</h2></div><p>Clear, contextual reporting that connects environmental data with the places and people it represents.</p></div>
        <div className="pe-story-grid">
          <Link to="/land-forests/" className="pe-story"><img src="https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=1000&q=85" alt="Sunlight filtering through a dense Indian forest" loading="lazy"/><div><span>LAND &amp; FORESTS</span><h3>What India’s forest data tells us</h3><p>Read the definitions, methods and limits behind the national assessment.</p><small>Explore the assessment <ArrowUpRight size={13}/></small></div></Link>
          <Link to="/water-monitoring/" className="pe-story"><img src="https://images.unsplash.com/photo-1437482078695-73f5ca6c96e2?auto=format&fit=crop&w=1000&q=85" alt="Freshwater river and riparian landscape" loading="lazy"/><div><span>WATER</span><h3>A closer look at river health</h3><p>Understand sample-based water-quality observations and their context.</p><small>Explore water data <ArrowUpRight size={13}/></small></div></Link>
          <Link to="/natural-calamities/" className="pe-story"><img src="https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1000&q=85" alt="Monsoon clouds over an Indian landscape" loading="lazy"/><div><span>NATURAL CALAMITIES</span><h3>Events, patterns and perspective</h3><p>Explore reported events without confusing counts with impact.</p><small>Explore event intelligence <ArrowUpRight size={13}/></small></div></Link>
        </div>
      </section>

      <section className="pe-atlas-section" aria-label="Explore India's environmental data">
        <div className="pe-atlas-copy"><span className="pe-kicker">EXPLORE INDIA</span><h2>A country of connected<br/>environmental stories.</h2><p>Move from a national view to the signals, observations and assessments available for a region.</p><Link to="/map/">Open the interactive map <ArrowRight size={16}/></Link></div>
        <div className="pe-map-workspace">
          <div className="pe-map-toolbar"><span><Layers3 size={14}/> INDIA · LAYER EXPLORER</span><div><button type="button" aria-pressed={mapMode==="heat"} className={mapMode==="heat"?"active":""} onClick={()=>setMapMode("heat")}>Heatmap</button><button type="button" aria-pressed={mapMode==="points"} className={mapMode==="points"?"active":""} onClick={()=>setMapMode("points")}>Locations</button><Link to="/map/">All layers <ArrowUpRight size={13}/></Link></div></div>
          <div className="pe-map"><MapContainer center={[22.8,79]} zoom={4} scrollWheelZoom={true} zoomControl={true}><TileLayer attribution="&copy; OpenStreetMap contributors &copy; CARTO" url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"/>{mapMode==="heat" ? <HeatLayer points={heatPoints}/> : airPoints.map((point,index)=><CircleMarker key={point.id||index} center={[Number(point.latitude),Number(point.longitude)]} radius={6} pathOptions={{color:"#f6f1df",weight:1,fillColor:"#c5ee52",fillOpacity:.9}}><Popup><b>{point.location_name||"Air-quality observation"}</b><br/>Modelled US AQI: {point.us_aqi??"Not supplied"}<br/>{stamp(point.observed_at)}</Popup></CircleMarker>)}</MapContainer><div className="pe-map-count"><MapPin size={13}/>{air.loading?"Loading observations…":air.error?"Map data unavailable":airPoints.length+" modelled-air locations in the latest query window"}</div><div className="pe-map-disclaimer">Modelled estimates · not ground-monitor readings</div></div>
        </div>
      </section>

      <section className="pe-action">
        <div><span className="pe-kicker-dark">FROM KNOWLEDGE TO ACTION</span><h2>Make your next step<br/>count.</h2></div>
        <p>Report an environmental concern, find a way to contribute, or bring trusted resources to your community.</p>
        <Link to="/take-action/">Find ways to take action <ArrowUpRight size={15}/></Link>
      </section>
      <section className="pe-integrity"><ShieldCheck size={17}/><p><b>Evidence before assumptions.</b> Modelled estimates, ground measurements, satellite detections and historical assessments are different kinds of evidence. Each page explains its source, date and limitations.</p><Link to="/about/">Our evidence approach <ArrowUpRight size={14}/></Link></section>
    </main>
  );
}
