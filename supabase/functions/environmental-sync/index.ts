import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const PUBLISHABLE_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const encoder = new TextEncoder();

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

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "content-type":"application/json", "access-control-allow-origin":"*", "access-control-allow-headers":"authorization, x-client-info, apikey, content-type, x-cron-secret" } });
}
async function sha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return [...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,"0")).join("");
}
async function db(path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  headers.set("apikey", SERVICE_KEY);
  headers.set("authorization", `Bearer ${SERVICE_KEY}`);
  headers.set("content-type", "application/json");
  return fetch(`${SUPABASE_URL}/rest/v1/${path}`, { ...init, headers });
}
async function upsert(table: string, rows: Record<string, unknown>[], conflict: string) {
  if (!rows.length) return 0;
  let count = 0;
  for (let i=0; i<rows.length; i+=250) {
    const res = await db(`${table}?on_conflict=${conflict}`, {
      method:"POST", headers:{"Prefer":"resolution=merge-duplicates,return=minimal"},
      body:JSON.stringify(rows.slice(i,i+250))
    });
    if (!res.ok) throw new Error(`${table} upsert failed (${res.status}): ${(await res.text()).slice(0,500)}`);
    count += Math.min(250, rows.length-i);
  }
  return count;
}
async function logStart(source_id: string) {
  const r=await db("data_sync_logs",{method:"POST",headers:{"Prefer":"return=representation"},body:JSON.stringify({source_id,status:"running"})});
  if(!r.ok) throw new Error("Unable to create sync log: "+await r.text());
  return (await r.json())[0].id as number;
}
async function logFinish(id:number,source_id:string,status:string,fetched:number,inserted:number,error?:string,metadata?:Record<string,unknown>) {
  const completed=new Date(); const completedAt=completed.toISOString();
  const logUpdate:Record<string,unknown>={completed_at:completedAt,status,records_fetched:fetched,records_inserted:inserted,error_message:error??null};
  if(metadata) logUpdate.metadata=metadata;
  await db(`data_sync_logs?id=eq.${id}`,{method:"PATCH",body:JSON.stringify(logUpdate)});
  const sr=await db(`data_sources?select=sync_frequency_minutes,consecutive_failures&id=eq.${source_id}`);
  const source=(await sr.json())[0]??{}; const frequency=Number(source.sync_frequency_minutes)||180; const ok=status==="success";
  const update:Record<string,unknown>={last_synced_at:completedAt,last_status:status,last_error:error??null,next_sync_at:new Date(completed.getTime()+frequency*60000).toISOString(),consecutive_failures:ok?0:(Number(source.consecutive_failures)||0)+1,updated_at:completedAt};
  if(ok) update.last_success_at=completedAt;
  await db(`data_sources?id=eq.${source_id}`,{method:"PATCH",body:JSON.stringify(update)});
}
async function registerSource(id:string,name:string,url:string,category:string) {
  const r=await db("data_sources?on_conflict=id",{method:"POST",headers:{"Prefer":"resolution=merge-duplicates,return=minimal"},body:JSON.stringify({id,name,provider_url:url,category})});
  if(!r.ok) throw new Error("Unable to register source "+id+": "+await r.text());
}
async function shouldRun(source_id:string):Promise<string|null> {
  const r=await db(`data_sources?select=enabled,last_success_at,sync_frequency_minutes&id=eq.${source_id}`);
  if(!r.ok) throw new Error("Unable to read source schedule: "+await r.text());
  const rows=await r.json(); const source=rows[0];
  if(!source) throw new Error("Source is not registered: "+source_id);
  if(!source.enabled) return "Source is disabled in the registry";
  if(source.last_success_at) {
    const dueAt=Date.parse(source.last_success_at)+(Number(source.sync_frequency_minutes)||180)*60000;
    if(Date.now()<dueAt) return "Not due until "+new Date(dueAt).toISOString();
  }
  return null;
}
async function markSourceSkipped(source_id:string,reason:string) {
  await db(`data_sources?id=eq.${source_id}`,{method:"PATCH",body:JSON.stringify({last_status:"skipped",last_error:reason,updated_at:new Date().toISOString()})});
}
async function syncOpenMeteo() {
  const source="open_meteo"; await registerSource(source,"Open-Meteo Air Quality & Weather","https://open-meteo.com/","air_quality_weather");
  const gate=await shouldRun(source); if(gate) return {source,status:"skipped",reason:gate};
  const run=await logStart(source); let fetched=0,inserted=0;
  try {
    const airRows:Record<string,unknown>[]=[]; const weatherRows:Record<string,unknown>[]=[];
    for (const c of CITIES) {
      const [airRes,weatherRes]=await Promise.all([
        fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${c.lat}&longitude=${c.lon}&current=european_aqi,us_aqi,pm2_5,pm10,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone&timezone=UTC`),
        fetch(`https://api.open-meteo.com/v1/forecast?latitude=${c.lat}&longitude=${c.lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,wind_speed_10m,wind_direction_10m,weather_code&timezone=UTC`)
      ]);
      if(!airRes.ok) throw new Error(`Open-Meteo air quality failed for ${c.name}: ${airRes.status}`);
      if(!weatherRes.ok) throw new Error(`Open-Meteo weather failed for ${c.name}: ${weatherRes.status}`);
      const a=await airRes.json(), w=await weatherRes.json();
      if(a.current) airRows.push({source_id:source,location_id:c.id,location_name:c.name,country_code:"IN",latitude:c.lat,longitude:c.lon,observed_at:new Date(a.current.time).toISOString(),european_aqi:a.current.european_aqi,us_aqi:a.current.us_aqi,pm2_5:a.current.pm2_5,pm10:a.current.pm10,carbon_monoxide:a.current.carbon_monoxide,nitrogen_dioxide:a.current.nitrogen_dioxide,sulphur_dioxide:a.current.sulphur_dioxide,ozone:a.current.ozone});
      if(w.current) weatherRows.push({source_id:source,location_id:c.id,location_name:c.name,country_code:"IN",latitude:c.lat,longitude:c.lon,observed_at:new Date(w.current.time).toISOString(),temperature_c:w.current.temperature_2m,relative_humidity_pct:w.current.relative_humidity_2m,apparent_temperature_c:w.current.apparent_temperature,precipitation_mm:w.current.precipitation,wind_speed_kmh:w.current.wind_speed_10m,wind_direction_deg:w.current.wind_direction_10m,weather_code:w.current.weather_code});
    }
    fetched=airRows.length+weatherRows.length;
    inserted=await upsert("air_quality_readings",airRows,"source_id,location_id,observed_at");
    inserted+=await upsert("weather_readings",weatherRows,"source_id,location_id,observed_at");
    await logFinish(run,source,"success",fetched,inserted);
    return {source,status:"success",fetched,inserted};
  } catch(e) { const msg=String(e); await logFinish(run,source,"failed",fetched,inserted,msg); throw e; }
}
async function syncEonet() {
  const source="nasa_eonet"; await registerSource(source,"NASA Earth Observatory Natural Event Tracker","https://eonet.gsfc.nasa.gov/","natural_events");
  const gate=await shouldRun(source); if(gate) return {source,status:"skipped",reason:gate};
  const run=await logStart(source); let fetched=0,inserted=0;
  try {
    const res=await fetch("https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=200");
    if(!res.ok) throw new Error("NASA EONET failed: "+res.status);
    const payload=await res.json(); const rows=(payload.events??[]).map((e:any)=>{
      const g=(e.geometry??[]).filter((x:any)=>x.type==="Point").slice(-1)[0];
      const coords=g?.coordinates;
      return {source_id:source,external_id:String(e.id),title:e.title,category:e.categories?.[0]?.title??null,description:e.description??null,event_status:e.closed?"closed":"open",event_date:g?.date??null,longitude:Array.isArray(coords)?coords[0]:null,latitude:Array.isArray(coords)?coords[1]:null,source_url:e.sources?.[0]?.url??null,raw_data:e,updated_at:new Date().toISOString()};
    });
    fetched=rows.length; inserted=await upsert("natural_events",rows,"source_id,external_id");
    await logFinish(run,source,"success",fetched,inserted);
    return {source,status:"success",fetched,inserted};
  } catch(e) { const msg=String(e); await logFinish(run,source,"failed",fetched,inserted,msg); throw e; }
}
async function syncGbif() {
  const source="gbif"; await registerSource(source,"GBIF Biodiversity Occurrence API","https://api.gbif.org/v1/","biodiversity");
  const gate=await shouldRun(source); if(gate) return {source,status:"skipped",reason:gate};
  const run=await logStart(source); let fetched=0,inserted=0;
  try {
    const today=new Date().toISOString().slice(0,10);
    const since=new Date(Date.now()-13*24*60*60*1000).toISOString().slice(0,10);
    const pageLimit=300,maxPages=3;
    const allResults:any[]=[];
    let apiTotalCount=0,pagesRequested=0;
    for(let page=0;page<maxPages;page++){
      const params=new URLSearchParams({country:"IN",hasCoordinate:"true",eventDate:since+","+today,limit:String(pageLimit),offset:String(page*pageLimit)});
      const res=await fetch("https://api.gbif.org/v1/occurrence/search?"+params.toString(),{headers:{"Accept":"application/json","User-Agent":"PrakirtiBharat/1.0"}});
      if(!res.ok) throw new Error("GBIF API failed: "+res.status+" on page "+(page+1));
      pagesRequested++;
      const payload=await res.json();
      apiTotalCount=Number(payload.count??0);
      const pageResults=Array.isArray(payload.results)?payload.results:[];
      allResults.push(...pageResults);
      if(allResults.length>=apiTotalCount||pageResults.length<pageLimit)break;
    }
    const rows=allResults.filter((o:any)=>Number.isFinite(o.decimalLatitude)&&Number.isFinite(o.decimalLongitude)).map((o:any)=>({source_id:source,external_id:String(o.key),scientific_name:o.scientificName??null,common_name:o.vernacularName??null,kingdom:o.kingdom??null,taxon_rank:o.taxonRank??null,observed_at:o.eventDate?new Date(o.eventDate).toISOString():null,latitude:o.decimalLatitude,longitude:o.decimalLongitude,locality:o.locality??null,basis_of_record:o.basisOfRecord??null,source_url:o.key?"https://www.gbif.org/occurrence/"+o.key:null,raw_data:o}));
    fetched=rows.length; inserted=await upsert("biodiversity_observations",rows,"source_id,external_id");
    const latestObservationAt=rows.map((r:any)=>r.observed_at).filter(Boolean).sort().slice(-1)[0]??null;
    const metadata={query_window_days:14,event_date_from:since,event_date_to:today,api_total_count:apiTotalCount,returned_count:allResults.length,coordinate_valid_count:rows.length,latest_observation_at:latestObservationAt,empty_result:rows.length===0,truncated:apiTotalCount>allResults.length,pages_requested:pagesRequested};
    await logFinish(run,source,"success",fetched,inserted,undefined,metadata);
    return {source,status:"success",fetched,inserted,metadata};
  } catch(e) { const msg=String(e); await logFinish(run,source,"failed",fetched,inserted,msg); throw e; }
}

async function syncUsgsEarthquakes() {
  const source="usgs_earthquakes";
  await registerSource(source,"USGS Earthquake Hazards Program","https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_week.geojson","earthquakes");
  const gate=await shouldRun(source);
  if(gate) return {source,status:"skipped",reason:gate};
  const run=await logStart(source);
  let fetched=0,inserted=0;
  try {
    const res=await fetch("https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_week.geojson",{headers:{"Accept":"application/geo+json"}});
    if(!res.ok) throw new Error("USGS earthquake feed failed: "+res.status);
    const payload=await res.json();
    const rows=(payload.features??[]).flatMap((feature:any)=>{
      const p=feature.properties??{};
      const coords=feature.geometry?.coordinates;
      if(!Array.isArray(coords)||coords.length<2) return [];
      const longitude=Number(coords[0]),latitude=Number(coords[1]),depthKm=Number(coords[2]);
      // India-region bounding box. Border-region events are intentionally retained and identified as source records.
      if(!Number.isFinite(latitude)||!Number.isFinite(longitude)||latitude<6||latitude>38||longitude<68||longitude>98) return [];
      if(!Number.isFinite(Number(p.time))) return [];
      return [{
        source_id:source,
        external_id:String(feature.id),
        title:String(p.title??"Earthquake"),
        category:"Earthquake",
        description:[p.place,p.mag!=null?"Magnitude "+p.mag:null,Number.isFinite(depthKm)?"Depth "+depthKm+" km":null].filter(Boolean).join(" · "),
        event_status:String(p.status??"reported"),
        event_date:new Date(Number(p.time)).toISOString(),
        latitude,longitude,
        source_url:p.url??null,
        raw_data:feature,
        updated_at:new Date().toISOString()
      }];
    });
    fetched=rows.length;
    inserted=await upsert("natural_events",rows,"source_id,external_id");
    await logFinish(run,source,"success",fetched,inserted);
    return {source,status:"success",fetched,inserted};
  } catch(e) {
    const msg=String(e);
    await logFinish(run,source,"failed",fetched,inserted,msg);
    throw e;
  }
}

async function mapLimit<T, R>(items: T[], concurrency: number, worker: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const runners = Array.from({length: Math.min(concurrency, items.length)}, async () => {
    while (true) {
      const index = next++;
      if (index >= items.length) return;
      results[index] = await worker(items[index]);
    }
  });
  await Promise.all(runners);
  return results;
}
function retryDelay(response:Response|undefined,attempt:number):number {
  const retryAfter=response?.headers.get("retry-after");
  if(retryAfter) {
    const seconds=Number(retryAfter);
    if(Number.isFinite(seconds)) return Math.min(20000,Math.max(250,seconds*1000));
    const date=Date.parse(retryAfter);
    if(Number.isFinite(date)) return Math.min(20000,Math.max(250,date-Date.now()));
  }
  return Math.min(12000,750*(2**attempt))+Math.floor(Math.random()*300);
}
async function fetchOpenAQWithRetry(url:string,headers:Record<string,string>):Promise<Response> {
  const retryable=new Set([408,425,500,502,503,504]);
  let lastError:unknown;
  for(let attempt=0;attempt<4;attempt++) {
    let response:Response|undefined;
    try {
      response=await fetch(url,{headers,signal:AbortSignal.timeout(15000)});
      if(response.ok || !retryable.has(response.status) || attempt===3) return response;
    } catch(error) {
      lastError=error;
      if(attempt===3) throw new Error("Network/timeout after 4 attempts: "+String(error).slice(0,240));
    }
    await new Promise(resolve=>setTimeout(resolve,retryDelay(response,attempt)));
  }
  throw new Error("OpenAQ request exhausted retries: "+String(lastError??"unknown error"));
}
async function syncOpenAQ() {
  const source = "openaq";
  await registerSource(source,"OpenAQ Ground Monitoring Network","https://api.openaq.org/v3/","ground_air_quality");
  const key = Deno.env.get("OPENAQ_API_KEY");
  if (!key) { await markSourceSkipped(source,"OPENAQ_API_KEY is not configured"); return {source,status:"skipped",reason:"OPENAQ_API_KEY is not configured"}; }
  const gate=await shouldRun(source); if(gate) return {source,status:"skipped",reason:gate};
  const run = await logStart(source);
  let fetched = 0, inserted = 0, failures = 0;
  try {
    const headers = {"X-API-Key":key,"Accept":"application/json"};
    const locationsRes = await fetch("https://api.openaq.org/v3/locations?iso=IN&limit=100&page=1&order_by=id&sort_order=desc", {headers});
    if (!locationsRes.ok) throw new Error("OpenAQ locations failed ("+locationsRes.status+"): "+(await locationsRes.text()).slice(0,300));
    const locationsPayload = await locationsRes.json();
    const locations = (locationsPayload.results ?? []).filter((l:any) => Number.isInteger(l.id));
    const locationRows = locations.map((l:any) => ({
      external_id:l.id, name:l.name ?? ("OpenAQ location "+l.id), locality:l.locality ?? null,
      country_code:l.country?.code ?? "IN", timezone:l.timezone ?? null,
      provider_name:l.provider?.name ?? null, owner_name:l.owner?.name ?? null,
      latitude:l.coordinates?.latitude ?? null, longitude:l.coordinates?.longitude ?? null,
      is_mobile:Boolean(l.isMobile), is_monitor:l.isMonitor !== false,
      first_seen_at:l.datetimeFirst?.utc ?? null, last_seen_at:l.datetimeLast?.utc ?? null,
      source_url:"https://explore.openaq.org/locations/"+l.id, raw_data:l,
      synced_at:new Date().toISOString(), updated_at:new Date().toISOString()
    }));
    fetched += locationRows.length;
    inserted += await upsert("openaq_locations",locationRows,"external_id");

    const sensorRows:Record<string,unknown>[] = [];
    for (const l of locations) {
      for (const s of (l.sensors ?? [])) {
        if (!Number.isInteger(s.id) || !Number.isInteger(l.id)) continue;
        sensorRows.push({
          external_id:s.id, location_external_id:l.id, name:s.name ?? null,
          parameter_name:s.parameter?.name ?? "unknown",
          parameter_display_name:s.parameter?.displayName ?? null,
          parameter_units:s.parameter?.units ?? null,
          parameter_description:s.parameter?.description ?? null,
          manufacturer_name:s.manufacturer?.name ?? null,
          model_name:s.instrument?.name ?? null, is_mobile:Boolean(l.isMobile),
          raw_data:s, synced_at:new Date().toISOString(), updated_at:new Date().toISOString()
        });
      }
    }
    fetched += sensorRows.length;
    inserted += await upsert("openaq_sensors",sensorRows,"external_id");

    if(!locations.length) throw new Error("OpenAQ returned zero India locations; refusing to mark source successful.");
    const batchSize=40;
    const cycle=Math.floor(Date.now()/(3*60*60*1000));
    const batchCount=Math.max(1,Math.ceil(locations.length/batchSize));
    const batchIndex=cycle%batchCount;
    const batchStart=batchIndex*batchSize;
    const batchLocations=locations.slice(batchStart,batchStart+batchSize);
    const measurementRows:Record<string,unknown>[]=[];
    const failedLocations:{location_id:number,error:string}[]=[];
    let rateLimited=false;
    let processedCount=0;
    for(let index=0;index<batchLocations.length;index++) {
      const l:any=batchLocations[index];
      if(index>0) await new Promise(resolve=>setTimeout(resolve,1100));
      const endpoint="https://api.openaq.org/v3/locations/"+l.id+"/latest";
      try {
        const res=await fetchOpenAQWithRetry(endpoint,headers);
        if(res.status===429) {
          const body=(await res.text()).slice(0,350);
          failedLocations.push({location_id:l.id,error:"HTTP 429 rate limit: "+body});
          rateLimited=true;
          break;
        }
        if(!res.ok) {
          const body=(await res.text()).slice(0,350);
          throw new Error("HTTP "+res.status+(body?": "+body:""));
        }
        const payload=await res.json();
        const sensorMap=new Map<number,any>((l.sensors??[]).map((s:any)=>[s.id,s]));
        const rows=(payload.results??[]).flatMap((m:any)=>{
          const sensorId=Number(m.sensorsId);
          const sensor=sensorMap.get(sensorId);
          const observed=m.datetime?.utc;
          const value=Number(m.value);
          if(!Number.isInteger(sensorId)||!observed||!Number.isFinite(value)||!Number.isFinite(Date.parse(observed))) return [];
          const lat=m.coordinates?.latitude??l.coordinates?.latitude??null;
          const lon=m.coordinates?.longitude??l.coordinates?.longitude??null;
          return [{
            sensor_external_id:sensorId,location_external_id:l.id,
            parameter_name:sensor?.parameter?.name??"unknown",
            parameter_units:sensor?.parameter?.units??null,value,
            observed_at:new Date(observed).toISOString(),latitude:lat,longitude:lon,
            source_url:"https://explore.openaq.org/locations/"+l.id,raw_data:m
          }];
        });
        measurementRows.push(...rows);
        processedCount++;
      } catch(e) {
        failedLocations.push({location_id:l.id,error:String(e).slice(0,500)});
        processedCount++;
      }
    }
    const deferredLocations=rateLimited?batchLocations.slice(processedCount+1).map((l:any)=>l.id):[];
    failures=failedLocations.length;
    fetched+=measurementRows.length;
    inserted+=await upsert("openaq_measurements",measurementRows,"sensor_external_id,observed_at");
    const status=failures===0&&processedCount===batchLocations.length?"success":failures>=batchLocations.length?"failed":"partial";
    const err=failures?failures+" of "+batchLocations.length+" selected location latest requests failed"+(rateLimited?"; batch halted on 429":""):"";
    const metadata={
      total_location_count:locations.length,batch_location_count:batchLocations.length,batch_index:batchIndex,
      batch_count:batchCount,location_range:{start:batchStart,end:batchStart+batchLocations.length-1},
      processed_location_count:processedCount,sensor_count:sensorRows.length,measurement_count:measurementRows.length,
      failed_location_count:failures,failed_locations:failedLocations,
      rate_limited:rateLimited,deferred_location_ids:deferredLocations,
      refresh_rotation_hours:batchCount*3,request_pacing_ms:1100,
      retry_policy:{max_attempts:4,retryable_http_statuses:[408,425,500,502,503,504],"429_behavior":"halt batch; resume on next scheduled run"}
    };
    await logFinish(run,source,status,fetched,inserted,err||undefined,metadata);
    return {source,status,locations:locationRows.length,sensors:sensorRows.length,measurements:measurementRows.length,selected_locations:batchLocations.length,batch_index:batchIndex,batch_count:batchCount,processed_locations:processedCount,failed_locations:failures,failed_location_details:failedLocations,rate_limited:rateLimited,upserted:inserted};
  } catch(e) {
    const msg=String(e);
    await logFinish(run,source,"failed",fetched,inserted,msg);
    throw e;
  }
}

async function syncFirms() {
  const source="nasa_firms"; await registerSource(source,"NASA FIRMS Active Fire Data","https://firms.modaps.eosdis.nasa.gov/","fire");
  const key=Deno.env.get("NASA_FIRMS_MAP_KEY");
  if(!key) { await markSourceSkipped(source,"NASA_FIRMS_MAP_KEY is not configured"); return {source,status:"skipped",reason:"NASA_FIRMS_MAP_KEY is not configured"}; }
  const gate=await shouldRun(source); if(gate) return {source,status:"skipped",reason:gate};
  const run=await logStart(source); let fetched=0,inserted=0;
  try {
    const url=`https://firms.modaps.eosdis.nasa.gov/api/area/csv/${key}/VIIRS_SNPP_NRT/68,6,98,36/1`;
    const res=await fetch(url); if(!res.ok) throw new Error("NASA FIRMS failed: "+res.status);
    const csvText=(await res.text()).replace(/^\uFEFF/,"").trim();
    const csv=csvText?csvText.split(/\r?\n/):[];
    const headers=(csv.shift()??"").split(",").map((h:string)=>h.trim());
    const requiredHeaders=["latitude","longitude","acq_date","acq_time","satellite"];
    const missingHeaders=requiredHeaders.filter(h=>!headers.includes(h));
    if(missingHeaders.length) throw new Error("NASA FIRMS returned an unexpected response; missing CSV columns: "+missingHeaders.join(", ")+". Response begins: "+csvText.slice(0,220));
    const rows=csv.filter(line=>line.trim().length>0).map(line=>{const v=line.split(",");const o=Object.fromEntries(headers.map((h,i)=>[h,v[i]]));const lat=Number(o.latitude),lon=Number(o.longitude);const dt=String(o.acq_date??"")+"T"+String(o.acq_time??"0000").padStart(4,"0").slice(0,2)+":"+String(o.acq_time??"0000").padStart(4,"0").slice(2,4)+":00Z";return {source_id:source,external_id:[o.latitude,o.longitude,o.acq_date,o.acq_time,o.satellite].join("_"),latitude:lat,longitude:lon,detected_at:dt,confidence:o.confidence??null,brightness:o.bright_ti4?Number(o.bright_ti4):null,satellite:o.satellite??null,instrument:o.instrument??null,frp:o.frp?Number(o.frp):null,country_code:"IN",raw_data:o};}).filter((r:any)=>Number.isFinite(r.latitude)&&Number.isFinite(r.longitude)&&!Number.isNaN(Date.parse(r.detected_at)));
    fetched=rows.length; inserted=await upsert("fire_detections",rows,"source_id,external_id");
    const metadata={sensor:"VIIRS_SNPP_NRT",area:{west:68,south:6,east:98,north:36},day_range:1,empty_result:rows.length===0,validated_csv_headers:headers};
    await logFinish(run,source,"success",fetched,inserted,undefined,metadata);
    return {source,status:"success",fetched,inserted,empty_result:rows.length===0,metadata};
  } catch(e) { const msg=String(e); await logFinish(run,source,"failed",fetched,inserted,msg); throw e; }
}

function parseCsvRows(text:string):string[][] {
  const rows:string[][]=[]; let row:string[]=[]; let cell=""; let quoted=false;
  for(let i=0;i<text.length;i++){
    const ch=text[i];
    if(quoted){if(ch==='"'&&text[i+1]==='"'){cell+='"';i++;}else if(ch==='"')quoted=false;else cell+=ch;}
    else if(ch==='"')quoted=true;
    else if(ch===","){row.push(cell);cell="";}
    else if(ch==="\n"){row.push(cell.replace(/\r$/,""));if(row.some(v=>v.trim()))rows.push(row);row=[];cell="";}
    else cell+=ch;
  }
  row.push(cell.replace(/\r$/,""));if(row.some(v=>v.trim()))rows.push(row);
  return rows;
}
function waterHeader(value:string):string {
  return value.toLowerCase().replace(/\u00a0/g," ").replace(/[^a-z0-9]+/g," ").trim();
}
function waterDate(value:string):string|null {
  const v=value.trim(); if(!v)return null;
  const m=v.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/);
  if(m){const day=Number(m[1]),month=Number(m[2]),year=Number(m[3]);const d=new Date(Date.UTC(year,month-1,day));if(d.getUTCFullYear()===year&&d.getUTCMonth()===month-1&&d.getUTCDate()===day)return d.toISOString().slice(0,10);return null;}
  const d=new Date(v);return Number.isNaN(d.getTime())?null:d.toISOString().slice(0,10);
}
function waterValue(value:string):{numeric:number|null;text:string|null} {
  const v=value.trim();if(!v)return{numeric:null,text:null};
  if(/^(ND|BDL|BQL|NA|N\/A|not detected|below detection limit)$/i.test(v)||/^[<>]/.test(v))return{numeric:null,text:v};
  if(/^-?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(v)){const n=Number(v);return Number.isFinite(n)?{numeric:n,text:null}:{numeric:null,text:v};}
  return{numeric:null,text:v};
}
function waterUnit(header:string):string|null {
  const m=header.match(/\(([^)]+)\)\s*$/)??header.match(/\[([^\]]+)\]\s*$/);
  if(m)return m[1].trim();
  const u=header.match(/(mg\s*\/?\s*l|ug\s*\/?\s*l|µg\s*\/?\s*l|ppm|ppb|ntu|mpn\s*\/?\s*100\s*ml|°\s*c|deg\s*c|cfu\s*\/?\s*ml)/i);
  return u?.[1]?.replace(/\s+/g," ").trim()??null;
}
async function syncCpcbWaterQuality() {
  const source="cpcb_nwdp";
  await registerSource(source,"CPCB Surface Water Quality · National Water Data Portal","https://nwdp.nwic.gov.in/en/organization/cpcb","water_quality");
  const gate=await shouldRun(source);if(gate)return{source,status:"skipped",reason:gate};
  const run=await logStart(source);let fetched=0,upserted=0;
  const resourceStats:{dataset:string;resource:string;rows:number;measurements:number;status:string}[]=[];
  try{
    const searchUrl="https://nwdp.nwic.gov.in/api/3/action/package_search?q=Surface%20Water%20Quality%20CPCB&rows=100";
    const searchRes=await fetch(searchUrl,{headers:{"Accept":"application/json","User-Agent":"PrakirtiBharat/1.0"},signal:AbortSignal.timeout(20000)});
    if(!searchRes.ok)throw new Error("NWDP catalogue API returned HTTP "+searchRes.status);
    const searchPayload=await searchRes.json();
    if(searchPayload.success!==true)throw new Error("NWDP catalogue API did not return success: "+JSON.stringify(searchPayload.error??{}).slice(0,300));
    const packages=(searchPayload.result?.results??[]).filter((p:any)=>/surface water quality/i.test(String(p.title??""))&&/(cpcb|central pollution control board)/i.test(String(p.title??"")+" "+String(p.organization?.title??"")));
    if(!packages.length)throw new Error("NWDP catalogue search returned no CPCB surface-water-quality datasets.");
    const kinds=["physical","chemical","biological"];
    const chosen:{pkg:any;resource:any;kind:string}[]=[];
    for(const kind of kinds){
      const pkg=packages.find((p:any)=>String(p.title??"").toLowerCase().includes(kind));
      if(!pkg)continue;
      let resources=Array.isArray(pkg.resources)?pkg.resources:[];
      if(!resources.length){
        const detail=await fetch("https://nwdp.nwic.gov.in/api/3/action/package_show?id="+encodeURIComponent(String(pkg.id??pkg.name)),{headers:{"Accept":"application/json"},signal:AbortSignal.timeout(15000)});
        if(!detail.ok)throw new Error("NWDP dataset metadata request failed for "+kind+" ("+detail.status+")");
        const body=await detail.json();if(body.success!==true)throw new Error("NWDP dataset metadata unavailable for "+kind);
        resources=body.result?.resources??[];
      }
      const csvs=resources.filter((r:any)=>String(r.format??"").toLowerCase().includes("csv")||/\.csv(?:$|\?)/i.test(String(r.url??"")));
      const current=csvs.filter((r:any)=>/2021|2022|2023|2024|2025|2026|2027|2028|2029|2030/.test(String(r.name??"")+" "+String(r.description??"")));
      const pool=(current.length?current:csvs.filter((r:any)=>!/1961\s*[-–]\s*2020/i.test(String(r.name??"")+" "+String(r.description??"")))).sort((a:any,b:any)=>String(a.name??"").localeCompare(String(b.name??"")));
      if(!pool.length)continue;
      const bucket=Math.floor(Date.now()/(6*60*60*1000));
      const start=(bucket*2)%pool.length;
      for(let i=0;i<Math.min(2,pool.length);i++)chosen.push({pkg,resource:pool[(start+i)%pool.length],kind});
    }
    if(!chosen.length)throw new Error("CPCB datasets were found, but no current CSV resources were available.");
    const allRows:Record<string,unknown>[]=[];
    for(const item of chosen){
      const resource=item.resource;const resourceUrl=String(resource.url??resource.download_url??"");
      if(!/^https:\/\//i.test(resourceUrl)){resourceStats.push({dataset:item.kind,resource:String(resource.name??resource.id),rows:0,measurements:0,status:"skipped_no_download_url"});continue;}
      const response=await fetch(resourceUrl,{headers:{"Accept":"text/csv,*/*","User-Agent":"PrakirtiBharat/1.0"},signal:AbortSignal.timeout(45000)});
      if(!response.ok)throw new Error("CPCB CSV download failed for "+String(resource.name??resource.id)+" (HTTP "+response.status+")");
      const csvText=(await response.text()).replace(/^\uFEFF/,"");
      if(csvText.length>12_000_000)throw new Error("CPCB resource exceeds the 12 MB safety limit: "+String(resource.name??resource.id));
      if(!csvText.trim()||/^(<(!doctype|html)|\{)/i.test(csvText.trim()))throw new Error("CPCB resource did not return a readable CSV: "+String(resource.name??resource.id));
      const parsed=parseCsvRows(csvText);if(parsed.length<2)throw new Error("CPCB CSV has no data rows: "+String(resource.name??resource.id));
      const headers=parsed[0].map((h:string)=>h.trim());const norm=headers.map(waterHeader);
      const find=(patterns:RegExp[])=>norm.findIndex((h:string)=>patterns.some(p=>p.test(h)));
      const stationName=find([/station.*name/,/monitoring.*station/,/^station$/, /^location name$/, /^site name$/]);
      const stationCode=find([/station.*(id|code|no)/,/^station code$/, /^station id$/]);
      const waterbody=find([/river/,/water body/,/waterbody/,/^lake$/, /reservoir/]);
      const dateIndex=find([/sampling date/,/sample date/,/date of collection/,/collection date/,/^date$/, /sampled on/]);
      const stateIndex=find([/^state$/, /state name/]);const districtIndex=find([/^district$/, /district name/]);
      const latIndex=find([/^latitude$/, /^lat$/]);const lonIndex=find([/^longitude$/, /^long$/, /^lon$/]);
      const parameterIndex=find([/^parameter$/, /^parameter name$/, /^analyte$/, /^determinant$/]);
      const valueIndex=find([/^value$/, /^result$/, /^concentration$/, /^observed value$/]);
      const unitIndex=find([/^unit$/, /^units$/, /measurement unit/]);
      const metadataColumn=(h:string)=>/(station|site|location|river|water body|waterbody|lake|reservoir|state|district|date|sample|latitude|longitude|^lat$|^lon$|^long$|serial|^s no$|record id|station code|station id|^id$|remark|comment|source|parameter name|^parameter$|^analyte$|^determinant$|^value$|^result$|concentration|^unit$|^units$|village|tehsil|block|basin)/.test(h);
      const rows=parsed.slice(1);let measurementCount=0;
      for(const cells of rows){
        const raw:Record<string,string>={};headers.forEach((h:string,i:number)=>raw[h]=String(cells[i]??"").trim());
        const station=stationName>=0?raw[headers[stationName]]:null;
        const stationCodeValue=stationCode>=0?raw[headers[stationCode]]:null;
        const waterbodyValue=waterbody>=0?raw[headers[waterbody]]:null;
        const sampled=dateIndex>=0?waterDate(raw[headers[dateIndex]]):null;
        const lat=latIndex>=0?Number(raw[headers[latIndex]]):NaN;const lon=lonIndex>=0?Number(raw[headers[lonIndex]]):NaN;
        const latitude=Number.isFinite(lat)&&lat>=-90&&lat<=90?lat:null;const longitude=Number.isFinite(lon)&&lon>=-180&&lon<=180?lon:null;
        const state=stateIndex>=0?raw[headers[stateIndex]]:null;const district=districtIndex>=0?raw[headers[districtIndex]]:null;
        const hash=await sha256(item.pkg.id+"|"+resource.id+"|"+JSON.stringify(raw));
        const candidates:{name:string;value:string;unit:string|null;code:string}[]=[];
        if(parameterIndex>=0&&valueIndex>=0){
          const name=raw[headers[parameterIndex]];const value=raw[headers[valueIndex]];
          if(name&&value)candidates.push({name,value,unit:unitIndex>=0?raw[headers[unitIndex]]||null:null,code:waterHeader(name).replace(/\s+/g,"_")});
        }else{
          headers.forEach((h:string,i:number)=>{
            if(metadataColumn(norm[i]))return;const value=String(cells[i]??"").trim();if(!value)return;
            const unit=waterUnit(h);const cleanName=h.replace(/[\[(][^\])]+[\])]/g,"").trim();
            candidates.push({name:cleanName,value,unit,code:waterHeader(cleanName).replace(/\s+/g,"_")||"parameter_"+i});
          });
        }
        for(const itemValue of candidates){
          if(!itemValue.name||!itemValue.value)continue;
          const parsedValue=waterValue(itemValue.value);
          const code=(itemValue.code||"parameter").slice(0,120);
          allRows.push({source_id:source,dataset_type:item.kind,dataset_title:String(item.pkg.title??item.kind),dataset_id:String(item.pkg.id??item.pkg.name),resource_id:String(resource.id??""),resource_name:String(resource.name??""),record_hash:hash,station_name:station||null,station_code:stationCodeValue||null,waterbody_name:waterbodyValue||null,state:state||null,district:district||null,sampled_at:sampled,latitude,longitude,parameter_name:itemValue.name,parameter_code:code,value_numeric:parsedValue.numeric,value_text:parsedValue.text,unit:itemValue.unit,raw_value:itemValue.value,source_url:resourceUrl,raw_record:raw});
          measurementCount++;
        }
      }
      resourceStats.push({dataset:item.kind,resource:String(resource.name??resource.id),rows:rows.length,measurements:measurementCount,status:"parsed"});
    }
    if(!allRows.length)throw new Error("CPCB resources were reached, but no measurement rows could be normalized. No data was written.");
    fetched=allRows.length;upserted=await upsert("water_quality_observations",allRows,"source_id,record_hash,parameter_code");
    const metadata={catalogue_url:"https://nwdp.nwic.gov.in/api/3/action/package_search",dataset_count:packages.length,resource_count:chosen.length,resource_stats:resourceStats,measurement_rows:allRows.length,distinct_parameters:[...new Set(allRows.map(r=>String(r.parameter_code)))].length,ingestion_model:"one row per reported parameter; raw CSV row retained; non-numeric qualifiers retained as text",rotation_window_hours:6};
    await logFinish(run,source,"success",fetched,upserted,undefined,metadata);
    return{source,status:"success",fetched,upserted,metadata};
  }catch(e){const message=String(e);await logFinish(run,source,"failed",fetched,upserted,message,{resource_stats:resourceStats});throw e;}
}

Deno.serve(async (req:Request)=>{
  if(req.method==="OPTIONS") return new Response("ok",{headers:{"access-control-allow-origin":"*","access-control-allow-headers":"authorization, x-client-info, apikey, content-type, x-cron-secret","access-control-allow-methods":"POST, OPTIONS"}});
  if(req.method!=="POST") return json({error:"POST required"},405);
  const supplied=req.headers.get("x-cron-secret")??"";
  if(!supplied) return json({error:"Unauthorized"},401);
  try {
    const hash=await sha256(supplied);
    const authRes=await db(`environmental_sync_auth?select=token_hash&token_hash=eq.${hash}&active=eq.true`);
    if(!authRes.ok || (await authRes.json()).length===0) return json({error:"Unauthorized"},401);
    const results=[]; const errors=[];
    for(const fn of [syncOpenMeteo,syncEonet,syncGbif,syncUsgsEarthquakes,syncOpenAQ,syncFirms,syncCpcbWaterQuality]) {
      try { results.push(await fn()); } catch(e) { errors.push(String(e)); }
    }
    return json({ok:errors.length===0,results,errors,completed_at:new Date().toISOString()},errors.length?207:200);
  } catch(e) { return json({error:"Sync failed",detail:String(e)},500); }
});            const cleanName=h.replace(/\s*\([^)]*\)|\s*\[[^\]]*\]/g,"").trim();

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const PUBLISHABLE_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const encoder = new TextEncoder();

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

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "content-type":"application/json", "access-control-allow-origin":"*", "access-control-allow-headers":"authorization, x-client-info, apikey, content-type, x-cron-secret" } });
}
async function sha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return [...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,"0")).join("");
}
async function db(path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  headers.set("apikey", SERVICE_KEY);
  headers.set("authorization", `Bearer ${SERVICE_KEY}`);
  headers.set("content-type", "application/json");
  return fetch(`${SUPABASE_URL}/rest/v1/${path}`, { ...init, headers });
}
async function upsert(table: string, rows: Record<string, unknown>[], conflict: string) {
  if (!rows.length) return 0;
  let count = 0;
  for (let i=0; i<rows.length; i+=250) {
    const res = await db(`${table}?on_conflict=${conflict}`, {
      method:"POST", headers:{"Prefer":"resolution=merge-duplicates,return=minimal"},
      body:JSON.stringify(rows.slice(i,i+250))
    });
    if (!res.ok) throw new Error(`${table} upsert failed (${res.status}): ${(await res.text()).slice(0,500)}`);
    count += Math.min(250, rows.length-i);
  }
  return count;
}
async function logStart(source_id: string) {
  const r=await db("data_sync_logs",{method:"POST",headers:{"Prefer":"return=representation"},body:JSON.stringify({source_id,status:"running"})});
  if(!r.ok) throw new Error("Unable to create sync log: "+await r.text());
  return (await r.json())[0].id as number;
}
async function logFinish(id:number,source_id:string,status:string,fetched:number,inserted:number,error?:string,metadata?:Record<string,unknown>) {
  const completed=new Date(); const completedAt=completed.toISOString();
  const logUpdate:Record<string,unknown>={completed_at:completedAt,status,records_fetched:fetched,records_inserted:inserted,error_message:error??null};
  if(metadata) logUpdate.metadata=metadata;
  await db(`data_sync_logs?id=eq.${id}`,{method:"PATCH",body:JSON.stringify(logUpdate)});
  const sr=await db(`data_sources?select=sync_frequency_minutes,consecutive_failures&id=eq.${source_id}`);
  const source=(await sr.json())[0]??{}; const frequency=Number(source.sync_frequency_minutes)||180; const ok=status==="success";
  const update:Record<string,unknown>={last_synced_at:completedAt,last_status:status,last_error:error??null,next_sync_at:new Date(completed.getTime()+frequency*60000).toISOString(),consecutive_failures:ok?0:(Number(source.consecutive_failures)||0)+1,updated_at:completedAt};
  if(ok) update.last_success_at=completedAt;
  await db(`data_sources?id=eq.${source_id}`,{method:"PATCH",body:JSON.stringify(update)});
}
async function registerSource(id:string,name:string,url:string,category:string) {
  const r=await db("data_sources?on_conflict=id",{method:"POST",headers:{"Prefer":"resolution=merge-duplicates,return=minimal"},body:JSON.stringify({id,name,provider_url:url,category})});
  if(!r.ok) throw new Error("Unable to register source "+id+": "+await r.text());
}
async function shouldRun(source_id:string):Promise<string|null> {
  const r=await db(`data_sources?select=enabled,last_success_at,sync_frequency_minutes&id=eq.${source_id}`);
  if(!r.ok) throw new Error("Unable to read source schedule: "+await r.text());
  const rows=await r.json(); const source=rows[0];
  if(!source) throw new Error("Source is not registered: "+source_id);
  if(!source.enabled) return "Source is disabled in the registry";
  if(source.last_success_at) {
    const dueAt=Date.parse(source.last_success_at)+(Number(source.sync_frequency_minutes)||180)*60000;
    if(Date.now()<dueAt) return "Not due until "+new Date(dueAt).toISOString();
  }
  return null;
}
async function markSourceSkipped(source_id:string,reason:string) {
  await db(`data_sources?id=eq.${source_id}`,{method:"PATCH",body:JSON.stringify({last_status:"skipped",last_error:reason,updated_at:new Date().toISOString()})});
}
async function syncOpenMeteo() {
  const source="open_meteo"; await registerSource(source,"Open-Meteo Air Quality & Weather","https://open-meteo.com/","air_quality_weather");
  const gate=await shouldRun(source); if(gate) return {source,status:"skipped",reason:gate};
  const run=await logStart(source); let fetched=0,inserted=0;
  try {
    const airRows:Record<string,unknown>[]=[]; const weatherRows:Record<string,unknown>[]=[];
    for (const c of CITIES) {
      const [airRes,weatherRes]=await Promise.all([
        fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${c.lat}&longitude=${c.lon}&current=european_aqi,us_aqi,pm2_5,pm10,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone&timezone=UTC`),
        fetch(`https://api.open-meteo.com/v1/forecast?latitude=${c.lat}&longitude=${c.lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,wind_speed_10m,wind_direction_10m,weather_code&timezone=UTC`)
      ]);
      if(!airRes.ok) throw new Error(`Open-Meteo air quality failed for ${c.name}: ${airRes.status}`);
      if(!weatherRes.ok) throw new Error(`Open-Meteo weather failed for ${c.name}: ${weatherRes.status}`);
      const a=await airRes.json(), w=await weatherRes.json();
      if(a.current) airRows.push({source_id:source,location_id:c.id,location_name:c.name,country_code:"IN",latitude:c.lat,longitude:c.lon,observed_at:new Date(a.current.time).toISOString(),european_aqi:a.current.european_aqi,us_aqi:a.current.us_aqi,pm2_5:a.current.pm2_5,pm10:a.current.pm10,carbon_monoxide:a.current.carbon_monoxide,nitrogen_dioxide:a.current.nitrogen_dioxide,sulphur_dioxide:a.current.sulphur_dioxide,ozone:a.current.ozone});
      if(w.current) weatherRows.push({source_id:source,location_id:c.id,location_name:c.name,country_code:"IN",latitude:c.lat,longitude:c.lon,observed_at:new Date(w.current.time).toISOString(),temperature_c:w.current.temperature_2m,relative_humidity_pct:w.current.relative_humidity_2m,apparent_temperature_c:w.current.apparent_temperature,precipitation_mm:w.current.precipitation,wind_speed_kmh:w.current.wind_speed_10m,wind_direction_deg:w.current.wind_direction_10m,weather_code:w.current.weather_code});
    }
    fetched=airRows.length+weatherRows.length;
    inserted=await upsert("air_quality_readings",airRows,"source_id,location_id,observed_at");
    inserted+=await upsert("weather_readings",weatherRows,"source_id,location_id,observed_at");
    await logFinish(run,source,"success",fetched,inserted);
    return {source,status:"success",fetched,inserted};
  } catch(e) { const msg=String(e); await logFinish(run,source,"failed",fetched,inserted,msg); throw e; }
}
async function syncEonet() {
  const source="nasa_eonet"; await registerSource(source,"NASA Earth Observatory Natural Event Tracker","https://eonet.gsfc.nasa.gov/","natural_events");
  const gate=await shouldRun(source); if(gate) return {source,status:"skipped",reason:gate};
  const run=await logStart(source); let fetched=0,inserted=0;
  try {
    const res=await fetch("https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=200");
    if(!res.ok) throw new Error("NASA EONET failed: "+res.status);
    const payload=await res.json(); const rows=(payload.events??[]).map((e:any)=>{
      const g=(e.geometry??[]).filter((x:any)=>x.type==="Point").slice(-1)[0];
      const coords=g?.coordinates;
      return {source_id:source,external_id:String(e.id),title:e.title,category:e.categories?.[0]?.title??null,description:e.description??null,event_status:e.closed?"closed":"open",event_date:g?.date??null,longitude:Array.isArray(coords)?coords[0]:null,latitude:Array.isArray(coords)?coords[1]:null,source_url:e.sources?.[0]?.url??null,raw_data:e,updated_at:new Date().toISOString()};
    });
    fetched=rows.length; inserted=await upsert("natural_events",rows,"source_id,external_id");
    await logFinish(run,source,"success",fetched,inserted);
    return {source,status:"success",fetched,inserted};
  } catch(e) { const msg=String(e); await logFinish(run,source,"failed",fetched,inserted,msg); throw e; }
}
async function syncGbif() {
  const source="gbif"; await registerSource(source,"GBIF Biodiversity Occurrence API","https://api.gbif.org/v1/","biodiversity");
  const gate=await shouldRun(source); if(gate) return {source,status:"skipped",reason:gate};
  const run=await logStart(source); let fetched=0,inserted=0;
  try {
    const today=new Date().toISOString().slice(0,10);
    const since=new Date(Date.now()-13*24*60*60*1000).toISOString().slice(0,10);
    const pageLimit=300,maxPages=3;
    const allResults:any[]=[];
    let apiTotalCount=0,pagesRequested=0;
    for(let page=0;page<maxPages;page++){
      const params=new URLSearchParams({country:"IN",hasCoordinate:"true",eventDate:since+","+today,limit:String(pageLimit),offset:String(page*pageLimit)});
      const res=await fetch("https://api.gbif.org/v1/occurrence/search?"+params.toString(),{headers:{"Accept":"application/json","User-Agent":"PrakirtiBharat/1.0"}});
      if(!res.ok) throw new Error("GBIF API failed: "+res.status+" on page "+(page+1));
      pagesRequested++;
      const payload=await res.json();
      apiTotalCount=Number(payload.count??0);
      const pageResults=Array.isArray(payload.results)?payload.results:[];
      allResults.push(...pageResults);
      if(allResults.length>=apiTotalCount||pageResults.length<pageLimit)break;
    }
    const rows=allResults.filter((o:any)=>Number.isFinite(o.decimalLatitude)&&Number.isFinite(o.decimalLongitude)).map((o:any)=>({source_id:source,external_id:String(o.key),scientific_name:o.scientificName??null,common_name:o.vernacularName??null,kingdom:o.kingdom??null,taxon_rank:o.taxonRank??null,observed_at:o.eventDate?new Date(o.eventDate).toISOString():null,latitude:o.decimalLatitude,longitude:o.decimalLongitude,locality:o.locality??null,basis_of_record:o.basisOfRecord??null,source_url:o.key?"https://www.gbif.org/occurrence/"+o.key:null,raw_data:o}));
    fetched=rows.length; inserted=await upsert("biodiversity_observations",rows,"source_id,external_id");
    const latestObservationAt=rows.map((r:any)=>r.observed_at).filter(Boolean).sort().slice(-1)[0]??null;
    const metadata={query_window_days:14,event_date_from:since,event_date_to:today,api_total_count:apiTotalCount,returned_count:allResults.length,coordinate_valid_count:rows.length,latest_observation_at:latestObservationAt,empty_result:rows.length===0,truncated:apiTotalCount>allResults.length,pages_requested:pagesRequested};
    await logFinish(run,source,"success",fetched,inserted,undefined,metadata);
    return {source,status:"success",fetched,inserted,metadata};
  } catch(e) { const msg=String(e); await logFinish(run,source,"failed",fetched,inserted,msg); throw e; }
}

async function syncUsgsEarthquakes() {
  const source="usgs_earthquakes";
  await registerSource(source,"USGS Earthquake Hazards Program","https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_week.geojson","earthquakes");
  const gate=await shouldRun(source);
  if(gate) return {source,status:"skipped",reason:gate};
  const run=await logStart(source);
  let fetched=0,inserted=0;
  try {
    const res=await fetch("https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_week.geojson",{headers:{"Accept":"application/geo+json"}});
    if(!res.ok) throw new Error("USGS earthquake feed failed: "+res.status);
    const payload=await res.json();
    const rows=(payload.features??[]).flatMap((feature:any)=>{
      const p=feature.properties??{};
      const coords=feature.geometry?.coordinates;
      if(!Array.isArray(coords)||coords.length<2) return [];
      const longitude=Number(coords[0]),latitude=Number(coords[1]),depthKm=Number(coords[2]);
      // India-region bounding box. Border-region events are intentionally retained and identified as source records.
      if(!Number.isFinite(latitude)||!Number.isFinite(longitude)||latitude<6||latitude>38||longitude<68||longitude>98) return [];
      if(!Number.isFinite(Number(p.time))) return [];
      return [{
        source_id:source,
        external_id:String(feature.id),
        title:String(p.title??"Earthquake"),
        category:"Earthquake",
        description:[p.place,p.mag!=null?"Magnitude "+p.mag:null,Number.isFinite(depthKm)?"Depth "+depthKm+" km":null].filter(Boolean).join(" · "),
        event_status:String(p.status??"reported"),
        event_date:new Date(Number(p.time)).toISOString(),
        latitude,longitude,
        source_url:p.url??null,
        raw_data:feature,
        updated_at:new Date().toISOString()
      }];
    });
    fetched=rows.length;
    inserted=await upsert("natural_events",rows,"source_id,external_id");
    await logFinish(run,source,"success",fetched,inserted);
    return {source,status:"success",fetched,inserted};
  } catch(e) {
    const msg=String(e);
    await logFinish(run,source,"failed",fetched,inserted,msg);
    throw e;
  }
}

async function mapLimit<T, R>(items: T[], concurrency: number, worker: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const runners = Array.from({length: Math.min(concurrency, items.length)}, async () => {
    while (true) {
      const index = next++;
      if (index >= items.length) return;
      results[index] = await worker(items[index]);
    }
  });
  await Promise.all(runners);
  return results;
}
function retryDelay(response:Response|undefined,attempt:number):number {
  const retryAfter=response?.headers.get("retry-after");
  if(retryAfter) {
    const seconds=Number(retryAfter);
    if(Number.isFinite(seconds)) return Math.min(20000,Math.max(250,seconds*1000));
    const date=Date.parse(retryAfter);
    if(Number.isFinite(date)) return Math.min(20000,Math.max(250,date-Date.now()));
  }
  return Math.min(12000,750*(2**attempt))+Math.floor(Math.random()*300);
}
async function fetchOpenAQWithRetry(url:string,headers:Record<string,string>):Promise<Response> {
  const retryable=new Set([408,425,500,502,503,504]);
  let lastError:unknown;
  for(let attempt=0;attempt<4;attempt++) {
    let response:Response|undefined;
    try {
      response=await fetch(url,{headers,signal:AbortSignal.timeout(15000)});
      if(response.ok || !retryable.has(response.status) || attempt===3) return response;
    } catch(error) {
      lastError=error;
      if(attempt===3) throw new Error("Network/timeout after 4 attempts: "+String(error).slice(0,240));
    }
    await new Promise(resolve=>setTimeout(resolve,retryDelay(response,attempt)));
  }
  throw new Error("OpenAQ request exhausted retries: "+String(lastError??"unknown error"));
}
async function syncOpenAQ() {
  const source = "openaq";
  await registerSource(source,"OpenAQ Ground Monitoring Network","https://api.openaq.org/v3/","ground_air_quality");
  const key = Deno.env.get("OPENAQ_API_KEY");
  if (!key) { await markSourceSkipped(source,"OPENAQ_API_KEY is not configured"); return {source,status:"skipped",reason:"OPENAQ_API_KEY is not configured"}; }
  const gate=await shouldRun(source); if(gate) return {source,status:"skipped",reason:gate};
  const run = await logStart(source);
  let fetched = 0, inserted = 0, failures = 0;
  try {
    const headers = {"X-API-Key":key,"Accept":"application/json"};
    const locationsRes = await fetch("https://api.openaq.org/v3/locations?iso=IN&limit=100&page=1&order_by=id&sort_order=desc", {headers});
    if (!locationsRes.ok) throw new Error("OpenAQ locations failed ("+locationsRes.status+"): "+(await locationsRes.text()).slice(0,300));
    const locationsPayload = await locationsRes.json();
    const locations = (locationsPayload.results ?? []).filter((l:any) => Number.isInteger(l.id));
    const locationRows = locations.map((l:any) => ({
      external_id:l.id, name:l.name ?? ("OpenAQ location "+l.id), locality:l.locality ?? null,
      country_code:l.country?.code ?? "IN", timezone:l.timezone ?? null,
      provider_name:l.provider?.name ?? null, owner_name:l.owner?.name ?? null,
      latitude:l.coordinates?.latitude ?? null, longitude:l.coordinates?.longitude ?? null,
      is_mobile:Boolean(l.isMobile), is_monitor:l.isMonitor !== false,
      first_seen_at:l.datetimeFirst?.utc ?? null, last_seen_at:l.datetimeLast?.utc ?? null,
      source_url:"https://explore.openaq.org/locations/"+l.id, raw_data:l,
      synced_at:new Date().toISOString(), updated_at:new Date().toISOString()
    }));
    fetched += locationRows.length;
    inserted += await upsert("openaq_locations",locationRows,"external_id");

    const sensorRows:Record<string,unknown>[] = [];
    for (const l of locations) {
      for (const s of (l.sensors ?? [])) {
        if (!Number.isInteger(s.id) || !Number.isInteger(l.id)) continue;
        sensorRows.push({
          external_id:s.id, location_external_id:l.id, name:s.name ?? null,
          parameter_name:s.parameter?.name ?? "unknown",
          parameter_display_name:s.parameter?.displayName ?? null,
          parameter_units:s.parameter?.units ?? null,
          parameter_description:s.parameter?.description ?? null,
          manufacturer_name:s.manufacturer?.name ?? null,
          model_name:s.instrument?.name ?? null, is_mobile:Boolean(l.isMobile),
          raw_data:s, synced_at:new Date().toISOString(), updated_at:new Date().toISOString()
        });
      }
    }
    fetched += sensorRows.length;
    inserted += await upsert("openaq_sensors",sensorRows,"external_id");

    if(!locations.length) throw new Error("OpenAQ returned zero India locations; refusing to mark source successful.");
    const batchSize=40;
    const cycle=Math.floor(Date.now()/(3*60*60*1000));
    const batchCount=Math.max(1,Math.ceil(locations.length/batchSize));
    const batchIndex=cycle%batchCount;
    const batchStart=batchIndex*batchSize;
    const batchLocations=locations.slice(batchStart,batchStart+batchSize);
    const measurementRows:Record<string,unknown>[]=[];
    const failedLocations:{location_id:number,error:string}[]=[];
    let rateLimited=false;
    let processedCount=0;
    for(let index=0;index<batchLocations.length;index++) {
      const l:any=batchLocations[index];
      if(index>0) await new Promise(resolve=>setTimeout(resolve,1100));
      const endpoint="https://api.openaq.org/v3/locations/"+l.id+"/latest";
      try {
        const res=await fetchOpenAQWithRetry(endpoint,headers);
        if(res.status===429) {
          const body=(await res.text()).slice(0,350);
          failedLocations.push({location_id:l.id,error:"HTTP 429 rate limit: "+body});
          rateLimited=true;
          break;
        }
        if(!res.ok) {
          const body=(await res.text()).slice(0,350);
          throw new Error("HTTP "+res.status+(body?": "+body:""));
        }
        const payload=await res.json();
        const sensorMap=new Map<number,any>((l.sensors??[]).map((s:any)=>[s.id,s]));
        const rows=(payload.results??[]).flatMap((m:any)=>{
          const sensorId=Number(m.sensorsId);
          const sensor=sensorMap.get(sensorId);
          const observed=m.datetime?.utc;
          const value=Number(m.value);
          if(!Number.isInteger(sensorId)||!observed||!Number.isFinite(value)||!Number.isFinite(Date.parse(observed))) return [];
          const lat=m.coordinates?.latitude??l.coordinates?.latitude??null;
          const lon=m.coordinates?.longitude??l.coordinates?.longitude??null;
          return [{
            sensor_external_id:sensorId,location_external_id:l.id,
            parameter_name:sensor?.parameter?.name??"unknown",
            parameter_units:sensor?.parameter?.units??null,value,
            observed_at:new Date(observed).toISOString(),latitude:lat,longitude:lon,
            source_url:"https://explore.openaq.org/locations/"+l.id,raw_data:m
          }];
        });
        measurementRows.push(...rows);
        processedCount++;
      } catch(e) {
        failedLocations.push({location_id:l.id,error:String(e).slice(0,500)});
        processedCount++;
      }
    }
    const deferredLocations=rateLimited?batchLocations.slice(processedCount+1).map((l:any)=>l.id):[];
    failures=failedLocations.length;
    fetched+=measurementRows.length;
    inserted+=await upsert("openaq_measurements",measurementRows,"sensor_external_id,observed_at");
    const status=failures===0&&processedCount===batchLocations.length?"success":failures>=batchLocations.length?"failed":"partial";
    const err=failures?failures+" of "+batchLocations.length+" selected location latest requests failed"+(rateLimited?"; batch halted on 429":""):"";
    const metadata={
      total_location_count:locations.length,batch_location_count:batchLocations.length,batch_index:batchIndex,
      batch_count:batchCount,location_range:{start:batchStart,end:batchStart+batchLocations.length-1},
      processed_location_count:processedCount,sensor_count:sensorRows.length,measurement_count:measurementRows.length,
      failed_location_count:failures,failed_locations:failedLocations,
      rate_limited:rateLimited,deferred_location_ids:deferredLocations,
      refresh_rotation_hours:batchCount*3,request_pacing_ms:1100,
      retry_policy:{max_attempts:4,retryable_http_statuses:[408,425,500,502,503,504],"429_behavior":"halt batch; resume on next scheduled run"}
    };
    await logFinish(run,source,status,fetched,inserted,err||undefined,metadata);
    return {source,status,locations:locationRows.length,sensors:sensorRows.length,measurements:measurementRows.length,selected_locations:batchLocations.length,batch_index:batchIndex,batch_count:batchCount,processed_locations:processedCount,failed_locations:failures,failed_location_details:failedLocations,rate_limited:rateLimited,upserted:inserted};
  } catch(e) {
    const msg=String(e);
    await logFinish(run,source,"failed",fetched,inserted,msg);
    throw e;
  }
}

async function syncFirms() {
  const source="nasa_firms"; await registerSource(source,"NASA FIRMS Active Fire Data","https://firms.modaps.eosdis.nasa.gov/","fire");
  const key=Deno.env.get("NASA_FIRMS_MAP_KEY");
  if(!key) { await markSourceSkipped(source,"NASA_FIRMS_MAP_KEY is not configured"); return {source,status:"skipped",reason:"NASA_FIRMS_MAP_KEY is not configured"}; }
  const gate=await shouldRun(source); if(gate) return {source,status:"skipped",reason:gate};
  const run=await logStart(source); let fetched=0,inserted=0;
  try {
    const url=`https://firms.modaps.eosdis.nasa.gov/api/area/csv/${key}/VIIRS_SNPP_NRT/68,6,98,36/1`;
    const res=await fetch(url); if(!res.ok) throw new Error("NASA FIRMS failed: "+res.status);
    const csvText=(await res.text()).replace(/^\uFEFF/,"").trim();
    const csv=csvText?csvText.split(/\r?\n/):[];
    const headers=(csv.shift()??"").split(",").map((h:string)=>h.trim());
    const requiredHeaders=["latitude","longitude","acq_date","acq_time","satellite"];
    const missingHeaders=requiredHeaders.filter(h=>!headers.includes(h));
    if(missingHeaders.length) throw new Error("NASA FIRMS returned an unexpected response; missing CSV columns: "+missingHeaders.join(", ")+". Response begins: "+csvText.slice(0,220));
    const rows=csv.filter(line=>line.trim().length>0).map(line=>{const v=line.split(",");const o=Object.fromEntries(headers.map((h,i)=>[h,v[i]]));const lat=Number(o.latitude),lon=Number(o.longitude);const dt=String(o.acq_date??"")+"T"+String(o.acq_time??"0000").padStart(4,"0").slice(0,2)+":"+String(o.acq_time??"0000").padStart(4,"0").slice(2,4)+":00Z";return {source_id:source,external_id:[o.latitude,o.longitude,o.acq_date,o.acq_time,o.satellite].join("_"),latitude:lat,longitude:lon,detected_at:dt,confidence:o.confidence??null,brightness:o.bright_ti4?Number(o.bright_ti4):null,satellite:o.satellite??null,instrument:o.instrument??null,frp:o.frp?Number(o.frp):null,country_code:"IN",raw_data:o};}).filter((r:any)=>Number.isFinite(r.latitude)&&Number.isFinite(r.longitude)&&!Number.isNaN(Date.parse(r.detected_at)));
    fetched=rows.length; inserted=await upsert("fire_detections",rows,"source_id,external_id");
    const metadata={sensor:"VIIRS_SNPP_NRT",area:{west:68,south:6,east:98,north:36},day_range:1,empty_result:rows.length===0,validated_csv_headers:headers};
    await logFinish(run,source,"success",fetched,inserted,undefined,metadata);
    return {source,status:"success",fetched,inserted,empty_result:rows.length===0,metadata};
  } catch(e) { const msg=String(e); await logFinish(run,source,"failed",fetched,inserted,msg); throw e; }
}

function parseCsvRows(text:string):string[][] {
  const rows:string[][]=[]; let row:string[]=[]; let cell=""; let quoted=false;
  for(let i=0;i<text.length;i++){
    const ch=text[i];
    if(quoted){if(ch==='"'&&text[i+1]==='"'){cell+='"';i++;}else if(ch==='"')quoted=false;else cell+=ch;}
    else if(ch==='"')quoted=true;
    else if(ch===","){row.push(cell);cell="";}
    else if(ch==="\n"){row.push(cell.replace(/\r$/,""));if(row.some(v=>v.trim()))rows.push(row);row=[];cell="";}
    else cell+=ch;
  }
  row.push(cell.replace(/\r$/,""));if(row.some(v=>v.trim()))rows.push(row);
  return rows;
}
function waterHeader(value:string):string {
  return value.toLowerCase().replace(/\u00a0/g," ").replace(/[^a-z0-9]+/g," ").trim();
}
function waterDate(value:string):string|null {
  const v=value.trim(); if(!v)return null;
  const m=v.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/);
  if(m){const day=Number(m[1]),month=Number(m[2]),year=Number(m[3]);const d=new Date(Date.UTC(year,month-1,day));if(d.getUTCFullYear()===year&&d.getUTCMonth()===month-1&&d.getUTCDate()===day)return d.toISOString().slice(0,10);return null;}
  const d=new Date(v);return Number.isNaN(d.getTime())?null:d.toISOString().slice(0,10);
}
function waterValue(value:string):{numeric:number|null;text:string|null} {
  const v=value.trim();if(!v)return{numeric:null,text:null};
  if(/^(ND|BDL|BQL|NA|N\/A|not detected|below detection limit)$/i.test(v)||/^[<>]/.test(v))return{numeric:null,text:v};
  if(/^-?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(v)){const n=Number(v);return Number.isFinite(n)?{numeric:n,text:null}:{numeric:null,text:v};}
  return{numeric:null,text:v};
}
function waterUnit(header:string):string|null {
  const m=header.match(/\(([^)]+)\)\s*$/)??header.match(/\[([^\]]+)\]\s*$/);
  if(m)return m[1].trim();
  const u=header.match(/(mg\s*\/?\s*l|ug\s*\/?\s*l|µg\s*\/?\s*l|ppm|ppb|ntu|mpn\s*\/?\s*100\s*ml|°\s*c|deg\s*c|cfu\s*\/?\s*ml)/i);
  return u?.[1]?.replace(/\s+/g," ").trim()??null;
}
async function syncCpcbWaterQuality() {
  const source="cpcb_nwdp";
  await registerSource(source,"CPCB Surface Water Quality · National Water Data Portal","https://nwdp.nwic.gov.in/en/organization/cpcb","water_quality");
  const gate=await shouldRun(source);if(gate)return{source,status:"skipped",reason:gate};
  const run=await logStart(source);let fetched=0,upserted=0;
  const resourceStats:{dataset:string;resource:string;rows:number;measurements:number;status:string}[]=[];
  try{
    const searchUrl="https://nwdp.nwic.gov.in/api/3/action/package_search?q=Surface%20Water%20Quality%20CPCB&rows=100";
    const searchRes=await fetch(searchUrl,{headers:{"Accept":"application/json","User-Agent":"PrakirtiBharat/1.0"},signal:AbortSignal.timeout(20000)});
    if(!searchRes.ok)throw new Error("NWDP catalogue API returned HTTP "+searchRes.status);
    const searchPayload=await searchRes.json();
    if(searchPayload.success!==true)throw new Error("NWDP catalogue API did not return success: "+JSON.stringify(searchPayload.error??{}).slice(0,300));
    const packages=(searchPayload.result?.results??[]).filter((p:any)=>/surface water quality/i.test(String(p.title??""))&&/(cpcb|central pollution control board)/i.test(String(p.title??"")+" "+String(p.organization?.title??"")));
    if(!packages.length)throw new Error("NWDP catalogue search returned no CPCB surface-water-quality datasets.");
    const kinds=["physical","chemical","biological"];
    const chosen:{pkg:any;resource:any;kind:string}[]=[];
    for(const kind of kinds){
      const pkg=packages.find((p:any)=>String(p.title??"").toLowerCase().includes(kind));
      if(!pkg)continue;
      let resources=Array.isArray(pkg.resources)?pkg.resources:[];
      if(!resources.length){
        const detail=await fetch("https://nwdp.nwic.gov.in/api/3/action/package_show?id="+encodeURIComponent(String(pkg.id??pkg.name)),{headers:{"Accept":"application/json"},signal:AbortSignal.timeout(15000)});
        if(!detail.ok)throw new Error("NWDP dataset metadata request failed for "+kind+" ("+detail.status+")");
        const body=await detail.json();if(body.success!==true)throw new Error("NWDP dataset metadata unavailable for "+kind);
        resources=body.result?.resources??[];
      }
      const csvs=resources.filter((r:any)=>String(r.format??"").toLowerCase().includes("csv")||/\.csv(?:$|\?)/i.test(String(r.url??"")));
      const current=csvs.filter((r:any)=>/2021|2022|2023|2024|2025|2026|2027|2028|2029|2030/.test(String(r.name??"")+" "+String(r.description??"")));
      const pool=(current.length?current:csvs.filter((r:any)=>!/1961\s*[-–]\s*2020/i.test(String(r.name??"")+" "+String(r.description??"")))).sort((a:any,b:any)=>String(a.name??"").localeCompare(String(b.name??"")));
      if(!pool.length)continue;
      const bucket=Math.floor(Date.now()/(6*60*60*1000));
      const start=(bucket*2)%pool.length;
      for(let i=0;i<Math.min(2,pool.length);i++)chosen.push({pkg,resource:pool[(start+i)%pool.length],kind});
    }
    if(!chosen.length)throw new Error("CPCB datasets were found, but no current CSV resources were available.");
    const allRows:Record<string,unknown>[]=[];
    for(const item of chosen){
      const resource=item.resource;const resourceUrl=String(resource.url??resource.download_url??"");
      if(!/^https:\/\//i.test(resourceUrl)){resourceStats.push({dataset:item.kind,resource:String(resource.name??resource.id),rows:0,measurements:0,status:"skipped_no_download_url"});continue;}
      const response=await fetch(resourceUrl,{headers:{"Accept":"text/csv,*/*","User-Agent":"PrakirtiBharat/1.0"},signal:AbortSignal.timeout(45000)});
      if(!response.ok)throw new Error("CPCB CSV download failed for "+String(resource.name??resource.id)+" (HTTP "+response.status+")");
      const csvText=(await response.text()).replace(/^\uFEFF/,"");
      if(csvText.length>12_000_000)throw new Error("CPCB resource exceeds the 12 MB safety limit: "+String(resource.name??resource.id));
      if(!csvText.trim()||/^(<(!doctype|html)|\{)/i.test(csvText.trim()))throw new Error("CPCB resource did not return a readable CSV: "+String(resource.name??resource.id));
      const parsed=parseCsvRows(csvText);if(parsed.length<2)throw new Error("CPCB CSV has no data rows: "+String(resource.name??resource.id));
      const headers=parsed[0].map((h:string)=>h.trim());const norm=headers.map(waterHeader);
      const find=(patterns:RegExp[])=>norm.findIndex((h:string)=>patterns.some(p=>p.test(h)));
      const stationName=find([/station.*name/,/monitoring.*station/,/^station$/, /^location name$/, /^site name$/]);
      const stationCode=find([/station.*(id|code|no)/,/^station code$/, /^station id$/]);
      const waterbody=find([/river/,/water body/,/waterbody/,/^lake$/, /reservoir/]);
      const dateIndex=find([/sampling date/,/sample date/,/date of collection/,/collection date/,/^date$/, /sampled on/]);
      const stateIndex=find([/^state$/, /state name/]);const districtIndex=find([/^district$/, /district name/]);
      const latIndex=find([/^latitude$/, /^lat$/]);const lonIndex=find([/^longitude$/, /^long$/, /^lon$/]);
      const parameterIndex=find([/^parameter$/, /^parameter name$/, /^analyte$/, /^determinant$/]);
      const valueIndex=find([/^value$/, /^result$/, /^concentration$/, /^observed value$/]);
      const unitIndex=find([/^unit$/, /^units$/, /measurement unit/]);
      const metadataColumn=(h:string)=>/(station|site|location|river|water body|waterbody|lake|reservoir|state|district|date|sample|latitude|longitude|^lat$|^lon$|^long$|serial|^s no$|record id|station code|station id|^id$|remark|comment|source|parameter name|^parameter$|^analyte$|^determinant$|^value$|^result$|concentration|^unit$|^units$|village|tehsil|block|basin)/.test(h);
      const rows=parsed.slice(1);let measurementCount=0;
      for(const cells of rows){
        const raw:Record<string,string>={};headers.forEach((h:string,i:number)=>raw[h]=String(cells[i]??"").trim());
        const station=stationName>=0?raw[headers[stationName]]:null;
        const stationCodeValue=stationCode>=0?raw[headers[stationCode]]:null;
        const waterbodyValue=waterbody>=0?raw[headers[waterbody]]:null;
        const sampled=dateIndex>=0?waterDate(raw[headers[dateIndex]]):null;
        const lat=latIndex>=0?Number(raw[headers[latIndex]]):NaN;const lon=lonIndex>=0?Number(raw[headers[lonIndex]]):NaN;
        const latitude=Number.isFinite(lat)&&lat>=-90&&lat<=90?lat:null;const longitude=Number.isFinite(lon)&&lon>=-180&&lon<=180?lon:null;
        const state=stateIndex>=0?raw[headers[stateIndex]]:null;const district=districtIndex>=0?raw[headers[districtIndex]]:null;
        const hash=await sha256(item.pkg.id+"|"+resource.id+"|"+JSON.stringify(raw));
        const candidates:{name:string;value:string;unit:string|null;code:string}[]=[];
        if(parameterIndex>=0&&valueIndex>=0){
          const name=raw[headers[parameterIndex]];const value=raw[headers[valueIndex]];
          if(name&&value)candidates.push({name,value,unit:unitIndex>=0?raw[headers[unitIndex]]||null:null,code:waterHeader(name).replace(/\s+/g,"_")});
        }else{
          headers.forEach((h:string,i:number)=>{
            if(metadataColumn(norm[i]))return;const value=String(cells[i]??"").trim();if(!value)return;
            const unit=waterUnit(h);const cleanName=h.replace(/[\[(][^\])]+[\])]/g,"").trim();
            candidates.push({name:cleanName,value,unit,code:waterHeader(cleanName).replace(/\s+/g,"_")||"parameter_"+i});
          });
        }
        for(const itemValue of candidates){
          if(!itemValue.name||!itemValue.value)continue;
          const parsedValue=waterValue(itemValue.value);
          const code=(itemValue.code||"parameter").slice(0,120);
          allRows.push({source_id:source,dataset_type:item.kind,dataset_title:String(item.pkg.title??item.kind),dataset_id:String(item.pkg.id??item.pkg.name),resource_id:String(resource.id??""),resource_name:String(resource.name??""),record_hash:hash,station_name:station||null,station_code:stationCodeValue||null,waterbody_name:waterbodyValue||null,state:state||null,district:district||null,sampled_at:sampled,latitude,longitude,parameter_name:itemValue.name,parameter_code:code,value_numeric:parsedValue.numeric,value_text:parsedValue.text,unit:itemValue.unit,raw_value:itemValue.value,source_url:resourceUrl,raw_record:raw});
          measurementCount++;
        }
      }
      resourceStats.push({dataset:item.kind,resource:String(resource.name??resource.id),rows:rows.length,measurements:measurementCount,status:"parsed"});
    }
    if(!allRows.length)throw new Error("CPCB resources were reached, but no measurement rows could be normalized. No data was written.");
    fetched=allRows.length;upserted=await upsert("water_quality_observations",allRows,"source_id,record_hash,parameter_code");
    const metadata={catalogue_url:"https://nwdp.nwic.gov.in/api/3/action/package_search",dataset_count:packages.length,resource_count:chosen.length,resource_stats:resourceStats,measurement_rows:allRows.length,distinct_parameters:[...new Set(allRows.map(r=>String(r.parameter_code)))].length,ingestion_model:"one row per reported parameter; raw CSV row retained; non-numeric qualifiers retained as text",rotation_window_hours:6};
    await logFinish(run,source,"success",fetched,upserted,undefined,metadata);
    return{source,status:"success",fetched,upserted,metadata};
  }catch(e){const message=String(e);await logFinish(run,source,"failed",fetched,upserted,message,{resource_stats:resourceStats});throw e;}
}

Deno.serve(async (req:Request)=>{
  if(req.method==="OPTIONS") return new Response("ok",{headers:{"access-control-allow-origin":"*","access-control-allow-headers":"authorization, x-client-info, apikey, content-type, x-cron-secret","access-control-allow-methods":"POST, OPTIONS"}});
  if(req.method!=="POST") return json({error:"POST required"},405);
  const supplied=req.headers.get("x-cron-secret")??"";
  if(!supplied) return json({error:"Unauthorized"},401);
  try {
    const hash=await sha256(supplied);
    const authRes=await db(`environmental_sync_auth?select=token_hash&token_hash=eq.${hash}&active=eq.true`);
    if(!authRes.ok || (await authRes.json()).length===0) return json({error:"Unauthorized"},401);
    const results=[]; const errors=[];
    for(const fn of [syncOpenMeteo,syncEonet,syncGbif,syncUsgsEarthquakes,syncOpenAQ,syncFirms,syncCpcbWaterQuality]) {
      try { results.push(await fn()); } catch(e) { errors.push(String(e)); }
    }
    return json({ok:errors.length===0,results,errors,completed_at:new Date().toISOString()},errors.length?207:200);
  } catch(e) { return json({error:"Sync failed",detail:String(e)},500); }
});
