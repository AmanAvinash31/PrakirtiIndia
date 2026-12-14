import React, { useCallback, useEffect, useMemo, useState } from "react";
import { BookOpen, CheckCircle2, FilePlus2, LogOut, Pencil, RefreshCw, ShieldCheck, FolderKanban, CalendarDays } from "lucide-react";
import { supabase } from "./lib/supabase";
import "./admin-content.css";

type Kind = "projects" | "resources" | "events";
type Row = Record<string, any>;
type Field = { key: string; label: string; kind?: "textarea" | "number" | "date" | "datetime" | "url" | "select"; required?: boolean; options?: string[]; hint?: string };
const CONFIG: Record<Kind, { title: string; slug: string; fields: Field[]; icon: React.ElementType }> = {
  projects: { title: "Projects", slug: "project_slug", icon: FolderKanban, fields: [
    {key:"title",label:"Project title",required:true},{key:"project_slug",label:"URL slug",required:true,hint:"Lowercase letters, numbers and hyphens."},
    {key:"issue",label:"Environmental issue",required:true},{key:"state",label:"State / UT",required:true},{key:"city",label:"City"},
    {key:"summary",label:"Short summary",kind:"textarea",required:true},{key:"description",label:"Full description",kind:"textarea"},
    {key:"partner_name",label:"Implementing organisation"},{key:"permission_status",label:"Permission status",kind:"select",options:["unknown","pending","approved","not_required"]},
    {key:"budget_total",label:"Total budget (INR)",kind:"number"},{key:"amount_raised",label:"Amount raised (INR)",kind:"number"},
    {key:"volunteer_needed",label:"Volunteers needed",kind:"number"},{key:"progress_percent",label:"Progress (%)",kind:"number"},
    {key:"image_url",label:"Image URL",kind:"url"},{key:"source_name",label:"Source / publisher",required:true},
    {key:"source_url",label:"Source URL",kind:"url",required:true},{key:"source_date",label:"Source date",kind:"date"},
    {key:"review_due",label:"Review due",kind:"date"},{key:"status",label:"Project status",kind:"select",options:["draft","active","funding","completed","archived"]}
  ]},
  resources: { title: "Resources", slug: "resource_slug", icon: BookOpen, fields: [
    {key:"title",label:"Resource title",required:true},{key:"resource_slug",label:"URL slug",required:true},
    {key:"category",label:"Category",required:true,kind:"select",options:["Guide","Research","Policy","Dataset","Toolkit","Report","Explainer","Other"]},
    {key:"audience",label:"Intended audience"},{key:"summary",label:"Description",kind:"textarea",required:true},
    {key:"file_url",label:"File URL",kind:"url"},{key:"external_url",label:"External resource URL",kind:"url"},
    {key:"source_name",label:"Source / publisher",required:true},{key:"source_url",label:"Source URL",kind:"url",required:true},
    {key:"source_date",label:"Source date",kind:"date"},{key:"review_due",label:"Review due",kind:"date"}
  ]},
  events: { title: "Events", slug: "event_slug", icon: CalendarDays, fields: [
    {key:"title",label:"Event title",required:true},{key:"event_slug",label:"URL slug",required:true},
    {key:"issue",label:"Environmental issue",required:true},{key:"state",label:"State / UT",required:true},
    {key:"city",label:"City"},{key:"venue",label:"Venue"},{key:"starts_at",label:"Starts at",kind:"datetime",required:true},
    {key:"ends_at",label:"Ends at",kind:"datetime"},{key:"capacity",label:"Capacity",kind:"number"},
    {key:"spots_available",label:"Spots available",kind:"number"},{key:"age_rule",label:"Age requirements"},
    {key:"safety_note",label:"Safety notes",kind:"textarea"},{key:"source_name",label:"Source / organiser",required:true},
    {key:"source_url",label:"Source URL",kind:"url",required:true},{key:"source_date",label:"Source date",kind:"date"},
    {key:"review_due",label:"Review due",kind:"date"}
  ]}
};
const EMPTY = (kind: Kind): Row => Object.fromEntries(CONFIG[kind].fields.map(f => [f.key, f.key === "progress_percent" ? "0" : f.key === "permission_status" ? "unknown" : ""]));
const dateInput = (v: unknown, datetime = false) => { if (!v) return ""; const d = new Date(String(v)); if (Number.isNaN(d.getTime())) return String(v).slice(0, datetime ? 16 : 10); return datetime ? new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16) : String(v).slice(0,10); };

export default function AdminContentStudio() {
  const [user, setUser] = useState<any>(null);
  const [role, setRole] = useState("");
  const [sessionReady, setSessionReady] = useState(false);
  const [kind, setKind] = useState<Kind>("projects");
  const [rows, setRows] = useState<Row[]>([]);
  const [draft, setDraft] = useState<Row>(EMPTY("projects"));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const config = CONFIG[kind];
  const canEdit = ["owner","admin","editor","legal_approver"].includes(role);
  const canPublish = role === "owner" || role === "admin" || (role === "legal_approver" && kind !== "resources");
  const load = useCallback(async (target: Kind) => {
    setLoading(true); setError("");
    const { data, error } = await (supabase.from(target as any) as any).select("*").order("updated_at", { ascending: false }).limit(100);
    if (error) setError(error.message); else setRows((data || []) as Row[]);
    setLoading(false);
  }, []);
  const checkSession = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    const current = data.session?.user ?? null;
    setUser(current);
    if (current?.email) {
      const { data: access, error: accessError } = await supabase.from("admin_users").select("role,active").eq("email", current.email).maybeSingle();
      if (accessError || !access?.active) { setRole(""); setError("This account is not listed as an active Prakirti Bharat content administrator."); }
      else { setRole(access.role); setError(""); }
    } else setRole("");
    setSessionReady(true);
  }, []);
  useEffect(() => { void checkSession(); const { data } = supabase.auth.onAuthStateChange(() => { void checkSession(); }); return () => data.subscription.unsubscribe(); }, [checkSession]);
  useEffect(() => { if (user && canEdit) void load(kind); }, [user, canEdit, kind, load]);
  const startNew = () => { setEditingId(null); setDraft(EMPTY(kind)); setNotice(""); };
  const edit = (row: Row) => { const next = EMPTY(kind); for (const f of config.fields) next[f.key] = f.kind === "datetime" ? dateInput(row[f.key], true) : f.kind === "date" ? dateInput(row[f.key]) : row[f.key] ?? ""; setDraft(next); setEditingId(String(row.id)); setNotice(""); };
  const save = async (publish: boolean) => {
    setError(""); setNotice("");
    for (const f of config.fields) if (f.required && !String(draft[f.key] ?? "").trim()) { setError(f.label + " is required."); return; }
    if (kind === "projects" && Number(draft.progress_percent) > 100) { setError("Progress cannot exceed 100%."); return; }
    const payload: Row = { ...draft };
    for (const f of config.fields) {
      const value = payload[f.key];
      if (f.kind === "number") payload[f.key] = value === "" ? null : Number(value);
      if (f.kind === "datetime") payload[f.key] = value ? new Date(String(value)).toISOString() : null;
      if (f.kind === "date" && !value) payload[f.key] = null;
      if (typeof payload[f.key] === "string" && payload[f.key] === "") payload[f.key] = null;
    }
    payload.published = publish;
    if (kind !== "resources") {
      payload.verified = publish;
      if (publish) { payload.verified_by = user.email; payload.verified_at = new Date().toISOString(); }
    }
    if (publish) payload.review_due = payload.review_due || null;
    setSaving(true);
    const query = supabase.from(kind as any) as any;
    const result = editingId ? await query.update(payload).eq("id", editingId).select().single() : await query.insert(payload).select().single();
    setSaving(false);
    if (result.error) { setError(result.error.message + " (The database's role-based policy decides which records this account may change or publish.)"); return; }
    setNotice(publish ? "Published successfully. The public directory will show this record after its view refreshes." : "Draft saved. It is not visible in the public directory.");
    setEditingId(String(result.data.id)); await load(kind);
  };
  const signIn = async (e: React.FormEvent) => { e.preventDefault(); setSaving(true); setError(""); const { error } = await supabase.auth.signInWithPassword({ email, password }); setSaving(false); if (error) setError(error.message); else { setPassword(""); await checkSession(); } };
  const signOut = async () => { await supabase.auth.signOut(); setUser(null); setRole(""); setRows([]); startNew(); };
  const counts = useMemo(() => ({ total: rows.length, published: rows.filter(r => r.published).length, drafts: rows.filter(r => !r.published).length }), [rows]);
  if (!sessionReady) return <main className="content-admin"><div className="ca-shell">Checking administrator session…</div></main>;
  if (!user) return <main className="content-admin"><section className="ca-login"><span className="ca-kicker">PRAKIRTI BHARAT / EDITORIAL WORKSPACE</span><h1>Content studio.</h1><p>Sign in with your approved administrator account to create and review public directory entries.</p><form onSubmit={signIn}><label>Email<input type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} required /></label><label>Password<input type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required /></label><button disabled={saving}>{saving ? "Signing in…" : "Sign in securely"}</button></form>{error && <p className="ca-error">{error}</p>}</section></main>;
  if (!canEdit) return <main className="content-admin"><div className="ca-shell"><header className="ca-header"><div><span className="ca-kicker">PRAKIRTI BHARAT / EDITORIAL WORKSPACE</span><h1>Access not authorised</h1></div><button onClick={signOut}><LogOut size={16}/> Sign out</button></header><p className="ca-error">{error || "This account does not have a content-editing role."}</p></div></main>;
  return <main className="content-admin"><div className="ca-shell">
    <header className="ca-header"><div><span className="ca-kicker">PRAKIRTI BHARAT / EDITORIAL WORKSPACE</span><h1>Content studio<span>.</span></h1><p>Create accurate, source-linked public listings. Drafts stay private until approved for publication.</p></div><div className="ca-account"><span>{user.email}</span><b>{role.replace("_"," ")}</b><button onClick={signOut}><LogOut size={15}/> Sign out</button></div></header>
    <section className="ca-summary"><article><span>Records loaded</span><b>{counts.total}</b></article><article><span>Published</span><b>{counts.published}</b></article><article><span>Drafts / unpublished</span><b>{counts.drafts}</b></article><article><span>Workspace</span><b>Private</b></article></section>
    <nav className="ca-tabs" aria-label="Content type">{(Object.keys(CONFIG) as Kind[]).map(k=>{const Icon=CONFIG[k].icon;return <button key={k} className={kind===k?"active":""} onClick={()=>{setKind(k);setEditingId(null);setDraft(EMPTY(k));setNotice("");setError("");}}><Icon size={17}/>{CONFIG[k].title}</button>})}</nav>
    <div className="ca-layout"><section className="ca-list"><div className="ca-list-head"><div><span>CONTENT INVENTORY</span><h2>{config.title}</h2></div><button onClick={()=>load(kind)} disabled={loading}><RefreshCw size={15}/> Refresh</button></div>
      {loading?<p className="ca-muted">Loading records…</p>:rows.length===0?<div className="ca-empty"><BookOpen/><b>No records yet</b><p>Create the first source-attributed {kind.slice(0,-1)} entry.</p></div>:rows.map(row=><button key={row.id} className={"ca-record "+(editingId===String(row.id)?"selected":"")} onClick={()=>edit(row)}><span className="ca-record-title">{row.title || "Untitled"}</span><span className={"ca-pill "+(row.published?"published":"draft")}>{row.published?"Published":"Draft"}</span><small>{row.source_name || "No source"} · Updated {row.updated_at ? new Date(row.updated_at).toLocaleDateString("en-IN") : "—"}</small><Pencil size={15}/></button>)}
    </section>
    <section className="ca-editor"><div className="ca-editor-head"><div><span>{editingId?"EDIT RECORD":"NEW RECORD"}</span><h2>{editingId?"Update listing":"Create a listing"}</h2></div><button className="ca-new" onClick={startNew}><FilePlus2 size={16}/> New</button></div>
      <div className="ca-fields">{config.fields.map(f=><label key={f.key} className={f.kind==="textarea"?"wide":""}><span>{f.label}{f.required?" *":""}</span>{f.kind==="textarea"?<textarea rows={4} value={draft[f.key] ?? ""} onChange={e=>setDraft((d:Row)=>({...d,[f.key]:e.target.value}))}/>:f.kind==="select"?<select value={draft[f.key] ?? ""} onChange={e=>setDraft((d:Row)=>({...d,[f.key]:e.target.value}))}>{(f.options||[]).map(o=><option key={o} value={o}>{o.replaceAll("_"," ")}</option>)}</select>:<input type={f.kind==="datetime"?"datetime-local":f.kind==="date"?"date":f.kind==="number"?"number":f.kind==="url"?"url":"text"} min={f.key==="progress_percent"?0:undefined} max={f.key==="progress_percent"?100:undefined} value={draft[f.key] ?? ""} onChange={e=>setDraft((d:Row)=>({...d,[f.key]:e.target.value}))}/ >}{f.hint&&<small>{f.hint}</small>}</label>)}</div>
      <div className="ca-source-note"><ShieldCheck size={17}/><p><b>Evidence is required.</b> Provide the original source and date wherever available. Publication is controlled by database roles and row-level security; the browser cannot override those rules.</p></div>
      {error&&<p className="ca-error">{error}</p>}{notice&&<p className="ca-notice"><CheckCircle2 size={16}/>{notice}</p>}
      <div className="ca-actions"><button className="ca-secondary" disabled={saving} onClick={()=>save(false)}>{saving?"Saving…":"Save draft"}</button><button className="ca-primary" disabled={saving||!canPublish} title={!canPublish?"Your role cannot publish this content type.":""} onClick={()=>save(true)}>{saving?"Saving…":"Publish listing"}</button></div>
      {!canPublish&&<small className="ca-muted">Your current role can save drafts but cannot publish this content type. Ask an owner or administrator to approve it.</small>}
    </section></div>
    <footer className="ca-footer">Private editorial workspace · All writes are checked by Supabase row-level security · No public-facing data is fabricated.</footer>
  </div></main>;
}
