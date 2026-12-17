import type { ConnectorResult, DataSourceConnector } from "./types.ts";

export type NasaFirmsDetectionRecord = {
  source_id: string;
  external_id: string;
  latitude: number;
  longitude: number;
  detected_at: string;
  confidence: string | null;
  brightness: number | null;
  satellite: string | null;
  instrument: string | null;
  frp: number | null;
  country_code: string;
  raw_data: Record<string, string>;
};

const SOURCE_ID = "nasa_firms";
const API_BASE = "https://firms.modaps.eosdis.nasa.gov/api/area/csv";
const AREA = { west: 68, south: 6, east: 98, north: 36 };
const REQUIRED_HEADERS = ["latitude", "longitude", "acq_date", "acq_time", "satellite"];

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const character = text[i];
    if (quoted) {
      if (character === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (character === '"') quoted = false;
      else cell += character;
    } else if (character === '"') quoted = true;
    else if (character === ",") { row.push(cell); cell = ""; }
    else if (character === "\n") {
      row.push(cell.replace(/\r$/, ""));
      if (row.some(value => value.trim())) rows.push(row);
      row = [];
      cell = "";
    } else cell += character;
  }
  row.push(cell.replace(/\r$/, ""));
  if (row.some(value => value.trim())) rows.push(row);
  return rows;
}

function numericOrNull(value: string | undefined): number | null {
  if (value == null || value.trim() === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function fetchTime(date: string, time: string): string | null {
  const digits = String(time ?? "0000").trim().padStart(4, "0");
  if (!/^\d{4}$/.test(digits)) return null;
  const timestamp = date + "T" + digits.slice(0, 2) + ":" + digits.slice(2, 4) + ":00Z";
  return Number.isNaN(Date.parse(timestamp)) ? null : new Date(timestamp).toISOString();
}

export function createNasaFirmsConnector(apiKey: string): DataSourceConnector<NasaFirmsDetectionRecord> {
  if (!apiKey.trim()) throw new Error("NASA FIRMS API key is required.");

  return {
    sourceId: SOURCE_ID,
    fetch: async (): Promise<ConnectorResult<NasaFirmsDetectionRecord>> => {
      const url = `${API_BASE}/${encodeURIComponent(apiKey)}/VIIRS_SNPP_NRT/${AREA.west},${AREA.south},${AREA.east},${AREA.north}/1`;
      const response = await fetch(url, {
        headers: { Accept: "text/csv,*/*" },
        signal: AbortSignal.timeout(30000)
      });
      if (!response.ok) throw new Error("NASA FIRMS request failed: HTTP " + response.status);

      const csvText = (await response.text()).replace(/^\uFEFF/, "");
      if (!csvText.trim()) throw new Error("NASA FIRMS returned an empty response without a CSV header.");
      const parsed = parseCsvRows(csvText);
      if (!parsed.length) throw new Error("NASA FIRMS returned no CSV header.");
      const headers = parsed[0].map(header => header.trim());
      const missingHeaders = REQUIRED_HEADERS.filter(header => !headers.includes(header));
      if (missingHeaders.length) {
        throw new Error("NASA FIRMS response is missing required CSV columns: " + missingHeaders.join(", ") + ". Response begins: " + csvText.slice(0, 220));
      }

      const rows = parsed.slice(1);
      const records: NasaFirmsDetectionRecord[] = [];
      for (const cells of rows) {
        const raw: Record<string, string> = {};
        headers.forEach((header, index) => raw[header] = String(cells[index] ?? "").trim());
        const latitude = numericOrNull(raw.latitude);
        const longitude = numericOrNull(raw.longitude);
        const detectedAt = fetchTime(raw.acq_date ?? "", raw.acq_time ?? "0000");
        if (
          latitude === null || longitude === null ||
          latitude < -90 || latitude > 90 ||
          longitude < -180 || longitude > 180 ||
          !detectedAt
        ) continue;

        records.push({
          source_id: SOURCE_ID,
          external_id: [raw.latitude, raw.longitude, raw.acq_date, raw.acq_time, raw.satellite].join("_"),
          latitude,
          longitude,
          detected_at: detectedAt,
          confidence: raw.confidence || null,
          brightness: numericOrNull(raw.bright_ti4),
          satellite: raw.satellite || null,
          instrument: raw.instrument || null,
          frp: numericOrNull(raw.frp),
          country_code: "IN",
          raw_data: raw
        });
      }

      return {
        records,
        metadata: {
          provider: "NASA FIRMS",
          sensor: "VIIRS_SNPP_NRT",
          area: AREA,
          day_range: 1,
          csv_row_count: rows.length,
          valid_detection_count: records.length,
          empty_result: records.length === 0,
          validated_csv_headers: headers
        }
      };
    }
  };
}
