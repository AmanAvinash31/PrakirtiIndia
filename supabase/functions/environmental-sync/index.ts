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
async function logFinish(id:number,source_id:string,status:string,fetched:number,upsertSubmitted:number,error?:string,metadata?:Record<string,unknown>) {
  const completed=new Date(); const completedAt=completed.toISOString();
  const runMetadata:Record<string,unknown>={...(metadata??{}),write_accounting:{metric:"rows_submitted_to_upsert",note:"The PostgREST merge-duplicates upsert path does not distinguish inserted rows from updated rows.",rows_submitted:upsertSubmitted}};
  const logUpdate:Record<string,unknown>={completed_at:completedAt,status,records_fetched:fetched,records_inserted:upsertSubmitted,error_message:error??null,metadata:runMetadata};
  const logResponse=await db(`data_sync_logs?id=eq.${id}`,{method:"PATCH",headers:{"Prefer":"return=minimal"},body:JSON.stringify(logUpdate)});
  if(!logResponse.ok) throw new Error("Unable to finish ingestion run log ("+logResponse.status+"): "+(await logResponse.text()).slice(0,400));
  const sr=await db(`data_sources?select=sync_frequency_minutes,consecutive_failures&id=eq.${source_id}`);
  if(!sr.ok) throw new Error("Unable to read source state while finishing run: "+(await sr.text()).slice(0,400));
  const sourceRows=await sr.json(); const source=sourceRows[0];
  if(!source) throw new Error("Source registry entry disappeared while finishing run: "+source_id);
  const frequency=Number(source.sync_frequency_minutes)||180; const ok=status==="success";
  const update:Record<string,unknown>={last_synced_at:completedAt,last_status:status,last_error:error??null,next_sync_at:new Date(completed.getTime()+frequency*60000).toISOString(),consecutive_failures:ok?0:(Number(source.consecutive_failures)||0)+1,updated_at:completedAt};
  if(ok) update.last_success_at=completedAt;
  const sourceResponse=await db(`data_sources?id=eq.${source_id}`,{method:"PATCH",headers:{"Prefer":"return=minimal"},body:JSON.stringify(update)});
  if(!sourceResponse.ok) throw new Error("Unable to update source registry after run ("+sourceResponse.status+"): "+(await sourceResponse.text()).slice(0,400));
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
async function syncOpenAQ() {
  const source = "openaq";
  await registerSource(source,"OpenAQ Ground Monitoring Network","https://api.openaq.com/v3/","ground_air_quality");
  const key = Deno.env.get("OPENAQ_API_KEY");
  if (!key) { await markSourceSkipped(source,"OPENAQ_API_KEY is not configured"); return {source,status:"skipped",reason:"OPENAQ_API_KEY is not configured"}; }
  const gate=await shouldRun(source); if(gate) return {source,status:"skipped",reason:gate};
  const run=await logStart(source);
  let fetched=0,inserted=0;
  try {
    const {createOpenAQConnector}=await import("../_shared/connectors/openaq.ts");
    const {records,metadata}=await createOpenAQConnector(key).fetch();
    const locations=records.filter(r=>r.table==="openaq_locations").map(r=>r.row);
    const sensors=records.filter(r=>r.table==="openaq_sensors").map(r=>r.row);
    const measurements=records.filter(r=>r.table==="openaq_measurements").map(r=>r.row);
    fetched=records.length;
    inserted+=await upsert("openaq_locations",locations,"external_id");
    inserted+=await upsert("openaq_sensors",sensors,"external_id");
    inserted+=await upsert("openaq_measurements",measurements,"sensor_external_id,observed_at");
    const status=String(metadata.sync_status??"success");
    const error=typeof metadata.sync_error==="string"?metadata.sync_error:undefined;
    await logFinish(run,source,status,fetched,inserted,error,metadata);
    return {source,status,locations:locations.length,sensors:sensors.length,measurements:measurements.length,upserted:inserted,metadata};
  } catch(e) {
    const message=String(e);
    await logFinish(run,source,"failed",fetched,inserted,message);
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