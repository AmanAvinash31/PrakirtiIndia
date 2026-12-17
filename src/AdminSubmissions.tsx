import React, { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, Clock3, FileText, HeartHandshake, Leaf, LogOut, RefreshCw, Search, ShieldCheck, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { supabase } from "./lib/supabase";
import "./admin-submissions.css";

type Tab = "reports" | "volunteers" | "pledges" | "privacy";
type Row = Record<string, any>;
const tabs: { id: Tab; label: string; icon: React.ComponentType<any> }[] = [
  { id: "reports", label: "Issue reports", icon: FileText },
  { id: "volunteers", label: "Volunteer interest", icon: Users },
  { id: "pledges", label: "30-day pledges", icon: Leaf },
  { id: "privacy", label: "Privacy requests", icon: ShieldCheck },
];
const statuses = ["new", "reviewing", "approved", "forwarded", "closed", "rejected"];
const fmt = (value?: string | null) => value ? new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "—";

export default function AdminSubmissions() {
  const [ready, setReady] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("none");
  const [tab, setTab] = useState<Tab>("reports");
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [photoBusy, setPhotoBusy] = useState("");
  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({});
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const checkSession = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    if (!data.session) {
      setSignedIn(false); setRole("none"); setReady(true); return;
    }
    const { data: userData } = await supabase.auth.getUser();
    const { data: userRole, error: roleError } = await supabase.rpc("current_user_role");
    setEmail(userData.user?.email || "");
    setRole(userRole || "none");
    if (roleError) setError("Unable to verify your administrator role.");
    setSignedIn(true); setReady(true);
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => { await checkSession(); if (alive) setReady(true); })();
    return () => { alive = false; };
  }, [checkSession]);

  const load = useCallback(async (target: Tab) => {
    setLoading(true); setError(""); setMessage("");
    const table = target === "reports" ? "environment_reports" : target === "volunteers" ? "volunteer_registrations" : target === "privacy" ? "privacy_requests" : "pledges";
    const { data, error: queryError } = await (supabase as any).from(table).select("*").order("created_at", { ascending: false }).limit(100);
    if (queryError) { setRows([]); setError(queryError.message || "Unable to load submissions."); }
    else setRows((data || []) as Row[]);
    setLoading(false);
  }, []);

  useEffect(() => { if (signedIn && role !== "none") void load(tab); }, [signedIn, role, tab, load]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter((row) => Object.values(row).flat().filter((v) => v != null).join(" ").toLowerCase().includes(term));
  }, [rows, search]);
  const newCount = rows.filter((row) => row.status === "new").length;
  const reviewingCount = rows.filter((row) => row.status === "reviewing").length;

  const updateStatus = async (row: Row, nextStatus: string) => {
    if (!statuses.includes(nextStatus) || tab === "pledges") return;
    setBusyId(row.id); setError(""); setMessage("");
    const table = tab === "reports" ? "environment_reports" : tab === "privacy" ? "privacy_requests" : "volunteer_registrations";
    const { data, error: updateError } = await (supabase as any).from(table)
      .update({ status: nextStatus }).eq("id", row.id).select("id,status,updated_at").single();
    if (updateError) setError(updateError.message || "Status could not be updated.");
    else {
      setRows((current) => current.map((item) => item.id === row.id ? { ...item, ...data } : item));
      setMessage("Status updated. No email, SMS or authority notification is sent automatically.");
    }
    setBusyId("");
  };

  const showPhoto = async (path: string) => {
    if (photoUrls[path]) return;
    setPhotoBusy(path); setError("");
    const { data, error: photoError } = await supabase.storage.from("report-photos").createSignedUrl(path, 300);
    if (photoError || !data?.signedUrl) setError("The private report photo could not be opened.");
    else setPhotoUrls((current) => ({ ...current, [path]: data.signedUrl }));
    setPhotoBusy("");
  };

  const signIn = async (event: React.FormEvent) => {
    event.preventDefault(); setLoading(true); setError("");
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    setPassword("");
    if (signInError) setError(signInError.message);
    else await checkSession();
    setLoading(false);
  };
  const signOut = async () => {
    await supabase.auth.signOut(); setSignedIn(false); setRole("none"); setRows([]); setPhotoUrls({});
  };

  if (!ready) return <main id="main-content" className="as-page"><div className="as-shell">Checking secure session…</div></main>;
  if (!signedIn) return <main id="main-content" className="as-page"><div className="as-login"><div className="as-kicker">PRAKIRTI BHARAT / SUBMISSIONS</div><Leaf size={28}/><h1>Community inbox.</h1><p>Sign in with an active administrator account. Personal contact details are restricted to authorised operational roles.</p><form onSubmit={signIn}><label>Email address<input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required/></label><label>Password<input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required/></label><button disabled={loading}>{loading ? "Signing in…" : "Sign in securely"}</button></form>{error && <p className="as-error">{error}</p>}</div></main>;
  if (!["owner","admin","editor","legal_approver","finance_approver"].includes(role)) return <main id="main-content" className="as-page"><div className="as-shell"><header className="as-header"><div><div className="as-kicker">PRAKIRTI BHARAT / SUBMISSIONS</div><h1>Access is restricted.</h1><p>This account does not have an operational role.</p></div><button className="as-secondary" onClick={signOut}><LogOut size={15}/> Sign out</button></header></div></main>;

  return <main id="main-content" className="as-page"><div className="as-shell">
    <header className="as-header"><div><div className="as-kicker">PRAKIRTI BHARAT / OPERATIONS</div><h1>Community inbox.</h1><p>Review environmental reports, volunteer interest and community pledges.</p></div><div className="as-account"><span><ShieldCheck size={14}/> {role.replaceAll("_", " ")}</span><small>{email}</small><div><Link className="as-secondary" to="/admin/content/">Content studio</Link><Link className="as-secondary" to="/admin/data-sources/">Data operations</Link><button className="as-secondary" onClick={signOut}><LogOut size={14}/> Sign out</button></div></div></header>
    <div className="as-privacy"><ShieldCheck size={18}/><p><b>Confidential operational data.</b> Use contact details only for the purpose the person consented to. Changing a status records a manual workflow update; it does not email the submitter or contact an authority.</p></div>
    <div className="as-stats"><article><span>Records in this view</span><b>{rows.length}</b><small>Latest 100 submissions</small></article><article><span>New</span><b>{newCount}</b><small>Awaiting first review</small></article><article><span>Under review</span><b>{reviewingCount}</b><small>In progress</small></article><article><span>Access role</span><b className="as-role">{role.replaceAll("_", " ")}</b><small>Authenticated session</small></article></div>
    <nav className="as-tabs">{tabs.map((item) => { const Icon = item.icon; return <button key={item.id} className={tab === item.id ? "active" : ""} onClick={() => { setTab(item.id); setSearch(""); setPhotoUrls({}); }}>{<Icon size={15}/>} {item.label}</button>; })}</nav>
    <div className="as-toolbar"><label><Search size={16}/><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by reference, location, contact or keyword"/></label><button className="as-secondary" onClick={() => load(tab)} disabled={loading}><RefreshCw size={14}/> Refresh</button></div>
    {error && <p className="as-error" role="alert">{error}</p>}{message && <p className="as-success" role="status">{message}</p>}
    <section className="as-records">
      {loading ? <p className="as-empty">Loading submissions…</p> : filtered.length ? filtered.map((row) => <article className="as-card" key={row.id}>
        <div className="as-card-top"><div><span className="as-date">{fmt(row.created_at)}</span>{row.public_reference && <b className="as-reference">REF {row.public_reference}</b>}</div>{row.status ? <span className={"as-status "+row.status}>{row.status.replaceAll("_", " ")}</span> : <span className="as-status recorded">recorded</span>}</div>
        {tab === "reports" && <>
          <div className="as-card-heading"><div><span>ENVIRONMENTAL REPORT</span><h2>{row.category}</h2></div><p>{row.location_text}</p></div>
          <p className="as-description">{row.description}</p>
          <div className="as-details"><span>Reporter: <b>{row.reporter_email || "No email supplied"}</b></span><span>Consent to forward: <b>{row.consent_to_forward ? "Yes" : "No"}</b></span></div>
          {row.photo_path && <div className="as-photo">{photoUrls[row.photo_path] ? <a href={photoUrls[row.photo_path]} target="_blank" rel="noreferrer"><img src={photoUrls[row.photo_path]} alt="User-submitted environmental report evidence"/></a> : <button onClick={() => showPhoto(row.photo_path)} disabled={photoBusy === row.photo_path}>{photoBusy === row.photo_path ? "Preparing private photo…" : "View private photo"}</button>}</div>}
        </>}
        {tab === "volunteers" && <>
          <div className="as-card-heading"><div><span>VOLUNTEER INTEREST</span><h2>{row.full_name}</h2></div><p>{[row.city,row.state].filter(Boolean).join(", ")}</p></div>
          <div className="as-details"><span>Email: <b>{row.email}</b></span><span>Mobile: <b>{row.mobile}</b></span><span>Interest: <b>{row.interest || "Not specified"}</b></span><span>Age confirmed: <b>{row.age_confirmed ? "Yes" : "No"}</b></span></div>
        </>}
        {tab === "privacy" && <>
          <div className="as-card-heading"><div><span>PERSONAL DATA REQUEST</span><h2>{row.request_type === "access" ? "Access request" : row.request_type === "correction" ? "Correction request" : "Deletion request"}</h2></div><p>{row.requester_email}</p></div>
          <p className="as-description">{row.details}</p>
          <div className="as-details"><span>Consent recorded: <b>{row.consent ? "Yes" : "No"}</b></span><span>Reference: <b>{row.public_reference}</b></span></div>
        </>}
        {tab === "pledges" && <>
          <div className="as-card-heading"><div><span>30-DAY HABIT PLEDGE</span><h2>{row.email}</h2></div><p>{row.language === "hi" ? "Hindi" : "English"}</p></div>
          <div className="as-habits">{(row.habits || []).map((habit: string) => <span key={habit}>{habit.replaceAll("_", " ")}</span>)}</div><div className="as-details"><span>Consent recorded: <b>{row.consent ? "Yes" : "No"}</b></span></div>
        </>}
        <div className="as-card-bottom"><small>{row.updated_at ? "Updated " + fmt(row.updated_at) : "Received " + fmt(row.created_at)}</small>{tab !== "pledges" && <label>Update status<select value={row.status || "new"} onChange={(e) => updateStatus(row, e.target.value)} disabled={busyId === row.id}><option value="new">New</option><option value="reviewing">Reviewing</option><option value="approved">Approved</option><option value="forwarded">Forwarded</option><option value="closed">Closed</option><option value="rejected">Rejected</option></select></label>}</div>
      </article>) : <div className="as-empty"><CheckCircle2 size={24}/><b>{rows.length ? "No records match this search." : "No submissions have been received in this category."}</b><p>New records will appear here after the public submission endpoint stores them successfully. No sample submissions are displayed.</p></div>}
    </section>
    <footer className="as-footer"><Clock3 size={14}/> Displaying up to 100 most recent records · Private photo links expire after five minutes · No automated outreach is configured.</footer>
  </div></main>;
}
