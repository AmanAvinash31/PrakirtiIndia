# Prakirti Bharat — Environmental Intelligence Centre (V8.1)

## Connected public APIs
1. Open-Meteo Air Quality API — modelled current PM2.5, PM10, ozone and nitrogen dioxide for 14 selectable Indian cities.
2. Open-Meteo Forecast API — current temperature, humidity, precipitation, wind speed and weather code.
3. NASA EONET v3 — open natural-event records with source links.

## How to use
Open **Insights / Environmental Intelligence** and select a city. The dashboard loads air-quality and weather data for that location and an open-events feed from NASA. Use **Refresh data** to request a fresh response.

## Data interpretation
- Air-quality figures are model outputs, not direct station observations and not CPCB National AQI.
- Weather values are provider model outputs; the dashboard is not an official warning service.
- NASA EONET records are event metadata and do not prove local impact or completeness.
- Missing or unavailable values display as an em dash; the UI does not substitute sample readings.
- The original verified project and impact register remains separate and unchanged.

## API keys and costs
The implemented Open-Meteo and NASA EONET endpoints require no API key for this low-volume prototype. No secret is embedded in the frontend. Review provider terms, attribution and usage limits before commercial or high-volume deployment.

## Production next steps
- Add scheduled server-side ingestion and caching in Supabase or a controlled scheduled job.
- Persist provider, source URL, location, observed/model timestamp, fetch timestamp, units, licence and raw payload hash.
- Add source health monitoring, stale-data indicators and retry/backoff.
- If adding OpenAQ or NASA FIRMS, store API keys only in server-side secrets.
- Conduct browser/device testing and verify current API terms before public launch.
