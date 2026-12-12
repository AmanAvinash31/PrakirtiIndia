# Prakirti Bharat — Free environmental API roadmap (V8)

This is an integration shortlist, not a claim that every source is an official Indian government feed. Check each provider's current terms, attribution requirements, availability and permitted use before launch.

## Recommended first integrations

| Priority | API / source | What it adds | Access / constraints | Suggested placement |
|---|---|---|---|---|
| 1 | Open-Meteo Air Quality + Weather | Current/modelled PM2.5, PM10, ozone and weather context; forecasts and historical weather | No key for non-commercial use; published free tier currently states <10,000 calls/day; CC BY 4.0 attribution | City environmental snapshot; explicitly label modelled/forecast values |
| 2 | OpenAQ v3 | Ground-station pollutant observations and station metadata | Free public API; API key required; 60 requests/minute and 2,000/hour currently documented for free key | Observed air-quality station explorer; show station, pollutant, units, timestamp and provider |
| 3 | NASA EONET v3 | Curated near-real-time natural events such as wildfires, storms and dust events | Public API; no key documented; NASA event metadata with source links | Environmental events map and event feed |
| 4 | NASA FIRMS | Satellite-detected active fire hotspots | Free MAP_KEY registration; transaction limits apply (5,000 transactions per 10-minute interval currently documented) | Fire hotspot layer with satellite, acquisition time and confidence; never label every detection as a confirmed wildfire |
| 5 | GBIF | Biodiversity occurrence records and species observations | Public REST API; no API key for standard occurrence search; follow dataset-specific licences and citation rules | Biodiversity explorer, species observations and protected-area education |
| 6 | World Bank Climate Change Knowledge Portal API | Climate model projections, climatologies and country/subnational climate indicators | Public API; dataset terms and attribution/acknowledgement rules apply; third-party datasets may have extra terms | Climate-risk explainers and long-term context, not live weather |
| 7 | data.gov.in | Indian government datasets including environment/forest, water, rainfall and other public datasets | Register for a free account/API key; each dataset/resource has its own update frequency and reuse terms | Curated official India datasets; choose resource-by-resource after metadata review |
| 8 | OpenStreetMap + Overpass API | Community-mapped parks, green spaces, water features and other mapped places | Open data under ODbL; public Overpass instances are shared infrastructure with usage policies | Map context and place discovery; cache and avoid high-volume polling |

## API documentation

- Open-Meteo: https://open-meteo.com/en/docs/air-quality-api and https://open-meteo.com/en/docs
- OpenAQ v3: https://docs.openaq.org/
- NASA EONET: https://eonet.gsfc.nasa.gov/docs/v3
- NASA FIRMS: https://firms.modaps.eosdis.nasa.gov/api/map_key/ and https://firms.modaps.eosdis.nasa.gov/content/academy/data_api/firms_api_use.html
- GBIF: https://techdocs.gbif.org/en/openapi/
- World Bank Climate Portal: https://climateknowledgeportal.worldbank.org/download-data
- data.gov.in: https://data.gov.in/ and https://data.gov.in/help
- OpenStreetMap: https://wiki.openstreetmap.org/wiki/Overpass_API

## Important data integrity rules

1. Keep **observations**, **model outputs/forecasts**, **satellite detections**, **curated event metadata**, and **community project records** as separate data types.
2. Every displayed reading must carry source/provider, station or location, pollutant/indicator, units, observation time, ingestion time and quality/coverage notes where available.
3. Never silently combine station observations from different providers into a single official AQI. Use CPCB's published AQI methodology and official source where an India-National-AQI claim is made.
4. OpenAQ is a discovery/aggregation source and does not represent every monitoring station in India. State this in the UI.
5. NASA FIRMS hotspots are satellite detections, not ground-confirmed fire reports. Provide a confidence field and acquisition time.
6. GBIF records are occurrence records, not a complete census of biodiversity. Preserve dataset attribution and licence.
7. Cache data server-side (Supabase Edge Functions or scheduled GitHub Actions) and persist source metadata. Do not call upstream APIs on every page view.
8. Do not expose secret API keys in browser JavaScript. Store keys in Supabase Edge Function secrets. Open-Meteo's no-key public endpoints can be called client-side at modest non-commercial scale, but caching is still recommended.
9. Add an API health/status field and graceful stale-data UI. If a source is unavailable, show the last successful update rather than fabricated values.
10. Confirm current provider terms before commercial use; “free API” does not automatically mean unlimited, unrestricted or suitable for a commercial NGO platform.

## Suggested architecture for this codebase

- Frontend: call only your own read-only Supabase views for dashboard data.
- Ingestion: scheduled GitHub Actions or Supabase scheduled Edge Functions fetch external APIs.
- Storage: create source-specific tables (`air_observations`, `weather_forecasts`, `natural_events`, `fire_detections`, `biodiversity_occurrences`, `climate_indicators`) with provider, source URL, observed_at, fetched_at, geometry/location, units, licence and raw payload hash.
- Public views: expose only sanitized, attributed, current records through RLS-protected public views.
- Admin: add source health, last-success time, record counts and stale-data alerts.

## Recommended implementation order

1. Open-Meteo city weather + air-quality model data (quickest low-friction prototype).
2. OpenAQ station observations (with station-level provenance and key stored server-side).
3. NASA EONET events feed and map.
4. NASA FIRMS fire detections.
5. data.gov.in curated official datasets.
6. GBIF biodiversity records and World Bank climate context.

No external API is wired into the live website by this design-only V8 package. The existing verified project and impact data pipeline remains unchanged until each API has been reviewed, mapped to a schema and tested.


## V8.1 implementation status — Environmental Intelligence Centre

Implemented in the Insights route:
- Open-Meteo Air Quality API: current modelled PM2.5, PM10, ozone and nitrogen dioxide for the selected Indian city.
- Open-Meteo Forecast API: current temperature, relative humidity, precipitation, wind speed and weather code.
- NASA EONET v3: up to eight open natural-event records, with provider/source links.
- City selector covering 14 Indian cities; manual refresh; per-feed failure handling; visible fetch time.
- Explicit model-versus-observation disclosure and source links. These values are not represented as CPCB AQI or station-verified measurements.

Operational notes:
- These two APIs are called directly by the browser and require no API key. They are suitable for a low-volume prototype; review provider terms, caching and usage before scaling or commercial use.
- The Content Security Policy now permits only the required Open-Meteo and NASA EONET API origins in `connect-src`.
- OpenAQ, NASA FIRMS, GBIF, data.gov.in and World Bank data remain roadmap integrations, not connected feeds in this release.
- No environmental data is written to Supabase by this browser-only integration. For production scale, move ingestion to a scheduled server-side job, persist provider, timestamp, location, units and licence metadata, and expose a sanitized read-only view.


## V9 map expansion
- Implemented Leaflet interactive India map with independent Air model, OpenAQ station, NASA FIRMS fire and opt-in GBIF biodiversity layers.
- OpenAQ and FIRMS use a Supabase Edge Function proxy. Configure `OPENAQ_API_KEY` and `NASA_FIRMS_MAP_KEY` as Supabase secrets; never place these keys in `assets/config.js`.
- OpenAQ and FIRMS are optional until secrets are configured. The map will show a clear unavailable state rather than fabricate markers.
- See `ENVIRONMENT_INTELLIGENCE_V9.md` for deployment and data semantics.
