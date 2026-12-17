import type { ConnectorResult, DataSourceConnector } from "./types.ts";

export type GbifOccurrenceRecord = {
  source_id: string;
  external_id: string;
  scientific_name: string | null;
  common_name: string | null;
  kingdom: string | null;
  taxon_rank: string | null;
  observed_at: string | null;
  latitude: number;
  longitude: number;
  locality: string | null;
  basis_of_record: string | null;
  source_url: string | null;
  raw_data: unknown;
};

const SOURCE_ID = "gbif";
const API_BASE = "https://api.gbif.org/v1/occurrence/search";
const PAGE_LIMIT = 300;
const MAX_PAGES = 3;
const QUERY_WINDOW_DAYS = 14;

async function fetchRecords(): Promise<ConnectorResult<GbifOccurrenceRecord>> {
  const today = new Date().toISOString().slice(0, 10);
  const since = new Date(Date.now() - (QUERY_WINDOW_DAYS - 1) * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const allResults: any[] = [];
  let apiTotalCount = 0;
  let pagesRequested = 0;

  for (let page = 0; page < MAX_PAGES; page++) {
    const params = new URLSearchParams({
      country: "IN",
      hasCoordinate: "true",
      eventDate: since + "," + today,
      limit: String(PAGE_LIMIT),
      offset: String(page * PAGE_LIMIT)
    });
    const response = await fetch(API_BASE + "?" + params.toString(), {
      headers: { Accept: "application/json", "User-Agent": "PrakirtiBharat/1.0" },
      signal: AbortSignal.timeout(20000)
    });
    if (!response.ok) throw new Error("GBIF API failed: HTTP " + response.status + " on page " + (page + 1));

    const payload = await response.json();
    if (!payload || !Array.isArray(payload.results)) {
      throw new Error("GBIF returned an unexpected occurrence-search response.");
    }
    pagesRequested++;
    apiTotalCount = Number(payload.count ?? 0);
    allResults.push(...payload.results);
    if (allResults.length >= apiTotalCount || payload.results.length < PAGE_LIMIT) break;
  }

  const records: GbifOccurrenceRecord[] = allResults
    .filter((occurrence: any) =>
      occurrence?.key != null &&
      Number.isFinite(occurrence.decimalLatitude) &&
      Number.isFinite(occurrence.decimalLongitude)
    )
    .map((occurrence: any) => {
      const parsedDate = occurrence.eventDate ? new Date(occurrence.eventDate) : null;
      const observedAt = parsedDate && !Number.isNaN(parsedDate.getTime()) ? parsedDate.toISOString() : null;
      return {
        source_id: SOURCE_ID,
        external_id: String(occurrence.key),
        scientific_name: occurrence.scientificName ?? null,
        common_name: occurrence.vernacularName ?? null,
        kingdom: occurrence.kingdom ?? null,
        taxon_rank: occurrence.taxonRank ?? null,
        observed_at: observedAt,
        latitude: occurrence.decimalLatitude,
        longitude: occurrence.decimalLongitude,
        locality: occurrence.locality ?? null,
        basis_of_record: occurrence.basisOfRecord ?? null,
        source_url: "https://www.gbif.org/occurrence/" + occurrence.key,
        raw_data: occurrence
      };
    });

  const latestObservationAt = records
    .map(record => record.observed_at)
    .filter((date): date is string => Boolean(date))
    .sort()
    .at(-1) ?? null;

  return {
    records,
    metadata: {
      query_window_days: QUERY_WINDOW_DAYS,
      event_date_from: since,
      event_date_to: today,
      api_total_count: apiTotalCount,
      returned_count: allResults.length,
      coordinate_valid_count: records.length,
      latest_observation_at: latestObservationAt,
      empty_result: records.length === 0,
      truncated: apiTotalCount > allResults.length,
      pages_requested: pagesRequested,
      page_limit: PAGE_LIMIT,
      max_pages: MAX_PAGES
    }
  };
}

export const gbifConnector: DataSourceConnector<GbifOccurrenceRecord> = {
  sourceId: SOURCE_ID,
  fetch: fetchRecords
};
