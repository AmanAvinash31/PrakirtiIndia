import type { DataSourceConnector, ConnectorResult } from "./types.ts";

export type NasaEonetRecord = {
  source_id: string;
  external_id: string;
  title: string;
  category: string | null;
  description: string | null;
  event_status: string;
  event_date: string | null;
  longitude: number | null;
  latitude: number | null;
  source_url: string | null;
  raw_data: unknown;
  updated_at: string;
};

const SOURCE_ID = "nasa_eonet";
const FEED_URL = "https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=200";

async function fetchRecords(): Promise<ConnectorResult<NasaEonetRecord>> {
  const response = await fetch(FEED_URL, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(20000)
  });
  if (!response.ok) throw new Error("NASA EONET request failed: HTTP " + response.status);

  const payload = await response.json();
  if (!payload || !Array.isArray(payload.events)) {
    throw new Error("NASA EONET returned an unexpected response structure.");
  }

  const fetchedAt = new Date().toISOString();
  const records: NasaEonetRecord[] = payload.events.filter((event: any) => event?.id != null).map((event: any) => {
    const point = (event.geometry ?? []).filter((item: any) => item.type === "Point").slice(-1)[0];
    const coordinates = point?.coordinates;
    const longitude = Array.isArray(coordinates) && coordinates[0] != null && Number.isFinite(Number(coordinates[0])) ? Number(coordinates[0]) : null;
    const latitude = Array.isArray(coordinates) && coordinates[1] != null && Number.isFinite(Number(coordinates[1])) ? Number(coordinates[1]) : null;
    const eventDate = point?.date && !Number.isNaN(Date.parse(point.date)) ? new Date(point.date).toISOString() : null;

    return {
      source_id: SOURCE_ID,
      external_id: String(event.id),
      title: String(event.title ?? "Environmental event"),
      category: event.categories?.[0]?.title ?? null,
      description: event.description ?? null,
      event_status: event.closed ? "closed" : "open",
      event_date: eventDate,
      longitude,
      latitude,
      source_url: event.sources?.[0]?.url ?? null,
      raw_data: event,
      updated_at: fetchedAt
    };
  }).filter((event: NasaEonetRecord) => Boolean(event.external_id));

  const latestEventAt = records.map(event => event.event_date).filter((date): date is string => Boolean(date)).sort().at(-1) ?? null;
  const geolocatedCount = records.filter(event => event.latitude !== null && event.longitude !== null).length;

  return {
    records,
    metadata: {
      feed_url: FEED_URL,
      provider_event_count: payload.events.length,
      normalised_event_count: records.length,
      geolocated_event_count: geolocatedCount,
      events_without_point_geometry: records.length - geolocatedCount,
      latest_event_at: latestEventAt,
      empty_result: records.length === 0
    }
  };
}

export const nasaEonetConnector: DataSourceConnector<NasaEonetRecord> = {
  sourceId: SOURCE_ID,
  fetch: fetchRecords
};
