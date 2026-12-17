import type { ConnectorResult, DataSourceConnector } from "./types.ts";

type OpenAQRow = Record<string, unknown>;
type OpenAQRecord = { table: "openaq_locations" | "openaq_sensors" | "openaq_measurements"; row: OpenAQRow };

const SOURCE_ID = "openaq";
const API_BASE = "https://api.openaq.org/v3";
const LOCATION_BATCH_SIZE = 40;
const LOCATION_BATCH_INTERVAL_MS = 1100;

function retryDelay(response: Response | undefined, attempt: number): number {
  const retryAfter = response?.headers.get("retry-after");
  if (retryAfter) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds)) return Math.min(20000, Math.max(250, seconds * 1000));
    const date = Date.parse(retryAfter);
    if (Number.isFinite(date)) return Math.min(20000, Math.max(250, date - Date.now()));
  }
  return Math.min(12000, 750 * (2 ** attempt)) + Math.floor(Math.random() * 300);
}

async function fetchWithRetry(url: string, headers: Record<string, string>): Promise<Response> {
  const retryable = new Set([408, 425, 500, 502, 503, 504]);
  let lastError: unknown;
  for (let attempt = 0; attempt < 4; attempt++) {
    let response: Response | undefined;
    try {
      response = await fetch(url, { headers, signal: AbortSignal.timeout(15000) });
      if (response.ok || !retryable.has(response.status) || attempt === 3) return response;
    } catch (error) {
      lastError = error;
      if (attempt === 3) throw new Error("Network/timeout after 4 attempts: " + String(error).slice(0, 240));
    }
    await new Promise(resolve => setTimeout(resolve, retryDelay(response, attempt)));
  }
  throw new Error("OpenAQ request exhausted retries: " + String(lastError ?? "unknown error"));
}

async function fetchRecords(apiKey: string): Promise<ConnectorResult<OpenAQRecord>> {
  const headers = { "X-API-Key": apiKey, "Accept": "application/json" };
  const locationsRes = await fetch(API_BASE + "/locations?iso=IN&limit=100&page=1&order_by=id&sort_order=desc", {
    headers, signal: AbortSignal.timeout(20000)
  });
  if (!locationsRes.ok) throw new Error("OpenAQ locations failed (" + locationsRes.status + "): " + (await locationsRes.text()).slice(0, 300));
  const locationsPayload = await locationsRes.json();
  const locations = (locationsPayload.results ?? []).filter((l: any) => Number.isInteger(l.id));
  if (!locations.length) throw new Error("OpenAQ returned zero India locations; refusing to mark source successful.");

  const records: OpenAQRecord[] = [];
  const locationRows = locations.map((l: any) => ({
    external_id: l.id, name: l.name ?? ("OpenAQ location " + l.id), locality: l.locality ?? null,
    country_code: l.country?.code ?? "IN", timezone: l.timezone ?? null,
    provider_name: l.provider?.name ?? null, owner_name: l.owner?.name ?? null,
    latitude: l.coordinates?.latitude ?? null, longitude: l.coordinates?.longitude ?? null,
    is_mobile: Boolean(l.isMobile), is_monitor: l.isMonitor !== false,
    first_seen_at: l.datetimeFirst?.utc ?? null, last_seen_at: l.datetimeLast?.utc ?? null,
    source_url: "https://explore.openaq.org/locations/" + l.id, raw_data: l,
    synced_at: new Date().toISOString(), updated_at: new Date().toISOString()
  }));
  records.push(...locationRows.map(row => ({ table: "openaq_locations" as const, row })));

  const sensorRows: OpenAQRow[] = [];
  for (const l of locations) {
    for (const s of (l.sensors ?? [])) {
      if (!Number.isInteger(s.id) || !Number.isInteger(l.id)) continue;
      sensorRows.push({
        external_id: s.id, location_external_id: l.id, name: s.name ?? null,
        parameter_name: s.parameter?.name ?? "unknown",
        parameter_display_name: s.parameter?.displayName ?? null,
        parameter_units: s.parameter?.units ?? null,
        parameter_description: s.parameter?.description ?? null,
        manufacturer_name: s.manufacturer?.name ?? null,
        model_name: s.instrument?.name ?? null, is_mobile: Boolean(l.isMobile),
        raw_data: s, synced_at: new Date().toISOString(), updated_at: new Date().toISOString()
      });
    }
  }
  records.push(...sensorRows.map(row => ({ table: "openaq_sensors" as const, row })));

  const cycle = Math.floor(Date.now() / (3 * 60 * 60 * 1000));
  const batchCount = Math.max(1, Math.ceil(locations.length / LOCATION_BATCH_SIZE));
  const batchIndex = cycle % batchCount;
  const batchStart = batchIndex * LOCATION_BATCH_SIZE;
  const batchLocations = locations.slice(batchStart, batchStart + LOCATION_BATCH_SIZE);
  const measurementRows: OpenAQRow[] = [];
  const failedLocations: { location_id: number; error: string }[] = [];
  let rateLimited = false;
  let processedCount = 0;

  for (let index = 0; index < batchLocations.length; index++) {
    const location: any = batchLocations[index];
    if (index > 0) await new Promise(resolve => setTimeout(resolve, LOCATION_BATCH_INTERVAL_MS));
    const endpoint = API_BASE + "/locations/" + location.id + "/latest";
    try {
      const response = await fetchWithRetry(endpoint, headers);
      if (response.status === 429) {
        const body = (await response.text()).slice(0, 350);
        failedLocations.push({ location_id: location.id, error: "HTTP 429 rate limit: " + body });
        rateLimited = true;
        break;
      }
      if (!response.ok) {
        const body = (await response.text()).slice(0, 350);
        throw new Error("HTTP " + response.status + (body ? ": " + body : ""));
      }
      const payload = await response.json();
      const sensorMap = new Map<number, any>((location.sensors ?? []).map((s: any) => [s.id, s]));
      const rows = (payload.results ?? []).flatMap((measurement: any) => {
        const sensorId = Number(measurement.sensorsId);
        const sensor = sensorMap.get(sensorId);
        const observed = measurement.datetime?.utc;
        const value = Number(measurement.value);
        if (!Number.isInteger(sensorId) || !observed || !Number.isFinite(value) || !Number.isFinite(Date.parse(observed))) return [];
        const lat = measurement.coordinates?.latitude ?? location.coordinates?.latitude ?? null;
        const lon = measurement.coordinates?.longitude ?? location.coordinates?.longitude ?? null;
        return [{
          sensor_external_id: sensorId, location_external_id: location.id,
          parameter_name: sensor?.parameter?.name ?? "unknown",
          parameter_units: sensor?.parameter?.units ?? null, value,
          observed_at: new Date(observed).toISOString(), latitude: lat, longitude: lon,
          source_url: "https://explore.openaq.org/locations/" + location.id, raw_data: measurement
        }];
      });
      measurementRows.push(...rows);
      processedCount++;
    } catch (error) {
      failedLocations.push({ location_id: location.id, error: String(error).slice(0, 500) });
      processedCount++;
    }
  }

  records.push(...measurementRows.map(row => ({ table: "openaq_measurements" as const, row })));
  const deferredLocations = rateLimited ? batchLocations.slice(processedCount + 1).map((l: any) => l.id) : [];
  const failures = failedLocations.length;
  const status = failures === 0 && processedCount === batchLocations.length ? "success"
    : failures >= batchLocations.length ? "failed" : "partial";
  const error = failures ? failures + " of " + batchLocations.length + " selected location latest requests failed" + (rateLimited ? "; batch halted on 429" : "") : null;
  return {
    records,
    metadata: {
      total_location_count: locations.length, batch_location_count: batchLocations.length,
      batch_index: batchIndex, batch_count: batchCount,
      location_range: { start: batchStart, end: batchStart + batchLocations.length - 1 },
      processed_location_count: processedCount, sensor_count: sensorRows.length,
      measurement_count: measurementRows.length, failed_location_count: failures,
      failed_locations: failedLocations, rate_limited: rateLimited,
      deferred_location_ids: deferredLocations, refresh_rotation_hours: batchCount * 3,
      request_pacing_ms: LOCATION_BATCH_INTERVAL_MS,
      retry_policy: { max_attempts: 4, retryable_http_statuses: [408, 425, 500, 502, 503, 504], "429_behavior": "halt batch; resume on next scheduled run" },
      sync_status: status, sync_error: error
    }
  };
}

export function createOpenAQConnector(apiKey: string): DataSourceConnector<OpenAQRecord> {
  return { sourceId: SOURCE_ID, fetch: () => fetchRecords(apiKey) };
}
