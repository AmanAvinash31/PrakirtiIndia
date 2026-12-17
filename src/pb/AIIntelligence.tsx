import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Activity, ArrowUpRight, Bot, CheckCircle2, Clock3, Database, Leaf, LoaderCircle, Send, ShieldCheck, Sparkles, Wind, XCircle } from "lucide-react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";

type Citation = { id: string; label: string; url: string; lastSync: string | null };
type Message = { role: "user" | "assistant"; content: string; citations?: Citation[]; snapshotAt?: string };
const PROMPTS = [
  "What does our latest air-quality data tell us?",
  "Summarise the environmental events recorded in India.",
  "What can we currently say about water quality?",
  "Explain the difference between our modelled and measured air data.",
];

function formatTime(value?: string | null) {
  if (!value) return "Date not available";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date not available" : date.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC", timeZoneName: "short" });
}

export default function AIIntelligence({ setMeta }: { setMeta: () => void }) {
  useEffect(() => { setMeta(); }, [setMeta]);
  useEffect(() => {
    let active = true;
    void supabase.functions.invoke("prakirti-ai", { method: "GET" }).then(({ data, error }) => {
      if (active) setServiceStatus(error ? "offline" : data?.ai_configured ? "ready" : "setup");
    }).catch(() => { if (active) setServiceStatus("offline"); });
    return () => { active = false; };
  }, []);
  const [messages, setMessages] = useState<Message[]>([{
    role: "assistant",
    content: "Namaste. I’m Prakirti AI. Ask me about environmental observations, recorded events, air quality, biodiversity, water samples or forest-cover assessments. I’ll use the data currently available in Prakirti Bharat and tell you when the evidence is incomplete.",
  }]);
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [snapshotAt, setSnapshotAt] = useState<string | null>(null);
  const [serviceStatus, setServiceStatus] = useState<"checking" | "ready" | "setup" | "offline">("checking");
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const send = async (value = question) => {
    const prompt = value.trim();
    if (!prompt || busy) return;
    setError("");
    setQuestion("");
    const history = messages.filter(message => message.content && message !== messages[0]).slice(-8).map(message => ({ role: message.role, content: message.content }));
    setMessages(current => [...current, { role: "user", content: prompt }]);
    setBusy(true);
    try {
      const { data, error: invokeError } = await supabase.functions.invoke("prakirti-ai", { body: { question: prompt, history } });
      if (invokeError) {
        let message = invokeError.message || "The assistant could not be reached.";
        try {
          const context = (invokeError as any).context;
          const payload = context && typeof context.json === "function" ? await context.json() : null;
          if (payload?.error) message = payload.error;
        } catch { /* Keep the safe fallback message. */ }
        throw new Error(message);
      }
      if (!data?.answer) throw new Error(data?.error || "The assistant returned no answer.");
      setSnapshotAt(data.snapshot_at ?? null);
      setMessages(current => [...current, {
        role: "assistant", content: data.answer,
        citations: Array.isArray(data.citations) ? data.citations : [],
        snapshotAt: data.snapshot_at,
      }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
      window.setTimeout(() => inputRef.current?.focus(), 40);
    }
  };

  const submit = (event: FormEvent) => { event.preventDefault(); void send(); };

  return (
    <main id="main-content" className="prakirti-ai-page">
      <section className="pai-hero">
        <div className="pai-hero-orbit pai-orbit-one"/><div className="pai-hero-orbit pai-orbit-two"/>
        <div className="pai-hero-inner">
          <div className="pai-kicker"><span className="pai-live-dot"/> PRAKIRTI BHARAT / ENVIRONMENTAL INTELLIGENCE</div>
          <div className="pai-hero-grid">
            <div>
              <h1>Ask better questions.<br/><em>Understand the evidence.</em></h1>
              <p>An AI research companion grounded in the environmental datasets connected to Prakirti Bharat. Explore signals, compare evidence and understand what the data can—and cannot—tell us.</p>
              <div className="pai-hero-tags"><span><Database size={13}/> Live database context</span><span><ShieldCheck size={13}/> Source-aware answers</span><span><Sparkles size={13}/> GPT-powered</span></div>
            </div>
            <aside className="pai-orbit-card">
              <div className="pai-orbit-card-top"><span><Activity size={14}/> THE SIGNAL DESK</span><i>AI / DATA</i></div>
              <div className="pai-orbit-graphic"><div className="pai-orbit-ring ring-a"/><div className="pai-orbit-ring ring-b"/><div className="pai-orbit-core"><Leaf size={27}/></div><span className="pai-orbit-dot dot-a"/><span className="pai-orbit-dot dot-b"/><span className="pai-orbit-dot dot-c"/></div>
              <b>From observations to understanding.</b>
              <small>Answers are generated from a fresh, read-only snapshot of platform datasets.</small>
            </aside>
          </div>
        </div>
      </section>

      <section className="pai-workspace">
        <div className="pai-workspace-head">
          <div><span className="pai-section-index">01 / ASK PRAKIRTI</span><h2>Your environmental <em>research desk.</em></h2></div>
          <div className={"pai-model-pill " + serviceStatus}><span/> AI ASSISTANT · GPT-5.4 MINI</div>
        </div>
        <div className="pai-layout">
          <section className="pai-chat-panel" aria-label="Prakirti AI chat">
            <div className="pai-chat-head">
              <div className="pai-avatar"><Bot size={20}/></div>
              <div><b>Prakirti AI</b><small>Environmental intelligence assistant</small></div>
              <span className={"pai-chat-status " + serviceStatus}><i/>{serviceStatus === "checking" ? "CHECKING" : serviceStatus === "ready" ? "CONNECTED" : serviceStatus === "setup" ? "SETUP REQUIRED" : "OFFLINE"}</span>
            </div>
            <div className="pai-messages" aria-live="polite" aria-relevant="additions">
              {messages.map((message, index) => <article className={"pai-message " + message.role} key={index}>
                {message.role === "assistant" && <div className="pai-message-avatar"><Sparkles size={14}/></div>}
                <div className="pai-message-body">
                  <div className="pai-message-label">{message.role === "assistant" ? "PRAKIRTI AI" : "YOU"}</div>
                  <p>{message.content}</p>
                  {message.citations && message.citations.length > 0 && <div className="pai-answer-meta">
                    <span><Clock3 size={12}/> Snapshot: {formatTime(message.snapshotAt)}</span>
                    <div className="pai-answer-sources">{message.citations.map((source, i) => <a key={source.id} href={source.url} target="_blank" rel="noreferrer">[{i + 1}] {source.label} <ArrowUpRight size={11}/></a>)}</div>
                  </div>}
                </div>
              </article>)}
              {busy && <article className="pai-message assistant"><div className="pai-message-avatar"><Sparkles size={14}/></div><div className="pai-message-body"><div className="pai-message-label">PRAKIRTI AI</div><p className="pai-thinking"><LoaderCircle size={15}/> Checking the environmental data and preparing an answer…</p></div></article>}
              <div className="pai-message-end"/>
            </div>
            {serviceStatus === "setup" && <div className="pai-setup-note"><ShieldCheck size={15}/><span><b>One setup step remains.</b> Add your OpenAI API key as <code>OPENAI_API_KEY</code> in <a href="https://supabase.com/dashboard/project/vwzjbzfqpgzydbgiztmh/functions/secrets" target="_blank" rel="noreferrer">Supabase Edge Function Secrets</a>. Never add the key to the website code.</span></div>}
            {error && <div className="pai-error"><XCircle size={15}/><span>{error}</span></div>}
            <form className="pai-composer" onSubmit={submit}>
              <textarea ref={inputRef} value={question} onChange={event => setQuestion(event.target.value)} onKeyDown={event => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void send(); } }} placeholder="Ask about India's environment, trends or a dataset…" rows={2} maxLength={1200} disabled={busy}/>
              <div className="pai-composer-foot"><span>Enter to send · Shift + Enter for a new line</span><button type="submit" disabled={busy || question.trim().length < 3}><Send size={15}/> Ask Prakirti</button></div>
            </form>
            <div className="pai-privacy-note"><ShieldCheck size={13}/> Questions are processed by the AI service. Chat history is kept in this page session only; prompts are not saved to the Prakirti database.</div>
          </section>

          <aside className="pai-side-panel">
            <div className="pai-side-card pai-prompt-card">
              <span className="pai-section-index">SUGGESTED QUESTIONS</span><h3>Start with a signal.</h3>
              <div className="pai-prompt-list">{PROMPTS.map((prompt, i) => <button key={prompt} type="button" onClick={() => { setQuestion(prompt); inputRef.current?.focus(); }}><span>0{i + 1}</span>{prompt}<ArrowUpRight size={14}/></button>)}</div>
            </div>
            <div className="pai-side-card pai-sources-card">
              <span className="pai-section-index">CONNECTED EVIDENCE</span><h3>What the assistant can read.</h3>
              <ul>
                <li><Wind size={15}/><span><b>Air & weather</b><small>Modelled estimates + ground monitors</small></span></li>
                <li><Activity size={15}/><span><b>Natural events</b><small>NASA EONET + USGS records</small></span></li>
                <li><Leaf size={15}/><span><b>Biodiversity</b><small>GBIF occurrence observations</small></span></li>
                <li><span className="pai-water-icon">≈</span><span><b>Water quality</b><small>CPCB / NWDP sample measurements</small></span></li>
                <li><span className="pai-forest-icon">♧</span><span><b>Land & forest</b><small>FSI ISFR 2023 assessment</small></span></li>
                <li><span className="pai-fire-icon">◈</span><span><b>Satellite fire signals</b><small>NASA FIRMS detections</small></span></li>
              </ul>
              <Link to="/live-feeds/">Explore data-source health <ArrowUpRight size={13}/></Link>
            </div>
            <div className="pai-caution-card"><ShieldCheck size={17}/><p><b>Evidence before certainty.</b> A data record is not always a confirmed incident, a model estimate is not a ground measurement, and a healthy sync is not proof of national coverage.</p></div>
          </aside>
        </div>
        {snapshotAt && <div className="pai-last-snapshot"><CheckCircle2 size={14}/> Last evidence snapshot checked {formatTime(snapshotAt)}</div>}
      </section>
      <section className="pai-bottom-band"><div><span className="pai-section-index">02 / EXPLORE THE PLATFORM</span><h2>Go from a question<br/><em>to the underlying evidence.</em></h2></div><div><p>Open the source dashboards to inspect records, dates, maps and methodology behind the assistant's answers.</p><div className="pai-bottom-links"><Link to="/map/">Map & analytics <ArrowUpRight size={14}/></Link><Link to="/event-trends/">Event trends <ArrowUpRight size={14}/></Link><Link to="/insights/">Environmental insights <ArrowUpRight size={14}/></Link></div></div></section>
    </main>
  );
}
