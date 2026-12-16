import type { Database } from "./database.types";
import { supabase } from "./supabase";

type Tables = Database["public"]["Tables"];
type Views = Database["public"]["Views"];

export type EnvironmentalTable =
  | "air_quality_readings"
  | "weather_readings"
  | "natural_events"
  | "biodiversity_observations"
  | "fire_detections"
  | "water_quality_observations"
  | "forest_cover_assessments";

export type EnvironmentalRow<T extends EnvironmentalTable> = Tables[T]["Row"];

export type OpenAQLatestRow = Views["public_openaq_latest_measurements"]["Row"];

export async function fetchOpenAQLatest(
  limit = 250,
  signal?: AbortSignal,
): Promise<OpenAQLatestRow[]> {
  const { data, error } = await supabase
    .from("public_openaq_latest_measurements")
    .select("*")
    .order("observed_at", { ascending: false })
    .limit(limit)
    .abortSignal(signal ?? new AbortController().signal);
  if (error) throw error;
  return (data ?? []) as OpenAQLatestRow[];
}

export type PublicDirectoryTable = "public_projects" | "public_resources" | "public_events";
type DirectoryRow = Views[PublicDirectoryTable]["Row"];

/** Read a bounded, newest-first window from one of the public environmental datasets. */
export async function fetchEnvironmentalRows<T extends EnvironmentalTable>(
  table: T,
  orderColumn: string,
  limit = 200,
  signal?: AbortSignal,
): Promise<EnvironmentalRow<T>[]> {
  const { data, error } = await supabase
    .from(table)
    .select("*")
    .order(orderColumn, { ascending: false })
    .limit(limit)
    .abortSignal(signal ?? new AbortController().signal);

  if (error) throw error;
  return (data ?? []) as unknown as EnvironmentalRow<T>[];
}

async function readDirectory<T extends PublicDirectoryTable>(
  table: T,
  limit: number,
  signal?: AbortSignal,
): Promise<Views[T]["Row"][]> {
  const { data, error } = await supabase
    .from(table)
    .select("*")
    .limit(limit)
    .abortSignal(signal ?? new AbortController().signal);

  if (error) throw error;
  return (data ?? []) as unknown as Views[T]["Row"][];
}

/** Public-facing views keep draft/admin-only content out of the website query path. */
export async function fetchPublicDirectory(
  table: PublicDirectoryTable,
  limit = 100,
  signal?: AbortSignal,
): Promise<DirectoryRow[]> {
  switch (table) {
    case "public_projects": return readDirectory(table, limit, signal);
    case "public_resources": return readDirectory(table, limit, signal);
    case "public_events": return readDirectory(table, limit, signal);
  }
}
