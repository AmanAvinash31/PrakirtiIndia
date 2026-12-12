# Prakirti Bharat V9 — Environmental Intelligence upgrade

## New capabilities
- Interactive Leaflet map centred on India with independent toggles for Open-Meteo city air-quality model markers, OpenAQ monitoring locations, NASA FIRMS satellite fire detections, and GBIF biodiversity occurrence records.
- OpenAQ API v3 and NASA FIRMS API are accessed through the Supabase Edge Function `environmental-data`; credentials are not exposed in browser code.
- GBIF occurrence sample loads only when the user enables its layer to reduce unnecessary requests.
- Existing verified projects and impact metrics remain a separate evidence register; this release does not plot project records without verified coordinates.

## Required setup for all map feeds
1. Deploy the new Edge Function: `supabase functions deploy environmental-data`.
2. Create a free OpenAQ account and API key. Add the key as a Supabase Edge Function secret named `OPENAQ_API_KEY`.
3. Request a free NASA FIRMS MAP_KEY at https://firms.modaps.eosdis.nasa.gov/api/map_key and add it as `NASA_FIRMS_MAP_KEY`.
4. Set secrets using the Supabase dashboard or CLI (`supabase secrets set OPENAQ_API_KEY=... NASA_FIRMS_MAP_KEY=...`).
5. Ensure the Supabase project's function JWT verification remains enabled. The frontend invokes the function using the configured anon key; do not disable auth verification to make the map work.
6. Rebuild/deploy the static website after updating the files.

## Layer semantics
- Air model: Open-Meteo point estimates for 14 Indian city coordinates; modelled, not station measurements.
- OpenAQ: station locations in the India bounding box. This map layer currently displays station metadata/available sensor parameters; it does not claim each station is reporting a fresh value.
- FIRMS: VIIRS Suomi-NPP near-real-time satellite fire detections over India for the latest two-day window. Hotspots require interpretation and are not fire perimeter polygons or field confirmation.
- GBIF: up to 100 georeferenced occurrence records returned by GBIF for India. This is a small discovery sample, not a census or abundance measure.

## Free tier and rate limits
OpenAQ requires a free API key and documents 60 requests/minute and 2,000/hour for general use. NASA FIRMS requires a free MAP_KEY and documents 5,000 transactions per 10-minute window. Keep requests user-triggered or cached; do not poll continuously. GBIF is queried only when enabled. Check current provider terms before scaling.

## Production follow-up
- Add a scheduled cache table with provider, query geometry, source timestamp, fetched timestamp, units, license/attribution and freshness.
- Add server-side throttling and stale-cache fallback; the Edge Function currently proxies on demand and relies on provider limits.
- Add verified project coordinates only after a location verification workflow; do not infer coordinates from city names.
- For true state choropleths, ingest a boundary dataset with explicit license/attribution and join only to state-level data with adequate coverage.
- Complete live testing with real OpenAQ and FIRMS secrets, browser/mobile QA, and a check of map tile usage policy before public launch.
