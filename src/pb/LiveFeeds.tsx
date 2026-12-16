import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Activity, ArrowUpRight, Clock3, Database, Flame, Leaf, RefreshCw, ShieldCheck, Wind, CloudSun, Globe2, AlertCircle, Droplets } from "lucide-react";
import { supabase } from "../lib/supabase";

type Row = Record<string, any>;
type Stat = { count: number | null; latest: string | null; error?: string };
type SourceCard = { id: string; title: string; provider: string; description: string; icon: typeof Wind; stat: Stat; source?: Row };

const SOURCE_CONFIG = [
  { id: "open_meteo", title: "Air quality & weather", provider: "Open-Meteo", description: "Modelled air-quality estimates and weather snapshots for selected Indian cities.", icon: Wind, table: "air_quality_readings", field: "observed_at", extraTable: "weather_readings", extraField: "observed_at" },
  { id: "openaq", title: "Ground air monitors", provider: "OpenAQ", description: "Measurements reported by participating ground-monitoring locations. Parameters retain their original units.", icon: Activity, table: "openaq_measurements", field: "observed_at", extraTable: "openaq_locations" },
  { id: "nasa_firms", title: "Satellite fire detections", provider: "NASA FIRMS", description: "Near-real-time satellite thermal detections. A detection is not independent ground confirmation.", icon: Flame, table: "fire_detections", field: "detected_at" },
  { id: "nasa_eonet", title: "Natural events", provider: "NASA EONET", description: "Open natural-event records and their latest reported geometries.", icon: Globe2, table: "natural_events", field: "event_date" },
  { id: "usgs_earthquakes", title: "Earthquake feed", provider: "USGS", description: "Earthquake events from the USGS weekly GeoJSON feed, filtered to the India region.", icon: Activity, table: "natural_events", field: "event_date" },
  { id: "gbif", title: "Biodiversity occurrences", provider: "GBIF", description: "Georeferenced occurrence records. These are observations, not a census of species or populations.", icon: Leaf, table: "biodiversity_observations", field: "observed_at" },
  { id: "cpcb_nwdp", title: "Surface water quality", provider: "CPCB · NWDP", description: "Manual surface-water observations published through the National Water Data Portal. Physical and biological datasets are described as monthly; chemical datasets as annual.", icon: Droplets, table: "water_quality_observations", field: "sampled_at" }
] as const;

function formatDate(value?: string | null) {
  if (!value) return "Not available";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "Not available" : d.toLocaleString("en-IN", { timeZone: "UTC", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZoneName: "short" });
}
function ageLabel(value?: string | null) {
  if (!value) return "No successful sync recorded";
  const mins = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60000));
  return mins < 60 ? mins + " min ago" : mins < 1440 ? Math.floor(mins / 60) + " hr ago" : Math.floor(mins / 1440) + " days ago";
}
function statusOf(source?: Row) {
  if (!source?.last_success_at) return { label: "Awaiting first sync", tone: "pending" };
  const age = (Date.now() - new Date(source.last_success_at).getTime()) / 60000;
  const cadence = Math.max(60, Number(source.sync_frequency_minutes) || 180);
  if (source.last_status !== "success" || Number(source.consecutive_failures) > 0) return { label: "Needs attention", tone: "attention" };
  if (age > cadence * 1.5) return { label: "Delayed", tone: "delayed" };
  return { label: "Last sync successful", tone: "healthy" };
}

async function countRows(table: string, sourceId?: string) {
  let q = (supabase.from(table as any) as any).select("*", { count: "exact", head: true });
  if (sourceId) q = q.eq("source_id", sourceId);
  const { count, error } = await q;
  if (error) throw error;
  return count ?? 0;
}
async function latestRow(table: string, field: string, sourceId?: string) {
  let q = (supabase.from(table as any) as any).select(field).not(field, "is", null).order(field, { ascending: false }).limit(1);
  if (sourceId) q = q.eq("source_id", sourceId);
  const { data, error } = await q;
  if (error) throw error;
  return data?.[0]?.[field] ?? null;
}
async function readStats(config: typeof SOURCE_CONFIG[number]): Promise<Stat> {
  try {
    const [count, latest] = await Promise.all([
      countRows(config.table, config.id === "openaq" ? undefined : config.id),
      latestRow(config.table, config.field, config.id === "openaq" ? undefined : config.id)
    ]);
    let total = count;
    let newest = latest as string | null;
    if ("extraTable" in config && config.extraTable) {
      const [extraCount, extraLatest] = await Promise.all([
        countRows(config.extraTable, config.id === "open_meteo" ? "open_meteo" : undefined),
        ("extraField" in config && config.extraField) ? latestRow(config.extraTable, config.extraField, config.id === "open_meteo" ? "open_meteo" : undefined) : Promise.resolve(null)
      ]);
      total += extraCount;
      if (extraLatest && (!newest || Date.parse(extraLatest) > Date.parse(newest))) newest = extraLatest;
    }
    return { count: total, latest: newest };
  } catch (error) {
    return { count: null, latest: null, error: error instanceof Error ? error.message : "Dataset status unavailable" };
  }
}

export default function LiveFeeds({ setMeta }: { setMeta: () => void }) {
  const [sources, setSources] = useState<Row[]>([]);
  const [stats, setStats] = useState<Record<string, Stat>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [checkedAt, setCheckedAt] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    setError("");
    const { data, error: sourceError } = await supabase.from("data_sources").select("id,name,category,enabled,last_status,last_success_at,sync_frequency_minutes,next_sync_at,consecutive_failures").eq("enabled", true).order("category");
    if (sourceError) {
      setError("The public source registry could not be read. Please try again later.");
      setRefreshing(false);
      setLoading(false);
      return;
    }
    const rows = (data ?? []) as Row[];
    setSources(rows);
    const nextStats: Record<string, Stat> = {};
    const results = await Promise.all(SOURCE_CONFIG.map(async item => [item.id, await readStats(item)] as const));
    results.forEach(([id, stat]) => { nextStats[id] = stat; });
    setStats(nextStats);
    setCheckedAt(new Date().toISOString());
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => { setMeta(); void load(); }, [load, setMeta]);

  const cards = useMemo<SourceCard[]>(() => SOURCE_CONFIG.map(item => ({
    ...item,
    stat: stats[item.id] ?? { count: null, latest: null },
    source: sources.find(row => row.id === item.id)
  })), [sources, stats]);
  const successful = cards.filter(card => statusOf(card.source).tone === "healthy").length;
  const configured = cards.filter(card => card.source).length;

  return (
    <main id="main-content" className="live-feeds-page">
      <section className="lf-hero">
        <div className="lf-hero-copy">
          <div className="lf-kicker"><span/> PRAKIRTI BHARAT / LIVE ENVIRONMENTAL FEEDS</div>
          <h1>Follow the evidence.<br/><em>Know what is current.</em></h1>
          <p>A transparent view of the environmental data pipelines connected to Prakirti Bharat—what each provider contributes, when it last synced and how much data is currently stored.</p>
          <div className="lf-hero-actions"><Link to="/map/">Explore the India map <ArrowUpRight size={15}/></Link><Link to="/insights/">Read the data stories <ArrowUpRight size={15}/></Link></div>
        </div>
        <aside className="lf-hero-status">
          <small>PIPELINE STATUS SNAPSHOT</small>
          <div className="lf-status-big"><b>{loading ? "—" : successful + " / " + configured}</b><span>sources with a recent successful sync</span></div>
          <div className="lf-status-rule"/>
          <p><ShieldCheck size={15}/> A successful sync confirms the provider request and database write completed. It does not guarantee complete geographic coverage or fresh observations at every location.</p>
        </aside>
      </section>

      <section className="lf-overview">
        <div className="lf-section-head"><div><span>01 / CONNECTED PROVIDERS</span><h2>Seven feeds. <em>Different kinds of evidence.</em></h2></div><button type="button" onClick={() => void load()} disabled={refreshing}><RefreshCw size={14} className={refreshing ? "lf-spin" : ""}/>{refreshing ? "Checking…" : "Refresh status"}</button></div>
        <p className="lf-intro">This page reads the existing Supabase registry and stored datasets. Refreshing this view checks the database again; it does <b>not</b> trigger an upstream provider download.</p>
        {error && <div className="lf-error"><AlertCircle size={16}/>{error}</div>}
        {loading ? <div className="lf-state">Reading source registry and stored observations…</div> : <div className="lf-grid">
          {cards.map(card => {
            const Icon = card.icon;
            const status = statusOf(card.source);
            return <article className="lf-card" key={card.id}>
              <div className="lf-card-top"><span className="lf-provider">{card.provider}</span><span className={"lf-pill " + status.tone}><i/>{status.label}</span></div>
              <div className="lf-card-title"><Icon size={19}/><h3>{card.title}</h3></div>
              <p>{card.description}</p>
              <div className="lf-card-metrics"><div><small>Stored records</small><b>{card.stat.error ? "Unavailable" : card.stat.count == null ? "—" : card.stat.count.toLocaleString("en-IN")}</b></div><div><small>Latest observation</small><b>{formatDate(card.stat.latest)}</b></div></div>
              <div className="lf-card-foot"><span><Clock3 size={13}/> Last successful sync</span><b>{card.source?.last_success_at ? ageLabel(card.source.last_success_at) : "Not recorded"}</b></div>
              <div className="lf-card-foot"><span>Configured cadence</span><b>{card.source?.sync_frequency_minutes ? "Every " + card.source.sync_frequency_minutes + " min" : "Not configured"}</b></div>
              {!card.source && <div className="lf-note">This provider is not currently enabled in the source registry.</div>}
              {card.id === "nasa_firms" && card.stat.count === 0 && <div className="lf-note">The current stored dataset is empty. This is not evidence of zero fire activity.</div>}
              {card.stat.error && <div className="lf-note">The stored dataset count could not be read. Pipeline status is shown separately.</div>}
            </article>;
          })}
        </div>}
        <div className="lf-checked"><span>Database snapshot checked: {checkedAt ? formatDate(checkedAt) : "Not yet checked"}</span><span>Operational details and run logs are restricted to authorised administrators.</span></div>
      </section>

      <section className="lf-method">
        <div><div className="lf-method-index">02 / DATA INTEGRITY</div><h2>Freshness is not <em>the same as coverage.</em></h2></div>
        <div className="lf-method-grid">
          <article><Database/><b>Stored vs. observed</b><p>A recent pipeline run can store older observations. The latest observation timestamp is shown separately from the last successful sync.</p></article>
          <article><CloudSun/><b>Modelled vs. measured</b><p>Open-Meteo provides modelled estimates. OpenAQ reports measurements from participating ground monitors. Their values are not interchangeable.</p></article>
          <article><Flame/><b>Satellite vs. ground truth</b><p>NASA FIRMS thermal detections are signals for further interpretation, not independently confirmed fires or a complete fire inventory.</p></article>
        </div>
        <div className="lf-bottom-links"><span><ShieldCheck size={16}/> Evidence-led. Source-attributed. Explicit about limitations.</span><Link to="/about/">Read our evidence policy <ArrowUpRight size={14}/></Link></div>
      </section>
    </main>
  );
}
