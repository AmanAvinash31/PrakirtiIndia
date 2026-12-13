# API activation and ingestion plan

**Project:** Prakirti Bharat  
**Database:** Supabase project `vwzjbzfqpgzydbgiztmh`  
**Last reviewed:** 14 December 2026

## What is already integrated

| Provider | Purpose | Authentication | Current implementation | Next action |
|---|---|---|---|---|
| Open-Meteo | Modelled air-quality estimates and weather snapshots | No key for current public endpoints | `environmental-sync` → `air_quality_readings`, `weather_readings` | Keep as a modelled-data baseline; do not label it CPCB station data |
| NASA EONET | Natural-event catalogue | No key for public API | `environmental-sync` → `natural_events` | Keep source URL, event geometry and update time |
| GBIF | Biodiversity occurrence records | No key for occurrence search | `environmental-sync` → `biodiversity_observations` | Keep occurrence-level attribution and source links; cite GBIF datasets/DOIs where applicable |
| USGS Earthquake Hazards Program | Recent earthquakes in the India-region bounding box | No key for GeoJSON summary feed | Added to `environmental-sync` → `natural_events` | Verify the first scheduled ingestion and retain nearby border-region events as such |
| OpenAQ v3 | Ground-monitor air-quality measurements and station/sensor metadata | Free API key | Existing sync writes `openaq_locations`, `openaq_sensors`, `openaq_measurements`; public latest view is now surfaced in Insights | Obtain and configure `OPENAQ_API_KEY`; validate units, provider metadata and timestamp freshness |
| NASA FIRMS | Satellite active-fire detections | Free MAP_KEY | Existing sync writes `fire_detections` | Obtain and configure `NASA_FIRMS_MAP_KEY`; validate first ingest and confidence/satellite metadata |

The scheduler remains on its existing three-hour cadence. Per-source frequency metadata cannot make a source run more often than the global scheduler. Keep the first production cadence conservative and adjust only after reviewing provider quotas and ingestion logs.

## Required key setup

The code is already prepared for both protected feeds, but this repository integration cannot manufacture personal provider credentials. Obtain the keys from the providers, then add them to **Supabase → Project Settings → Edge Functions → Secrets** (or the equivalent current dashboard secret manager):

- `OPENAQ_API_KEY` — sign up at https://explore.openaq.org/register
- `NASA_FIRMS_MAP_KEY` — request a free key at https://firms.modaps.eosdis.nasa.gov/api/map_key

Do not put either key in React, Vite environment variables prefixed with `VITE_`, SQL seed data, GitHub commits, screenshots or public logs.

OpenAQ's published free rate limit is 60 requests/minute and 2,000/hour. The current sync requests a bounded India locations page and fetches latest measurements with bounded concurrency; inspect actual request volume and 429 responses before increasing coverage. NASA FIRMS publishes a 5,000 transaction / 10-minute MAP_KEY limit; the current ingestion asks for a one-day India bounding-box CSV. Attribution and provider terms still apply.

## New keyless feed added in this release

USGS GeoJSON summary feed:
- Endpoint: https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_week.geojson
- No API key for the public GeoJSON feed.
- The ingestion filters to an India-region bounding box (68–98°E, 6–38°N), which is a geographic approximation and can include nearby border areas. The first production verification run completed successfully and inserted 6 events into `natural_events` (sync log id 31, 13 December 2026 UTC).
- Records are stored in `natural_events` with source id `usgs_earthquakes`, stable USGS event id, event time, magnitude/place/depth context, coordinates and source URL.
- This feed should be shown as earthquake events, not as an all-hazards warning service.

## Candidate APIs — staged, not silently activated

| API / dataset | Use | Access / cost note | Recommendation |
|---|---|---|---|
| India Meteorological Department (IMD) | Official city forecasts, district nowcasts, rainfall, warnings, cyclone and lightning products | IMD publishes a public API index. An official RTI response states APIs are currently free for non-commercial use; confirm the current terms, authentication and reuse permissions with IMD before relying on it | Highest-priority official India weather source |
| data.gov.in | Government datasets including environment, water, energy and public statistics | Dataset/API-specific registration, keys and licensing may apply | Use only datasets with clear provenance, update cadence and reusable terms |
| NASA GIBS | Satellite imagery tiles for land, vegetation, smoke and other Earth-observation layers | Public imagery services; check layer-specific access and attribution requirements | Add as map imagery layers, not as raw point measurements |
| NASA POWER | Historical meteorology and solar/climate context | Public API; check service limits and citation guidance | Add a distinct climate-context dataset, not current weather |
| India-WRIS / National Water Informatics Centre | River basins, reservoirs, groundwater and water resources | Access and API stability/terms need confirmation; do not scrape the portal as a substitute for an API agreement | Pursue official data access and a documented integration |
| CPCB / State Pollution Control Boards | Regulatory air and water quality, CAAQMS and laboratory observations | Public dashboards do not automatically imply a stable, licensed public API; obtain an official data feed or approved data.gov.in resource | Essential for official station-grade air-quality coverage |
| GDACS | International disaster alerts | Public feed/API availability; validate geographic coverage and terms | Useful supplementary global alert source |
| World Bank Climate Change Knowledge Portal | Long-term climate risk and projections | Public data resources; verify dataset license and cite model/scenario | Add as a separate climate-risk context layer |
| OpenStreetMap | Base geography, administrative context and place names | ODbL attribution; public Nominatim service has strict usage limits | Use a suitable tile/geocoding provider or self-hosted/cache-backed service for production traffic |

## Data engineering rules before adding more providers

1. **Do not mix unlike evidence.** Keep modelled estimates, regulatory ground measurements, satellite detections, field observations and forecasts in separate tables/views and label them clearly.
2. **Preserve provenance.** Every stored record should retain source id, external id, provider URL, observation/event time, ingestion time, units, method/sensor metadata where available and the raw source payload where lawful.
3. **Use stable idempotency keys.** Upsert by provider external id plus source id; do not append duplicate snapshots on every scheduler run.
4. **Use UTC.** Store event/observation timestamps as timestamptz; display local time with the timezone explicitly labelled.
5. **Bound ingestion.** Paginate within documented limits, cap concurrency, use request timeouts, handle 429 with backoff and record partial failures rather than discarding successful batches.
6. **Track coverage and freshness.** Report last successful sync, next due time, last error, rows fetched/upserted, number of locations/sensors, data age and geographic coverage.
7. **Do not call a feed real-time unless the provider's latency and the stored record age support that claim.** Show model run time, satellite acquisition time or sensor observation time as appropriate.
8. **Retain source attribution and license terms.** GBIF records require appropriate citation; OpenAQ requires attribution and compliance with its terms; map tiles require provider attribution.
9. **Keep secrets server-side.** Provider credentials belong in Supabase Edge Function secrets only.
10. **Do not scrape official portals** when a documented API or data agreement is needed.

## Verification after key setup

1. Run the next scheduled `environmental-sync` invocation.
2. In `data_sources`, confirm OpenAQ and NASA FIRMS are enabled and have a successful `last_success_at`.
3. In `data_sync_logs`, confirm each run has `status = success` or an explainable `partial`, with non-zero `records_fetched` where provider data exists.
4. Confirm row counts in `openaq_locations`, `openaq_sensors`, `openaq_measurements` and `fire_detections`.
5. Compare representative rows to the provider source page, including coordinates, parameter units, acquisition/observation time and source URL.
6. Confirm the Insights ground-monitor and satellite-fire layers show those records and that the empty-state messages disappear.
7. Review the API operations monitor for 429s, repeated failures and unexpected data age.

## Release gates still open

- Provider credentials have not been supplied/configured in this change; OpenAQ and FIRMS remain unpopulated until then.
- The first USGS scheduled sync must be confirmed in live logs after deployment.
- Official CPCB/IMD data should not be described as integrated until a stable, permitted source is implemented and verified.
- Browser screenshot comparisons, keyboard/mobile QA and authenticated admin dashboard testing remain required before declaring the whole site production-ready.
