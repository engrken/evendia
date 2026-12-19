"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useActionState } from "react";
import { useRouter } from "next/navigation";
import {
  archiveEventGuestAction, archiveEventHouseholdAction, createEventGuestAction,
  createEventHouseholdAction, importEventGuestsAction, issueEventInvitationAction,
  overrideEventGuestRsvpAction,
  restoreEventGuestAction, restoreEventHouseholdAction, revokeEventInvitationAction,
  updateEventGuestAction, updateEventHouseholdAction,
  type PeopleActionState,
} from "../../../actions";
import { formatEventDate } from "@/lib/supabase/types";

type HouseholdRecord = {id:string;name:string;notes:string;created_at:string};
type GuestRecord = {
  id:string;household_id:string|null;first_name:string;last_name:string;
  email:string|null;phone:string|null;guest_type:"adult"|"child"|"vendor"|"other";
  plus_one_allowed:boolean;notes:string;created_at:string;
};
type AuditRecord = {
  id:number;entity_type:"guest"|"household";entity_id:string;action:"created"|"updated";
  changed_fields:string[];created_at:string;
};
type InvitationRecord = {id:string;guest_id:string;expires_at:string;revoked_at:string|null;created_at:string;is_active:boolean};
type GuestRsvpRecord = {guest_id:string;invitation_id:string;response:"attending"|"declined"|"undecided";plus_one_attending:boolean;responded_at:string};
type RsvpAuditRecord = {id:number;guest_id:string;invitation_id:string;previous_invitation_id:string|null;action:"created"|"updated";actor_type:"guest"|"organizer"|"system";actor_id:string|null;previous_response:"attending"|"declined"|"undecided"|null;response:"attending"|"declined"|"undecided";previous_plus_one_attending:boolean|null;plus_one_attending:boolean;reason:"host_confirmation"|"guest_request"|"manual_correction"|"other"|null;created_at:string};
type EventSummary = {id:string;name:string;date:string;venue:string};
type RsvpFilter = "all" | "awaiting" | GuestRsvpRecord["response"];

function downloadRsvpCsv(event:EventSummary,guests:GuestRecord[],invitations:InvitationRecord[],rsvpByGuest:Map<string,GuestRsvpRecord>) {
  const latestInvitationByGuest=new Map<string,InvitationRecord>();
  for(const invitation of invitations){
    if(!latestInvitationByGuest.has(invitation.guest_id))latestInvitationByGuest.set(invitation.guest_id,invitation);
  }
  const rows=[
    ["Guest name","Guest type","Plus-one permitted","RSVP response","Plus-one attending","Responded at","Invitation status","Invitation expires at"],
    ...guests.map(guest=>{
      const rsvp=rsvpByGuest.get(guest.id);
      const latest=latestInvitationByGuest.get(guest.id);
      const active=latest?.is_active===true;
      const invitationStatus=active?"active":latest?.revoked_at?"revoked":latest?"expired":"not issued";
      return [
        (guest.first_name+" "+guest.last_name).trim(),
        guest.guest_type,
        guest.plus_one_allowed?"yes":"no",
        rsvp?.response??"awaiting",
        rsvp?.plus_one_attending?"yes":"no",
        rsvp?.responded_at??"",
        invitationStatus,
        latest?.expires_at??"",
      ];
    }),
  ];
  const csv=rows.map(row=>row.map(value=>{
    const safe=/^\s*[=+@-]/.test(value)?"'"+value:value;
    return '"'+safe.replace(/"/g,'""')+'"';
  }).join(",")).join("\r\n");
  const safeEventName=event.name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g,"-").replace(/(^-|-$)/g,"").slice(0,40)||"event";
  const url=URL.createObjectURL(new Blob(["\uFEFF",csv],{type:"text/csv;charset=utf-8"}));
  const anchor=document.createElement("a");
  anchor.href=url;
  anchor.download="evendia-"+safeEventName+"-rsvp-"+new Date().toISOString().slice(0,10)+".csv";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(()=>URL.revokeObjectURL(url),1000);
}

function Status({state}:{state:PeopleActionState}) {
  if(state.error)return <p className="people-action-error" role="alert">{state.error}</p>;
  if(state.message)return <p className="people-action-message" role="status">
    {state.message}{typeof state.inserted==="number"?" Added "+state.inserted+" · skipped "+(state.skipped??0):""}
  </p>;
  return null;
}
function HouseholdRow({eventId,household,guestCount}:{eventId:string;household:HouseholdRecord;guestCount:number}) {
  const router=useRouter();
  const [updateState,updateAction,updatePending]=useActionState(updateEventHouseholdAction,{});
  const [archiveState,archiveAction,archivePending]=useActionState(archiveEventHouseholdAction,{});
  useEffect(()=>{if(updateState.message||archiveState.message)router.refresh();},[updateState,archiveState,router]);
  return <article className="people-household-row">
    <div><strong>{household.name}</strong><small>{guestCount} active {guestCount===1?"guest":"guests"}</small></div>
    <details><summary>Edit</summary>
      <form action={updateAction} className="people-inline-form">
        <input type="hidden" name="eventId" value={eventId}/><input type="hidden" name="householdId" value={household.id}/>
        <label>Household name<input name="name" defaultValue={household.name} maxLength={120} required/></label>
        <label>Private notes<textarea name="notes" defaultValue={household.notes} maxLength={500} rows={2}/></label>
        <button type="submit" disabled={updatePending}>{updatePending?"Saving…":"Save household"}</button>
      </form>
      <Status state={updateState}/>
    </details>
    <form action={archiveAction}>
      <input type="hidden" name="eventId" value={eventId}/><input type="hidden" name="householdId" value={household.id}/>
      <button className="people-remove-button" type="submit" disabled={archivePending||guestCount>0}>{archivePending?"Archiving…":"Archive"}</button>
    </form>
    <Status state={archiveState}/>
  </article>;
}

function InvitationControl({eventId,guestId,invitations}:{eventId:string;guestId:string;invitations:InvitationRecord[]}) {
  const router=useRouter();
  const [issueState,issueAction,issuePending]=useActionState(issueEventInvitationAction,{});
  const [revokeState,revokeAction,revokePending]=useActionState(revokeEventInvitationAction,{});
  const [copyMessage,setCopyMessage]=useState("");
  const [hideIssuedLink,setHideIssuedLink]=useState(false);
  const active=invitations.find(item=>item.guest_id===guestId&&item.is_active);
  const latest=invitations.find(item=>item.guest_id===guestId);
  const link=issueState.token?"/i/"+issueState.token:"";
  useEffect(()=>{
    if(issueState.message||revokeState.message)router.refresh();
  },[issueState.message,revokeState.message,router]);
  useEffect(()=>{
    if(revokeState.message)setHideIssuedLink(true);
  },[revokeState.message]);

  async function copyInvitationLink() {
    if(!issueState.token)return;
    try {
      await navigator.clipboard.writeText(window.location.origin+link);
      setCopyMessage("Secure invitation link copied.");
    } catch {
      setCopyMessage("Copy was unavailable. Use the Open invitation link instead.");
    }
  }

  return <div className="people-invitation-control">
    <div className="people-invitation-meta">
      {active
        ? <span className="people-invitation-active">Active link · expires {new Intl.DateTimeFormat("en",{dateStyle:"medium",timeZone:"UTC"}).format(new Date(active.expires_at))}</span>
        : latest?.revoked_at
          ? <span className="people-invitation-inactive">Previous link revoked</span>
          : latest
            ? <span className="people-invitation-inactive">Previous link expired</span>
            : <span className="people-invitation-inactive">No live invitation</span>}
    </div>
    <div className="people-invitation-actions">
      <form action={issueAction}>
        <input type="hidden" name="eventId" value={eventId}/>
        <input type="hidden" name="guestId" value={guestId}/>
        <button type="submit" onClick={()=>setHideIssuedLink(false)} disabled={issuePending}>{issuePending?"Creating…":active?"Replace link":"Create 30-day link"}</button>
      </form>
      {active?<form action={revokeAction}>
        <input type="hidden" name="eventId" value={eventId}/>
        <input type="hidden" name="invitationId" value={active.id}/>
        <button type="submit" className="people-invitation-revoke" disabled={revokePending}>{revokePending?"Revoking…":"Revoke"}</button>
      </form>:null}
    </div>
    {issueState.token&&!hideIssuedLink?<div className="people-invitation-ready">
      <Link href={link} target="_blank" rel="noreferrer">Open invitation ↗</Link>
      <button type="button" onClick={()=>void copyInvitationLink()}>Copy secure link</button>
    </div>:null}
    {issueState.error?<p className="people-action-error" role="alert">{issueState.error}</p>:null}
    {issueState.message?<p className="people-action-message" role="status">{issueState.message}</p>:null}
    {revokeState.error?<p className="people-action-error" role="alert">{revokeState.error}</p>:null}
    {revokeState.message&&hideIssuedLink?<p className="people-action-message" role="status">{revokeState.message}</p>:null}
    {copyMessage?<p className="people-action-message" role="status">{copyMessage}</p>:null}
  </div>;
}

function RsvpOverrideForm({eventId,guest,invitationId,rsvp}:{eventId:string;guest:GuestRecord;invitationId:string;rsvp?:GuestRsvpRecord}) {
  const router=useRouter();
  const [state,action,pending]=useActionState(overrideEventGuestRsvpAction,{});
  const [response,setResponse]=useState<"attending"|"declined"|"undecided">(rsvp?.response??"attending");
  const [plusOne,setPlusOne]=useState(rsvp?.plus_one_attending??false);
  useEffect(()=>{if(state.message)router.refresh();},[state.message,router]);
  return <form action={action} className="people-rsvp-override-form">
    <input type="hidden" name="eventId" value={eventId}/>
    <input type="hidden" name="guestId" value={guest.id}/>
    <input type="hidden" name="invitationId" value={invitationId}/>
    <label>Organizer response<select name="response" value={response} onChange={event=>{const next=event.target.value as typeof response;setResponse(next);if(next!=="attending")setPlusOne(false);}}>
      <option value="attending">Attending</option><option value="declined">Declined</option><option value="undecided">Undecided</option>
    </select></label>
    <label className="people-check"><input type="checkbox" name="plusOneAttending" checked={plusOne} disabled={!guest.plus_one_allowed||response!=="attending"} onChange={event=>setPlusOne(event.target.checked)}/> Plus-one attending</label>
    <label>Reason for update<select name="reason" defaultValue="host_confirmation">
      <option value="host_confirmation">Confirmed directly with host</option><option value="guest_request">Guest requested a change</option><option value="manual_correction">Correct a previous entry</option><option value="other">Other</option>
    </select></label>
    <button type="submit" disabled={pending}>{pending?"Saving…":"Save organizer update"}</button>
    <small>Organizer changes are recorded in the RSVP history and keep seating synchronized.</small>
    <Status state={state}/>
  </form>;
}

function GuestRow({eventId,guest,households,invitations,rsvp,showOverride}:{eventId:string;guest:GuestRecord;households:HouseholdRecord[];invitations:InvitationRecord[];rsvp?:GuestRsvpRecord;showOverride:boolean}) {
  const router=useRouter();
  const [updateState,updateAction,updatePending]=useActionState(updateEventGuestAction,{});
  const [archiveState,archiveAction,archivePending]=useActionState(archiveEventGuestAction,{});
  useEffect(()=>{if(updateState.message||archiveState.message)router.refresh();},[updateState,archiveState,router]);
  const label=(guest.first_name+" "+guest.last_name).trim();
  return <article className="people-guest-row">
    <div className="people-guest-main">
      <span className="people-guest-avatar">{(guest.first_name[0]??"G")+(guest.last_name[0]??"")}</span>
      <div><strong>{label}</strong><small>{guest.email||guest.phone||"No contact details"}</small></div>
    </div>
    <div className="people-guest-meta">
      <span>{households.find(h=>h.id===guest.household_id)?.name??"Unassigned"}</span>
      <span>{guest.guest_type}{guest.plus_one_allowed?" · plus-one":""}</span>
    </div>
    <details className="people-guest-edit"><summary>Edit details</summary>
      <form action={updateAction} className="people-inline-form people-guest-form">
        <input type="hidden" name="eventId" value={eventId}/><input type="hidden" name="guestId" value={guest.id}/>
        <label>First name<input name="firstName" defaultValue={guest.first_name} maxLength={100} required/></label>
        <label>Last name<input name="lastName" defaultValue={guest.last_name} maxLength={100}/></label>
        <label>Email<input name="email" type="email" defaultValue={guest.email??""} maxLength={254}/></label>
        <label>Phone<input name="phone" defaultValue={guest.phone??""} maxLength={40}/></label>
        <label>Household<select name="householdId" defaultValue={guest.household_id??""}>
          <option value="">No household</option>{households.map(h=><option key={h.id} value={h.id}>{h.name}</option>)}
        </select></label>
        <label>Guest type<select name="guestType" defaultValue={guest.guest_type}>
          <option value="adult">Adult</option><option value="child">Child</option><option value="vendor">Vendor</option><option value="other">Other</option>
        </select></label>
        <label className="people-check"><input type="checkbox" name="plusOneAllowed" defaultChecked={guest.plus_one_allowed}/> Plus-one permitted</label>
        <label className="people-wide-field">Private notes<textarea name="notes" defaultValue={guest.notes} maxLength={500} rows={2}/></label>
        <button type="submit" disabled={updatePending}>{updatePending?"Saving…":"Save guest"}</button>
      </form>
      <Status state={updateState}/>
    </details>
    <form action={archiveAction}>
      <input type="hidden" name="eventId" value={eventId}/><input type="hidden" name="guestId" value={guest.id}/>
      <button className="people-remove-button" type="submit" disabled={archivePending}>{archivePending?"Archiving…":"Archive guest"}</button>
    </form>
    <Status state={archiveState}/>
    <div className="people-guest-invitation">
      <InvitationControl eventId={eventId} guestId={guest.id} invitations={invitations}/>
      {rsvp?<div className="people-guest-rsvp"><small>GUEST RSVP</small><strong className={"rsvp-status status-"+(rsvp.response==="attending"?"confirmed":rsvp.response==="declined"?"declined":"pending")}>{rsvp.response==="attending"?"Attending":rsvp.response==="declined"?"Declined":"Undecided"}{rsvp.plus_one_attending?" · +1":""}</strong><time dateTime={rsvp.responded_at}>{new Intl.DateTimeFormat("en",{dateStyle:"medium",timeStyle:"short"}).format(new Date(rsvp.responded_at))}</time></div>:<div className="people-guest-rsvp"><small>GUEST RSVP</small><span>Awaiting response</span></div>}
      {showOverride?(invitations.find(item=>item.guest_id===guest.id)?<RsvpOverrideForm eventId={eventId} guest={guest} invitationId={invitations.find(item=>item.guest_id===guest.id)!.id} rsvp={rsvp}/>:<p className="people-empty-inline">Create an invitation link before recording an organizer RSVP update.</p>):null}
    </div>
  </article>;
}

function ArchivedGuestRow({eventId,guest}:{eventId:string;guest:GuestRecord}) {
  const router=useRouter();
  const [state,action,pending]=useActionState(restoreEventGuestAction,{});
  useEffect(()=>{if(state.message)router.refresh();},[state,router]);
  return <article className="people-archived-row">
    <span>{(guest.first_name+" "+guest.last_name).trim()}</span>
    <small>Archived · {guest.email||guest.phone||"No contact details"}</small>
    <form action={action}>
      <input type="hidden" name="eventId" value={eventId}/><input type="hidden" name="guestId" value={guest.id}/>
      <button type="submit" disabled={pending}>{pending?"Restoring…":"Restore guest"}</button>
    </form>
    <Status state={state}/>
  </article>;
}
function ArchivedHouseholdRow({eventId,household}:{eventId:string;household:HouseholdRecord}) {
  const router=useRouter();
  const [state,action,pending]=useActionState(restoreEventHouseholdAction,{});
  useEffect(()=>{if(state.message)router.refresh();},[state,router]);
  return <article className="people-archived-row">
    <span>{household.name}</span><small>Archived household</small>
    <form action={action}>
      <input type="hidden" name="eventId" value={eventId}/><input type="hidden" name="householdId" value={household.id}/>
      <button type="submit" disabled={pending}>{pending?"Restoring…":"Restore household"}</button>
    </form>
    <Status state={state}/>
  </article>;
}

function parseCsv(text:string) {
  const rows:string[][]=[];
  let row:string[]=[];let field="";let quoted=false;
  for(let i=0;i<text.length;i++){
    const char=text[i];
    if(char==='"'){
      if(quoted&&text[i+1]==='"'){field+='"';i++;}
      else quoted=!quoted;
    }else if(char===","&&!quoted){row.push(field);field="";}
    else if((char==="\n"||char==="\r")&&!quoted){
      if(char==="\r"&&text[i+1]==="\n")i++;
      row.push(field);field="";
      if(row.some(cell=>cell.trim()))rows.push(row);
      row=[];
    }else field+=char;
  }
  row.push(field);if(row.some(cell=>cell.trim()))rows.push(row);
  if(rows.length<2)throw new Error("The CSV needs a header and at least one guest row.");
  const headers=rows[0].map(h=>h.trim().toLowerCase().replace(/\s+/g,"_"));
  if(!headers.includes("first_name"))throw new Error("The CSV needs a first_name column.");
  const records=rows.slice(1).map(cells=>{
    const value=(key:string)=>{const index=headers.indexOf(key);return index<0?"":(cells[index]??"").trim();};
    return {
      firstName:value("first_name"),lastName:value("last_name"),email:value("email"),
      phone:value("phone"),household:value("household"),guestType:value("guest_type")||"adult",
      plusOneAllowed:value("plus_one_allowed"),notes:value("notes"),
    };
  });
  if(records.length>200)throw new Error("Import is limited to 200 guests per CSV file.");
  if(records.some(r=>!r.firstName))throw new Error("Every row needs a first name.");
  return records;
}

function GuestCsvImport({eventId}:{eventId:string}) {
  const router=useRouter();
  const [state,action,pending]=useActionState(importEventGuestsAction,{});
  const [rows,setRows]=useState("");
  const [fileName,setFileName]=useState("");
  const [parseError,setParseError]=useState("");
  useEffect(()=>{if(state.message)router.refresh();},[state,router]);
  async function readFile(file:File|null){
    setRows("");setFileName("");setParseError("");
    if(!file)return;
    if(file.size>1024*1024){setParseError("CSV file must be 1 MB or smaller.");return;}
    try{
      const parsed=parseCsv(await file.text());
      setRows(JSON.stringify(parsed));setFileName(file.name);
    }catch(error){setParseError(error instanceof Error?error.message:"Could not read the CSV file.");}
  }
  function downloadTemplate(){
    const csv="first_name,last_name,email,phone,household,guest_type,plus_one_allowed,notes\nAlex,Reyes,alex@example.com,+639171234567,Reyes Family,adult,yes,Sample row - replace before importing\n";
    const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
    const anchor=document.createElement("a");anchor.href=url;anchor.download="evendia-guest-import-template.csv";anchor.click();URL.revokeObjectURL(url);
  }
  return <section className="people-tool-card">
    <div className="people-tool-heading"><div><span className="dash-eyebrow">BULK ADD</span><h2>Import guests</h2></div><button type="button" onClick={downloadTemplate}>Download CSV template</button></div>
    <p>Upload a CSV with first_name, last_name, email, phone, household, guest_type, plus_one_allowed, and notes columns. Maximum 200 rows and 1 MB per file.</p>
    <form action={action} className="people-import-form">
      <input type="hidden" name="eventId" value={eventId}/><input type="hidden" name="rows" value={rows}/>
      <input type="file" accept=".csv,text/csv" onChange={e=>void readFile(e.target.files?.[0]??null)} />
      {fileName?<small>{fileName} · {JSON.parse(rows).length} rows ready to import</small>:null}
      {parseError?<p className="people-action-error" role="alert">{parseError}</p>:null}
      <button type="submit" disabled={pending||!rows}>{pending?"Importing…":"Import guests"}</button>
    </form>
    <Status state={state}/>
    <small>Matching active guests are skipped. Imported contact details are saved only to this event's private guest directory.</small>
  </section>;
}

export function EventPeopleManager({event,guests,households,archivedGuests,archivedHouseholds,invitations,rsvps,audit,rsvpAudit,tab}:{event:EventSummary;guests:GuestRecord[];households:HouseholdRecord[];archivedGuests:GuestRecord[];archivedHouseholds:HouseholdRecord[];invitations:InvitationRecord[];rsvps:GuestRsvpRecord[];audit:AuditRecord[];rsvpAudit:RsvpAuditRecord[];tab:"guests"|"invitations"}) {
  const router=useRouter();
  const [guestState,guestAction,guestPending]=useActionState(createEventGuestAction,{});
  const [householdState,householdAction,householdPending]=useActionState(createEventHouseholdAction,{});
  const [search,setSearch]=useState("");
  const [rsvpFilter,setRsvpFilter]=useState<RsvpFilter>("all");
  useEffect(()=>{if(guestState.message||householdState.message)router.refresh();},[guestState,householdState,router]);
  const householdCounts=useMemo(()=>new Map(households.map(h=>[h.id,guests.filter(g=>g.household_id===h.id).length])),[households,guests]);
  const rsvpByGuest=useMemo(()=>new Map(rsvps.map(item=>[item.guest_id,item])),[rsvps]);
  const rsvpSummary=useMemo(()=>{
    let attendingGuests=0,attendingSeats=0,declined=0,undecided=0,awaiting=0;
    for(const guest of guests){
      const rsvp=rsvpByGuest.get(guest.id);
      if(!rsvp){awaiting++;continue;}
      if(rsvp.response==="attending"){
        attendingGuests++;
        attendingSeats+=1+(rsvp.plus_one_attending?1:0);
      }else if(rsvp.response==="declined")declined++;
      else undecided++;
    }
    return {attendingGuests,attendingSeats,declined,undecided,awaiting};
  },[guests,rsvpByGuest]);
  const activeInvitationCount=useMemo(()=>{
    const activeGuestIds=new Set(guests.map(guest=>guest.id));
    return invitations.filter(item=>item.is_active&&activeGuestIds.has(item.guest_id)).length;
  },[guests,invitations]);
  const filtered=useMemo(()=>{
    const term=search.trim().toLowerCase();
    return guests.filter(g=>{
      const matchesSearch=!term||[g.first_name,g.last_name,g.email??"",g.phone??"",households.find(h=>h.id===g.household_id)?.name??""].join(" ").toLowerCase().includes(term);
      if(!matchesSearch)return false;
      if(tab!=="invitations"||rsvpFilter==="all")return true;
      return (rsvpByGuest.get(g.id)?.response??"awaiting")===rsvpFilter;
    });
  },[search,guests,households,rsvpByGuest,rsvpFilter,tab]);
  return <div className="dash-page event-people-page">
    <div className="back-row"><Link href={"/dashboard/events/"+encodeURIComponent(event.id)}>← Back to event workspace</Link><span>PRIVATE GUEST DIRECTORY</span></div>
    <div className="dash-heading"><div><div className="dash-eyebrow">{event.name.toUpperCase()}</div><h1>{tab==="invitations"?<>Invitations <em>& RSVP.</em></>:<>Guest <em>directory.</em></>}</h1><p>{formatEventDate(event.date)} · {event.venue||"Venue to be decided"}</p></div><Link className="dash-outline-button" href={"/dashboard/events/"+encodeURIComponent(event.id)+"/website"}>Event website →</Link></div>
    <div className="people-tabs" role="tablist" aria-label="Event guest management">
      <Link role="tab" aria-selected={tab==="guests"} className={tab==="guests"?"active":""} href={"/dashboard/events/"+encodeURIComponent(event.id)+"/people"}>Guest directory <span>{guests.length}</span></Link>
      <Link role="tab" aria-selected={tab==="invitations"} className={tab==="invitations"?"active":""} href={"/dashboard/events/"+encodeURIComponent(event.id)+"/people?tab=invitations"}>Invitations <span>{invitations.filter(item=>item.is_active).length}</span></Link>
    </div>
    <div className="people-preview-alert people-private-alert"><span>⌑</span><p><strong>{tab==="invitations"?"Secure guest links.":"Private event records."}</strong> {tab==="invitations"?"Each invitation is an individual bearer link, expires after 30 days, and can be revoked. Copy the link manually; Evendia does not send email yet.":"Guest names and contact details are stored in your event workspace. Only workspace owners, admins, planners, and editors can access this directory."}</p></div>
    <div className="people-count-grid">
      <article><small>Active guests</small><strong>{guests.length}</strong></article>
      <article><small>Active invitations</small><strong>{activeInvitationCount}</strong></article>
      <article><small>Attending seats</small><strong>{rsvpSummary.attendingSeats}</strong></article>
      <article><small>Declined</small><strong>{rsvpSummary.declined}</strong></article>
      <article><small>Undecided</small><strong>{rsvpSummary.undecided}</strong></article>
      <article><small>Awaiting response</small><strong>{rsvpSummary.awaiting}</strong></article>
    </div>

    {tab==="guests"?<>
    <div className="people-management-grid">
      <section className="people-tool-card">
        <div className="people-tool-heading"><div><span className="dash-eyebrow">NEW RECORD</span><h2>Add a guest</h2></div></div>
        <form action={guestAction} className="people-inline-form people-guest-form">
          <input type="hidden" name="eventId" value={event.id}/>
          <label>First name<input name="firstName" maxLength={100} required/></label>
          <label>Last name<input name="lastName" maxLength={100}/></label>
          <label>Email<input name="email" type="email" maxLength={254}/></label>
          <label>Phone<input name="phone" maxLength={40}/></label>
          <label>Household<select name="householdId" defaultValue=""><option value="">No household</option>{households.map(h=><option key={h.id} value={h.id}>{h.name}</option>)}</select></label>
          <label>Guest type<select name="guestType" defaultValue="adult"><option value="adult">Adult</option><option value="child">Child</option><option value="vendor">Vendor</option><option value="other">Other</option></select></label>
          <label className="people-check"><input type="checkbox" name="plusOneAllowed"/> Plus-one permitted</label>
          <label className="people-wide-field">Private notes<textarea name="notes" rows={2} maxLength={500}/></label>
          <button type="submit" disabled={guestPending}>{guestPending?"Adding…":"Add guest"}</button>
        </form>
        <Status state={guestState}/>
      </section>
      <section className="people-tool-card">
        <div className="people-tool-heading"><div><span className="dash-eyebrow">GROUP PEOPLE</span><h2>Create a household</h2></div></div>
        <form action={householdAction} className="people-inline-form">
          <input type="hidden" name="eventId" value={event.id}/>
          <label>Household name<input name="name" maxLength={120} placeholder="e.g. Reyes Family" required/></label>
          <label>Private notes<textarea name="notes" rows={2} maxLength={500}/></label>
          <button type="submit" disabled={householdPending}>{householdPending?"Creating…":"Create household"}</button>
        </form>
        <Status state={householdState}/>
        <div className="people-household-list">
          {households.length?households.map(h=><HouseholdRow key={h.id} eventId={event.id} household={h} guestCount={householdCounts.get(h.id)??0}/>):<p className="people-empty-inline">No households yet. Guests can be added without a household.</p>}
        </div>
      </section>
    </div>

    <GuestCsvImport eventId={event.id}/>
    </>:null}

    <section className="people-table-panel people-cloud-directory">
      <div className="people-panel-heading"><div><span className="dash-eyebrow">{tab==="invitations"?"RESPONSE TRACKING":"EVENT-SCOPED RECORDS"}</span><h2>{tab==="invitations"?"RSVP register":"All guests"}</h2></div><span>{filtered.length} shown / {guests.length} active</span></div>
      <div className="people-directory-toolbar">
        <input aria-label="Search guests" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search names, email, phone, household…"/>
        <span>Private · {guests.length} active</span>
      </div>
      {tab==="invitations"?<div className="people-rsvp-toolbar">
        <div className="people-rsvp-filters" role="group" aria-label="Filter guests by RSVP response">
          {([
            ["all","All",guests.length],
            ["awaiting","Awaiting",rsvpSummary.awaiting],
            ["attending","Attending",rsvpSummary.attendingGuests],
            ["declined","Declined",rsvpSummary.declined],
            ["undecided","Undecided",rsvpSummary.undecided],
          ] as const).map(([value,label,count])=><button key={value} type="button" aria-pressed={rsvpFilter===value} onClick={()=>setRsvpFilter(value)}>{label}<span>{count}</span></button>)}
        </div>
        <button type="button" className="people-rsvp-export" onClick={()=>downloadRsvpCsv(event,guests,invitations,rsvpByGuest)}>Export RSVP CSV</button>
      </div>:null}
      {tab==="invitations"?<p className="people-rsvp-export-note">The export includes guest names, RSVP choices, plus-one status, response times, and invitation status. Contact details and private notes are excluded.</p>:null}
      {filtered.length?filtered.map(g=><GuestRow key={g.id} eventId={event.id} guest={g} households={households} invitations={invitations} rsvp={rsvpByGuest.get(g.id)} showOverride={tab==="invitations"}/>):<div className="empty-state"><h3>{guests.length?"No guests match this view":"No guests have been added"}</h3><p>{guests.length?"Change the search term or RSVP filter to see more guests.":"Add your first guest or import a CSV to begin this event's private directory."}</p></div>}
    </section>

    {tab==="guests"?<>
    {(archivedGuests.length>0||archivedHouseholds.length>0)?<details className="people-table-panel people-archived-panel">
      <summary>Archived records · {archivedGuests.length} guests · {archivedHouseholds.length} households</summary>
      {archivedHouseholds.map(h=><ArchivedHouseholdRow key={h.id} eventId={event.id} household={h}/>)}
      {archivedGuests.map(g=><ArchivedGuestRow key={g.id} eventId={event.id} guest={g}/>)}
    </details>:null}
    </>:null}

    {tab==="invitations"?<section className="people-table-panel people-audit-panel people-rsvp-audit-panel">
      <div className="people-panel-heading"><div><span className="dash-eyebrow">RESPONSE HISTORY</span><h2>RSVP change history</h2></div><span>Latest {rsvpAudit.length} changes</span></div>
      {rsvpAudit.length?<ol>{rsvpAudit.map(item=>{
        const guest=guests.find(entry=>entry.id===item.guest_id);
        const guestLabel=guest?(guest.first_name+" "+guest.last_name).trim():"Archived or unavailable guest";
        const actorLabel=item.actor_type==="guest"?"Guest response":item.actor_type==="organizer"?"Organizer override":"System update";
        const reasonLabel=item.reason?item.reason.replaceAll("_"," "):null;
        const before=item.previous_response?(item.previous_response+(item.previous_plus_one_attending?" · +1":"")):"No previous response";
        const after=item.response+(item.plus_one_attending?" · +1":"");
        return <li key={item.id}>
          <span><strong>{guestLabel}</strong> · {actorLabel}</span>
          <small>{before} → {after}{reasonLabel?" · "+reasonLabel:""}</small>
          <time dateTime={item.created_at}>{new Intl.DateTimeFormat("en",{dateStyle:"medium",timeStyle:"short"}).format(new Date(item.created_at))}</time>
        </li>;
      })}</ol>:<p className="people-empty-inline">Guest replies and organizer corrections will appear here.</p>}
      <div className="people-panel-footer">History records RSVP values and the type of actor. It does not duplicate guest contact details or private notes.</div>
    </section>:null}

    {tab==="guests"?<>
    <section className="people-table-panel people-audit-panel">
      <div className="people-panel-heading"><div><span className="dash-eyebrow">CHANGE HISTORY</span><h2>Recent activity</h2></div><span>Last {audit.length} records</span></div>
      {audit.length?<ol>{audit.map(item=><li key={item.id}>
        <span>{item.entity_type==="guest"?"Guest":"Household"} {item.action}</span>
        <small>{item.changed_fields.map(field=>field.replaceAll("_"," ")).join(", ")||"Record saved"}</small>
        <time dateTime={item.created_at}>{new Intl.DateTimeFormat("en",{dateStyle:"medium",timeStyle:"short"}).format(new Date(item.created_at))}</time>
      </li>)}</ol>:<p className="people-empty-inline">No changes recorded yet. Adds and edits will appear here.</p>}
      <div className="people-panel-footer">The audit log records which fields changed, who made the change, and when. It intentionally does not duplicate names, email addresses, phone numbers, or private notes.</div>
    </section>
    </>:null}

  </div>;
}
