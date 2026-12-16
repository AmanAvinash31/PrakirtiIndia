import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { MapContainer, TileLayer, CircleMarker, Popup } from "react-leaflet";
import { Activity, ArrowUpRight, Clock3, Database, Info, MapPin, ShieldCheck, Wind } from "lucide-react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type Row = Record<string, any>;
type Range = "24h" | "7d" | "30d" | "all";
type Props = { useData: any; useOpenAQ: any; setMeta: () => void };
const INDIA = { south: 6, north: 38, west: 68, east: 98 };
const RANGE_MS: Record<Exclude<Range, "all">, number> = { "24h": 86400000, "7d": 604800000, "30d": 2592000000 };
const POLLUTANTS = new Set(["pm25", "pm2.5", "pm10", "no2", "o3", "so2", "co", "no", "nox"]);
function india(row: Row) {
  const lat = Number(row.latitude), lon = Number(row.longitude);
  return Number.isFinite(lat) && Number.isFinite(lon) && row.latitude != null && row.longitude != null &&
    lat >= INDIA.south && lat <= INDIA.north && lon >= INDIA.west && lon <= INDIA.east;
}
function within(row: Row, field: string, range: Range) {
  if (range === "all") return true;
  const time = Date.parse(String(row[field] ?? ""));
  return Number.isFinite(time) && time >= Date.now() - RANGE_MS[range];
}
function fmt(value: unknown, digits = 1) {
  if (value == null || value === "") return "—";
  const n = Number(value);
  return Number.isFinite(n) ? n.toLocaleString("en-IN", { maximumFractionDigits: digits }) : "—";
}
function stamp(value: unknown) {
  if (!value) return "Timestamp unavailable";
  const d = new Date(String(value));
  return Number.isNaN(d.getTime()) ? "Timestamp unavailable" : d.toLocaleString("en-IN", { timeZone: "UTC", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZoneName: "short" });
}
function aqiBand(value: number | null) {
  if (value == null) return { label: "Not available", tone: "neutral" };
  if (value <= 50) return { label: "Good", tone: "good" };
  if (value <= 100) return { label: "Moderate", tone: "moderate" };
  if (value <= 150) return { label: "Unhealthy for sensitive groups", tone: "elevated" };
  if (value <= 200) return { label: "Unhealthy", tone: "unhealthy" };
  if (value <= 300) return { label: "Very unhealthy", tone: "very-unhealthy" };
  return { label: "Hazardous", tone: "hazardous" };
}

export default function AirMonitoring({ useData, useOpenAQ, setMeta }: Props) {
  useEffect(() => { setMeta(); }, [setMeta]);
  const modelled = useData("air_quality_readings", "observed_at", 500);
  const ground = useOpenAQ();
  const [range, setRange] = useState<Range>("7d");
  const [mapLayer, setMapLayer] = useState<"ground" | "modelled">("ground");
  const [city, setCity] = useState("");

  const modelRows: Row[] = useMemo(() => modelled.data.filter((r: Row) => r.country_code === "IN" && india(r) && within(r, "observed_at", range)), [modelled.data, range]);
  const groundRows: Row[] = useMemo(() => ground.data.filter((r: Row) => r.country_code === "IN" && india(r) && within(r, "observed_at", range)), [ground.data, range]);
  const pollutantRows = useMemo(() => groundRows.filter((r: Row) => POLLUTANTS.has(String(r.parameter_name || "").toLowerCase())), [groundRows]);
  const modelCities = useMemo(() => [...new Set(modelRows.map(r => String(r.location_name || "").trim()).filter(Boolean))].sort((a,b) => a.localeCompare(b)), [modelRows]);
  const activeCity = modelCities.includes(city) ? city : (modelCities[0] || "");
  const cityRows = useMemo(() => modelRows.filter(r => r.location_name === activeCity && r.us_aqi != null)
    .sort((a,b) => Date.parse(a.observed_at) - Date.parse(b.observed_at))
    .map(r => ({ time: new Date(r.observed_at).toLocaleString("en-IN", { timeZone: "UTC", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }), aqi: Number(r.us_aqi), pm25: r.pm2_5 == null ? null : Number(r.pm2_5) })), [modelRows, activeCity]);
  const validAqi = modelRows.map(r => Number(r.us_aqi)).filter((v: number) => Number.isFinite(v));
  const median = useMemo(() => { const v = [...validAqi].sort((a,b) => a-b); return v.length ? (v.length % 2 ? v[(v.length-1)/2] : (v[v.length/2-1]+v[v.length/2])/2) : null; }, [modelRows]);
  const latestModel = modelRows[0];
  const stations = useMemo(() => {
    const seen = new Set<string>();
    return pollutantRows.filter(r => { const key = String(r.location_external_id ?? r.location_name ?? r.id); if (seen.has(key)) return false; seen.add(key); return true; });
  }, [pollutantRows]);
  const mapRows = mapLayer === "ground" ? stations : modelRows.filter(r => r.us_aqi != null);
  const uniqueGroundLocations = new Set(pollutantRows.map(r => String(r.location_external_id ?? r.location_name))).size;
  const latestGround = pollutantRows[0];
  const band = aqiBand(median);
  const loading = modelled.loading || ground.loading;
  const errors = [modelled.error && "Modelled estimates could not be loaded.", ground.error && "Ground-monitor readings could not be loaded."].filter(Boolean);

  const parameterSummary = useMemo(() => {
    const map = new Map<string, { parameter: string; units: string; count: number; locations: Set<string> }>();
    groundRows.forEach(r => {
      const key = String(r.parameter_name || "unknown").toLowerCase();
      if (!POLLUTANTS.has(key)) return;
      const item = map.get(key) || { parameter: key.toUpperCase().replace("PM25", "PM2.5"), units: String(r.parameter_units || ""), count: 0, locations: new Set<string>() };
      item.count += 1;
      item.locations.add(String(r.location_external_id ?? r.location_name ?? r.id));
      map.set(key, item);
    });
    return [...map.values()].sort((a,b) => b.count-a.count);
  }, [groundRows]);

  return (
    <main id="main-content" className="air-monitor-page">
      <section className="am-hero">
        <div className="am-hero-copy">
          <div className="am-kicker"><i/> PRAKIRTI BHARAT / AIR MONITORING</div>
          <h1>The air we breathe.<br/><em>The evidence we can see.</em></h1>
          <p>Explore modelled air-quality estimates alongside measurements from participating ground monitors. Each signal keeps its source, timestamp and limitations in view.</p>
          <div className="am-hero-links"><span><ShieldCheck size={14}/> Measured and modelled data kept separate</span><Link to="/map/">Open the environmental atlas <ArrowUpRight size={14}/></Link></div>
        </div>
        <aside className="am-hero-aside"><small>OBSERVATION WINDOW</small><b>{range === "all" ? "All returned records" : "Last " + range.replace("h", " hours").replace("d", " days")}</b><p>India-region records with usable coordinates, bounded by the selected window and current query limit.</p></aside>
      </section>

      <section className="am-content">
        <div className="am-heading"><div><span>01 / AIR QUALITY SNAPSHOT</span><h2>Two views of <em>one atmosphere.</em></h2></div>
          <label>Time window<select value={range} onChange={e => setRange(e.target.value as Range)}><option value="24h">Last 24 hours</option><option value="7d">Last 7 days</option><option value="30d">Last 30 days</option><option value="all">All returned records</option></select></label>
        </div>
        <div className="am-metrics">
          <article><small>Modelled median · US AQI</small><b>{median == null ? "—" : fmt(median, 0)}</b><span className={"am-band " + band.tone}>{band.label}</span><p>Median of numeric Open-Meteo estimates returned in this query—not a national average.</p></article>
          <article><small>Modelled locations</small><b>{modelled.loading ? "—" : new Set(modelRows.map(r => r.location_id || r.location_name)).size.toLocaleString("en-IN")}</b><span>Open-Meteo · modelled</span><p>Locations represented by the selected time window and stored sample.</p></article>
          <article><small>Ground-monitor locations</small><b>{ground.loading ? "—" : uniqueGroundLocations.toLocaleString("en-IN")}</b><span>OpenAQ · measured</span><p>Participating locations with returned pollutant measurements; not all monitoring stations in India.</p></article>
          <article><small>Latest ground observation</small><b className="am-metric-date">{latestGround ? stamp(latestGround.observed_at) : "—"}</b><span>{latestGround?.location_name || "No reading in this window"}</span><p>Timestamp is the provider observation time, not the database sync time.</p></article>
        </div>

        {errors.length > 0 && <div className="am-error"><Info size={16}/><div>{errors.map((e,i)=><p key={i}>{e}</p>)}</div></div>}

        <div className="am-map-section">
          <div className="am-section-head"><div><span>02 / WHERE MEASUREMENTS ARE REPORTED</span><h2>Signals across <em>the map.</em></h2><p>Switch between modelled estimates and the latest pollutant observation per ground-monitor location.</p></div>
            <div className="am-switch" role="group" aria-label="Map data type"><button className={mapLayer === "ground" ? "active" : ""} aria-pressed={mapLayer === "ground"} onClick={() => setMapLayer("ground")}>Ground monitors</button><button className={mapLayer === "modelled" ? "active" : ""} aria-pressed={mapLayer === "modelled"} onClick={() => setMapLayer("modelled")}>Modelled</button></div>
          </div>
          <div className="am-map-layout">
            <div className="am-map-shell"><MapContainer center={[22.8,79]} zoom={4} minZoom={3} maxZoom={11} scrollWheelZoom={true}>
              <TileLayer attribution='&copy; OpenStreetMap contributors &copy; CARTO' url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"/>
              {mapRows.slice(0,700).map((r: Row,i:number) => <CircleMarker key={r.id ?? r.external_id ?? i} center={[Number(r.latitude),Number(r.longitude)]} radius={mapLayer === "ground" ? 6 : 5} pathOptions={{color:"#f8f5e9",weight:1,fillColor:mapLayer === "ground" ? "#327f68" : "#c38b55",fillOpacity:.86}}>
                <Popup><b>{r.location_name || "Air observation"}</b><br/>{mapLayer === "ground" ? <>{r.parameter_name}: {fmt(r.value,2)} {r.parameter_units || ""}<br/>OpenAQ ground observation</> : <>US AQI: {fmt(r.us_aqi,0)}<br/>PM2.5: {fmt(r.pm2_5,1)} µg/m³<br/>Open-Meteo modelled estimate</>}<br/>{stamp(r.observed_at)}{r.source_url && <><br/><a href={r.source_url} target="_blank" rel="noreferrer">Source record ↗</a></>}</Popup>
              </CircleMarker>)}
            </MapContainer><div className="am-map-caption"><MapPin size={13}/>{mapRows.length.toLocaleString("en-IN")} mapped records in current query</div></div>
            <aside className="am-map-note"><span>READ THE MAP</span><h3>{mapLayer === "ground" ? "Participating monitors" : "Modelled snapshots"}</h3><p>{mapLayer === "ground" ? "Each marker is the latest returned pollutant observation for a location in the selected window. A station can report several parameters; the map shows one marker per location." : "Markers show stored Open-Meteo modelled snapshots. They are not measurements from physical monitoring stations."}</p><div><b>{mapLayer === "ground" ? uniqueGroundLocations : new Set(modelRows.map(r => r.location_id || r.location_name)).size}</b><small>{mapLayer === "ground" ? "locations represented" : "modelled locations represented"}</small></div><small className="am-map-footnote">Geographic coverage reflects returned records only. Absence of a marker does not mean clean air or no pollution.</small></aside>
          </div>
        </div>

        <div className="am-analysis-grid">
          <article className="am-panel am-trend-panel"><div className="am-panel-head"><div><span>03 / MODELLED TREND</span><h2>How the signal <em>moves.</em></h2></div><label>Location<select value={activeCity} onChange={e => setCity(e.target.value)}>{modelCities.map((name:string)=><option key={name} value={name}>{name}</option>)}</select></label></div>
            {modelled.loading ? <div className="am-state">Loading modelled observations…</div> : modelled.error ? <div className="am-state">Trend unavailable because the dataset could not be loaded.</div> : cityRows.length ? <><div className="am-chart"><ResponsiveContainer width="100%" height={260}><LineChart data={cityRows} margin={{top:10,right:14,left:-18,bottom:4}}><CartesianGrid stroke="#e4e9df" vertical={false}/><XAxis dataKey="time" tick={{fontSize:9,fill:"#778477"}} axisLine={false} tickLine={false}/><YAxis tick={{fontSize:9,fill:"#778477"}} axisLine={false} tickLine={false}/><Tooltip/><Line type="monotone" dataKey="aqi" name="US AQI" stroke="#477a57" strokeWidth={2.5} dot={{r:3,fill:"#477a57"}} activeDot={{r:5}}/></LineChart></ResponsiveContainer></div><div className="am-chart-foot"><span>{activeCity}</span><b>{cityRows.length} returned observations</b><span>Modelled · US AQI</span></div></> : <div className="am-state">No numeric US AQI trend is available for the selected location and time window.</div>}
          </article>
          <article className="am-panel am-parameter-panel"><div className="am-panel-head"><div><span>04 / GROUND-MONITOR PARAMETERS</span><h2>What stations <em>report.</em></h2></div></div>
            {ground.loading ? <div className="am-state">Loading ground-monitor records…</div> : ground.error ? <div className="am-state">Ground-monitor parameters are temporarily unavailable.</div> : parameterSummary.length ? <div className="am-parameter-list">{parameterSummary.slice(0,7).map(p=><div key={p.parameter}><span><b>{p.parameter}</b><small>{p.units || "Unit not supplied"}</small></span><strong>{p.count.toLocaleString("en-IN")}</strong><i style={{width:Math.max(5,100*p.count/parameterSummary[0].count)+"%"}}/></div>)}</div> : <div className="am-state">No pollutant measurements are available in this query.</div>}
            <p className="am-panel-note">Counts are returned measurements, not unique stations. Different parameters have different units and should not be compared as if they were the same quantity.</p>
          </article>
        </div>

        <section className="am-records"><div className="am-records-head"><div><span>05 / TRACEABLE OBSERVATIONS</span><h2>Latest ground-monitor <em>readings.</em></h2></div><span>OpenAQ · Supabase</span></div>
          {ground.loading ? <div className="am-state">Loading ground-monitor readings…</div> : ground.error ? <div className="am-state">Ground-monitor records could not be loaded.</div> : pollutantRows.length ? <div className="am-table-wrap"><table><thead><tr><th>LOCATION</th><th>PARAMETER</th><th>VALUE</th><th>OBSERVED (UTC)</th><th>SOURCE</th></tr></thead><tbody>{pollutantRows.slice(0,18).map((r:Row,i:number)=><tr key={r.id ?? i}><td><b>{r.location_name || "Unnamed location"}</b><small>{r.locality || "Locality not supplied"}</small></td><td>{String(r.parameter_name || "—").toUpperCase()}</td><td>{fmt(r.value,2)} {r.parameter_units || ""}</td><td>{stamp(r.observed_at)}</td><td>{r.source_url ? <a href={r.source_url} target="_blank" rel="noreferrer">OpenAQ ↗</a> : "OpenAQ"}</td></tr>)}</tbody></table></div> : <div className="am-state">No pollutant readings are available in this query window. This is not evidence of zero pollution.</div>}
        </section>
        <div className="am-integrity"><ShieldCheck/><div><b>Interpretation matters.</b><p>Open-Meteo values are modelled estimates; OpenAQ values are measurements reported by participating monitoring locations. AQI and pollutant concentrations are not interchangeable. Station coverage is uneven, observation times vary and missing records are not zero. This page is an exploratory public-data view, not an official regulatory alert or health advisory.</p></div></div>
        <div className="am-bottom"><span><Clock3 size={14}/> Latest modelled observation: {latestModel ? stamp(latestModel.observed_at) : "Not available"}</span><Link to="/live-feeds/">View provider freshness and sync status <ArrowUpRight size={14}/></Link></div>
      </section>
    </main>
  );
}
