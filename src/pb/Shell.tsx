import { useEffect, useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { Leaf, Menu, X, ArrowUpRight } from "lucide-react";
export const NAV: [string, string][] = [["/", "Home"], ["/map/", "Map & Analytics"], ["/air-monitoring/", "Air Monitoring"], ["/forest-fires/", "Forest Fires"], ["/natural-calamities/", "Natural Calamities"], ["/event-trends/", "Event Trends"], ["/biodiversity/", "Biodiversity"], ["/water-monitoring/", "Water Monitoring"], ["/land-forests/", "Land & Forests"], ["/live-feeds/", "Live Feeds"], ["/insights/", "Insights"], ["/projects/", "Projects"], ["/about/", "About"]];
export function PBHeader() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [open]);
  return (
    <div role="banner" className="pb-header">
      <a className="pb-skip" href="#main-content">Skip to content</a>
      <div className="pb-wrap pb-nav">
        <Link to="/" className="pb-brand"><Leaf size={22} />Prakirti <small>Bharat</small></Link>
        <nav className="pb-links" aria-label="Primary">{NAV.map(([p, t]) => <NavLink end={p === "/"} key={p} to={p} className={({ isActive }) => (isActive ? "active" : "")}>{t}</NavLink>)}</nav>
        <Link className="pb-cta" to="/take-action/">Get involved <ArrowUpRight size={14} /></Link>
        <button type="button" className="pb-burger" aria-label={open ? "Close navigation menu" : "Open navigation menu"} aria-expanded={open} aria-controls="pb-drawer" onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
      </div>
      <nav id="pb-drawer" className={"pb-wrap pb-drawer" + (open ? " open" : "")} aria-label="Mobile">{NAV.map(([p, t]) => <Link key={p} to={p} onClick={() => setOpen(false)}>{t}</Link>)}<Link to="/take-action/" onClick={() => setOpen(false)}>Get involved</Link><Link to="/resources/" onClick={() => setOpen(false)}>Resources</Link></nav>
    </div>
  );
}
export function PBFooter() {
  return (
    <div role="contentinfo" className="pb-footer"><div className="pb-wrap">
      <div className="pb-fgrid">
        <div><div className="pb-brand"><Leaf size={22} />Prakirti <small>Bharat</small></div><p>A clearer view of India's environment, and a practical way to be part of its future.</p></div>
        <div><b>Explore</b>{NAV.slice(1).map(([p, t]) => <Link key={p} to={p}>{t}</Link>)}<Link to="/issues/">Issues</Link><Link to="/resources/">Resources</Link><Link to="/take-action/">Get involved</Link></div>
        <div><b>Take part</b><Link to="/take-action/">Volunteer and report</Link><Link to="/volunteer-safety/">Volunteer safety</Link><a href="mailto:hello@prakirtibharat.org">Contact</a></div>
        <div><b>Transparency</b><Link to="/privacy/">Privacy</Link><Link to="/terms/">Terms</Link><Link to="/data-requests/">Data requests</Link></div>
      </div>
      <div className="pb-fbot">© {new Date().getFullYear()} Prakirti Bharat · Independent · Non-partisan · Evidence-led · Donations are not open.</div>
    </div></div>
  );
}
