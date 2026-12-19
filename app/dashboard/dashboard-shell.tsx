
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useState } from "react";

const items = [
  { label: "Overview", href: "/dashboard", icon: "⌂" },
  { label: "My events", href: "/dashboard/events", icon: "✳" },
  { label: "Invitations", href: "/dashboard/invitations", icon: "✉", upcoming: true },
  { label: "Guest list", href: "/dashboard/guests", icon: "♡", upcoming: true },
  { label: "Seating planner", href: "/dashboard/seating", icon: "▦", upcoming: true },
  { label: "Games & activities", href: "/dashboard/games", icon: "✦", upcoming: true },
];

function BrandMark() {
  return <span className="dash-mark" aria-hidden="true"><svg viewBox="0 0 40 40"><path d="M20 3.8 23.7 15l11.2 5-11.2 3.7L20 35l-3.7-11.3L5 20l11.3-5L20 3.8Z" fill="currentColor"/><circle cx="30.5" cy="9.5" r="3" fill="#C8A96B"/></svg></span>;
}

export function DashboardShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  return <div className="organizer-app">
    <aside className={"organizer-sidebar" + (open ? " is-open" : "")}>
      <Link className="organizer-brand" href="/"><BrandMark/><span>evendia</span></Link>
      <div className="sidebar-kicker">WORKSPACE</div>
      <nav className="sidebar-nav" aria-label="Organizer navigation">
        {items.map((item) => {
          const active = item.href === "/dashboard" ? pathname === item.href : pathname.startsWith(item.href);
          return <Link key={item.href} href={item.href} onClick={() => setOpen(false)} className={"sidebar-link" + (active ? " active" : "")}>
            <span className="sidebar-link-icon">{item.icon}</span><span>{item.label}</span>
            {item.upcoming ? <small>SOON</small> : null}
          </Link>;
        })}
      </nav>
      <div className="sidebar-bottom">
        <div className="sidebar-note"><span>✦</span><strong>Made for meaningful moments.</strong><p>Your event details, thoughtfully brought together.</p><Link href="/">Discover Evendia ↗</Link></div>
        <div className="sidebar-user"><span className="sidebar-avatar">E</span><div><strong>Organizer preview</strong><small>Local demo workspace</small></div></div>
      </div>
    </aside>
    <section className="organizer-main">
      <header className="organizer-topbar">
        <button className="mobile-nav-button" type="button" onClick={() => setOpen(!open)} aria-label="Toggle navigation">{open ? "×" : "☰"}</button>
        <div className="topbar-crumb">Evendia <span>/</span> <strong>Organizer workspace</strong></div>
        <div className="topbar-actions"><span className="preview-label"><i/> PREVIEW MODE</span><Link href="/">View public site ↗</Link></div>
      </header>
      <div className="preview-notice"><b>ⓘ</b><p><strong>Preview workspace.</strong> Events you create here are saved only in this browser. Accounts, cloud sync, and shared guest access are not connected yet.</p></div>
      <main className="organizer-content">{children}</main>
      <footer className="organizer-footer"><span>EVENDIA ORGANIZER PREVIEW</span><span>PLAN. CELEBRATE. REMEMBER.</span></footer>
    </section>
    {open ? <button className="sidebar-overlay" aria-label="Close navigation" onClick={() => setOpen(false)}/> : null}
  </div>;
}
