import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, CheckCircle2, Clock3, FilePlus2, Leaf, LogOut, RefreshCw, ShieldCheck } from "lucide-react";
import { supabase } from "./lib/supabase";
import "./admin-content.css";

type Section = "projects" | "resources" | "events";
type RowData = Record<string, any>;
type FormData = Record<string, any>;
const sections: { id: Section; label: string; description: string }[] = [
  { id: "projects", label: "Projects", description: "Verified environmental initiatives and field projects." },
  { id: "resources", label: "Resources", description: "Guides, explainers and trusted public portals." },
  { id: "events", label: "Community events", description: "Reviewed volunteer drives, workshops and local activities." },
];
const today = () => new Date().toISOString().slice(0, 10);
const dateTimeLocal = (value?: string | null) => value ? new Date(value).toLocaleString("sv-SE").slice(0, 16).replace(" ", "T") : "";
const slugify = (value: string) => value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 90);
const initialForm = (section: Section): FormData => {
  if (section === "projects") return {
    title: "", project_slug: "", issue: "Air quality", state: "", city: "", summary: "", description: "",
    partner_name: "", status: "draft", permission_status: "pending", progress_percent: 0, image_url: "",
    source_name: "", source_url: "", source_date: "", review_due: "", published: false,
  };
  if (section === "resources") return {
    title: "", resource_slug: "", category: "Guide", audience: "", summary: "", file_url: "",
    external_url: "", source_name: "", source_url: "", source_date: "", review_due: "", sort_order: 100,
    published: false,
  };
  return {
    title: "", event_slug: "", issue: "Waste", state: "", city: "", venue: "", starts_at: "",
    ends_at: "", capacity: "", spots_available: "", age_rule: "", safety_note: "",
    source_name: "", source_url: "", source_date: "", review_due: "", published: false,
  };
};
const inputValue = (value: unknown) => value == null ? "" : String(value);
const dateValue = (value: string) => value ? new Date(value).toISOString() : null;

function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return <label className="ac-field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
}

export default function AdminContent() {
  const [sessionReady, setSessionReady] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("none");
  const [section, setSection] = useState<Section>("projects");
  const [rows, setRows] = useState<RowData[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [editing, setEditing] = useState<RowData | null>(null);
  const [form, setForm] = useState<FormData>(initialForm("projects"));

  const canEdit = role === "owner" || role === "admin" || role === "editor";
  const canPublish = role === "owner" || role === "admin";
  const canApproveProjects = role === "legal_approver" && (section === "projects" || section === "events");
  const sectionInfo = useMemo(() => sections.find((item) => item.id === section)!, [section]);

  const loadRows = useCallback(async (target: Section) => {
    setLoading(true);
    setError("");
    const { data, error: queryError } = await (supabase as any)
      .from(target).select("*").order("updated_at", { ascending: false }).limit(100);
    if (queryError) setError(queryError.message || "Unable to load content records.");
    else setRows((data || []) as RowData[]);
    setLoading(false);
  }, []);

  const checkSession = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    if (!data.session) {
      setSignedIn(false);
      setRole("none");
      setSessionReady(true);
      return;
    }
    const { data: userData } = await supabase.auth.getUser();
    setEmail(userData.user?.email || "");
    const { data: userRole, error: roleError } = await supabase.rpc("current_user_role");
    if (roleError) setError("Unable to verify your administrator role. Please sign in again.");
    setRole(userRole || "none");
    setSignedIn(true);
    setSessionReady(true);
  }, []);

  useEffect(() => {
    let alive = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!alive) return;
      if (data.session) {
        const { data: userData } = await supabase.auth.getUser();
        const { data: userRole, error: roleError } = await supabase.rpc("current_user_role");
        if (!alive) return;
        setEmail(userData.user?.email || "");
        setRole(userRole || "none");
        if (roleError) setError("Unable to verify your administrator role.");
        setSignedIn(true);
      }
      setSessionReady(true);
    });
    const { data: authListener } = supabase.auth.onAuthStateChange(() => {
      if (alive) void checkSession();
    });
    return () => {
      alive = false;
      authListener.subscription.unsubscribe();
    };
  }, [checkSession]);

  useEffect(() => {
    if (signedIn && role !== "none") void loadRows(section);
  }, [signedIn, role, section, loadRows]);

  const startNew = () => {
    setEditing(null);
    setForm(initialForm(section));
    setMessage("");
    setError("");
  };
  const editRow = (row: RowData) => {
    setEditing(row);
    const next = { ...initialForm(section), ...row, published: Boolean(row.published) };
    if (section === "events") {
      next.starts_at = dateTimeLocal(row.starts_at);
      next.ends_at = dateTimeLocal(row.ends_at);
    }
    setForm(next);
    setMessage("");
    setError("");
  };
  const change = (key: string, value: unknown) => {
    setForm((current) => {
      const next = { ...current, [key]: value };
      if (key === "title" && !editing) {
        const slugKey = section === "projects" ? "project_slug" : section === "resources" ? "resource_slug" : "event_slug";
        if (!current[slugKey]) next[slugKey] = slugify(String(value));
      }
      return next;
    });
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const published = canPublish && form.published === true;
      let payload: RowData = {};
      if (section === "projects") {
        payload = {
          title: inputValue(form.title).trim(), project_slug: slugify(inputValue(form.project_slug)),
          issue: inputValue(form.issue), state: inputValue(form.state).trim(), city: inputValue(form.city).trim() || null,
          summary: inputValue(form.summary).trim(), description: inputValue(form.description).trim() || null,
          partner_name: inputValue(form.partner_name).trim() || null, status: form.status,
          permission_status: form.permission_status, progress_percent: Number(form.progress_percent || 0),
          image_url: inputValue(form.image_url).trim() || null, source_name: inputValue(form.source_name).trim() || null,
          source_url: inputValue(form.source_url).trim() || null, source_date: form.source_date || null,
          review_due: form.review_due || null, published, verified: published,
          ...(published ? { verified_by: email, verified_at: new Date().toISOString() } : {}),
        };
        if (!payload.title || !payload.project_slug || !payload.state || !payload.summary) throw new Error("Project title, slug, state and summary are required.");
        if (Number(payload.progress_percent) < 0 || Number(payload.progress_percent) > 100) throw new Error("Progress must be between 0 and 100.");
        if (published && (payload.status === "draft" || !payload.source_name || !String(payload.source_url || "").startsWith("https://") || !payload.source_date || !payload.review_due || payload.review_due < today() || !["approved", "not_required"].includes(payload.permission_status))) {
          throw new Error("To publish, add the source name, source URL, source date, review due date and approved/not-required permission status.");
        }
      } else if (section === "resources") {
        payload = {
          title: inputValue(form.title).trim(), resource_slug: slugify(inputValue(form.resource_slug)),
          category: inputValue(form.category).trim(), audience: inputValue(form.audience).trim() || null,
          summary: inputValue(form.summary).trim(), file_url: inputValue(form.file_url).trim() || null,
          external_url: inputValue(form.external_url).trim() || null, source_name: inputValue(form.source_name).trim() || null,
          source_url: inputValue(form.source_url).trim() || null, source_date: form.source_date || null,
          review_due: form.review_due || null, sort_order: Number(form.sort_order || 100), published,
          ...(published ? { reviewed_by: email, reviewed_at: new Date().toISOString() } : {}),
        };
        if (!payload.title || !payload.resource_slug || !payload.category || !payload.summary) throw new Error("Resource title, slug, category and summary are required.");
        if (published && (!payload.source_name || !String(payload.source_url || "").startsWith("https://") || !payload.source_date || !payload.review_due || payload.review_due < today() || (!payload.file_url && !payload.external_url))) {
          throw new Error("To publish, add a review due date and either a file URL or external URL.");
        }
      } else {
        payload = {
          title: inputValue(form.title).trim(), event_slug: slugify(inputValue(form.event_slug)),
          issue: inputValue(form.issue), state: inputValue(form.state).trim(), city: inputValue(form.city).trim() || null,
          venue: inputValue(form.venue).trim() || null, starts_at: dateValue(inputValue(form.starts_at)),
          ends_at: dateValue(inputValue(form.ends_at)), capacity: form.capacity === "" ? null : Number(form.capacity),
          spots_available: form.spots_available === "" ? null : Number(form.spots_available),
          age_rule: inputValue(form.age_rule).trim() || null, safety_note: inputValue(form.safety_note).trim() || null,
          source_name: inputValue(form.source_name).trim() || null, source_url: inputValue(form.source_url).trim() || null,
          source_date: form.source_date || null, review_due: form.review_due || null,
          published, verified: published,
          ...(published ? { verified_by: email, verified_at: new Date().toISOString() } : {}),
        };
        if (!payload.title || !payload.event_slug || !payload.state || !payload.starts_at) throw new Error("Event title, slug, state and start time are required.");
        if (new Date(String(payload.starts_at)).getTime() < Date.now() - 12 * 60 * 60 * 1000) throw new Error("The event start time is too far in the past to appear in the public directory.");
        if (payload.ends_at && new Date(String(payload.ends_at)).getTime() < new Date(String(payload.starts_at)).getTime()) throw new Error("The event end time must be after its start time.");
        if (payload.capacity !== null && Number(payload.capacity) <= 0) throw new Error("Capacity must be greater than zero.");
        if (payload.capacity !== null && payload.spots_available !== null && Number(payload.spots_available) > Number(payload.capacity)) throw new Error("Available spots cannot exceed event capacity.");
        if (published && (!payload.source_name || !String(payload.source_url || "").startsWith("https://") || !payload.source_date || !payload.review_due || payload.review_due < today())) {
          throw new Error("To publish, add the source name, source URL, source date and review due date.");
        }
      }

      const query = editing
        ? await (supabase as any).from(section).update(payload).eq("id", editing.id)
        : await (supabase as any).from(section).insert(payload);
      if (query.error) throw query.error;
      setMessage(published ? "Record saved and published." : "Draft saved. It is not visible in the public directory.");
      setEditing(null);
      setForm(initialForm(section));
      await loadRows(section);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save this record.");
    } finally {
      setBusy(false);
    }
  };

  const approve = async (row: RowData, publish: boolean) => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const { error: updateError } = await (supabase as any).from(section).update({
        published: publish,
        ...(publish ? { verified: true, verified_by: email, verified_at: new Date().toISOString() } : {}),
      }).eq("id", row.id);
      if (updateError) throw updateError;
      setMessage(publish ? "Approval recorded. The item is now published." : "Publication withdrawn.");
      await loadRows(section);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Approval could not be saved.");
    } finally {
      setBusy(false);
    }
  };

  const signIn = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    setPassword("");
    if (signInError) setError(signInError.message);
    else await checkSession();
    setBusy(false);
  };
  const signOut = async () => {
    await supabase.auth.signOut();
    setSignedIn(false);
    setRole("none");
    setRows([]);
    setEditing(null);
  };

  if (!sessionReady) return <main className="ac-page"><div className="ac-shell"><p>Checking secure session…</p></div></main>;
  if (!signedIn) return <main className="ac-page"><div className="ac-login"><div className="ac-kicker">PRAKIRTI BHARAT / CONTENT STUDIO</div><Leaf size={28}/><h1>Publish with care.</h1><p>Sign in with an active Prakirti Bharat administrator account. Content changes remain subject to database role controls.</p><form onSubmit={signIn}><Field label="Email address"><input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></Field><Field label="Password"><input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></Field><button className="ac-primary" disabled={busy}>{busy ? "Signing in…" : "Sign in securely"}</button></form>{error && <p className="ac-error">{error}</p>}</div></main>;
  if (role === "none" || role === "viewer") return <main className="ac-page"><div className="ac-shell"><header className="ac-header"><div><div className="ac-kicker">PRAKIRTI BHARAT / CONTENT STUDIO</div><h1>Access is restricted.</h1><p>Your account does not have a content editing or approval role.</p></div><button className="ac-secondary" onClick={signOut}><LogOut size={15}/> Sign out</button></header></div></main>;

  return <main className="ac-page"><div className="ac-shell">
    <header className="ac-header"><div><div className="ac-kicker">PRAKIRTI BHARAT / CONTENT STUDIO</div><h1>Publish with care.</h1><p>Draft, review and publish verified public content without bypassing database approvals.</p></div><div className="ac-account"><span><ShieldCheck size={15}/> {role.replaceAll("_", " ")}</span><small>{email}</small><button className="ac-secondary" onClick={signOut}><LogOut size={15}/> Sign out</button></div></header>
    <div className="ac-policy"><ShieldCheck size={18}/><p><b>Publication controls are enforced by Supabase.</b> Editors can save drafts. Legal approvers can approve projects and events only. Owner/admin roles can publish resources and manage all three directories. Public listings require their database verification and review fields.</p></div>
    <nav className="ac-tabs" aria-label="Content sections">{sections.map((item) => <button key={item.id} className={section === item.id ? "active" : ""} onClick={() => { setSection(item.id); setEditing(null); setForm(initialForm(item.id)); setMessage(""); setError(""); }}>{item.label}<span>{item.id === section ? rows.length : ""}</span></button>)}</nav>
    <section className="ac-workspace">
      <div className="ac-list-pane"><div className="ac-list-heading"><div><span>DIRECTORY / {section.toUpperCase()}</span><h2>{sectionInfo.label}</h2><p>{sectionInfo.description}</p></div><button className="ac-secondary" onClick={() => loadRows(section)} disabled={loading}><RefreshCw size={14}/> Refresh</button></div>
        <div className="ac-record-list">{loading ? <p className="ac-empty">Loading records…</p> : rows.length ? rows.map((row) => <article className={"ac-record " + (editing?.id === row.id ? "selected" : "")} key={row.id}>
          <div><span className={"ac-status " + (row.published ? "published" : "draft")}>{row.published ? "Published" : "Draft"}</span>{row.verified === true && <span className="ac-verified"><CheckCircle2 size={12}/> Verified</span>}</div>
          <h3>{row.title || "Untitled record"}</h3><p>{[row.issue, row.category, row.state, row.city].filter(Boolean).join(" · ")}</p>
          <small>Updated {row.updated_at ? new Date(row.updated_at).toLocaleDateString("en-IN") : "date unavailable"}</small>
          {canEdit && <button className="ac-text-button" onClick={() => editRow(row)}>Edit record <ArrowLeft size={13}/></button>}
          {canApproveProjects && !canEdit && <div className="ac-approval-actions">{!row.published && <button onClick={() => approve(row, true)} disabled={busy}>Approve & publish</button>}{row.published && <button onClick={() => approve(row, false)} disabled={busy}>Unpublish</button>}</div>}
        </article>) : <div className="ac-empty"><FilePlus2 size={24}/><b>No {sectionInfo.label.toLowerCase()} records yet.</b><p>Create a draft using the form. Nothing appears publicly until the required review and publication steps are complete.</p></div>}</div>
      </div>
      <div className="ac-form-pane"><div className="ac-form-heading"><div><span>{editing ? "EDIT RECORD" : "NEW RECORD"} / {section.toUpperCase()}</span><h2>{editing ? "Refine the record." : "Create a draft."}</h2></div>{editing && <button className="ac-text-button" onClick={startNew}>Cancel edit</button>}</div>
        {canEdit ? <form className="ac-form" onSubmit={save}>
          <Field label="Title"><input value={inputValue(form.title)} onChange={(e) => change("title", e.target.value)} required maxLength={180}/></Field>
          <Field label="Public URL slug"><input value={inputValue(form[section === "projects" ? "project_slug" : section === "resources" ? "resource_slug" : "event_slug"])} onChange={(e) => change(section === "projects" ? "project_slug" : section === "resources" ? "resource_slug" : "event_slug", e.target.value)} required maxLength={90}/></Field>
          {section === "projects" && <>
            <div className="ac-form-grid"><Field label="Environmental issue"><select value={form.issue} onChange={(e) => change("issue", e.target.value)}>{["Air quality","Water","Waste","Forests","Biodiversity","Climate","Land","Other"].map((v) => <option key={v}>{v}</option>)}</select></Field><Field label="Project status"><select value={form.status} onChange={(e) => change("status", e.target.value)}>{["draft","active","funding","completed","archived"].map((v) => <option key={v}>{v}</option>)}</select></Field></div>
            <div className="ac-form-grid"><Field label="State"><input value={inputValue(form.state)} onChange={(e) => change("state", e.target.value)} required/></Field><Field label="City / district"><input value={inputValue(form.city)} onChange={(e) => change("city", e.target.value)}/></Field></div>
            <Field label="Short summary"><textarea value={inputValue(form.summary)} onChange={(e) => change("summary", e.target.value)} rows={3} required maxLength={600}/></Field>
            <Field label="Full description"><textarea value={inputValue(form.description)} onChange={(e) => change("description", e.target.value)} rows={4} maxLength={5000}/></Field>
            <div className="ac-form-grid"><Field label="Partner / organisation"><input value={inputValue(form.partner_name)} onChange={(e) => change("partner_name", e.target.value)}/></Field><Field label="Progress (%)"><input type="number" min="0" max="100" value={form.progress_percent} onChange={(e) => change("progress_percent", e.target.value)}/></Field></div>
            <Field label="Image URL"><input type="url" value={inputValue(form.image_url)} onChange={(e) => change("image_url", e.target.value)}/></Field>
            <Field label="Permission status"><select value={form.permission_status} onChange={(e) => change("permission_status", e.target.value)}><option value="pending">Pending review</option><option value="approved">Approved</option><option value="not_required">Not required</option></select><small>Only approved or not-required projects can be published.</small></Field>
          </>}
          {section === "resources" && <>
            <div className="ac-form-grid"><Field label="Category"><input value={inputValue(form.category)} onChange={(e) => change("category", e.target.value)} required/></Field><Field label="Audience"><input value={inputValue(form.audience)} onChange={(e) => change("audience", e.target.value)} placeholder="Students, families, educators…"/></Field></div>
            <Field label="Summary"><textarea value={inputValue(form.summary)} onChange={(e) => change("summary", e.target.value)} rows={3} required maxLength={800}/></Field>
            <Field label="External URL"><input type="url" value={inputValue(form.external_url)} onChange={(e) => change("external_url", e.target.value)}/></Field>
            <Field label="File URL"><input type="url" value={inputValue(form.file_url)} onChange={(e) => change("file_url", e.target.value)}/></Field>
            <Field label="Display order"><input type="number" value={form.sort_order} onChange={(e) => change("sort_order", e.target.value)}/></Field>
          </>}
          {section === "events" && <>
            <div className="ac-form-grid"><Field label="Activity / issue"><input value={inputValue(form.issue)} onChange={(e) => change("issue", e.target.value)} required/></Field><Field label="State"><input value={inputValue(form.state)} onChange={(e) => change("state", e.target.value)} required/></Field></div>
            <div className="ac-form-grid"><Field label="City"><input value={inputValue(form.city)} onChange={(e) => change("city", e.target.value)}/></Field><Field label="Venue"><input value={inputValue(form.venue)} onChange={(e) => change("venue", e.target.value)}/></Field></div>
            <div className="ac-form-grid"><Field label="Starts at"><input type="datetime-local" value={inputValue(form.starts_at)} onChange={(e) => change("starts_at", e.target.value)} required/></Field><Field label="Ends at"><input type="datetime-local" value={inputValue(form.ends_at)} onChange={(e) => change("ends_at", e.target.value)}/></Field></div>
            <div className="ac-form-grid"><Field label="Capacity"><input type="number" min="1" value={inputValue(form.capacity)} onChange={(e) => change("capacity", e.target.value)}/></Field><Field label="Spots available"><input type="number" min="0" value={inputValue(form.spots_available)} onChange={(e) => change("spots_available", e.target.value)}/></Field></div>
            <Field label="Age requirements"><input value={inputValue(form.age_rule)} onChange={(e) => change("age_rule", e.target.value)}/></Field>
            <Field label="Safety briefing"><textarea value={inputValue(form.safety_note)} onChange={(e) => change("safety_note", e.target.value)} rows={3}/></Field>
          </>}
          <div className="ac-divider-label">SOURCE & REVIEW</div>
          <div className="ac-form-grid"><Field label="Source / organiser"><input value={inputValue(form.source_name)} onChange={(e) => change("source_name", e.target.value)}/></Field><Field label="Source date"><input type="date" value={inputValue(form.source_date)} onChange={(e) => change("source_date", e.target.value)}/></Field></div>
          <Field label="Source URL"><input type="url" value={inputValue(form.source_url)} onChange={(e) => change("source_url", e.target.value)}/></Field>
          <Field label="Review due date"><input type="date" value={inputValue(form.review_due)} onChange={(e) => change("review_due", e.target.value)}/><small>Published listings are automatically excluded after their review date.</small></Field>
          {canPublish && <label className="ac-publish-toggle"><input type="checkbox" checked={Boolean(form.published)} onChange={(e) => change("published", e.target.checked)}/><span><b>Publish this record</b><small>Only enable after checking the source, permissions and evidence.</small></span></label>}
          <div className="ac-form-actions"><button className="ac-primary" disabled={busy}>{busy ? "Saving…" : canPublish && form.published ? "Save & publish" : "Save draft"}</button><button type="button" className="ac-secondary" onClick={startNew}>Clear form</button></div>
        </form> : <div className="ac-empty"><Clock3/><b>Approval-only access</b><p>Select a project or community event draft to approve it. Legal approvers cannot edit content fields or publish resource records.</p></div>}
        {message && <p className="ac-success" role="status">{message}</p>}{error && <p className="ac-error" role="alert">{error}</p>}
      </div>
    </section>
    <footer className="ac-footer"><ShieldCheck size={14}/> Changes are recorded by the database. Public directories show only records that satisfy their verification and review rules.</footer>
  </div></main>;
}
