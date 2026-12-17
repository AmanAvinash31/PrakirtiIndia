import type { ConnectorResult, DataSourceConnector } from "./types.ts";

export type OpenMeteoTable = "air_quality_readings" | "weather_readings";
export type OpenMeteoRecord = {
  table: OpenMeteoTable;
  row: Record<string, unknown>;
};

const SOURCE_ID = "open_meteo";
const CITIES = [
  { id:"delhi", name:"Delhi", lat:28.6139, lon:77.2090 },
  { id:"mumbai", name:"Mumbai", lat:19.0760, lon:72.8777 },
  { id:"kolkata", name:"Kolkata", lat:22.5726, lon:88.3639 },
  { id:"chennai", name:"Chennai", lat:13.0827, lon:80.2707 },
  { id:"bengaluru", name:"Bengaluru", lat:12.9716, lon:77.5946 },
  { id:"hyderabad", name:"Hyderabad", lat:17.3850, lon:78.4867 },
  { id:"pune", name:"Pune", lat:18.5204, lon:73.8567 },
  { id:"ahmedabad", name:"Ahmedabad", lat:23.0225, lon:72.5714 },
  { id:"jaipur", name:"Jaipur", lat:26.9124, lon:75.7873 },
  { id:"lucknow", name:"Lucknow", lat:26.8467, lon:80.9462 },
  { id:"bhopal", name:"Bhopal", lat:23.2599, lon:77.4126 },
  { id:"kochi", name:"Kochi", lat:9.9312, lon:76.2673 },
  { id:"guwahati", name:"Guwahati", lat:26.1445, lon:91.7362 },
  { id:"srinagar", name:"Srinagar", lat:34.0837, lon:74.7973 }
];

async function fetchRecords(): Promise<ConnectorResult<OpenMeteoRecord>> {
  const records: OpenMeteoRecord[] = [];
  const cityStats: { city: string; air_quality: boolean; weather: boolean }[] = [];

  for (const city of CITIES) {
    const airUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${city.lat}&longitude=${city.lon}&current=european_aqi,us_aqi,pm2_5,pm10,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone&timezone=UTC`;
    const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,wind_speed_10m,wind_direction_10m,weather_code&timezone=UTC`;
    const [airResponse, weatherResponse] = await Promise.all([
      fetch(airUrl, { signal: AbortSignal.timeout(20000) }),
      fetch(weatherUrl, { signal: AbortSignal.timeout(20000) })
    ]);
    if (!airResponse.ok) throw new Error(`Open-Meteo air-quality request failed for ${city.name}: HTTP ${airResponse.status}`);
    if (!weatherResponse.ok) throw new Error(`Open-Meteo weather request failed for ${city.name}: HTTP ${weatherResponse.status}`);

    const airPayload = await airResponse.json();
    const weatherPayload = await weatherResponse.json();
    let hasAir = false;
    let hasWeather = false;

    if (airPayload.current?.time && !Number.isNaN(Date.parse(airPayload.current.time))) {
      const current = airPayload.current;
      records.push({
        table: "air_quality_readings",
        row: {
          source_id: SOURCE_ID,
          location_id: city.id,
          location_name: city.name,
          country_code: "IN",
          latitude: city.lat,
          longitude: city.lon,
          observed_at: new Date(current.time).toISOString(),
          european_aqi: current.european_aqi,
          us_aqi: current.us_aqi,
          pm2_5: current.pm2_5,
          pm10: current.pm10,
          carbon_monoxide: current.carbon_monoxide,
          nitrogen_dioxide: current.nitrogen_dioxide,
          sulphur_dioxide: current.sulphur_dioxide,
          ozone: current.ozone
        }
      });
      hasAir = true;
    }

    if (weatherPayload.current?.time && !Number.isNaN(Date.parse(weatherPayload.current.time))) {
      const current = weatherPayload.current;
      records.push({
        table: "weather_readings",
        row: {
          source_id: SOURCE_ID,
          location_id: city.id,
          location_name: city.name,
          country_code: "IN",
          latitude: city.lat,
          longitude: city.lon,
          observed_at: new Date(current.time).toISOString(),
          temperature_c: current.temperature_2m,
          relative_humidity_pct: current.relative_humidity_2m,
          apparent_temperature_c: current.apparent_temperature,
          precipitation_mm: current.precipitation,
          wind_speed_kmh: current.wind_speed_10m,
          wind_direction_deg: current.wind_direction_10m,
          weather_code: current.weather_code
        }
      });
      hasWeather = true;
    }

    cityStats.push({ city: city.name, air_quality: hasAir, weather: hasWeather });
  }

  const airCount = records.filter(record => record.table === "air_quality_readings").length;
  const weatherCount = records.length - airCount;
  const latestObservationAt = records
    .map(record => String(record.row.observed_at ?? ""))
    .filter(Boolean)
    .sort()
    .at(-1) ?? null;

  return {
    records,
    metadata: {
      provider: "Open-Meteo",
      modelled_data: true,
      city_count: CITIES.length,
      air_quality_record_count: airCount,
      weather_record_count: weatherCount,
      latest_observation_at: latestObservationAt,
      empty_result: records.length === 0,
      cities: cityStats
    }
  };
}

export const openMeteoConnector: DataSourceConnector<OpenMeteoRecord> = {
  sourceId: SOURCE_ID,
  fetch: fetchRecords
};
