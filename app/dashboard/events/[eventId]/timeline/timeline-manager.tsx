"use client";

import Link from "next/link";

import {useActionState,useEffect,useMemo,useState} from "react";
import {useRouter} from "next/navigation";
import {
 createScheduleItemAction,updateScheduleItemAction,updateScheduleItemStatusAction,
 archiveScheduleItemAction,restoreScheduleItemAction,type ScheduleActionState
} from "./actions";

export type ScheduleItemRecord={
 id:string;workspace_id:string;event_id:string;schedule_date:string;starts_at:string;ends_at:string|null;
 title:string;details:string;category:string;status:string;location:string;assigned_to:string|null;
 linked_task_id:string|null;is_key_moment:boolean;sort_order:number;completed_at:string|null;
 created_at:string;updated_at:string;archived_at:string|null;
};
export type ScheduleAuditRecord={id:number;schedule_item_id:string;actor_id:string;action:string;changed_fields:string[];created_at:string};
export type ScheduleAssignee={user_id:string;display_name:string;role:string};
export type LinkedPlanningTask={id:string;title:string;status:string;due_date:string|null};

const categories=[["preparation","Preparation"],["ceremony","Ceremony"],["reception","Reception"],["meal","Meal"],["speech","Speech"],["entertainment","Entertainment"],["photography","Photography"],["transport","Transport"],["other","Other"]];
const statuses=[["planned","Planned"],["confirmed","Confirmed"],["completed","Completed"],["skipped","Skipped"]];
const statusLabel=(value:string)=>statuses.find(([key])=>key===value)?.[1]??"Planned";
const categoryLabel=(value:string)=>categories.find(([key])=>key===value)?.[1]??"Other";

function dateLabel(value:string){
 return new Intl.DateTimeFormat("en",{weekday:"long",month:"long",day:"numeric",year:"numeric",timeZone:"UTC"})
  .format(new Date(value+"T12:00:00Z"));
}
function timeLabel(value:string){
 const [hours,minutes]=value.slice(0,5).split(":").map(Number);
 const suffix=hours>=12?"PM":"AM";
 const hour=hours%12||12;
 return hour+":"+String(minutes).padStart(2,"0")+" "+suffix;
}
function assignedName(id:string|null,people:ScheduleAssignee[]){
 return !id?"Unassigned":people.find(person=>person.user_id===id)?.display_name??"Assigned team member";
}
function ScheduleFields({item,assignees,tasks,eventDate}:{item?:ScheduleItemRecord;assignees:ScheduleAssignee[];tasks:LinkedPlanningTask[];eventDate:string}){
 return <>
  <label>Activity name<input name="title" minLength={2} maxLength={160} defaultValue={item?.title??""} placeholder="e.g. Guest arrival and registration" required/></label>
  <div className="timeline-field-grid">
   <label>Event date<input name="scheduleDate" type="date" defaultValue={item?.schedule_date??eventDate} required/></label>
   <label>Start time<input name="startTime" type="time" defaultValue={item?.starts_at?.slice(0,5)??"09:00"} required/></label>
   <label>End time<input name="endTime" type="time" defaultValue={item?.ends_at?.slice(0,5)??""}/></label>
   <label>Activity category<select name="category" defaultValue={item?.category??"other"}>{categories.map(([key,label])=><option value={key} key={key}>{label}</option>)}</select></label>
  </div>
  <div className="timeline-field-grid">
   <label>Location<input name="location" maxLength={160} defaultValue={item?.location??""} placeholder="e.g. Garden Pavilion"/></label>
   <label>Responsible teammate<select name="assignedTo" defaultValue={item?.assigned_to??""}><option value="">Unassigned</option>{assignees.map(person=><option value={person.user_id} key={person.user_id}>{person.display_name} · {person.role}</option>)}</select></label>
   <label className="timeline-task-select">Related checklist task<select name="linkedTaskId" defaultValue={item?.linked_task_id??""}><option value="">No linked task</option>{tasks.map(task=><option value={task.id} key={task.id}>{task.title} · {statusLabel(task.status)}</option>)}</select></label>
   <label className="timeline-key-moment"><span>Highlight</span><span className="timeline-checkbox"><input name="keyMoment" type="checkbox" defaultChecked={item?.is_key_moment??false}/> Key moment in the run-of-show</span></label>
  </div>
  <label>Run-of-show notes<textarea name="details" maxLength={2000} rows={3} defaultValue={item?.details??""} placeholder="Include cue details, hand-offs, dependencies, or instructions for the team."/></label>
 </>;
}

function CreateScheduleForm({eventId,eventDate,assignees,tasks}:{eventId:string;eventDate:string;assignees:ScheduleAssignee[];tasks:LinkedPlanningTask[]}){
 const [state,action,pending]=useActionState(createScheduleItemAction.bind(null,eventId),{} as ScheduleActionState);
 const router=useRouter();
 useEffect(()=>{if(state.message)router.refresh();},[router,state.message]);
 return <form className="timeline-create-form" action={action}>
  <div className="timeline-form-heading"><div><span className="dash-eyebrow">ADD TO THE RUN-OF-SHOW</span><strong>What happens next?</strong></div><span>Event-local time</span></div>
  <ScheduleFields assignees={assignees} tasks={tasks} eventDate={eventDate}/>
  {state.error?<p className="timeline-form-error" role="alert">{state.error}</p>:null}
  <button className="dash-button" type="submit" disabled={pending}>{pending?"Adding…":"＋ Add schedule item"}</button>
 </form>;
}

function StatusAction({eventId,item,status,label}:{eventId:string;item:ScheduleItemRecord;status:string;label:string}){
 const [state,action,pending]=useActionState(updateScheduleItemStatusAction.bind(null,eventId,item.id,status),{} as ScheduleActionState);
 return <form action={action} className="timeline-inline-action"><button type="submit" disabled={pending}>{pending?"Saving…":label}</button>{state.error?<small role="alert">{state.error}</small>:null}</form>;
}
function ArchiveAction({eventId,item}:{eventId:string;item:ScheduleItemRecord}){
 const [state,action,pending]=useActionState(archiveScheduleItemAction.bind(null,eventId,item.id),{} as ScheduleActionState);
 return <form action={action} className="timeline-inline-action"><button type="submit" className="timeline-text-button" disabled={pending}>{pending?"Archiving…":"Archive"}</button>{state.error?<small role="alert">{state.error}</small>:null}</form>;
}
function RestoreAction({eventId,item}:{eventId:string;item:ScheduleItemRecord}){
 const [state,action,pending]=useActionState(restoreScheduleItemAction.bind(null,eventId,item.id),{} as ScheduleActionState);
 return <form action={action} className="timeline-inline-action"><button type="submit" disabled={pending}>{pending?"Restoring…":"Restore item"}</button>{state.error?<small role="alert">{state.error}</small>:null}</form>;
}

function ScheduleCard({eventId,item,assignees,tasks,canManage}:{eventId:string;item:ScheduleItemRecord;assignees:ScheduleAssignee[];tasks:LinkedPlanningTask[];canManage:boolean}){
 const [editing,setEditing]=useState(false);
 const [state,action,pending]=useActionState(updateScheduleItemAction.bind(null,eventId,item.id),{} as ScheduleActionState);
 const router=useRouter();
 useEffect(()=>{if(state.message){setEditing(false);router.refresh();}},[router,state.message]);
 const linkedTask=tasks.find(task=>task.id===item.linked_task_id);
 return <article className={"timeline-item-card status-"+item.status+(item.is_key_moment?" is-key-moment":"")}>
  <div className="timeline-item-time"><strong>{timeLabel(item.starts_at)}</strong>{item.ends_at?<span>to {timeLabel(item.ends_at)}</span>:null}</div>
  <div className="timeline-item-content">
   <div className="timeline-item-tags"><span className={"timeline-status status-"+item.status}>{statusLabel(item.status)}</span><span>{categoryLabel(item.category)}</span>{item.is_key_moment?<span className="timeline-key-tag">KEY MOMENT</span>:null}</div>
   <h3>{item.title}</h3>{item.details?<p className="timeline-item-details">{item.details}</p>:null}
   <div className="timeline-item-meta">
    {item.location?<span>⌖ {item.location}</span>:null}
    <span>Responsible: {canManage?assignedName(item.assigned_to,assignees):item.assigned_to?"Assigned team member":"Unassigned"}</span>
    {linkedTask?<Link href={"/dashboard/events/"+encodeURIComponent(item.event_id)+"/checklist"}>Checklist: {linkedTask.title} →</Link>:item.linked_task_id?<Link href={"/dashboard/events/"+encodeURIComponent(item.event_id)+"/checklist"}>Open linked checklist task →</Link>:null}
   </div>
  </div>
  {canManage?<div className="timeline-item-controls">
   <div className="timeline-status-actions">
    {item.status==="planned"?<StatusAction eventId={eventId} item={item} status="confirmed" label="Confirm"/>:null}
    {item.status==="confirmed"?<StatusAction eventId={eventId} item={item} status="completed" label="Complete"/>:null}
    {item.status==="completed"?<StatusAction eventId={eventId} item={item} status="confirmed" label="Reopen"/>:null}
    {item.status==="planned"||item.status==="confirmed"?<StatusAction eventId={eventId} item={item} status="skipped" label="Skip"/>:null}
    {item.status==="skipped"?<StatusAction eventId={eventId} item={item} status="planned" label="Restore status"/>:null}
   </div>
   <button type="button" className="timeline-text-button" onClick={()=>setEditing(!editing)}>{editing?"Close editor":"Edit"}</button>
   <ArchiveAction eventId={eventId} item={item}/>
  </div>:null}
  {editing&&canManage?<form className="timeline-edit-form" action={action}>
   <ScheduleFields item={item} assignees={assignees} tasks={tasks} eventDate={item.schedule_date}/>
   {state.error?<p className="timeline-form-error" role="alert">{state.error}</p>:null}
   <button className="dash-button" type="submit" disabled={pending}>{pending?"Saving…":"Save changes"}</button>
  </form>:null}
 </article>;
}

function ArchivedCard({eventId,item,canManage}:{eventId:string;item:ScheduleItemRecord;canManage:boolean}){
 const [state,action,pending]=useActionState(restoreScheduleItemAction.bind(null,eventId,item.id),{} as ScheduleActionState);
 return <article className="timeline-item-card is-archived"><div className="timeline-item-content"><span className="timeline-status">ARCHIVED</span><h3>{item.title}</h3><p>{dateLabel(item.schedule_date)} · {timeLabel(item.starts_at)}</p></div>
  {canManage?<form action={action}><button className="dash-outline-button" type="submit" disabled={pending}>{pending?"Restoring…":"Restore item"}</button>{state.error?<small role="alert">{state.error}</small>:null}</form>:null}
 </article>;
}

export function EventTimelineManager({eventId,eventTitle,eventDate,timezone,canManage,view,items,archivedItems,assignees,tasks,audit}:{eventId:string;eventTitle:string;eventDate:string;timezone:string;canManage:boolean;view:"active"|"archived";items:ScheduleItemRecord[];archivedItems:ScheduleItemRecord[];assignees:ScheduleAssignee[];tasks:LinkedPlanningTask[];audit:ScheduleAuditRecord[]}){
 const [search,setSearch]=useState("");
 const [statusFilter,setStatusFilter]=useState("all");
 const selected=view==="archived"?archivedItems:items;
 const filtered=useMemo(()=>selected.filter(item=>(view==="archived"||statusFilter==="all"||item.status===statusFilter)&&(!search.trim()||(item.title+" "+item.details+" "+item.location).toLowerCase().includes(search.trim().toLowerCase()))),[selected,view,statusFilter,search]);
 const days=useMemo(()=>{
  const grouped=new Map<string,ScheduleItemRecord[]>();
  for(const item of filtered){if(!grouped.has(item.schedule_date))grouped.set(item.schedule_date,[]);grouped.get(item.schedule_date)!.push(item);}
  return Array.from(grouped.entries());
 },[filtered]);
 const confirmed=items.filter(item=>item.status==="confirmed").length;
 const completed=items.filter(item=>item.status==="completed").length;
 const keyMoments=items.filter(item=>item.is_key_moment).length;
 const memberLabels=new Map(assignees.map(person=>[person.user_id,person.display_name]));
 return <div className="timeline-manager">
  <section className="timeline-summary">
   <article><small>SCHEDULED MOMENTS</small><strong>{items.length}</strong><span>Active agenda items</span></article>
   <article><small>CONFIRMED</small><strong>{confirmed}</strong><span>Ready to run</span></article>
   <article><small>COMPLETED</small><strong>{completed}</strong><span>Marked complete</span></article>
   <article><small>KEY MOMENTS</small><strong>{keyMoments}</strong><span>Highlighted activities</span></article>
  </section>
  {view==="active"&&canManage?<CreateScheduleForm eventId={eventId} eventDate={eventDate} assignees={assignees} tasks={tasks}/>:null}
  <section className="timeline-run-panel">
   <div className="timeline-run-heading"><div><span className="dash-eyebrow">{view==="archived"?"ARCHIVED RUN-OF-SHOW":"EVENT DAY · RUN-OF-SHOW"}</span><h2>{view==="archived"?"Archived timeline items":"A shared schedule for the team."}</h2><p>{view==="archived"?"Archived entries remain in the change history and can be restored.":"Arrange events by date and time. Linked tasks connect the schedule to your planning checklist."}</p></div>
    {view==="active"?<button className="dash-outline-button no-print" type="button" onClick={()=>window.print()}>Print run-of-show ↓</button>:null}
   </div>
   {view==="active"?<div className="timeline-filters no-print"><label>Search the run-of-show<input value={search} onChange={event=>setSearch(event.target.value)} placeholder="Search activities, notes, or location"/></label><label>Status<select value={statusFilter} onChange={event=>setStatusFilter(event.target.value)}><option value="all">All statuses</option>{statuses.map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label></div>:null}
   <div className="timeline-print-title"><strong>{eventTitle}</strong><span>RUN OF SHOW · {timezone}</span></div>
   {view==="archived"? (filtered.length?<div className="timeline-archived-list">{filtered.map(item=><ArchivedCard key={item.id} eventId={eventId} item={item} canManage={canManage}/>)}</div>:<div className="timeline-empty"><strong>No archived timeline items.</strong><p>Archived entries will appear here.</p></div>)
   : days.length?<div className="timeline-days">{days.map(([date,dayItems])=><section className="timeline-day" key={date}>
    <div className="timeline-day-heading"><span>{dateLabel(date)}</span><small>{dayItems.length} {dayItems.length===1?"activity":"activities"}</small></div>
    <div className="timeline-day-items">{dayItems.map(item=><ScheduleCard key={item.id} eventId={eventId} item={item} assignees={assignees} tasks={tasks} canManage={canManage}/>)}</div>
   </section>)}</div>:<div className="timeline-empty"><span>✧</span><strong>{items.length?"No schedule items match your filters.":"Your run-of-show is ready to build."}</strong><p>{items.length?"Try another search or status.":"Add the first activity, set its timing, and assign the teammate responsible for the cue."}</p></div>}
  </section>
  {view==="active"&&canManage?<section className="timeline-history-panel no-print"><div className="dash-eyebrow">AUDIT TRAIL</div><h2>Recent schedule changes</h2>{audit.length?<ol>{audit.map(entry=><li key={entry.id}><span>{entry.action}</span><strong>{memberLabels.get(entry.actor_id)??"Workspace member"}</strong><small>{new Intl.DateTimeFormat("en",{dateStyle:"medium",timeStyle:"short"}).format(new Date(entry.created_at))}</small><em>{entry.changed_fields.join(", ")||"Schedule update"}</em></li>)}</ol>:<p>No run-of-show changes have been recorded yet.</p>}</section>:null}
  {!canManage?<p className="timeline-readonly-note no-print">You have read-only access to this event timeline. Contact a workspace owner or planner to change the schedule.</p>:null}
 </div>;
}
