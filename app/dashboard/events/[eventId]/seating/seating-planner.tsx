"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from "react";
import { useRouter } from "next/navigation";
import { useActionState } from "react";
import type { SeatingHistoryEntry } from "@/lib/seating/history";
import {
  assignEventGuestToTableAction,
  assignEventHouseholdToTableAction,
  createEventSeatingVersionAction,
  restoreEventSeatingVersionAction,
  deleteEventSeatingVersionAction,
  type SeatingVersionRecord,
  createEventSeatingChartAction,
  createEventSeatingTableAction,
  deleteEventSeatingTableAction,
  removeEventGuestSeatingAction,
  updateEventSeatingTableAction,
  updateEventSeatingTablePositionAction,
  undoEventSeatingChangeAction,
  redoEventSeatingChangeAction,
  type SeatingActionState,
} from "@/app/dashboard/actions";

type ChartRecord = {id:string;name:string;width_m:number;height_m:number};
type TableShape = "round"|"square"|"rectangle"|"oval"|"banquet"|"u_shape"|"head_table"|"sweetheart";
type TableRecord = {id:string;chart_id:string;name:string;shape:TableShape;capacity:number;position_x:number;position_y:number};
type GuestRecord = {id:string;first_name:string;last_name:string;guest_type:string;plus_one_allowed:boolean;household_id:string|null};
type HouseholdRecord = {id:string;name:string};
type RsvpRecord = {guest_id:string;response:"attending"|"declined"|"undecided";plus_one_attending:boolean};
type AssignmentRecord = {id:string;guest_id:string;table_id:string;seat_number:number|null};
type EventRecord = {id:string;title:string;event_date:string|null;venue:string|null};

function statusFor(guestId:string,rsvps:Map<string,RsvpRecord>) {
  const rsvp=rsvps.get(guestId);
  return rsvp?.response??"awaiting";
}

function tableCapacity(tableId:string,tables:TableRecord[]) {
  return tables.find(table=>table.id===tableId)?.capacity??0;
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

function SeatingHistoryPanel({eventId,entries,loadError}:{eventId:string;entries:SeatingHistoryEntry[];loadError:boolean}) {
  const router=useRouter();
  const [undoState,undoAction,undoPending]=useActionState(undoEventSeatingChangeAction,{});
  const [redoState,redoAction,redoPending]=useActionState(redoEventSeatingChangeAction,{});
  useEffect(()=>{if(undoState.message||redoState.message)router.refresh();},[undoState,redoState,router]);
  const canUndo=!loadError&&entries.some(entry=>entry.status==="applied");
  const canRedo=!loadError&&entries.some(entry=>entry.status==="undone");
  return <section className="seating-history-panel">
    <div className="seating-section-heading"><div><span className="dash-eyebrow">CHANGE HISTORY</span><h2>What changed</h2><p>Room, table, and guest placement edits are grouped by committed database action.</p></div><span>{entries.length} recent changes</span></div>
    <div className="seating-history-toolbar">
      <form action={undoAction}><input type="hidden" name="eventId" value={eventId}/><button type="submit" disabled={!canUndo||undoPending}>{undoPending?"Undoing…":"↶ Undo"}</button></form>
      <form action={redoAction}><input type="hidden" name="eventId" value={eventId}/><button type="submit" disabled={!canRedo||redoPending}>{redoPending?"Redoing…":"↷ Redo"}</button></form>
      <span>Undo applies to the latest organizer change. A new edit after undo clears the redo option.</span>
    </div>
    <ActionFeedback state={undoState}/>
    <ActionFeedback state={redoState}/>
    {loadError?<p className="seating-history-empty" role="status">Change history could not be loaded. Existing seating data is unaffected.</p>
      :entries.length?<ol className="seating-history-list">{entries.map(entry=><li key={entry.id}>
        <div className="seating-history-row-head"><strong>{entry.summary}</strong><span className={"seating-history-status is-"+entry.status}>{entry.status==="applied"?"Applied":entry.status==="undone"?"Undone · redo available":"Redo cleared"}</span></div>
        <small>{new Date(entry.createdAt).toLocaleString()} · {entry.changeCount} object change{entry.changeCount===1?"":"s"}</small>
        {entry.details.length?<ul>{entry.details.map((detail,index)=><li key={index}>{detail}</li>)}</ul>:<p>Detailed records are unavailable for this change.</p>}
      </li>)}</ol>
      :<p className="seating-history-empty">No seating edits have been recorded yet. Your next room, table, or assignment change will appear here.</p>}
  </section>;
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

function AssignGuestForm({eventId,guest,tables}:{eventId:string;guest:GuestRecord;tables:{id:string;label:string;freeSeats:number[]}[]}) {
  const router=useRouter();
  const [state,action,pending]=useActionState(assignEventGuestToTableAction,{});
  const [selectedTableId,setSelectedTableId]=useState(tables.find(item=>item.freeSeats.length>0)?.id??"");
  useEffect(()=>{if(state.message)router.refresh();},[state.message,router]);
  const selectedTable=tables.find(item=>item.id===selectedTableId);
  return <form action={action} className="seating-assign-form">
    <input type="hidden" name="eventId" value={eventId}/>
    <input type="hidden" name="guestId" value={guest.id}/>
    <select name="tableId" value={selectedTableId} onChange={event=>setSelectedTableId(event.target.value)} required aria-label={"Choose a table for "+guest.first_name+" "+guest.last_name}>
      <option value="" disabled>Choose table</option>
      {tables.map(table=><option key={table.id} value={table.id} disabled={table.freeSeats.length===0}>{table.label}{table.freeSeats.length===0?" · full":""}</option>)}
    </select>
    <select name="seatNumber" defaultValue="" aria-label={"Choose a seat for "+guest.first_name+" "+guest.last_name}>
      <option value="">Auto seat</option>
      {(selectedTable?.freeSeats??[]).map(seat=><option key={seat} value={seat}>Seat {seat}</option>)}
    </select>
    <button type="submit" disabled={pending||!selectedTable||selectedTable.freeSeats.length===0}>{pending?"Saving…":"Assign"}</button>
    <ActionFeedback state={state}/>
  </form>;
}
function AssignHouseholdForm({eventId,household,members,requiredSeats,tables}:{eventId:string;household:HouseholdRecord;members:number;requiredSeats:number;tables:{id:string;label:string;freeSeats:number}[]}) {
  const router=useRouter();
  const [state,action,pending]=useActionState(assignEventHouseholdToTableAction,{});
  const [selectedTableId,setSelectedTableId]=useState(tables.find(table=>table.freeSeats>=requiredSeats)?.id??tables[0]?.id??"");
  useEffect(()=>{if(state.message)router.refresh();},[state.message,router]);
  const selectedTable=tables.find(table=>table.id===selectedTableId);
  const canAssign=Boolean(selectedTable&&selectedTable.freeSeats>=requiredSeats);
  return <form action={action} className="seating-household-assign-form">
    <input type="hidden" name="eventId" value={eventId}/>
    <input type="hidden" name="householdId" value={household.id}/>
    <select name="tableId" value={selectedTableId} onChange={event=>setSelectedTableId(event.target.value)} required aria-label={"Choose one table for "+household.name}>
      <option value="" disabled>Choose table</option>
      {tables.map(table=><option key={table.id} value={table.id} disabled={table.freeSeats<requiredSeats}>{table.label} · {table.freeSeats} free</option>)}
    </select>
    <button type="submit" disabled={pending||!canAssign}>{pending?"Seating…":"Seat household together"}</button>
    <small>{members} active member(s) · {requiredSeats} additional seat(s) needed, including attending plus-ones. The database checks each numbered seat before saving.</small>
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


function SaveSeatingVersionForm({eventId}:{eventId:string}) {
 const router=useRouter();const[state,action,pending]=useActionState(createEventSeatingVersionAction,{});
 useEffect(()=>{if(state.message)router.refresh();},[state.message,router]);
 return <form action={action} className="seating-version-save-form"><input type="hidden" name="eventId" value={eventId}/><label>Version name<input name="name" maxLength={80} required placeholder="e.g. Reception draft 1"/></label><button type="submit" disabled={pending}>{pending?"Saving…":"Save version"}</button><ActionFeedback state={state}/></form>;
}
function SeatingVersionActions({eventId,version}:{eventId:string;version:SeatingVersionRecord}) {
 const router=useRouter();const[rs,ra,rp]=useActionState(restoreEventSeatingVersionAction,{});const[ds,da,dp]=useActionState(deleteEventSeatingVersionAction,{});
 useEffect(()=>{if(rs.message||ds.message)router.refresh();},[rs.message,ds.message,router]);
 return <div className="seating-version-actions"><form action={ra} onSubmit={e=>{if(!window.confirm("Restore this seating plan? The current plan will first be saved as a safety version."))e.preventDefault();}}><input type="hidden" name="eventId" value={eventId}/><input type="hidden" name="versionId" value={version.id}/><button type="submit" disabled={rp}>{rp?"Restoring…":"Restore"}</button><ActionFeedback state={rs}/></form><form action={da} onSubmit={e=>{if(!window.confirm("Delete this saved version? This cannot be undone."))e.preventDefault();}}><input type="hidden" name="eventId" value={eventId}/><input type="hidden" name="versionId" value={version.id}/><button type="submit" disabled={dp}>{dp?"Deleting…":"Delete"}</button><ActionFeedback state={ds}/></form></div>;
}

export function EventSeatingPlanner({event,charts,tables,guests,households,rsvps,assignments,versions,historyEntries,historyLoadError,loadError}:{event:EventRecord;charts:ChartRecord[];tables:TableRecord[];guests:GuestRecord[];households:HouseholdRecord[];rsvps:RsvpRecord[];assignments:AssignmentRecord[];versions:SeatingVersionRecord[];historyEntries:SeatingHistoryEntry[];historyLoadError:boolean;loadError?:boolean}) {
  const router=useRouter();
  const [selectedChartId,setSelectedChartId]=useState(charts[0]?.id??"");
  const [search,setSearch]=useState("");
  const [compareVersionId,setCompareVersionId]=useState(versions[0]?.id??"");
  const [zoom,setZoom]=useState(1);
  const [pan,setPan]=useState({x:0,y:0});
  const [snapEnabled,setSnapEnabled]=useState(true);
  const [draftPositions,setDraftPositions]=useState<Record<string,{x:number;y:number}>>({});
  const [draggingTableId,setDraggingTableId]=useState<string|null>(null);
  const [canvasNotice,setCanvasNotice]=useState("");
  const [positionPending,startPositionTransition]=useTransition();
  const stageRef=useRef<HTMLDivElement>(null);
  const dragRef=useRef<{kind:"table"|"pan";pointerId:number;tableId?:string;startX:number;startY:number;originX:number;originY:number;currentX:number;currentY:number}|null>(null);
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
  const compareVersion=versions.find(v=>v.id===compareVersionId)??null;
  const comparison=compareVersion?{
    roomsAdded:charts.filter(x=>!compareVersion.snapshot.charts.some(y=>y.id===x.id)).length,
    roomsRemoved:compareVersion.snapshot.charts.filter(x=>!charts.some(y=>y.id===x.id)).length,
    tablesAdded:tables.filter(x=>!compareVersion.snapshot.tables.some(y=>y.id===x.id)).length,
    tablesRemoved:compareVersion.snapshot.tables.filter(x=>!tables.some(y=>y.id===x.id)).length,
    tablesMoved:tables.filter(x=>{const y=compareVersion.snapshot.tables.find(z=>z.id===x.id);return y&&(Number(y.position_x)!==Number(x.position_x)||Number(y.position_y)!==Number(x.position_y));}).length,
    assignmentsAdded:assignments.filter(x=>!compareVersion.snapshot.assignments.some(y=>y.id===x.id)).length,
    assignmentsRemoved:compareVersion.snapshot.assignments.filter(x=>!assignments.some(y=>y.id===x.id)).length,
  }:null;
  const unassigned=guests.filter(guest=>!assignedIds.has(guest.id)&&statusFor(guest.id,rsvpByGuest)!=="declined"
    &&(guest.first_name+" "+guest.last_name).toLowerCase().includes(search.trim().toLowerCase()));
  const declinedAssigned=activeAssignments.filter(item=>statusFor(item.guest_id,rsvpByGuest)==="declined").length;
  const chartTables=selectedChart?tables.filter(table=>table.chart_id===selectedChart.id):[];
  const onRoomCreated=useCallback((id:string)=>setSelectedChartId(id),[]);
  const positionsFor=(table:TableRecord)=>draftPositions[table.id]??{x:Number(table.position_x??50),y:Number(table.position_y??50)};
  const occupiedSeatsForTable=(tableId:string)=>{
    const occupied=new Map<number,string>();
    for(const assignment of activeAssignments.filter(item=>item.table_id===tableId)){
      const guest=guestById.get(assignment.guest_id);
      if(assignment.seat_number!==null){
        occupied.set(assignment.seat_number,guest?guest.first_name+" "+guest.last_name:"Assigned guest");
        if(rsvpByGuest.get(assignment.guest_id)?.plus_one_attending&&assignment.seat_number<tableCapacity(tableId,tables)){
          occupied.set(assignment.seat_number+1,(guest?guest.first_name+" "+guest.last_name:"Guest")+" · plus-one");
        }
      }
    }
    return occupied;
  };
  const freeSeatStartsFor=(table:TableRecord,partySize:number)=>{
    const occupied=occupiedSeatsForTable(table.id);
    const available:number[]=[];
    for(let seat=1;seat<=table.capacity-partySize+1;seat++){
      let free=true;
      for(let offset=0;offset<partySize;offset++)if(occupied.has(seat+offset)){free=false;break;}
      if(free)available.push(seat);
    }
    return available;
  };
  const tableOptionsForGuest=(guest:GuestRecord)=>tables.map(table=>{
    const chart=charts.find(item=>item.id===table.chart_id);
    const partySize=rsvpByGuest.get(guest.id)?.plus_one_attending?2:1;
    return {id:table.id,label:(chart?.name??"Room")+" · "+table.name,freeSeats:freeSeatStartsFor(table,partySize)};
  });
  const handleCanvasPointerDown=(event:ReactPointerEvent<HTMLDivElement>)=>{
    if(event.target!==event.currentTarget)return;
    dragRef.current={kind:"pan",pointerId:event.pointerId,startX:event.clientX,startY:event.clientY,originX:pan.x,originY:pan.y,currentX:pan.x,currentY:pan.y};
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const handleTablePointerDown=(event:ReactPointerEvent<HTMLButtonElement>,table:TableRecord)=>{
    event.preventDefault();event.stopPropagation();
    const position=positionsFor(table);
    dragRef.current={kind:"table",tableId:table.id,pointerId:event.pointerId,startX:event.clientX,startY:event.clientY,originX:position.x,originY:position.y,currentX:position.x,currentY:position.y};
    setDraggingTableId(table.id);
    stageRef.current?.setPointerCapture(event.pointerId);
  };
  const handleCanvasPointerMove=(event:ReactPointerEvent<HTMLDivElement>)=>{
    const drag=dragRef.current;
    if(!drag||drag.pointerId!==event.pointerId)return;
    if(drag.kind==="pan"){
      drag.currentX=drag.originX+(event.clientX-drag.startX);
      drag.currentY=drag.originY+(event.clientY-drag.startY);
      setPan({x:drag.currentX,y:drag.currentY});
      return;
    }
    const bounds=stageRef.current?.getBoundingClientRect();
    if(!bounds)return;
    let x=drag.originX+((event.clientX-drag.startX)/Math.max(bounds.width,1))*100;
    let y=drag.originY+((event.clientY-drag.startY)/Math.max(bounds.height,1))*100;
    if(snapEnabled){x=Math.round(x/2.5)*2.5;y=Math.round(y/2.5)*2.5;}
    x=Math.min(96,Math.max(4,x));y=Math.min(94,Math.max(6,y));
    drag.currentX=x;drag.currentY=y;
    setDraftPositions(previous=>({...previous,[drag.tableId!]:{x,y}}));
  };
  const persistTablePosition=(tableId:string,x:number,y:number)=>{
    setCanvasNotice("");
    startPositionTransition(async()=>{
      const result=await updateEventSeatingTablePositionAction(event.id,tableId,x,y);
      if(result.error)setCanvasNotice(result.error);
      else{setCanvasNotice("Table position saved.");router.refresh();}
    });
  };
  const handleCanvasPointerUp=(event:ReactPointerEvent<HTMLDivElement>)=>{
    const drag=dragRef.current;
    if(!drag||drag.pointerId!==event.pointerId)return;
    dragRef.current=null;
    if(drag.kind==="table"&&drag.tableId){
      setDraggingTableId(null);
      const x=snapEnabled?Math.round(drag.currentX/2.5)*2.5:drag.currentX;
      const y=snapEnabled?Math.round(drag.currentY/2.5)*2.5:drag.currentY;
      const finalX=Math.min(96,Math.max(4,x)),finalY=Math.min(94,Math.max(6,y));
      setDraftPositions(previous=>({...previous,[drag.tableId!]:{x:finalX,y:finalY}}));
      persistTablePosition(drag.tableId,finalX,finalY);
    }
  };
  const handleTableKeyDown=(event:ReactKeyboardEvent<HTMLButtonElement>,table:TableRecord)=>{
    const shifts:Record<string,[number,number]>={ArrowLeft:[-2.5,0],ArrowRight:[2.5,0],ArrowUp:[0,-2.5],ArrowDown:[0,2.5]};
    const shift=shifts[event.key];
    if(!shift)return;
    event.preventDefault();
    const position=positionsFor(table);
    const x=Math.min(96,Math.max(4,position.x+shift[0]));
    const y=Math.min(94,Math.max(6,position.y+shift[1]));
    setDraftPositions(previous=>({...previous,[table.id]:{x,y}}));
    persistTablePosition(table.id,x,y);
  };
  const resetCanvasView=()=>{setZoom(1);setPan({x:0,y:0});};
  const usedSeatsForTable=(tableId:string)=>activeAssignments.filter(item=>item.table_id===tableId)
    .reduce((sum,item)=>sum+1+(rsvpByGuest.get(item.guest_id)?.plus_one_attending?1:0),0);
  const householdGroups=households.map(household=>({
    ...household,
    members:guests.filter(guest=>guest.household_id===household.id&&statusFor(guest.id,rsvpByGuest)!=="declined"),
  })).filter(household=>household.members.length>1);

  return <div className="dash-page seating-page seating-live-page">
    <div className="back-row"><Link href={"/dashboard/events/"+encodeURIComponent(event.id)}>← Back to event workspace</Link><span>PRIVATE EVENT SEATING</span></div>
    <div className="dash-heading seating-heading">
      <div><div className="dash-eyebrow">{event.title.toUpperCase()}</div><h1>Room for <em>everyone.</em></h1><p>Create rooms, set up tables, and assign active event guests. Changes are saved to this event.</p></div>
      <button className="dash-outline-button" type="button" onClick={()=>exportSeatingCsv(event,charts,tables,guests,rsvpByGuest,activeAssignments)} disabled={!activeAssignments.length}>Export seating CSV</button>
    </div>
    <section className="seating-versions-panel"><div className="seating-section-heading"><div><span className="dash-eyebrow">PLAN HISTORY</span><h2>Saved seating versions</h2><p>Save named layouts, compare with the current plan, and restore a prior version. Restoring first saves the current plan automatically.</p></div><span>{versions.length} / 50 saved</span></div>
      <SaveSeatingVersionForm eventId={event.id}/>
      {versions.length?<div className="seating-version-compare"><label>Compare current plan with<select value={compareVersionId} onChange={e=>setCompareVersionId(e.target.value)}><option value="">Choose a saved version</option>{versions.map(v=><option key={v.id} value={v.id}>{v.name}</option>)}</select></label>
        {comparison?<div className="seating-version-diff"><span><strong>{comparison.roomsAdded}</strong> rooms added · <strong>{comparison.roomsRemoved}</strong> removed</span><span><strong>{comparison.tablesAdded}</strong> tables added · <strong>{comparison.tablesRemoved}</strong> removed</span><span><strong>{comparison.tablesMoved}</strong> tables moved</span><span><strong>{comparison.assignmentsAdded}</strong> assignments added · <strong>{comparison.assignmentsRemoved}</strong> removed</span></div>:null}
      </div>:<p className="seating-version-empty">No saved versions yet. Save a named version before major layout changes.</p>}
      {versions.map(version=><article className="seating-version-row" key={version.id}><div><strong>{version.name}</strong><small>{new Date(version.created_at).toLocaleString()} · {version.chart_count} rooms · {version.table_count} tables · {version.assignment_count} guests seated</small></div><SeatingVersionActions eventId={event.id} version={version}/></article>)}
    </section>
    <SeatingHistoryPanel eventId={event.id} entries={historyEntries} loadError={historyLoadError}/>
    <div className="guest-preview-note seating-live-note"><span>⌑</span><p><strong>Private event planner.</strong> Room positions and numbered seat assignments are saved to this event. Capacity checks include attending plus-ones. RSVP changes stay in sync: declined guests are unseated, and a plus-one that cannot fit releases the conflicting assignment for the organizer to place again.</p></div>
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
          <section className="seating-canvas-panel">
            <div className="seating-section-heading"><div><span className="dash-eyebrow">VISUAL ROOM CANVAS</span><h2>Arrange your tables</h2><p>Drag a table to position it. Empty canvas space pans the room. Use arrow keys for precise keyboard movement.</p></div><span>{selectedChart.width_m} × {selectedChart.height_m} m</span></div>
            <div className="seating-canvas-toolbar">
              <div className="seating-canvas-zoom"><button type="button" onClick={()=>setZoom(value=>Math.max(.6,Number((value-.1).toFixed(2))))} aria-label="Zoom out">−</button><span>{Math.round(zoom*100)}%</span><button type="button" onClick={()=>setZoom(value=>Math.min(1.6,Number((value+.1).toFixed(2))))} aria-label="Zoom in">＋</button><button type="button" onClick={resetCanvasView}>Reset view</button></div>
              <label className="seating-snap-toggle"><input type="checkbox" checked={snapEnabled} onChange={event=>setSnapEnabled(event.target.checked)}/> Snap to grid</label>
            </div>
            <div className="seating-canvas-viewport" aria-label={"Visual seating canvas for "+selectedChart.name}>
              <div
                ref={stageRef}
                className={"seating-canvas-stage"+(draggingTableId?" is-dragging":"")}
                style={{aspectRatio:selectedChart.width_m+" / "+selectedChart.height_m,transform:"translate("+pan.x+"px, "+pan.y+"px) scale("+zoom+")"}}
                onPointerDown={handleCanvasPointerDown}
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={handleCanvasPointerUp}
                onPointerCancel={handleCanvasPointerUp}
              >
                <div className="seating-canvas-stage-label seating-canvas-label-top">ROOM · {selectedChart.name.toUpperCase()}</div>
                <div className="seating-canvas-stage-label seating-canvas-label-bottom">NORTH ↑ · SNAP {snapEnabled?"ON":"OFF"}</div>
                {chartTables.map(table=>{
                  const position=positionsFor(table);
                  const occupied=occupiedSeatsForTable(table.id);
                  const seats=Array.from({length:table.capacity},(_,index)=>index+1);
                  const used=occupied.size;
                  return <button
                    type="button"
                    key={table.id}
                    className={"seating-canvas-table seating-canvas-shape-"+table.shape+(draggingTableId===table.id?" is-being-dragged":"")}
                    style={{left:position.x+"%",top:position.y+"%"}}
                    onPointerDown={event=>handleTablePointerDown(event,table)}
                    onKeyDown={event=>handleTableKeyDown(event,table)}
                    aria-label={table.name+", "+used+" of "+table.capacity+" seats reserved. Use arrow keys to move."}
                    title={table.name+" · "+used+"/"+table.capacity+" seats"}
                  >
                    <span className="seating-canvas-seat-ring" aria-hidden="true">
                      {seats.map(seat=>{
                        const occupant=occupied.get(seat);
                        const angle=(360/seats.length)*(seat-1);
                        return <span key={seat} className={"seating-canvas-seat"+(occupant?" is-occupied":"")} title={occupant?"Seat "+seat+": "+occupant:"Seat "+seat+" available"} style={{transform:"translate(-50%,-50%) rotate("+angle+"deg) translateY(-48px) rotate(-"+angle+"deg)"}}>{seat}</span>;
                      })}
                    </span>
                    <span className="seating-canvas-table-core"><strong>{table.name}</strong><small>{used}/{table.capacity} seats</small></span>
                  </button>;
                })}
                {!chartTables.length?<div className="seating-canvas-empty">Add a table to begin arranging this room.</div>:null}
              </div>
            </div>
            <div className="seating-canvas-legend"><span><i className="available"/>Available seat</span><span><i className="occupied"/>Assigned seat</span><span>Drag tables · Drag empty floor to pan</span></div>
            {canvasNotice?<p className="seating-action-message" role="status">{canvasNotice}</p>:null}
            {positionPending?<p className="seating-action-message" role="status">Saving room layout…</p>:null}
          </section>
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
                    <div><strong>{guest.first_name} {guest.last_name}</strong><small>{guest.guest_type} · {statusFor(guest.id,rsvpByGuest)}{assignment.seat_number!==null?" · seat "+assignment.seat_number:""}{rsvp?.plus_one_attending?" · +1":""}</small></div>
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
          {householdGroups.length?<section className="seating-household-groups">
            <div className="seating-section-heading"><div><span className="dash-eyebrow">HOUSEHOLD PLACEMENT</span><h2>Keep households together</h2><p>Seat active household members at one table. Declined guests are excluded; attending plus-ones count toward capacity.</p></div><span>{householdGroups.length} groups</span></div>
            <div className="seating-household-list">{householdGroups.map(group=>{
              const memberIds=new Set(group.members.map(member=>member.id));
              const groupAssignments=activeAssignments.filter(item=>memberIds.has(item.guest_id));
              const assignedTableIds=Array.from(new Set(groupAssignments.map(item=>item.table_id)));
              const splitAcrossTables=assignedTableIds.length>1;
              const currentTableId=assignedTableIds[0]??null;
              const unassignedMembers=group.members.filter(member=>!assignedIds.has(member.id));
              const requiredSeats=unassignedMembers.reduce((sum,member)=>sum+1+(rsvpByGuest.get(member.id)?.plus_one_attending?1:0),0);
              const groupTableOptions=tables
                .filter(table=>!currentTableId||table.id===currentTableId)
                .map(table=>{
                  const chart=charts.find(item=>item.id===table.chart_id);
                  return {id:table.id,label:(chart?.name??"Room")+" · "+table.name,freeSeats:Math.max(0,table.capacity-usedSeatsForTable(table.id))};
                });
              const currentTable=tables.find(table=>table.id===currentTableId);
              return <article key={group.id} className="seating-household-card">
                <div className="seating-household-card-heading"><div><strong>{group.name}</strong><small>{group.members.length} eligible member(s) · {unassignedMembers.length} not yet seated</small></div></div>
                <div className="seating-household-members">{group.members.map(member=><span key={member.id}>{member.first_name} {member.last_name}{rsvpByGuest.get(member.id)?.plus_one_attending?" · +1":""}</span>)}</div>
                {splitAcrossTables?<p className="seating-household-warning">This household is currently spread across multiple tables. Move or remove the existing assignments before seating the group together.</p>
                  :unassignedMembers.length===0?<p className="seating-household-complete">Already seated together{currentTable?" at "+currentTable.name:""}.</p>
                  :<AssignHouseholdForm eventId={event.id} household={group} members={group.members.length} requiredSeats={requiredSeats} tables={groupTableOptions}/>}
              </article>;
            })}</div>
          </section>:null}
          <label className="seating-live-search">⌕<input value={search} onChange={event=>setSearch(event.target.value)} placeholder="Search names" aria-label="Search unassigned guests"/></label>
          {declinedAssigned>0?<p className="seating-declined-warning">{declinedAssigned} assigned guest(s) have since declined. Remove or review those assignments.</p>:null}
          {unassigned.length?<div className="seating-live-pool-list">{unassigned.map(guest=><article key={guest.id}>
            <div><strong>{guest.first_name} {guest.last_name}</strong><small>{guest.guest_type} · {statusFor(guest.id,rsvpByGuest)}</small></div>
            <AssignGuestForm eventId={event.id} guest={guest} tables={tableOptionsForGuest(guest)}/>
          </article>)}</div>:<div className="seating-table-empty"><p>There are no unassigned guests in this view. Add guests or clear a search to continue.</p></div>}
          <div className="seating-pool-footer"><strong>{totalCapacity} total planned seats</strong><span>{Math.max(totalCapacity-assignedSeats,0)} unassigned capacity across all rooms</span></div>
        </aside>
      </div>:null}
      {!charts.length?<div className="seating-first-room-note">Create a room above to start building a saved seating chart. Guest records are shared with the event's guest directory; no sample guests are inserted.</div>:null}
    </>}
  </div>;
}
