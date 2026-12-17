import "jsr:@supabase/functions-js/edge-runtime.d.ts";
const SUPABASE_URL=Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
async function db(path:string){const h=new Headers({"apikey":SERVICE_KEY,"authorization":`Bearer ${SERVICE_KEY}`});return fetch(`${SUPABASE_URL}/rest/v1/${path}`,{headers:h});}
function json(data:unknown,status=200){return new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json","cache-control":"no-store"}});}
function jwtPayload(token:string){try{const part=token.split(".")[1].replace(/-/g,"+").replace(/_/g,"/");return JSON.parse(atob(part));}catch{return null;}}
Deno.serve(async(req:Request)=>{
 if(req.method!=="POST")return json({error:"POST required"},405);
 const auth=req.headers.get("authorization")??"";if(!auth.startsWith("Bearer "))return json({error:"Sign in required"},401);
 const claims=jwtPayload(auth.slice(7));const email=String(claims?.email??"").trim().toLowerCase();if(!email)return json({error:"A verified account email is required"},403);
 const adminRes=await db("admin_users?select=email,role&active=eq.true&email=eq."+encodeURIComponent(email));
 if(!adminRes.ok)return json({error:"Unable to verify administrator access"},503);
 const admins=await adminRes.json();const admin=admins[0];if(!admin||!["owner","admin","editor","legal_approver","finance_approver","viewer"].includes(admin.role))return json({error:"This account is not authorised to view data operations"},403);
 const [sourcesRes,logsRes]=await Promise.all([
  db("data_sources?select=id,name,provider_url,category,enabled,sync_frequency_minutes,last_synced_at,last_success_at,next_sync_at,last_status,last_error,consecutive_failures&order=category.asc,name.asc"),
  db("data_sync_logs?select=id,source_id,started_at,completed_at,status,records_fetched,records_inserted,error_message,metadata&order=started_at.desc&limit=50")
 ]);
 if(!sourcesRes.ok||!logsRes.ok)return json({error:"Unable to retrieve monitoring records"},502);
 return json({sources:await sourcesRes.json(),logs:await logsRes.json(),generated_at:new Date().toISOString(),role:admin.role});
});
