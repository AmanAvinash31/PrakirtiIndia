import type { ConnectorResult, DataSourceConnector } from "./types.ts";

export type CpcbWaterQualityRecord = Record<string, unknown>;

const SOURCE_ID = "cpcb_nwdp";

function parseCsvRows(text:string):string[][] {
  const rows:string[][]=[]; let row:string[]=[]; let cell=""; let quoted=false;
  for(let i=0;i<text.length;i++){
    const ch=text[i];
    if(quoted){if(ch==='"'&&text[i+1]==='"'){cell+='"';i++;}else if(ch==='"')quoted=false;else cell+=ch;}
    else if(ch==='"')quoted=true;
    else if(ch===","){row.push(cell);cell="";}
    else if(ch==="\\n"){row.push(cell.replace(/\\r$/,""));if(row.some(v=>v.trim()))rows.push(row);row=[];cell="";}
    else cell+=ch;
  }
  row.push(cell.replace(/\\r$/,""));if(row.some(v=>v.trim()))rows.push(row);
  return rows;
}
function waterHeader(value:string):string {
  return value.toLowerCase().replace(/\\u00a0/g," ").replace(/[^a-z0-9]+/g," ").trim();
}
function waterDate(value:string):string|null {
  const v=value.trim(); if(!v)return null;
  const m=v.match(/^(\\d{1,2})[\\/-](\\d{1,2})[\\/-](\\d{4})(?:\\s+\\d{1,2}:\\d{2}(?::\\d{2})?)?$/);
  if(m){const day=Number(m[1]),month=Number(m[2]),year=Number(m[3]);const d=new Date(Date.UTC(year,month-1,day));if(d.getUTCFullYear()===year&&d.getUTCMonth()===month-1&&d.getUTCDate()===day)return d.toISOString().slice(0,10);return null;}
  const d=new Date(v);return Number.isNaN(d.getTime())?null:d.toISOString().slice(0,10);
}
function waterValue(value:string):{numeric:number|null;text:string|null} {
  const v=value.trim();if(!v)return{numeric:null,text:null};
  if(/^(ND|BDL|BQL|NA|N\\/A|not detected|below detection limit)$/i.test(v)||/^[<>]/.test(v))return{numeric:null,text:v};
  if(/^-?(?:\\d+\\.?\\d*|\\.\\d+)(?:[eE][+-]?\\d+)?$/.test(v)){const n=Number(v);return Number.isFinite(n)?{numeric:n,text:null}:{numeric:null,text:v};}
  return{numeric:null,text:v};
}
function waterUnit(header:string):string|null {
  const m=header.match(/\\(([^)]+)\\)\\s*$/)??header.match(/\\[([^\\]]+)\\]\\s*$/);
  if(m)return m[1].trim();
  const u=header.match(/(mg\\s*\\/?\\s*l|ug\\s*\\/?\\s*l|µg\\s*\\/?\\s*l|ppm|ppb|ntu|mpn\\s*\\/?\\s*100\\s*ml|°\\s*c|deg\\s*c|cfu\\s*\\/?\\s*ml)/i);
  return u?.[1]?.replace(/\\s+/g," ").trim()??null;
}
async function sha256(value:string):Promise<string> {
  const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,"0")).join("");
}

async function fetchRecords():Promise<ConnectorResult<CpcbWaterQualityRecord>> {
  const source=SOURCE_ID;
  const resourceStats:{dataset:string;resource:string;rows:number;measurements:number;status:string}[]=[];
  const allRows:Record<string,unknown>[]=[];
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
    const parsed=parseCsvRows(csvText);if(parsed.length<2){resourceStats.push({dataset:item.kind,resource:String(resource.name??resource.id),rows:0,measurements:0,status:"empty_resource"});continue;}
    const headers=parsed[0].map((h:string)=>h.trim());const norm=headers.map(waterHeader);
    const find=(patterns:RegExp[])=>norm.findIndex((h:string)=>patterns.some(p=>p.test(h)));
    const stationName=find([/station.*name/,/monitoring.*station/,/^station$/, /^location name$/, /^site name$/]);
    const stationCode=find([/station.*(id|code|no)/,/^station code$/, /^station id$/]);
    const waterbody=find([/^river$/, /water body/, /waterbody/, /^lake$/, /reservoir/, /river/]);
    const localRiverIndex=find([/local river/]);
    const dateIndex=find([/sampling date/,/sample date/,/date of collection/,/collection date/,/data acquisition time/,/^date$/, /sampled on/]);
    const stateIndex=find([/^state$/, /state name/]);const districtIndex=find([/^district$/, /district name/]);
    const latIndex=find([/^latitude$/, /^lat$/]);const lonIndex=find([/^longitude$/, /^long$/, /^lon$/]);
    const parameterIndex=find([/^parameter$/, /^parameter name$/, /^analyte$/, /^determinant$/]);
    const valueIndex=find([/^value$/, /^result$/, /^concentration$/, /^observed value$/]);
    const unitIndex=find([/^unit$/, /^units$/, /measurement unit/]);
    const metadataColumn=(h:string)=>/(station|site|location|river|water body|waterbody|lake|reservoir|state|district|date|sample|latitude|longitude|^lat$|^lon$|^long$|serial|^slno$|^sl no$|^s no$|record id|station code|station id|^id$|remark|comment|source|agency|parameter name|^parameter$|^analyte$|^determinant$|^value$|^result$|concentration|^unit$|^units$|village|tehsil|block|basin|tributary|local river|subtributary|subsubtributary|lgd code|data acquisition time)/.test(h);
    const rows=parsed.slice(1);let measurementCount=0;
    for(const cells of rows){
      const raw:Record<string,string>={};headers.forEach((h:string,i:number)=>raw[h]=String(cells[i]??"").trim());
      const cleanField=(value:string|null|undefined)=>{const v=String(value??"").trim();return !v||v==="-"||/^(NA|N\/A|NULL)$/i.test(v)?null:v;};
      const station=stationName>=0?cleanField(raw[headers[stationName]]):null;
      const stationCodeValue=stationCode>=0?cleanField(raw[headers[stationCode]]):null;
      const waterbodyValue=localRiverIndex>=0?cleanField(raw[headers[localRiverIndex]]):(waterbody>=0?cleanField(raw[headers[waterbody]]):null);
      const sampled=dateIndex>=0?waterDate(raw[headers[dateIndex]]):null;
      const lat=latIndex>=0?Number(raw[headers[latIndex]]):NaN;const lon=lonIndex>=0?Number(raw[headers[lonIndex]]):NaN;
      const latitude=Number.isFinite(lat)&&lat>=-90&&lat<=90?lat:null;const longitude=Number.isFinite(lon)&&lon>=-180&&lon<=180?lon:null;
      const state=stateIndex>=0?cleanField(raw[headers[stateIndex]]):null;const district=districtIndex>=0?cleanField(raw[headers[districtIndex]]):null;
      const hash=await sha256(item.pkg.id+"|"+resource.id+"|"+JSON.stringify(raw));
      const candidates:{name:string;value:string;unit:string|null;code:string}[]=[];
      if(parameterIndex>=0&&valueIndex>=0){
        const name=raw[headers[parameterIndex]];const value=raw[headers[valueIndex]];
        if(name&&value)candidates.push({name,value,unit:unitIndex>=0?raw[headers[unitIndex]]||null:null,code:waterHeader(name).replace(/\s+/g,"_")});
      }else{
        headers.forEach((h:string,i:number)=>{
          if(metadataColumn(norm[i]))return;const value=String(cells[i]??"").trim();if(!value)return;
          const unit=waterUnit(h);const cleanName=h.replace(/\s*\([^)]*\)|\s*\[[^\]]*\]/g,"").trim();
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
  const metadata={catalogue_url:"https://nwdp.nwic.gov.in/api/3/action/package_search",dataset_count:packages.length,resource_count:chosen.length,resource_stats:resourceStats,measurement_rows:allRows.length,distinct_parameters:[...new Set(allRows.map(r=>String(r.parameter_code)))].length,ingestion_model:"one row per reported parameter; raw CSV row retained; non-numeric qualifiers retained as text",rotation_window_hours:6};
  return {records:allRows,metadata};
}

export const cpcbNwdpConnector:DataSourceConnector<CpcbWaterQualityRecord>={
  sourceId:SOURCE_ID,
  fetch:fetchRecords
};
