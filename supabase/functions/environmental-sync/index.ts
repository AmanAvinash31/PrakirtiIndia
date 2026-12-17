import { usgsEarthquakeConnector } from "../_shared/connectors/usgs-earthquakes.ts";
import { nasaEonetConnector } from "../_shared/connectors/nasa-eonet.ts";
import { gbifConnector } from "../_shared/connectors/gbif.ts";
import { openMeteoConnector } from "../_shared/connectors/open-meteo.ts";
import { createNasaFirmsConnector } from "../_shared/connectors/nasa-firms.ts";
import { cpcbNwdpConnector } from "../_shared/connectors/cpcb-nwdp.ts";
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const PUBLISHABLE_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const encoder = new TextEncoder();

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
  const source=openMeteoConnector.sourceId;
  await registerSource(source,"Open-Meteo Air Quality & Weather","https://open-meteo.com/","air_quality_weather");
  const gate=await shouldRun(source);
  if(gate) return {source,status:"skipped",reason:gate};
  const run=await logStart(source);
  let fetched=0,inserted=0;
  try {
    const {records,metadata}=await openMeteoConnector.fetch();
    const airRows=records.filter(record=>record.table==="air_quality_readings").map(record=>record.row);
    const weatherRows=records.filter(record=>record.table==="weather_readings").map(record=>record.row);
    fetched=records.length;
    inserted=await upsert("air_quality_readings",airRows,"source_id,location_id,observed_at");
    inserted+=await upsert("weather_readings",weatherRows,"source_id,location_id,observed_at");
    await logFinish(run,source,"success",fetched,inserted,undefined,metadata);
    return {source,status:"success",fetched,inserted,metadata};
  } catch(e) {
    const msg=String(e);
    await logFinish(run,source,"failed",fetched,inserted,msg);
    throw e;
  }
}
async function syncEonet() {
  const source=nasaEonetConnector.sourceId;
  await registerSource(source,"NASA Earth Observatory Natural Event Tracker","https://eonet.gsfc.nasa.gov/","natural_events");
  const gate=await shouldRun(source);
  if(gate) return {source,status:"skipped",reason:gate};
  const run=await logStart(source);
  let fetched=0,inserted=0;
  try {
    const {records,metadata}=await nasaEonetConnector.fetch();
    fetched=records.length;
    inserted=await upsert("natural_events",records,"source_id,external_id");
    await logFinish(run,source,"success",fetched,inserted,undefined,metadata);
    return {source,status:"success",fetched,inserted,metadata};
  } catch(e) {
    const msg=String(e);
    await logFinish(run,source,"failed",fetched,inserted,msg);
    throw e;
  }
}
async function syncGbif() {
  const source=gbifConnector.sourceId;
  await registerSource(source,"GBIF Biodiversity Occurrence API","https://api.gbif.org/v1/","biodiversity");
  const gate=await shouldRun(source);
  if(gate) return {source,status:"skipped",reason:gate};
  const run=await logStart(source);
  let fetched=0,inserted=0;
  try {
    const {records,metadata}=await gbifConnector.fetch();
    fetched=records.length;
    inserted=await upsert("biodiversity_observations",records,"source_id,external_id");
    await logFinish(run,source,"success",fetched,inserted,undefined,metadata);
    return {source,status:"success",fetched,inserted,metadata};
  } catch(e) {
    const msg=String(e);
    await logFinish(run,source,"failed",fetched,inserted,msg);
    throw e;
  }
}
async function syncUsgsEarthquakes() {
  const source="usgs_earthquakes";
  await registerSource(source,"USGS Earthquake Hazards Program","https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_week.geojson","earthquakes");
  const gate=await shouldRun(source);
  if(gate) return {source,status:"skipped",reason:gate};
  const run=await logStart(source);
  let fetched=0,inserted=0;
  try {
    const {records,metadata}=await usgsEarthquakeConnector.fetch();
    fetched=records.length;
    inserted=await upsert("natural_events",records,"source_id,external_id");
    await logFinish(run,source,"success",fetched,inserted,undefined,metadata);
    return {source,status:"success",fetched,inserted,metadata};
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
  const source="nasa_firms";
  await registerSource(source,"NASA FIRMS Active Fire Data","https://firms.modaps.eosdis.nasa.gov/","fire");
  const key=Deno.env.get("NASA_FIRMS_MAP_KEY");
  if(!key) {
    await markSourceSkipped(source,"NASA_FIRMS_MAP_KEY is not configured");
    return {source,status:"skipped",reason:"NASA_FIRMS_MAP_KEY is not configured"};
  }
  const gate=await shouldRun(source);
  if(gate) return {source,status:"skipped",reason:gate};
  const run=await logStart(source);
  let fetched=0,inserted=0;
  try {
    const connector=createNasaFirmsConnector(key);
    const {records,metadata}=await connector.fetch();
    fetched=records.length;
    inserted=await upsert("fire_detections",records,"source_id,external_id");
    await logFinish(run,source,"success",fetched,inserted,undefined,metadata);
    return {source,status:"success",fetched,inserted,empty_result:records.length===0,metadata};
  } catch(e) {
    const msg=String(e);
    await logFinish(run,source,"failed",fetched,inserted,msg);
    throw e;
  }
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
  const m=v.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})(?:\s+\d{1,2}:\d{2}(?::\d{2})?)?$/);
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
  const source=cpcbNwdpConnector.sourceId;
  await registerSource(source,"CPCB Surface Water Quality · National Water Data Portal","https://nwdp.nwic.gov.in/en/organization/cpcb","water_quality");
  const gate=await shouldRun(source);
  if(gate) return {source,status:"skipped",reason:gate};
  const run=await logStart(source);
  let fetched=0,upserted=0;
  try {
    const {records,metadata}=await cpcbNwdpConnector.fetch();
    fetched=records.length;
    upserted=await upsert("water_quality_observations",records,"source_id,record_hash,parameter_code");
    await logFinish(run,source,"success",fetched,upserted,undefined,metadata);
    return {source,status:"success",fetched,upserted,metadata};
  } catch(e) {
    const message=String(e);
    await logFinish(run,source,"failed",fetched,upserted,message);
    throw e;
  }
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
    // Database-backed lease prevents scheduled and manual invocations from
    // processing the same providers concurrently. It expires if execution dies.
    const ownerToken=crypto.randomUUID();
    const lockRes=await db("rpc/acquire_ingestion_run_lock",{
      method:"POST",
      body:JSON.stringify({p_lock_key:"environmental-sync",p_owner_token:ownerToken,p_lease_seconds:600})
    });
    if(!lockRes.ok) return json({error:"Unable to acquire ingestion run lock",detail:(await lockRes.text()).slice(0,500)},503);
    const acquired=await lockRes.json();
    if(acquired!==true) return json({ok:false,status:"already_running",message:"An environmental ingestion run is already active. Retry after it completes."},409);

    try {
      const results=[]; const errors=[];
      for(const fn of [syncOpenMeteo,syncEonet,syncGbif,syncUsgsEarthquakes,syncOpenAQ,syncFirms,syncCpcbWaterQuality]) {
        try { results.push(await fn()); } catch(e) { errors.push(String(e)); }
      }
      return json({ok:errors.length===0,results,errors,completed_at:new Date().toISOString()},errors.length?207:200);
    } finally {
      try {
        await db("rpc/release_ingestion_run_lock",{
          method:"POST",
          body:JSON.stringify({p_lock_key:"environmental-sync",p_owner_token:ownerToken})
        });
      } catch(e) { console.error("Unable to release environmental ingestion lock:",e); }
    }
  } catch(e) { return json({error:"Sync failed",detail:String(e)},500); }
});