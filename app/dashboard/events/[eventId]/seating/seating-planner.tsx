"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useActionState } from "react";
import {
  assignEventGuestToTableAction,
  createEventSeatingChartAction,
  createEventSeatingTableAction,
  deleteEventSeatingTableAction,
  removeEventGuestSeatingAction,
  updateEventSeatingTableAction,
  type SeatingActionState,
} from "@/app/dashboard/actions";

type ChartRecord = {id:string;name:string;width_m:number;height_m:number};
type TableShape = "round"|"square"|"rectangle"|"oval"|"banquet"|"u_shape"|"head_table"|"sweetheart";
type TableRecord = {id:string;chart_id:string;name:string;shape:TableShape;capacity:number};
type GuestRecord = {id:string;first_name:string;last_name:string;guest_type:string};
type RsvpRecord = {guest_id:string;response:"attending"|"declined"|"undecided";plus_one_attending:boolean};
type AssignmentRecord = {id:string;guest_id:string;table_id:string;seat_number:number|null};
type EventRecord = {id:string;title:string;event_date:string|null;venue:string|null};

function statusFor(guestId:string,rsvps:Map<string,RsvpRecord>) {
  const rsvp=rsvps.get(guestId);
  return rsvp?.response??"awaiting";
}

function exportSeatingCsv(event:EventRecord,charts:ChartRecord[],tables:TableRecord[],guests:GuestRecord[],rsvps:Map<string,RsvpRecord>,assignments:AssignmentRecord[]) {
  const chartById=new Map(charts.map(chart=>[chart.id,chart]));
  const tableById=new Map(tables.map(table=>[table.id,table]));
  const guestById=new Map(guests.map(guest=>[guest.id,guest]));
  const rows=[
    ["Guest name","Guest type","RSVP","Plus-one attending","Room","Table","Seat"],
    ...assignments.map(assignment=>{
      const guest=guestById.get(assignment.guest_id);
      const table=tableById.get(assignment.table_id);
      const chart=table?chartById.get(table.chart_id):undefined;
      if(!guest||!table)return null;
      const rsvp=rsvps.get(guest.id);
      return [
        (guest.first_name+" "+guest.last_name).trim(),
        guest.guest_type,
        statusFor(guest.id,rsvps),
        rsvp?.plus_one_attending?"yes":"no",
        chart?.name??"",
        table.name,
        assignment.seat_number===null?"":String(assignment.seat_number),
      ];
    }).filter((row):row is string[]=>row!==null),
  ];
  const csv=rows.map(row=>row.map(value=>{
    const safe=/^\s*[=+@-]/.test(value)?"'"+value:value;
    return '"'+safe.replace(/"/g,'""')+'"';
  }).join(",")).join("\r\n");
  const safeName=event.title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g,"-").replace(/(^-|-$)/g,"").slice(0,40)||"event";
  const url=URL.createObjectURL(new Blob(["\uFEFF",csv],{type:"text/csv;charset=utf-8"}));
  const anchor=document.createElement("a");
  anchor.href=url;
  anchor.download="evendia-"+safeName+"-seating-"+new Date().toISOString().slice(0,10)+".csv";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(()=>URL.revokeObjectURL(url),1000);
}

function ActionFeedback({state}:{state:SeatingActionState}) {
  if(state.error)return <p className="seating-action-error" role="alert">{state.error}</p>;
  if(state.message)return <p className="seating-action-message" role="status">{state.message}</p>;
  return null;
}

function CreateRoomForm({eventId,onCreated}:{eventId:string;onCreated:(id:string)=>void}) {
  const router=useRouter();
  const [state,action,pending]=useActionState(createEventSeatingChartAction,{});
  useEffect(()=>{
    if(state.chartId)onCreated(state.chartId);
    if(state.message)router.refresh();
  },[state.chartId,state.message,onCreated,router]);
  return <form action={action} className="seating-create-form">
    <input type="hidden" name="eventId" value={eventId}/>
    <label>Room name<input name="name" required maxLength={80} placeholder="e.g. Reception hall"/></label>
    <label>Width (m)<input name="widthM" type="number" min="3" max="200" step="0.5" defaultValue="24" required/></label>
    <label>Height (m)<input name="heightM" type="number" min="3" max="200" step="0.5" defaultValue="18" required/></label>
    <button type="submit" disabled={pending}>{pending?"Creating…":"＋ Add room"}</button>
    <ActionFeedback state={state}/>
  </form>;
}

function CreateTableForm({eventId,chartId}:{eventId:string;chartId:string}) {
  const router=useRouter();
  const [state,action,pending]=useActionState(createEventSeatingTableAction,{});
  useEffect(()=>{if(state.message)router.refresh();},[state.message,router]);
  return <form action={action} className="seating-create-table-form">
    <input type="hidden" name="eventId" value={eventId}/>
    <input type="hidden" name="chartId" value={chartId}/>
    <label>Table name<input name="name" required maxLength={60} placeholder="Table 01"/></label>
    <label>Shape<select name="shape" defaultValue="round">
      <option value="round">Round</option><option value="square">Square</option><option value="rectangle">Rectangle</option>
      <option value="oval">Oval</option><option value="banquet">Banquet</option><option value="u_shape">U-shaped</option>
      <option value="head_table">Head table</option><option value="sweetheart">Sweetheart</option>
    </select></label>
    <label>Seats<select name="capacity" defaultValue="8">{[2,4,6,8,10,12,14,16,20,24,30,40].map(n=><option key={n} value={n}>{n}</option>)}</select></label>
    <button type="submit" disabled={pending}>{pending?"Adding…":"Add table"}</button>
    <ActionFeedback state={state}/>
  </form>;
}

function AssignGuestForm({eventId,guest,tables}:{eventId:string;guest:GuestRecord;tables:{id:string;label:string}[]}) {
  const router=useRouter();
  const [state,action,pending]=useActionState(assignEventGuestToTableAction,{});
  useEffect(()=>{if(state.message)router.refresh();},[state.message,router]);
  return <form action={action} className="seating-assign-form">
    <input type="hidden" name="eventId" value={eventId}/>
    <input type="hidden" name="guestId" value={guest.id}/>
    <select name="tableId" defaultValue="" required aria-label={"Choose a table for "+guest.first_name+" "+guest.last_name}>
      <option value="" disabled>Choose table</option>
      {tables.map(table=><option key={table.id} value={table.id}>{table.label}</option>)}
    </select>
    <button type="submit" disabled={pending||tables.length===0}>{pending?"Saving…":"Assign"}</button>
    <ActionFeedback state={state}/>
  </form>;
}

function RemoveAssignmentForm({eventId,assignmentId,guestName}:{eventId:string;assignmentId:string;guestName:string}) {
  const router=useRouter();
  const [state,action,pending]=useActionState(removeEventGuestSeatingAction,{});
  useEffect(()=>{if(state.message)router.refresh();},[state.message,router]);
  return <form action={action} className="seating-assignment-remove">
    <input type="hidden" name="eventId" value={eventId}/>
    <input type="hidden" name="assignmentId" value={assignmentId}/>
    <button type="submit" disabled={pending} aria-label={"Remove "+guestName+" from this table"}>{pending?"…":"Remove"}</button>
    <ActionFeedback state={state}/>
  </form>;
}

function TableSettingsForm({eventId,table}:{eventId:string;table:TableRecord}) {
  const router=useRouter();
  const [state,action,pending]=useActionState(updateEventSeatingTableAction,{});
  useEffect(()=>{if(state.message)router.refresh();},[state.message,router]);
  return <details className="seating-table-settings">
    <summary>Table settings</summary>
    <form action={action}>
      <input type="hidden" name="eventId" value={eventId}/>
      <input type="hidden" name="tableId" value={table.id}/>
      <label>Name<input name="name" defaultValue={table.name} maxLength={60} required/></label>
      <label>Shape<select name="shape" defaultValue={table.shape}>
        <option value="round">Round</option><option value="square">Square</option><option value="rectangle">Rectangle</option>
        <option value="oval">Oval</option><option value="banquet">Banquet</option><option value="u_shape">U-shaped</option>
        <option value="head_table">Head table</option><option value="sweetheart">Sweetheart</option>
      </select></label>
      <label>Capacity<select name="capacity" defaultValue={String(table.capacity)}>{Array.from({length:40},(_,i)=>i+1).map(n=><option key={n} value={n}>{n} seats</option>)}</select></label>
      <button type="submit" disabled={pending}>{pending?"Saving…":"Save settings"}</button>
      <ActionFeedback state={state}/>
    </form>
  </details>;
}

function DeleteTableForm({eventId,tableId,tableName}:{eventId:string;tableId:string;tableName:string}) {
  const router=useRouter();
  const [state,action,pending]=useActionState(deleteEventSeatingTableAction,{});
  useEffect(()=>{if(state.message)router.refresh();},[state.message,router]);
  return <form action={action} className="seating-delete-table-form">
    <input type="hidden" name="eventId" value={eventId}/>
    <input type="hidden" name="tableId" value={tableId}/>
    <button type="submit" disabled={pending} aria-label={"Delete empty "+tableName}>{pending?"Removing…":"Remove empty table"}</button>
    <ActionFeedback state={state}/>
  </form>;
}

export function EventSeatingPlanner({event,charts,tables,guests,rsvps,assignments,loadError}:{event:EventRecord;charts:ChartRecord[];tables:TableRecord[];guests:GuestRecord[];rsvps:RsvpRecord[];assignments:AssignmentRecord[];loadError?:boolean}) {
  const router=useRouter();
  const [selectedChartId,setSelectedChartId]=useState(charts[0]?.id??"");
  const [search,setSearch]=useState("");
  const rsvpByGuest=useMemo(()=>new Map(rsvps.map(item=>[item.guest_id,item])),[rsvps]);
  const guestById=useMemo(()=>new Map(guests.map(item=>[item.id,item])),[guests]);
  const activeAssignments=useMemo(()=>assignments.filter(item=>guestById.has(item.guest_id)),[assignments,guestById]);
  const assignedIds=useMemo(()=>new Set(activeAssignments.map(item=>item.guest_id)),[activeAssignments]);
  const selectedChart=charts.find(chart=>chart.id===selectedChartId)??charts[0]??null;
  useEffect(()=>{
    if(charts.length&& !charts.some(chart=>chart.id===selectedChartId))setSelectedChartId(charts[0].id);
  },[charts,selectedChartId]);
  const assignedSeats=activeAssignments.reduce((sum,item)=>sum+1+(rsvpByGuest.get(item.guest_id)?.plus_one_attending?1:0),0);
  const totalCapacity=tables.reduce((sum,table)=>sum+table.capacity,0);
  const unassigned=guests.filter(guest=>!assignedIds.has(guest.id)&&statusFor(guest.id,rsvpByGuest)!=="declined"
    &&(guest.first_name+" "+guest.last_name).toLowerCase().includes(search.trim().toLowerCase()));
  const declinedAssigned=activeAssignments.filter(item=>statusFor(item.guest_id,rsvpByGuest)==="declined").length;
  const allTableOptions=tables.map(table=>{
    const chart=charts.find(item=>item.id===table.chart_id);
    return {id:table.id,label:(chart?.name??"Room")+" · "+table.name};
  });
  const chartTables=selectedChart?tables.filter(table=>table.chart_id===selectedChart.id):[];
  const onRoomCreated=useCallback((id:string)=>setSelectedChartId(id),[]);
  const usedSeatsForTable=(tableId:string)=>activeAssignments.filter(item=>item.table_id===tableId)
    .reduce((sum,item)=>sum+1+(rsvpByGuest.get(item.guest_id)?.plus_one_attending?1:0),0);

  return <div className="dash-page seating-page seating-live-page">
    <div className="back-row"><Link href={"/dashboard/events/"+encodeURIComponent(event.id)}>← Back to event workspace</Link><span>PRIVATE EVENT SEATING</span></div>
    <div className="dash-heading seating-heading">
      <div><div className="dash-eyebrow">{event.title.toUpperCase()}</div><h1>Room for <em>everyone.</em></h1><p>Create rooms, set up tables, and assign active event guests. Changes are saved to this event.</p></div>
      <button className="dash-outline-button" type="button" onClick={()=>exportSeatingCsv(event,charts,tables,guests,rsvpByGuest,activeAssignments)} disabled={!activeAssignments.length}>Export seating CSV</button>
    </div>
    <div className="guest-preview-note seating-live-note"><span>⌑</span><p><strong>Private event planner.</strong> Rooms, tables, and guest assignments are stored in your event workspace. Capacity checks run in the database, including a permitted attending plus-one. Declined guests stay out of the available guest pool.</p></div>
    {loadError?<div className="empty-state"><h3>Seating data could not be loaded.</h3><p>Refresh the page. Existing event guest records have not been changed.</p><button className="dash-outline-button" type="button" onClick={()=>router.refresh()}>Refresh planner</button></div>:<>
      <div className="seating-stats seating-live-stats">
        <article><small>Guests assigned</small><strong>{activeAssignments.length}<span> / {guests.length}</span></strong></article>
        <article><small>Seats assigned</small><strong>{assignedSeats}</strong></article>
        <article><small>Guests unassigned</small><strong>{guests.filter(guest=>!assignedIds.has(guest.id)&&statusFor(guest.id,rsvpByGuest)!=="declined").length}</strong></article>
        <article><small>Rooms · Tables</small><strong>{charts.length}<span> · {tables.length}</span></strong></article>
      </div>
      <section className="seating-rooms-panel">
        <div className="seating-section-heading"><div><span className="dash-eyebrow">ROOMS & FLOOR AREAS</span><h2>Your event spaces</h2><p>Keep ceremony, reception, and other areas in separate charts.</p></div><span>{charts.length} rooms</span></div>
        {charts.length?<nav className="seating-room-tabs" aria-label="Seating rooms">
          {charts.map(chart=><button type="button" key={chart.id} aria-pressed={selectedChart?.id===chart.id} onClick={()=>setSelectedChartId(chart.id)}>{chart.name}</button>)}
        </nav>:<div className="seating-no-room"><strong>No room charts yet.</strong><p>Create your first room below. Add additional rooms for ceremony, reception, or other areas.</p></div>}
        <CreateRoomForm eventId={event.id} onCreated={onRoomCreated}/>
      </section>

      {selectedChart?<div className="seating-live-layout">
        <section className="seating-table-room">
          <div className="seating-section-heading"><div><span className="dash-eyebrow">SELECTED ROOM</span><h2>{selectedChart.name}</h2><p>{selectedChart.width_m} m × {selectedChart.height_m} m · {chartTables.length} tables</p></div><span>{chartTables.reduce((sum,t)=>sum+t.capacity,0)} seats capacity</span></div>
          <CreateTableForm eventId={event.id} chartId={selectedChart.id}/>
          {chartTables.length?<div className="seating-live-table-grid">{chartTables.map(table=>{
            const assignmentsForTable=activeAssignments.filter(item=>item.table_id===table.id);
            const seats=usedSeatsForTable(table.id);
            const over=seats>table.capacity;
            return <article key={table.id} className={"seating-live-table seating-shape-"+table.shape+(over?" is-over-capacity":"")}>
              <div className="seating-live-table-head"><div><small>{table.shape.replace("_"," ").toUpperCase()}</small><h3>{table.name}</h3></div><strong>{seats}<span> / {table.capacity} seats</span></strong></div>
              <div className="seating-capacity-track"><span style={{width:Math.min(100,seats/table.capacity*100)+"%"}}/></div>
              {over?<p className="seating-capacity-warning">Over capacity. Reassign guests or increase table capacity.</p>:null}
              <div className="seating-assigned-list">
                {assignmentsForTable.map(assignment=>{
                  const guest=guestById.get(assignment.guest_id);
                  if(!guest)return null;
                  const rsvp=rsvpByGuest.get(guest.id);
                  return <div key={assignment.id} className="seating-assigned-guest">
                    <div><strong>{guest.first_name} {guest.last_name}</strong><small>{guest.guest_type} · {statusFor(guest.id,rsvpByGuest)}{rsvp?.plus_one_attending?" · +1":""}</small></div>
                    <RemoveAssignmentForm eventId={event.id} assignmentId={assignment.id} guestName={guest.first_name+" "+guest.last_name}/>
                  </div>;
                })}
                {!assignmentsForTable.length?<p className="seating-table-empty">No guests assigned to this table yet.</p>:null}
              </div>
              <TableSettingsForm eventId={event.id} table={table}/>
              {!assignmentsForTable.length?<DeleteTableForm eventId={event.id} tableId={table.id} tableName={table.name}/>:null}
            </article>;
          })}</div>:<div className="seating-table-empty-panel"><span>▦</span><strong>This room has no tables yet.</strong><p>Add your first table, then assign guests from the unassigned list.</p></div>}
        </section>
        <aside className="seating-live-guest-pool">
          <div className="seating-section-heading"><div><span className="dash-eyebrow">ELIGIBLE GUESTS</span><h2>Unassigned</h2><p>Assign a guest to any table in this event.</p></div><span>{unassigned.length}</span></div>
          <label className="seating-live-search">⌕<input value={search} onChange={event=>setSearch(event.target.value)} placeholder="Search names" aria-label="Search unassigned guests"/></label>
          {declinedAssigned>0?<p className="seating-declined-warning">{declinedAssigned} assigned guest(s) have since declined. Remove or review those assignments.</p>:null}
          {unassigned.length?<div className="seating-live-pool-list">{unassigned.map(guest=><article key={guest.id}>
            <div><strong>{guest.first_name} {guest.last_name}</strong><small>{guest.guest_type} · {statusFor(guest.id,rsvpByGuest)}</small></div>
            <AssignGuestForm eventId={event.id} guest={guest} tables={allTableOptions}/>
          </article>)}</div>:<div className="seating-table-empty"><p>There are no unassigned guests in this view. Add guests or clear a search to continue.</p></div>}
          <div className="seating-pool-footer"><strong>{totalCapacity} total planned seats</strong><span>{Math.max(totalCapacity-assignedSeats,0)} unassigned capacity across all rooms</span></div>
        </aside>
      </div>:null}
      {!charts.length?<div className="seating-first-room-note">Create a room above to start building a saved seating chart. Guest records are shared with the event's guest directory; no sample guests are inserted.</div>:null}
    </>}
  </div>;
}
