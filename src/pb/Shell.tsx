import { useEffect, useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { Leaf, Menu, X, ArrowUpRight, ChevronDown } from "lucide-react";
export const NAV: [string, string][] = [["/", "Home"], ["/map/", "Map & Analytics"], ["/air-monitoring/", "Air Monitoring"], ["/forest-fires/", "Forest Fires"], ["/natural-calamities/", "Natural Calamities"], ["/event-trends/", "Event Trends"], ["/biodiversity/", "Biodiversity"], ["/water-monitoring/", "Water Monitoring"], ["/land-forests/", "Land & Forests"], ["/live-feeds/", "Live Feeds"], ["/insights/", "Insights"], ["/ai/", "AI Assistant"], ["/projects/", "Projects"], ["/resources/", "Resources"], ["/take-action/", "Take Action"], ["/about/", "About"]];
const PRIMARY: [string, string][] = [["/map/", "Explore"], ["/insights/", "Insights"], ["/ai/", "AI Assistant"], ["/issues/", "Issues"], ["/take-action/", "Take action"], ["/about/", "About"]];
export function PBHeader() {
  const [open, setOpen] = useState(false);
  const [monitorOpen, setMonitorOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [open]);
  return (
    <div role="banner" className="pb-header">
      <a className="pb-skip" href="#main-content">Skip to content</a>
      <div className="pb-utility"><div className="pb-wrap">INDIA’S ENVIRONMENT, IN CONTEXT <span>MONITOR · UNDERSTAND · DISCOVER · ACT</span></div></div>
      <div className="pb-wrap pb-nav">
        <Link to="/" className="pb-brand"><span className="pb-brand-name">prakriti</span><small>BHARAT</small></Link>
        <nav className="pb-links" aria-label="Primary">
          <NavLink to="/map/" className={({ isActive }) => (isActive ? "active" : "")}>Explore</NavLink>
          <details className="pb-nav-menu" open={monitorOpen} onToggle={(event) => setMonitorOpen(event.currentTarget.open)}>
            <summary aria-label="Open monitoring pages">Monitor <ChevronDown size={13} /></summary>
            <div className="pb-nav-popover">
              {NAV.slice(2, 10).map(([p, t]) => <NavLink key={p} to={p} onClick={() => setMonitorOpen(false)}>{t}</NavLink>)}
            </div>
          </details>
          {PRIMARY.slice(1).map(([p, t]) => <NavLink end={p === "/"} key={p} to={p} className={({ isActive }) => (isActive ? "active" : "")}>{t}</NavLink>)}
        </nav>
        <Link className="pb-cta" to="/take-action/">Get involved <ArrowUpRight size={14} /></Link>
        <button type="button" className="pb-burger" aria-label={open ? "Close navigation menu" : "Open navigation menu"} aria-expanded={open} aria-controls="pb-drawer" onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
      </div>
      <nav id="pb-drawer" className={"pb-wrap pb-drawer" + (open ? " open" : "")} aria-label="Mobile">{NAV.map(([p, t]) => <Link key={p} to={p} onClick={() => setOpen(false)}>{t}</Link>)}</nav>
    </div>
  );
}
export function PBFooter() {
  return (
    <div role="contentinfo" className="pb-footer"><div className="pb-wrap">
      <div className="pb-fgrid">
        <div><div className="pb-brand"><span className="pb-brand-name">prakriti</span><small>BHARAT</small></div><p>A clearer view of India's environment, and a practical way to be part of its future.</p></div>
        <div><b>Explore</b>{NAV.slice(1, 11).map(([p, t]) => <Link key={p} to={p}>{t}</Link>)}</div>
        <div><b>Take part</b><Link to="/take-action/">Volunteer and report</Link><Link to="/projects/">Projects</Link><Link to="/resources/">Resources</Link><Link to="/volunteer-safety/">Volunteer safety</Link><a href="mailto:hello@prakirtibharat.org">Contact</a></div>
        <div><b>Transparency</b><Link to="/privacy/">Privacy</Link><Link to="/terms/">Terms</Link><Link to="/data-requests/">Data requests</Link></div>
      </div>
      <div className="pb-fbot">© {new Date().getFullYear()} Prakirti Bharat · Independent · Non-partisan · Evidence-led · Donations are not open.</div>
    </div></div>
  );
}
