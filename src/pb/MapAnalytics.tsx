import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { MapContainer, TileLayer, CircleMarker, Popup } from "react-leaflet";
import { Activity, AlertCircle, ArrowRight, ArrowUpRight, Database, Flame, Layers3, Leaf, MapPin, ShieldCheck, Wind, CloudSun, Droplets } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import HeatLayer from "../HeatLayer";

type Row = Record<string, any>;
type Layer = "modelled-air" | "ground-air" | "weather" | "events" | "biodiversity" | "fire" | "water" | "land";
type Range = "24h" | "7d" | "30d" | "all";
type Props = { useData: any; useOpenAQ: any; setMeta: () => void };

const INDIA = { south: 6, north: 38, west: 68, east: 98 };
const RANGE_MS: Record<Exclude<Range, "all">, number> = {
  "24h": 24 * 60 * 60 * 1000,
  "7d": 7 * 24 * 60 * 60 * 1000,
  "30d": 30 * 24 * 60 * 60 * 1000
};
const LAYERS: { id: Layer; label: string; sub: string; color: string; icon: typeof Wind; available: boolean }[] = [
  { id: "modelled-air", label: "Modelled air quality", sub: "Open-Meteo estimates", color: "#c28a55", icon: Wind, available: true },
  { id: "ground-air", label: "Ground air monitors", sub: "OpenAQ observations", color: "#4c9b82", icon: Activity, available: true },
  { id: "weather", label: "Weather", sub: "Open-Meteo snapshots", color: "#6d9bbd", icon: CloudSun, available: true },
  { id: "events", label: "Natural events", sub: "NASA EONET / USGS", color: "#c18d4b", icon: AlertCircle, available: true },
  { id: "biodiversity", label: "Biodiversity", sub: "GBIF occurrence records", color: "#78a65d", icon: Leaf, available: true },
  { id: "fire", label: "Forest fire detections", sub: "NASA FIRMS · currently empty", color: "#c45f45", icon: Flame, available: true },
  { id: "water", label: "Water monitoring", sub: "CPCB manual observations", color: "#4c9ac0", icon: Droplets, available: true },
  { id: "land", label: "Land & forests", sub: "FSI ISFR 2023 · state/UT assessment", color: "#83a65a", icon: Leaf, available: true }
];

function stamp(value: unknown) {
  if (!value) return "Timestamp unavailable";
  const date = new Date(String(value));
  return Number.isNaN(date.getTime()) ? "Timestamp unavailable" : date.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}
function isIndia(row: Row) {
  const lat = Number(row.latitude), lon = Number(row.longitude);
  return Number.isFinite(lat) && Number.isFinite(lon) && lat >= INDIA.south && lat <= INDIA.north && lon >= INDIA.west && lon <= INDIA.east;
}
function inRange(row: Row, field: string, range: Range) {
  if (range === "all") return true;
  const time = Date.parse(String(row[field] ?? ""));
  return Number.isFinite(time) && time >= Date.now() - RANGE_MS[range];
}

export default function MapAnalytics({ useData, useOpenAQ, setMeta }: Props) {
  useEffect(() => { setMeta(); }, []);
  const air = useData("air_quality_readings", "observed_at", 500);
  const ground = useOpenAQ();
  const weather = useData("weather_readings", "observed_at", 300);
  const events = useData("natural_events", "event_date", 500);
  const biodiversity = useData("biodiversity_observations", "observed_at", 500);
  const fires = useData("fire_detections", "detected_at", 500);
  const water = useData("water_quality_observations", "sample_date", 1500);
  const forest = useData("forest_cover_assessments", "forest_tree_cover_2023_km2", 100);
  const [layer, setLayer] = useState<Layer>("modelled-air");
  const [range, setRange] = useState<Range>("7d");
  const [mapMode, setMapMode] = useState<"heat" | "points">("heat");

  const airRows = useMemo(() => air.data.filter((r: Row) => isIndia(r) && inRange(r, "observed_at", range)), [air.data, range]);
  const groundRows = useMemo(() => {
    const seen = new Set<string>();
    return ground.data.filter((r: Row) => {
      if (!isIndia(r) || !inRange(r, "observed_at", range)) return false;
      const key = String(r.location_external_id ?? r.location_name ?? r.id);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [ground.data, range]);
  const weatherRows = useMemo(() => weather.data.filter((r: Row) => isIndia(r) && inRange(r, "observed_at", range)), [weather.data, range]);
  const eventRows = useMemo(() => events.data.filter((r: Row) => isIndia(r) && inRange(r, "event_date", range)), [events.data, range]);
  const biodiversityRows = useMemo(() => biodiversity.data.filter((r: Row) => isIndia(r) && inRange(r, "observed_at", range)), [biodiversity.data, range]);
  const fireRows = useMemo(() => fires.data.filter((r: Row) => isIndia(r) && inRange(r, "detected_at", range)), [fires.data, range]);
  const waterRows = useMemo(() => water.data.filter((r: Row) => isIndia(r) && inRange(r, "sample_date", range)), [water.data, range]);
  const forestRows = useMemo(() => forest.data.filter((r: Row) => !r.is_national_total), [forest.data]);
  const forestTotal = useMemo(() => forest.data.find((r: Row) => r.is_national_total), [forest.data]);
  const forestTop = useMemo(() => [...forestRows].sort((a: Row, b: Row) => Number(b.forest_cover_2023_km2) - Number(a.forest_cover_2023_km2)).slice(0, 8), [forestRows]);
  const forestMax = Math.max(1, ...forestTop.map((r: Row) => Number(r.forest_cover_2023_km2) || 0));
  const fmtKm2 = (value: unknown) => Number.isFinite(Number(value)) ? Number(value).toLocaleString("en-IN", { maximumFractionDigits: 2 }) : "—";

  const active = LAYERS.find(item => item.id === layer)!;
  const rows: Row[] = layer === "modelled-air" ? airRows : layer === "ground-air" ? groundRows : layer === "weather" ? weatherRows : layer === "events" ? eventRows : layer === "biodiversity" ? biodiversityRows : layer === "fire" ? fireRows : layer === "water" ? waterRows : [];
  const loading = layer === "modelled-air" ? air.loading : layer === "ground-air" ? ground.loading : layer === "weather" ? weather.loading : layer === "events" ? events.loading : layer === "biodiversity" ? biodiversity.loading : layer === "fire" ? fires.loading : layer === "water" ? water.loading : layer === "land" ? forest.loading : false;
  const error = layer === "modelled-air" ? air.error : layer === "ground-air" ? ground.error : layer === "weather" ? weather.error : layer === "events" ? events.error : layer === "biodiversity" ? biodiversity.error : layer === "fire" ? fires.error : layer === "water" ? water.error : layer === "land" ? forest.error : "";
  const dateField = layer === "events" ? "event_date" : layer === "fire" ? "detected_at" : layer === "water" ? "sample_date" : layer === "land" ? "reference_period" : "observed_at";
  const heatPoints = useMemo(() => airRows.filter((r: Row) => Number.isFinite(Number(r.us_aqi))).map((r: Row) => [Number(r.latitude), Number(r.longitude), Math.max(.12, Math.min(1, Number(r.us_aqi) / 250))] as [number, number, number]), [airRows]);
  const dailyActivity = useMemo(() => {
    const counts = new Map<string, number>();
    if (layer === "land") return forestTop.map((row: Row) => ({ day: row.state_ut, records: Number(row.forest_cover_2023_km2) || 0 }));
    rows.forEach(row => {
      const value = Date.parse(String(row[dateField] ?? ""));
      if (!Number.isFinite(value)) return;
      const key = new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
      counts.set(key, (counts.get(key) ?? 0) + 1);
    });
    return [...counts.entries()].map(([day, records]) => ({ day, records })).reverse().slice(-12);
  }, [rows, dateField, layer, forestTop]);
  const latest = layer === "land" ? forestTotal : rows[0];
  const latestValue = layer === "modelled-air" ? latest?.us_aqi == null ? "—" : Number(latest.us_aqi).toFixed(0) + " US AQI"
    : layer === "ground-air" ? latest ? Number(latest.value).toLocaleString("en-IN", { maximumFractionDigits: 2 }) + " " + (latest.parameter_units ?? "") : "—"
    : layer === "weather" ? latest?.temperature_c == null ? "—" : Number(latest.temperature_c).toFixed(1) + "°C"
    : layer === "events" ? latest?.category ?? "Event record"
    : layer === "biodiversity" ? latest?.common_name || latest?.scientific_name || "Occurrence record"
    : layer === "fire" ? rows.length.toLocaleString("en-IN") + " detections" : layer === "water" ? latest ? String(latest.raw_value ?? "—") + " " + String(latest.unit ?? "") + " · " + String(latest.parameter_name ?? "measurement") : "No sample" : layer === "land" ? latest ? fmtKm2(latest.forest_tree_cover_2023_km2) + " km²" : "No assessment" : "Not connected";
  const coverage = layer === "modelled-air" ? "Modelled estimates from the latest bounded database query. Not ground-monitor readings."
    : layer === "ground-air" ? "One latest returned reading per mapped OpenAQ location. Coverage is limited to participating stations."
    : layer === "weather" ? "Stored weather snapshots from selected India locations; not a complete national weather grid."
    : layer === "events" ? "Geolocated natural-event records inside the India-region bounding box."
    : layer === "biodiversity" ? "GBIF occurrence records with coordinates; not a census of species or populations."
    : layer === "fire" ? "Satellite detections are not independently confirmed ground fires."
     : layer === "water" ? "CPCB manual surface-water samples from NWDP. Sampling is periodic, not real-time; only georeferenced returned rows are mapped."
    : layer === "land" ? "Forest Survey of India ISFR 2023 state/UT assessment. Historical land-cover totals are not live observations and the source contains no point coordinates."
    : "This dataset is not connected yet.";
  const noData = !loading && !error && (layer === "land" ? forestRows.length === 0 : rows.length === 0);

  function popup(row: Row) {
    if (layer === "modelled-air") return <><b>{row.location_name || "Modelled air-quality location"}</b><br/>US AQI: {row.us_aqi ?? "Not supplied"}<br/>PM2.5: {row.pm2_5 ?? "Not supplied"} µg/m³<br/>{stamp(row.observed_at)}<br/><small>Open-Meteo modelled estimate</small></>;
    if (layer === "ground-air") return <><b>{row.location_name || "OpenAQ monitoring location"}</b><br/>{row.locality || "India"}<br/>{row.parameter_name}: {row.value} {row.parameter_units || ""}<br/>{stamp(row.observed_at)}<br/><small>OpenAQ · ground-monitor observation</small>{row.source_url && <><br/><a href={row.source_url} target="_blank" rel="noreferrer">Source record ↗</a></>}</>;
    if (layer === "weather") return <><b>{row.location_name || "Weather location"}</b><br/>Temperature: {row.temperature_c ?? "—"} °C<br/>Humidity: {row.relative_humidity_pct ?? "—"}%<br/>{stamp(row.observed_at)}</>;
    if (layer === "events") return <><b>{row.title || "Natural event"}</b><br/>{row.category || "Event"}<br/>{row.description || ""}<br/>{stamp(row.event_date)}{row.source_url && <><br/><a href={row.source_url} target="_blank" rel="noreferrer">Source ↗</a></>}</>;
    if (layer === "biodiversity") return <><b>{row.common_name || row.scientific_name || "Biodiversity occurrence"}</b><br/>{row.scientific_name || ""}<br/>{row.locality || "Locality not supplied"}<br/>{stamp(row.observed_at)}{row.source_url && <><br/><a href={row.source_url} target="_blank" rel="noreferrer">GBIF record ↗</a></>}</>;
    if (layer === "water") return <><b>{row.station_name || row.waterbody_name || "CPCB sampling station"}</b><br/>{row.parameter_name}: {row.raw_value ?? "Value not supplied"} {row.unit ?? ""}<br/>{[row.district,row.state].filter(Boolean).join(", ")}<br/>Sampled: {stamp(row.sample_date)}<br/><small>CPCB manual sample · {row.dataset_type}</small>{row.source_url && <><br/><a href={row.source_url} target="_blank" rel="noreferrer">Source CSV ↗</a></>}</>;
    return <><b>Satellite fire detection</b><br/>Confidence: {row.confidence ?? "Not supplied"}<br/>Fire radiative power: {row.frp ?? "Not supplied"}<br/>Satellite: {row.satellite || "Not supplied"}<br/>{stamp(row.detected_at)}<br/><small>NASA FIRMS detection · not ground confirmation</small></>;
  }

  return (
    <main id="main-content" className="map-analytics-page">
      <section className="ma-hero">
        <div className="ma-hero-copy">
          <div className="ma-kicker"><span/> PRAKIRTI BHARAT / GEOSPATIAL INTELLIGENCE</div>
          <h1>India, seen through<br/><em>environmental signals.</em></h1>
          <p>Explore where observations are being recorded, inspect the evidence behind each marker and understand what the available data can—and cannot—tell us.</p>
          <div className="ma-hero-links"><span><ShieldCheck size={14}/> Provenance before prediction</span><Link to="/insights/">Explore the evidence stories <ArrowUpRight size={14}/></Link></div>
        </div>
        <div className="ma-hero-aside"><small>MAP COVERAGE</small><b>India region</b><span>68°E–98°E · 6°N–38°N</span><i/><p>{layer === "land" ? "Forest cover is shown as state/UT totals. Other observation layers use coordinates and the selected time window." : "Observation layers are limited to records with usable coordinates and the selected time window."}</p></div>
      </section>

      <section className="ma-workspace">
        <div className="ma-workspace-heading">
          <div><span>01 / EXPLORE THE ATLAS</span><h2>One map. <em>Multiple signals.</em></h2></div>
          {layer === "land" ? <div className="ma-range ma-range-static"><span>Assessment period</span><b>ISFR 2023</b></div> : <label className="ma-range">Observation window
            <select value={range} onChange={e => setRange(e.target.value as Range)}>
              <option value="24h">Last 24 hours</option><option value="7d">Last 7 days</option><option value="30d">Last 30 days</option><option value="all">All returned records</option>
            </select>
          </label>}
        </div>

        <div className="ma-layer-tabs" role="group" aria-label="Environmental map layers">
          {LAYERS.map(item => {
            const Icon = item.icon;
            return <button key={item.id} type="button" disabled={!item.available} aria-pressed={layer === item.id} className={layer === item.id ? "active" : ""} onClick={() => { setLayer(item.id); if (item.id === "water" || item.id === "land") setRange("all"); setMapMode(item.id === "modelled-air" ? "heat" : "points"); }} title={item.available ? item.sub : item.sub}>
              <Icon size={16}/><span><b>{item.label}</b><small>{item.sub}</small></span>{!item.available && <i>Later</i>}
            </button>;
          })}
        </div>

        <div className="ma-map-grid">
          <div className="ma-map-shell">
            <div className="ma-map-topline"><div><Layers3 size={15}/><b>{active.label}</b><span>{active.sub}</span></div>
              {layer === "modelled-air" && <div className="ma-map-mode"><button type="button" className={mapMode === "heat" ? "active" : ""} aria-pressed={mapMode === "heat"} onClick={() => setMapMode("heat")}>Heatmap</button><button type="button" className={mapMode === "points" ? "active" : ""} aria-pressed={mapMode === "points"} onClick={() => setMapMode("points")}>Locations</button></div>}
            </div>
            <div className="ma-map-canvas">
              {layer === "land" ? <div className="ma-forest-view">
                <div className="ma-forest-view-head"><span>FOREST SURVEY OF INDIA / ISFR 2023</span><Link to="/land-forests/">Open full state assessment <ArrowUpRight size={13}/></Link></div>
                <div className="ma-forest-kpis">
                  <div><small>Forest cover</small><b>{fmtKm2(forestTotal?.forest_cover_2023_km2)} km²</b></div>
                  <div><small>Tree cover</small><b>{fmtKm2(forestTotal?.tree_cover_2023_km2)} km²</b></div>
                  <div><small>Forest + tree cover</small><b>{fmtKm2(forestTotal?.forest_tree_cover_2023_km2)} km²</b></div>
                </div>
                <div className="ma-forest-ranking-head"><b>STATE / UT FOREST COVER</b><span>Top 8 by area · km²</span></div>
                <div className="ma-forest-ranking">{forestTop.map((row: Row, index: number) => <div className="ma-forest-rank" key={row.id ?? row.state_ut}>
                  <span>{index + 1}</span><b>{row.state_ut}</b><div className="ma-forest-bar"><i style={{ width: Math.max(2, (Number(row.forest_cover_2023_km2) || 0) / forestMax * 100) + "%" }}/></div><small>{fmtKm2(row.forest_cover_2023_km2)}</small>
                </div>)}</div>
                <p className="ma-forest-source">36 state/UT records · India total shown above · assessment year 2023. This is a state-level statistical view, not a coordinate-level map.</p>
              </div> : <MapContainer center={[22.8, 79]} zoom={4} minZoom={3} maxZoom={11} scrollWheelZoom={true}>
                <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/>
                {layer === "modelled-air" && mapMode === "heat" ? <HeatLayer points={heatPoints}/> : rows.slice(0, 800).map((row, index) => <CircleMarker key={row.id ?? row.external_id ?? index} center={[Number(row.latitude), Number(row.longitude)]} radius={layer === "ground-air" ? 5 : 6} pathOptions={{ color: "#f7f5ed", weight: 1, fillColor: active.color, fillOpacity: .88 }}><Popup>{popup(row)}</Popup></CircleMarker>)}
              </MapContainer>}
              <div className="ma-map-count"><MapPin size={13}/>{loading ? "Loading mapped records…" : error ? "This dataset could not be loaded" : layer === "land" ? forestRows.length.toLocaleString("en-IN") + " state/UT assessments · no point coordinates" : rows.length.toLocaleString("en-IN") + " mappable records in the selected window"}</div>
              <div className="ma-map-legend"><i style={{ background: active.color }}/>{layer === "land" ? "FSI state assessment · 2023" : active.label}</div>
            </div>
            <div className="ma-map-foot"><span>{layer === "land" ? "Forest Survey of India · ISFR 2023" : "© OpenStreetMap contributors"}</span><span>{layer === "land" ? "State-level assessment · not geolocated points" : "India-region filter · not state or district boundaries"}</span></div>
          </div>

          <aside className="ma-inspector">
            <div className="ma-inspector-head"><span>02 / DATA INSPECTOR</span><Database size={16}/></div>
            <small className="ma-inspector-label">SELECTED LAYER</small><h3>{active.label}</h3>
            <div className="ma-inspector-metric"><span>{layer === "modelled-air" ? "Latest modelled estimate" : layer === "ground-air" ? "Latest returned measurement" : layer === "weather" ? "Latest temperature" : layer === "events" ? "Latest event category" : layer === "biodiversity" ? "Latest occurrence" : layer === "water" ? "Latest reported parameter" : layer === "land" ? "National forest + tree cover" : "Returned detections"}</span><b>{loading ? "…" : error ? "Unavailable" : latestValue}</b></div>
            <div className="ma-inspector-meta"><span>{layer === "land" ? "State / UT records" : "Records in window"}</span><b>{loading ? "…" : error ? "—" : (layer === "land" ? forestRows.length : rows.length).toLocaleString("en-IN")}</b></div>
            <div className="ma-inspector-meta"><span>{layer === "land" ? "Assessment period" : "Latest observation"}</span><b>{loading ? "…" : layer === "land" ? String(latest?.reference_period ?? "ISFR 2023") : stamp(latest?.[dateField])}</b></div>
            <div className="ma-inspector-meta"><span>Data provider</span><b>{active.sub}</b></div>
            <p className="ma-coverage-note">{coverage}</p>
            {loading && <div className="ma-state"><span className="ma-spinner"/> Loading observations from Supabase…</div>}
            {error && <div className="ma-state ma-error"><AlertCircle size={15}/>{error}</div>}
            {noData && <div className="ma-state"><AlertCircle size={15}/>{layer === "fire" ? "No satellite detections were returned for this time window. An empty feed is not proof of zero fire risk." : layer === "water" ? "No CPCB samples match this window. Choose All returned records to inspect the historical sampling data currently stored." : layer === "land" ? "The Forest Survey of India state-level assessment is not available right now." : "No geolocated records are available for this layer and time window."}</div>}
            <div className="ma-inspector-action"><Link to="/insights/">Open data stories <ArrowRight size={14}/></Link></div>
          </aside>
        </div>
      </section>

      <section className="ma-analytics">
        <div className="ma-analytics-heading"><div><span>{layer === "land" ? "03 / STATE & UT RANKING" : "03 / OBSERVATION ACTIVITY"}</span><h2>{layer === "land" ? <>Forest cover across <em>states and UTs.</em></> : <>What entered the <em>data window.</em></>}</h2></div><p>{layer === "land" ? "Reported forest-cover area by state/UT in the Forest Survey of India 2023 assessment. These are historical area estimates, not live forest-loss alerts." : "Record counts show data availability, not environmental severity. They are affected by provider coverage, sampling and the selected time window."}</p></div>
        <div className="ma-activity-panel">
          <div className="ma-activity-title"><div><b>{active.label}</b><small>{layer === "land" ? "Forest cover by state/UT · km² · ISFR 2023" : "Records by observation date · selected window"}</small></div><strong>{loading ? "…" : error ? "—" : (layer === "land" ? forestRows.length : rows.length).toLocaleString("en-IN")}</strong></div>
          {loading ? <div className="ma-chart-empty">Loading observation activity…</div> : error ? <div className="ma-chart-empty">Activity chart unavailable because this dataset could not be read.</div> : dailyActivity.length ? <ResponsiveContainer width="100%" height={230}><BarChart data={dailyActivity} margin={{ top: 10, right: 12, left: 0, bottom: 4 }}><CartesianGrid stroke="#e4e9df" strokeDasharray="3 5" vertical={false}/><XAxis dataKey="day" tick={{ fontSize: 10, fill: "#718075" }} tickLine={false} axisLine={{ stroke: "#d9e1d7" }}/><YAxis allowDecimals={false} width={34} tick={{ fontSize: 10, fill: "#718075" }} tickLine={false} axisLine={false}/><Tooltip contentStyle={{ border: "1px solid #d9e1d7", borderRadius: 2, fontSize: 11 }} formatter={(value: any) => [layer === "land" ? Number(value).toLocaleString("en-IN") + " km²" : value + " records", layer === "land" ? "Forest cover" : "Observations"]}/><Bar dataKey="records" fill="#4f805c" radius={[2, 2, 0, 0]}/></BarChart></ResponsiveContainer> : <div className="ma-chart-empty">No timestamped records in this time window.</div>}
        </div>
        <div className="ma-integrity-note"><ShieldCheck size={17}/><p><b>Read the map carefully.</b> The map only plots records returned by the selected query. It does not imply uniform monitoring across India. Water layers use periodic manual CPCB samples; the land/forest layer uses FSI 2023 state/UT totals and is not a geolocated point map.</p></div>
      </section>
    </main>
  );
}
