/**
 * USGS earthquake feed connector.
 *
 * This module owns provider-specific HTTP retrieval and record normalisation.
 * The parent ingestion runner remains responsible for scheduling, logging,
 * persistence and retries at the source-run level.
 */
export type UsgsEarthquakeRecord = {
  source_id: string;
  external_id: string;
  title: string;
  category: string;
  description: string;
  event_status: string;
  event_date: string;
  latitude: number;
  longitude: number;
  source_url: string | null;
  raw_data: unknown;
  updated_at: string;
};

export type UsgsConnectorResult = {
  records: UsgsEarthquakeRecord[];
  metadata: {
    feed_url: string;
    feed_feature_count: number;
    india_region_record_count: number;
    filtered_out_count: number;
    latest_event_at: string | null;
    empty_result: boolean;
    geographic_filter: { south: number; north: number; west: number; east: number };
  };
};

const SOURCE_ID = "usgs_earthquakes";
const FEED_URL = "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_week.geojson";
const INDIA_BOUNDS = { south: 6, north: 38, west: 68, east: 98 };

export async function fetchUsgsEarthquakeRecords(): Promise<UsgsConnectorResult> {
  const response = await fetch(FEED_URL, {
    headers: { Accept: "application/geo+json" },
    signal: AbortSignal.timeout(20000)
  });
  if (!response.ok) {
    throw new Error("USGS earthquake feed failed: HTTP " + response.status);
  }

  const payload = await response.json();
  if (!payload || !Array.isArray(payload.features)) {
    throw new Error("USGS earthquake feed returned an unexpected GeoJSON structure.");
  }

  const fetchedAt = new Date().toISOString();
  const records: UsgsEarthquakeRecord[] = payload.features.flatMap((feature: any) => {
    const properties = feature?.properties ?? {};
    const coordinates = feature?.geometry?.coordinates;
    if (!Array.isArray(coordinates) || coordinates.length < 2 || !feature?.id) return [];

    const longitude = Number(coordinates[0]);
    const latitude = Number(coordinates[1]);
    const depthKm = Number(coordinates[2]);
    const eventTime = Number(properties.time);

    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < INDIA_BOUNDS.south ||
      latitude > INDIA_BOUNDS.north ||
      longitude < INDIA_BOUNDS.west ||
      longitude > INDIA_BOUNDS.east ||
      !Number.isFinite(eventTime)
    ) return [];

    return [{
      source_id: SOURCE_ID,
      external_id: String(feature.id),
      title: String(properties.title ?? "Earthquake"),
      category: "Earthquake",
      description: [
        properties.place,
        properties.mag != null ? "Magnitude " + properties.mag : null,
        Number.isFinite(depthKm) ? "Depth " + depthKm + " km" : null
      ].filter(Boolean).join(" · "),
      event_status: String(properties.status ?? "reported"),
      event_date: new Date(eventTime).toISOString(),
      latitude,
      longitude,
      source_url: properties.url ?? null,
      raw_data: feature,
      updated_at: fetchedAt
    }];
  });

  const latestEventAt = records
    .map(record => record.event_date)
    .sort()
    .at(-1) ?? null;

  return {
    records,
    metadata: {
      feed_url: FEED_URL,
      feed_feature_count: payload.features.length,
      india_region_record_count: records.length,
      filtered_out_count: payload.features.length - records.length,
      latest_event_at: latestEventAt,
      empty_result: records.length === 0,
      geographic_filter: INDIA_BOUNDS
    }
  };
}
