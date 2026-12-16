import React, { useState } from "react";
import { CheckCircle2, ShieldCheck } from "lucide-react";
import { supabase } from "./lib/supabase";
import "./privacy-request.css";

type RequestType = "access" | "correction" | "deletion";

export default function PrivacyRequestForm() {
  const [email, setEmail] = useState("");
  const [type, setType] = useState<RequestType>("access");
  const [details, setDetails] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reference, setReference] = useState("");

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true); setError(""); setReference("");
    try {
      const { data, error: invokeError } = await supabase.functions.invoke("community-submissions", {
        body: { action: "privacy-request", email, request_type: type, details, consent },
      });
      if (invokeError) throw invokeError;
      if (data?.error) throw new Error(data.error);
      if (!data?.reference) throw new Error("The request could not be confirmed. Please try again.");
      setReference(data.reference);
      setEmail(""); setDetails(""); setConsent(false); setType("access");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to submit your request. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  if (reference) return <section className="prf-success" aria-live="polite"><CheckCircle2 size={24}/><div><b>Your request has been recorded.</b><p>Reference: <strong>{reference}</strong></p><p>We will review the request and may contact you at the supplied email to verify your identity. This confirmation does not mean that information has already been disclosed, corrected or deleted.</p><button onClick={() => setReference("")}>Submit another request</button></div></section>;

  return <form className="prf-form" onSubmit={submit}>
    <div className="prf-intro"><ShieldCheck size={18}/><p>Use this form to request access, correction or deletion of information you submitted to Prakirti Bharat. Do not include passwords, identity-document numbers or other highly sensitive information.</p></div>
    <label>Email address<input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={254} required/></label>
    <label>Request type<select value={type} onChange={(e) => setType(e.target.value as RequestType)}><option value="access">Access — request a copy of my information</option><option value="correction">Correction — update information I submitted</option><option value="deletion">Deletion — request removal of my information</option></select></label>
    <label>Details<textarea value={details} onChange={(e) => setDetails(e.target.value)} minLength={20} maxLength={1000} rows={4} placeholder="Tell us which form or submission this relates to and what you are requesting." required/></label>
    <small className="prf-counter">{details.length}/1,000 characters · Please include enough context to locate the submission.</small>
    <label className="prf-consent"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} required/><span>I confirm that I am making this request in relation to my own information and consent to being contacted to verify it.</span></label>
    <button type="submit" disabled={busy || !consent || details.trim().length < 20}>{busy ? "Submitting request…" : "Submit privacy request"}</button>
    {error && <p className="prf-error" role="alert">{error}</p>}
    <p className="prf-note">Requests are reviewed by an authorised team member. Submission does not automatically export, correct or delete records.</p>
  </form>;
}
