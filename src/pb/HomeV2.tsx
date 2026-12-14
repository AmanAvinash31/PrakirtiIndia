import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { MapContainer, TileLayer, CircleMarker, Popup } from "react-leaflet";\nimport HeatLayer from "../HeatLayer";
import { Wind, CloudSun, Activity, Leaf, Flame, ShieldCheck, ArrowRight, ArrowUpRight, Droplets, TreePine, HeartHandshake, Sprout, Camera, Mail } from "lucide-react";
type R = Record<string, any>;
const B = { south: 6, north: 38, west: 68, east: 98 };
const stamp = (v: any) => (v ? new Date(v).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) + " UTC+5:30" : "time unavailable");
export default function HomeV2({ useData, useOpenAQ, setMeta }: { useData: any; useOpenAQ: any; setMeta: () => void }) {
  useEffect(() => { setMeta(); }, []);
  const [homeMapMode, setHomeMapMode] = useState<"heat" | "points">("heat");\n  const air = useData("air_quality_readings"), weather = useData("weather_readings"), events = useData("natural_events", "event_date"), bio = useData("biodiversity_observations"), fires = useData("fire_detections", "detected_at"), oaq = useOpenAQ();
  const pts: R[] = air.data.filter((r: R) => Number.isFinite(Number(r.latitude)) && Number.isFinite(Number(r.longitude)));
  const a: R | undefined = air.data[0], w: R | undefined = weather.data[0];\n  const heatPoints = pts.slice(0, 1500).map((r: R) => [Number(r.latitude), Number(r.longitude), Math.max(.12, Math.min(1, Number(r.us_aqi || 0) / 250))] as [number, number, number]);
  const inIndia = events.data.filter((r: R) => +r.latitude >= B.south && +r.latitude <= B.north && +r.longitude >= B.west && +r.longitude <= B.east).length;
  const rows: [any, string, string, string][] = [
    [Wind, "Air quality · modelled", a?.us_aqi != null ? "US AQI " + Number(a.us_aqi).toFixed(0) : "—", a ? stamp(a.observed_at) : "No reading stored"],
    [CloudSun, "Weather snapshot", w?.temperature_c != null ? Number(w.temperature_c).toFixed(1) + "°C" : "—", w ? stamp(w.observed_at) : "No reading stored"],
    [Activity, "Natural event records", events.loading ? "…" : String(inIndia), "India-region box · EONET, USGS"],
    [Leaf, "Biodiversity records", bio.loading ? "…" : bio.data.length.toLocaleString("en-IN"), "GBIF occurrences"],
    [Activity, "Ground-monitor readings", oaq.loading ? "…" : String(oaq.data.length), "OpenAQ · coverage rotates"],
    [Flame, "Fire detections stored", fires.loading ? "…" : String(fires.data.length), "NASA FIRMS · empty ≠ no risk"],
  ];
  return (
    <div id="main-content" className="pb-app">
      <section className="pb-hero"><div className="pb-wrap pb-hero-in">
        <div>
          <div className="pb-eyebrow">Environmental intelligence for India</div>
          <h1 className="pb-h1">Understanding our planet. <em>Protecting our future.</em></h1>
          <p className="pb-lead">Public environmental data, shown with its source and its limits, and clear, safe ways to act for a greener, healthier Bharat.</p>
          <div className="pb-btns"><Link className="pb-btn solid" to="/insights/">Explore the data <ArrowUpRight size={16} /></Link><Link className="pb-btn" to="/about/">Our approach <ArrowRight size={16} /></Link></div>
        </div>
        <aside className="pb-snap" aria-label="Environmental data snapshot">
          <h2>Latest stored records</h2>
          {rows.map(([Icon, label, val, sub]) => <div className="pb-row" key={label}><Icon size={20} /><span><b>{label}</b><small>{sub}</small></span><strong>{val}</strong></div>)}
          <p className="pb-note">Modelled, station, satellite and event data are different kinds of evidence. None is an official alert.</p>
        </aside>
      </div></section>
      <section className="pb-sec"><div className="pb-wrap">
        <div className="pb-head"><div><div className="pb-eyebrow" style={{ color: "var(--pb-forest)" }}>The atlas</div><h2 className="pb-h2">Explore India's <em>environment.</em></h2></div><Link className="pb-link" to="/insights/">Open Insights <ArrowUpRight size={16} /></Link></div>
        <div className="pb-atlas">
          <div className="pb-map-shell"><div className="pb-map-mode" role="group" aria-label="Homepage map view"><button type="button" className={homeMapMode==="heat"?"active":""} onClick={()=>setHomeMapMode("heat")} aria-pressed={homeMapMode==="heat"}>Heatmap</button><button type="button" className={homeMapMode==="points"?"active":""} onClick={()=>setHomeMapMode("points")} aria-pressed={homeMapMode==="points"}>Points</button></div><div className="pb-map" aria-label="Map of modelled air-quality locations in India">
            <MapContainer center={[22.8, 79]} zoom={4} scrollWheelZoom={true}>
              <TileLayer attribution="&copy; OpenStreetMap contributors &copy; CARTO" url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png" />
              {homeMapMode==="heat"?<HeatLayer points={heatPoints}/>:pts.map((p, i) => <CircleMarker key={p.id || i} center={[Number(p.latitude), Number(p.longitude)]} radius={7} pathOptions={{ color: "#fff", weight: 1.5, fillColor: "#176B3A", fillOpacity: .85 }}><Popup><b>{p.location_name || "Air-quality location"}</b><br />US AQI (modelled): {p.us_aqi ?? "not supplied"}<br />{stamp(p.observed_at)}</Popup></CircleMarker>)}
            </MapContainer>
          </div></div>
          <nav className="pb-layers" aria-label="Explore by signal"><b>Explore by signal</b>
            <Link to="/insights/#layer=modelled-air"><Wind size={18} />Modelled air quality</Link><Link to="/insights/#layer=biodiversity"><Leaf size={18} />Biodiversity</Link><Link to="/insights/#layer=events"><Activity size={18} />Natural events</Link><Link to="/insights/#layer=fire"><Flame size={18} />Satellite fire detections</Link>
            <small>{air.loading ? "Loading map observations…" : pts.length ? pts.length + " mapped locations" : "No mappable coordinates stored yet."}</small>
          </nav>
        </div>
      </div></section>
      <section className="pb-sec pb-band"><div className="pb-wrap">
        <div className="pb-head"><div><div className="pb-eyebrow">Understand what is changing</div><h2 className="pb-h2">Every issue is <em>connected.</em></h2></div><Link className="pb-link" style={{ color: "#fff" }} to="/issues/">All issues <ArrowUpRight size={16} /></Link></div>
        <div className="pb-grid c3">
          {([[Wind, "Air quality", "Fine particles shape health, visibility and daily life, with seasonal peaks across cities."], [Droplets, "Water systems", "Rivers, wetlands and groundwater are linked across catchments."], [TreePine, "Forests and biodiversity", "Connected habitats protect species, soils and livelihoods."]] as [any, string, string][]).map(([I, t, d]) => <Link className="pb-card" to="/issues/" key={t}><I className="ic" /><span className="tag">Issue explainer</span><h3>{t}</h3><p>{d}</p></Link>)}
        </div>
      </div></section>
      <section className="pb-sec"><div className="pb-wrap">
        <div className="pb-head"><div><div className="pb-eyebrow" style={{ color: "var(--pb-forest)" }}>From awareness to action</div><h2 className="pb-h2">Care becomes <em>change.</em></h2></div><Link className="pb-link" to="/take-action/">All ways to take part <ArrowUpRight size={16} /></Link></div>
        <div className="pb-grid c4">
          {([[HeartHandshake, "Volunteer", "Register interest in future local activity.", "#volunteer"], [Sprout, "30-day pledge", "Choose habits you can keep.", "#pledge"], [Camera, "Report an issue", "Share an observation safely, with a reference to track it.", "#report"], [Mail, "Newsletter", "Occasional, sourced updates.", "#participation-forms"]] as [any, string, string, string][]).map(([I, t, d, h]) => <Link className="pb-card" to={"/take-action/" + h} key={t}><I className="ic" /><h3>{t}</h3><p>{d}</p></Link>)}
        </div>
        <div className="pb-trust"><ShieldCheck /><div><b>Evidence before promotion.</b><p>We show only records with a source and time. Where data is missing we say so, we never fill gaps with sample numbers, and donations are not open.</p></div></div>
      </div></section>
    </div>
  );
}