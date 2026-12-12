import { CORS, json, originAllowed } from "../_shared/util.ts";

const OPENAQ_URL = "https://api.openaq.org/v3/locations?bbox=68,6,98,38&limit=100&page=1";
const FIRMS_URL = "https://firms.modaps.eosdis.nasa.gov/api/country/csv";

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let value = "", quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (quoted && line[i + 1] === '"') { value += '"'; i++; }
      else quoted = !quoted;
    } else if (ch === "," && !quoted) { out.push(value); value = ""; }
    else value += ch;
  }
  out.push(value);
  return out;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (!originAllowed(req)) return json({ error: "origin_not_allowed" }, 403);
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  try {
    const body = await req.json().catch(() => ({}));
    const action = String(body.action || "");
    if (action === "openaq") {
      const key = Deno.env.get("OPENAQ_API_KEY");
      if (!key) return json({ error: "OpenAQ feed not configured. Add OPENAQ_API_KEY to Supabase function secrets." }, 503);
      const response = await fetch(OPENAQ_URL, { headers: { "X-API-Key": key, "Accept": "application/json" } });
      if (!response.ok) return json({ error: `OpenAQ returned ${response.status}` }, response.status === 429 ? 429 : 502);
      const data = await response.json();
      return new Response(JSON.stringify({ results: Array.isArray(data.results) ? data.results : [], meta: data.meta || {}, source: "OpenAQ API v3" }), {
        status: 200, headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "public, max-age=900" }
      });
    }
    if (action === "firms") {
      const key = Deno.env.get("NASA_FIRMS_MAP_KEY");
      if (!key) return json({ error: "NASA FIRMS feed not configured. Add NASA_FIRMS_MAP_KEY to Supabase function secrets." }, 503);
      const url = `${FIRMS_URL}/${encodeURIComponent(key)}/VIIRS_SNPP_NRT/IND/2`;
      const response = await fetch(url, { headers: { "Accept": "text/csv" } });
      if (!response.ok) return json({ error: `NASA FIRMS returned ${response.status}` }, response.status === 429 ? 429 : 502);
      const csv = await response.text();
      const lines = csv.trim().split(/\r?\n/);
      const headers = (lines.shift() || "").split(",");
      const detections = lines.slice(0, 1500).map((line) => {
        const values = parseCsvLine(line);
        const record: Record<string, string> = {};
        headers.forEach((header, i) => record[header] = values[i] || "");
        return {
          latitude: Number(record.latitude), longitude: Number(record.longitude),
          acq_date: record.acq_date, acq_time: record.acq_time,
          satellite: record.satellite, confidence: record.confidence,
          frp: record.frp, daynight: record.daynight
        };
      }).filter((r) => Number.isFinite(r.latitude) && Number.isFinite(r.longitude));
      return new Response(JSON.stringify({ detections, source: "NASA FIRMS VIIRS Suomi-NPP NRT", count: detections.length }), {
        status: 200, headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "public, max-age=900" }
      });
    }
    return json({ error: "unsupported_action" }, 400);
  } catch (error) {
    console.error("environmental-data error", error);
    return json({ error: "environmental_feed_failed" }, 500);
  }
});
