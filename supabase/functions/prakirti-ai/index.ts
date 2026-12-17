import { createClient } from "npm:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const secretMap = (() => {
  try { return JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}"); }
  catch { return {}; }
})();
const SERVICE_KEY = secretMap.default ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_SERVICE_KEY") ?? "";
const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY") ?? "";
const MODEL = Deno.env.get("PRAKRITI_AI_MODEL") ?? "gpt-5.4-mini";
const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { autoRefreshToken: false, persistSession: false } });

const ALLOWED_ORIGINS = new Set([
  "https://amanavinash31.github.io",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
]);
const cors = (origin: string | null) => ({
  "Access-Control-Allow-Origin": origin && ALLOWED_ORIGINS.has(origin) ? origin : "https://amanavinash31.github.io",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Vary": "Origin",
});
const json = (body: Record<string, unknown>, status = 200, origin: string | null = null) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(origin), "Content-Type": "application/json", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
const clean = (value: unknown, max: number) => typeof value === "string"
  ? value.trim().replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").slice(0, max)
  : "";

async function hmac(value: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(SERVICE_KEY), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value));
  return Array.from(new Uint8Array(signature), b => b.toString(16).padStart(2, "0")).join("");
}
async function applyRateLimit(ip: string): Promise<boolean> {
  const keyHash = await hmac(ip || "unknown-client");
  const windowStart = new Date();
  windowStart.setUTCMinutes(0, 0, 0);
  const { data, error } = await admin.rpc("consume_rate_limit", {
    p_key_hash: keyHash, p_route: "prakirti-ai", p_window_start: windowStart.toISOString(), p_limit: 15,
  });
  if (error) throw new Error("rate_limit_unavailable");
  return data === true;
}

async function readTable(table: string, columns: string, dateField: string, sourceId?: string, indiaBounds = false) {
  let query = admin.from(table).select(columns, { count: "exact" }).order(dateField, { ascending: false, nullsFirst: false }).limit(8);
  if (sourceId) query = query.eq("source_id", sourceId);
  if (indiaBounds) query = query.gte("latitude", 6).lte("latitude", 38).gte("longitude", 68).lte("longitude", 98);
  const { data, count, error } = await query;
  if (error) {
    console.error("AI context query failed", table, error.message);
    return { table, count: null, records: [], available: false };
  }
  return { table, count: count ?? data?.length ?? 0, records: data ?? [], available: true };
}
async function buildContext() {
  const [air, weather, events, biodiversity, fires, water, groundAir, groundLocations, forest, sources] = await Promise.all([
    readTable("air_quality_readings", "location_name,observed_at,us_aqi,pm2_5,pm10,latitude,longitude", "observed_at", "open_meteo"),
    readTable("weather_readings", "location_name,observed_at,temperature_c,relative_humidity_pct,precipitation_mm,wind_speed_kmh", "observed_at", "open_meteo"),
    readTable("natural_events", "title,category,event_status,event_date,latitude,longitude,source_id,source_url", "event_date", undefined, true),
    readTable("biodiversity_observations", "scientific_name,common_name,kingdom,taxon_rank,observed_at,locality,basis_of_record,source_url", "observed_at", "gbif"),
    readTable("fire_detections", "detected_at,latitude,longitude,confidence,brightness,frp,satellite,country_code", "detected_at", "nasa_firms"),
    readTable("water_quality_observations", "station_name,waterbody_name,state,district,sampled_at,parameter_name,value_numeric,value_text,unit,dataset_type,source_url", "sampled_at", "cpcb_nwdp"),
    readTable("openaq_measurements", "location_external_id,parameter_name,parameter_units,value,observed_at,latitude,longitude,source_url", "observed_at"),
    admin.from("openaq_locations").select("external_id,name,locality,country_code").eq("country_code", "IN").limit(120),
    admin.from("forest_cover_assessments").select("state_ut,assessment_year,forest_cover_2023_km2,tree_cover_2023_km2,forest_tree_cover_2023_km2,forest_tree_cover_percent,forest_cover_change_km2,forest_tree_cover_change_km2,source_title,source_url,is_national_total").eq("is_national_total", true).maybeSingle(),
    admin.from("data_sources").select("id,name,provider_url,category,last_status,last_success_at,sync_frequency_minutes,enabled").eq("enabled", true).order("name"),
  ]);
  const locationMap = new Map((groundLocations.data ?? []).map((row: any) => [String(row.external_id), { name: row.name, locality: row.locality }]));
  if (groundAir.available) groundAir.records = groundAir.records.map((row: any) => ({ ...row, ...(locationMap.get(String(row.location_external_id)) ?? {}) }));
  const sourceRows = sources.data ?? [];
  const citations = [
    { number: 1, id: "open-meteo", label: "Open-Meteo · modelled air and weather", url: "https://open-meteo.com/", lastSync: sourceRows.find(s => s.id === "open_meteo")?.last_success_at ?? null },
    { number: 2, id: "openaq", label: "OpenAQ · ground monitor measurements", url: "https://openaq.org/", lastSync: sourceRows.find(s => s.id === "openaq")?.last_success_at ?? null },
    { number: 3, id: "eonet", label: "NASA EONET · natural event records", url: "https://eonet.gsfc.nasa.gov/", lastSync: sourceRows.find(s => s.id === "nasa_eonet")?.last_success_at ?? null },
    { number: 4, id: "usgs", label: "USGS · earthquake event feed", url: "https://earthquake.usgs.gov/", lastSync: sourceRows.find(s => s.id === "usgs_earthquakes")?.last_success_at ?? null },
    { number: 5, id: "firms", label: "NASA FIRMS · satellite thermal detections", url: "https://firms.modaps.eosdis.nasa.gov/", lastSync: sourceRows.find(s => s.id === "nasa_firms")?.last_success_at ?? null },
    { number: 6, id: "gbif", label: "GBIF · biodiversity occurrence records", url: "https://www.gbif.org/", lastSync: sourceRows.find(s => s.id === "gbif")?.last_success_at ?? null },
    { number: 7, id: "cpcb", label: "CPCB · National Water Data Portal", url: "https://nwdp.nwic.gov.in/en/organization/cpcb", lastSync: sourceRows.find(s => s.id === "cpcb_nwdp")?.last_success_at ?? null },
    { number: 8, id: "fsi", label: "Forest Survey of India · ISFR 2023", url: "https://fsi.nic.in/forest-report-2023", lastSync: null },
  ];
  return {
    snapshot_at: new Date().toISOString(),
    note: "Counts are current database row counts for each selected table. Samples are the latest eight records by the stated observation/sample date. Natural-event records are limited to geolocated points inside the India bounding box (6–38 N, 68–98 E). These are not necessarily national totals.",
    datasets: {
      modelled_air: air, weather, natural_events: events, biodiversity, satellite_fire_detections: fires,
      ground_monitor_measurements: groundAir,
      manual_surface_water_samples: water,
      forest_cover_assessment: forest.error ? { available: false } : { available: true, record: forest.data },
    },
    source_registry: sourceRows.map(s => ({ id: s.id, name: s.name, status: s.last_status, last_success_at: s.last_success_at, cadence_minutes: s.sync_frequency_minutes })),
    citations,
  };
}

const INSTRUCTIONS = `You are Prakirti AI, the evidence-led environmental intelligence assistant for Prakirti Bharat, an India-first public environmental information platform.
Answer clearly and helpfully. Prioritise the supplied Prakirti database snapshot. The snapshot contains actual database counts and a limited sample of recent records, not a complete national census. Do not invent values, locations, trends, source dates, official alerts, or causal explanations.
Distinguish modelled Open-Meteo air estimates from OpenAQ ground measurements; NASA FIRMS satellite thermal detections from confirmed fires; GBIF occurrence records from species/population abundance; CPCB/NWDP manually sampled historical water measurements from live sensor readings; and FSI ISFR 2023 historical assessment from live monitoring.
If the snapshot does not contain enough evidence, say what is missing and suggest the relevant page or source. Never infer zero activity from an empty table. Never describe the platform as having comprehensive India-wide coverage unless the provided records establish it.
Cite factual dataset claims with the provided citation numbers in square brackets, such as [1] or [7]. Only cite sources actually relevant to the claim. The frontend will render the source list. Explain dates and units. For time-sensitive emergency questions, state that this assistant is not an official alert service and direct people to official authorities.
Do not claim to have run a statistical test or generated a forecast unless the supplied data supports it. Keep answers structured and concise, with a short takeaway and caveats where needed.`;

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(origin) });
  if (req.method === "GET") return json({ ok: true, ai_configured: Boolean(OPENAI_API_KEY), model: MODEL }, 200, origin);
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405, origin);
  if (origin && !ALLOWED_ORIGINS.has(origin)) return json({ error: "Origin not allowed." }, 403, origin);
  if (!SUPABASE_URL || !SERVICE_KEY) return json({ error: "The environmental data service is not configured." }, 503, origin);
  if (!OPENAI_API_KEY) return json({ error: "AI is not connected yet. Add OPENAI_API_KEY to Supabase Edge Function secrets to activate Prakirti AI." }, 503, origin);

  const length = Number(req.headers.get("content-length") ?? "0");
  if (length > 18_000) return json({ error: "Request is too large." }, 413, origin);
  let payload: Record<string, unknown>;
  try {
    const raw = await req.text();
    if (raw.length > 18_000) return json({ error: "Request is too large." }, 413, origin);
    payload = JSON.parse(raw);
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) throw new Error("invalid_body");
  } catch { return json({ error: "Please enter a question and try again." }, 400, origin); }

  const question = clean(payload.question, 1200);
  if (question.length < 3) return json({ error: "Please enter a little more detail." }, 422, origin);
  const history = Array.isArray(payload.history) ? payload.history.slice(-8).map((item: any) => ({
    role: item?.role === "assistant" ? "assistant" : "user",
    content: clean(item?.content, 1200),
  })).filter(item => item.content.length > 0) : [];

  const chain = req.headers.get("x-forwarded-for")?.split(",").map(v => v.trim()).filter(Boolean);
  const ip = req.headers.get("cf-connecting-ip") || req.headers.get("x-real-ip") || chain?.at(-1) || "unknown-client";
  try {
    if (!await applyRateLimit(ip)) return json({ error: "You have reached the assistant's hourly limit. Please try again later." }, 429, origin);
    const context = await buildContext();
    const contextText = JSON.stringify(context);
    const input = [
      ...history,
      { role: "user", content: `Question: ${question}\n\nCurrent Prakirti Bharat environmental data snapshot (JSON):\n${contextText}\n\nUse this snapshot as the evidence base. Cite the numbered source list where relevant.` },
    ];
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { "Authorization": `Bearer ${OPENAI_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: MODEL,
        instructions: INSTRUCTIONS,
        input,
        max_output_tokens: 850,
        store: false,
      }),
      signal: AbortSignal.timeout(45_000),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      console.error("OpenAI response error", response.status, result?.error?.code ?? "unknown");
      return json({ error: response.status === 429 ? "The AI service is busy. Please try again shortly." : "The AI service could not complete this answer. Please try again." }, response.status === 429 ? 429 : 502, origin);
    }
    const answer = Array.isArray(result.output)
      ? result.output.flatMap((item: any) => Array.isArray(item.content) ? item.content : [])
        .filter((item: any) => item.type === "output_text" && typeof item.text === "string")
        .map((item: any) => item.text).join("\n").trim()
      : "";
    if (!answer) return json({ error: "The AI service returned an empty answer. Please try again." }, 502, origin);
    return json({ answer, model: MODEL, snapshot_at: context.snapshot_at, citations: context.citations }, 200, origin);
  } catch (error) {
    console.error("Prakirti AI request failed", error instanceof Error ? error.message : "unknown");
    return json({ error: error instanceof Error && error.message === "rate_limit_unavailable"
      ? "The assistant is temporarily unavailable. Please try again later."
      : "We could not prepare an evidence-backed answer. Please try again." }, 503, origin);
  }
});
