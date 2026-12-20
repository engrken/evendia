"use client";
import Link from "next/link";
import {usePathname} from "next/navigation";
import type {ReactNode} from "react";
import {useState} from "react";
import {signOutAction} from "@/app/auth/actions";
import {switchActiveWorkspaceAction} from "./workspaces/actions";
type WorkspaceOption={id:string;name:string;slug:string;role:string};
const items:{label:string;href:string;icon:string;upcoming?:boolean;ownerOnly?:boolean;adminOnly?:boolean}[]=[
 {label:"Overview",href:"/dashboard",icon:"⌂"},
 {label:"Support",href:"/dashboard/support",icon:"?"},
 {label:"My events",href:"/dashboard/events",icon:"✳"},
 {label:"Team",href:"/dashboard/team",icon:"♧"},
 {label:"Business verification",href:"/dashboard/business",icon:"◇"},
 {label:"Ownership offers",href:"/dashboard/ownership",icon:"⇄"},
 {label:"Data & privacy requests",href:"/dashboard/data-requests",icon:"◇",ownerOnly:true},
 {label:"Guest privacy requests",href:"/dashboard/privacy-requests",icon:"⌕",adminOnly:true},
 {label:"Invitations",href:"/dashboard/invitations",icon:"✉"},
 {label:"Guest list",href:"/dashboard/guests",icon:"♡"},
 {label:"Seating planner",href:"/dashboard/seating",icon:"▦"},
 {label:"Games & activities",href:"/dashboard/games",icon:"✦",upcoming:true},
];
function BrandMark(){return <span className="dash-mark" aria-hidden="true"><svg viewBox="0 0 40 40"><path d="M20 3.8 23.7 15l11.2 5-11.2 3.7L20 35l-3.7-11.3L5 20l11.3-5L20 3.8Z" fill="currentColor"/><circle cx="30.5" cy="9.5" r="3" fill="#C8A96B"/></svg></span>;}
export function DashboardShell({children,accountLabel,workspaces,activeWorkspaceId,activeWorkspaceName,activeWorkspaceRole}:{children:ReactNode;accountLabel:string;workspaces:WorkspaceOption[];activeWorkspaceId:string|null;activeWorkspaceName:string|null;activeWorkspaceRole:string|null}){
 const pathname=usePathname();
 const [open,setOpen]=useState(false);
 return <div className="organizer-app">
  <aside className={"organizer-sidebar"+(open?" is-open":"")}>
   <Link className="organizer-brand" href="/"><BrandMark/><span>evendia</span></Link>
   <div className="workspace-switcher">
    <label htmlFor="active-workspace">ACTIVE WORKSPACE</label>
    {workspaces.length?<form action={switchActiveWorkspaceAction}><select id="active-workspace" name="workspaceId" value={activeWorkspaceId??workspaces[0].id} onChange={event=>event.currentTarget.form?.requestSubmit()} aria-label="Switch active workspace">{workspaces.map(workspace=><option key={workspace.id} value={workspace.id}>{workspace.name} · {workspace.role}</option>)}</select></form>:<p>No workspace yet</p>}
    <Link href="/dashboard/workspaces/new">＋ Create workspace</Link>
   </div>
   <div className="sidebar-kicker">WORKSPACE TOOLS</div>
   <nav className="sidebar-nav" aria-label="Organizer navigation">
    {items.filter(item=>(!item.ownerOnly||activeWorkspaceRole==="owner")&&(!item.adminOnly||activeWorkspaceRole==="owner"||activeWorkspaceRole==="admin")).map(item=>{
     const active=item.href==="/dashboard"?pathname===item.href:item.href==="/dashboard/events"?pathname.startsWith("/dashboard/events")&&!pathname.includes("/seating"):item.href==="/dashboard/seating"?pathname.startsWith(item.href)||pathname.includes("/seating"):pathname.startsWith(item.href);
     return <Link key={item.href} href={item.href} onClick={()=>setOpen(false)} className={"sidebar-link"+(active?" active":"")}>
      <span className="sidebar-link-icon">{item.icon}</span><span>{item.label}</span>{item.upcoming?<small>PREVIEW</small>:null}
     </Link>;
    })}
   </nav>
   <div className="sidebar-bottom">
    <div className="sidebar-note"><span>✦</span><strong>Made for meaningful moments.</strong><p>{activeWorkspaceName?activeWorkspaceName+" is your current private workspace.":"Create a workspace to keep your events and team together."}</p><Link href="/">Discover Evendia ↗</Link></div>
    <div className="sidebar-user"><span className="sidebar-avatar">E</span><div><strong>{accountLabel}</strong><small>Signed-in organizer</small></div></div>
    <form action={signOutAction} className="sidebar-signout"><button type="submit">Sign out</button></form>
   </div>
  </aside>
  <section className="organizer-main">
   <header className="organizer-topbar">
    <button className="mobile-nav-button" type="button" onClick={()=>setOpen(!open)} aria-label="Toggle navigation">{open?"×":"☰"}</button>
    <div className="topbar-crumb">Evendia <span>/</span> <strong>{activeWorkspaceName??"Organizer workspace"}</strong></div>
    <div className="topbar-actions"><span className="preview-label connected-label"><i/> CONNECTED</span><Link href="/">View public site ↗</Link></div>
   </header>
   <div className="preview-notice connected-notice"><b>ⓘ</b><p><strong>Private organizer workspace.</strong> Events, guests, invitations, RSVPs, and team access are scoped to the active workspace. Use the workspace selector to switch between tenants.</p></div>
   <main className="organizer-content">{children}</main>
   <footer className="organizer-footer"><span>EVENDIA ORGANIZER WORKSPACE</span><span>PLAN. CELEBRATE. REMEMBER.</span></footer>
  </section>
  {open?<button className="sidebar-overlay" aria-label="Close navigation" onClick={()=>setOpen(false)}/>:null}
 </div>;
}
