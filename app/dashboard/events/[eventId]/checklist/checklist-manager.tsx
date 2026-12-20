"use client";
import {useActionState,useEffect,useMemo,useState} from "react";
import {useRouter} from "next/navigation";
import {createPlanningTaskAction,updatePlanningTaskAction,updatePlanningTaskStatusAction,archivePlanningTaskAction,restorePlanningTaskAction,type PlanningTaskActionState} from "./actions";
export type PlanningTaskRecord={id:string;workspace_id:string;event_id:string;title:string;description:string;category:string;priority:string;status:string;due_date:string|null;assigned_to:string|null;sort_order:number;completed_at:string|null;created_at:string;updated_at:string;archived_at:string|null};
export type PlanningTaskAuditRecord={id:number;task_id:string;actor_id:string;action:string;changed_fields:string[];created_at:string};
export type PlanningAssignee={user_id:string;display_name:string;role:string};
const categories=[["venue","Venue"],["catering","Catering"],["attire","Attire & styling"],["guest","Guests"],["ceremony","Ceremony"],["reception","Reception"],["travel","Travel"],["vendor","Vendors"],["other","Other"]];
const priorities=[["low","Low"],["normal","Normal"],["high","High"],["urgent","Urgent"]];
const statuses=[["todo","To do"],["in_progress","In progress"],["done","Completed"],["blocked","Blocked"]];
const statusName=(v:string)=>statuses.find(([k])=>k===v)?.[1]??"To do";
const categoryName=(v:string)=>categories.find(([k])=>k===v)?.[1]??"Other";
function localToday(){const parts=new Intl.DateTimeFormat("en",{timeZone:"Asia/Manila",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());const values:Record<string,string>={};for(const p of parts)values[p.type]=p.value;return [values.year,values.month,values.day].join("-");}
function formatDate(value:string){return new Intl.DateTimeFormat("en",{month:"short",day:"numeric",year:"numeric"}).format(new Date(value+"T12:00:00"));}
function assigneeName(id:string|null,people:PlanningAssignee[]){return !id?"Unassigned":people.find(p=>p.user_id===id)?.display_name??"Former team member";}
function CreateTaskForm({eventId,assignees,currentUserId}:{eventId:string;assignees:PlanningAssignee[];currentUserId:string}){
 const [state,action,pending]=useActionState(createPlanningTaskAction.bind(null,eventId),{} as PlanningTaskActionState);const router=useRouter();
 useEffect(()=>{if(state.message)router.refresh();},[router,state.message]);
 return <form className="checklist-create-form" action={action}>
  <div className="checklist-form-heading"><span className="dash-eyebrow">ADD A PLANNING TASK</span><strong>What needs to get done?</strong></div>
  <label>Task name<input name="title" minLength={2} maxLength={160} placeholder="e.g. Confirm the ceremony venue" required/></label>
  <label>Notes<textarea name="description" maxLength={1000} rows={3} placeholder="Add a useful brief, dependencies, or details for the person assigned."/></label>
  <div className="checklist-form-grid"><label>Category<select name="category" defaultValue="other">{categories.map(([key,label])=><option value={key} key={key}>{label}</option>)}</select></label>
   <label>Priority<select name="priority" defaultValue="normal">{priorities.map(([key,label])=><option value={key} key={key}>{label}</option>)}</select></label>
   <label>Due date<input name="dueDate" type="date"/></label>
   <label>Assign to<select name="assignedTo" defaultValue={currentUserId}><option value="">Unassigned</option>{assignees.map(p=><option key={p.user_id} value={p.user_id}>{p.display_name} · {p.role}{p.user_id===currentUserId?" · you":""}</option>)}</select></label></div>
  {state.error?<p className="checklist-form-error" role="alert">{state.error}</p>:null}<button className="dash-button" type="submit" disabled={pending}>{pending?"Adding task…":"＋ Add task"}</button>
 </form>;
}
function StatusAction({eventId,task,status,label}:{eventId:string;task:PlanningTaskRecord;status:string;label:string}){
 const [state,action,pending]=useActionState(updatePlanningTaskStatusAction.bind(null,eventId,task.id,status),{} as PlanningTaskActionState);
 return <form action={action} className="checklist-inline-action"><button type="submit" disabled={pending}>{pending?"Saving…":label}</button>{state.error?<small role="alert">{state.error}</small>:null}</form>;
}
function ArchiveAction({eventId,task}:{eventId:string;task:PlanningTaskRecord}){
 const [state,action,pending]=useActionState(archivePlanningTaskAction.bind(null,eventId,task.id),{} as PlanningTaskActionState);
 return <form action={action} className="checklist-inline-action"><button type="submit" className="checklist-text-button" disabled={pending}>{pending?"Archiving…":"Archive"}</button>{state.error?<small role="alert">{state.error}</small>:null}</form>;
}
function TaskCard({eventId,task,assignees,canManage,currentUserId}:{eventId:string;task:PlanningTaskRecord;assignees:PlanningAssignee[];canManage:boolean;currentUserId:string}){
 const [editing,setEditing]=useState(false);const [state,action,pending]=useActionState(updatePlanningTaskAction.bind(null,eventId,task.id),{} as PlanningTaskActionState);const router=useRouter();
 useEffect(()=>{if(state.message){setEditing(false);router.refresh();}},[router,state.message]);
 const overdue=Boolean(task.due_date&&task.due_date<localToday()&&task.status!=="done");
 return <article className={"checklist-task-card"+(task.status==="done"?" is-complete":"")}>
  <div className="checklist-task-main"><div className="checklist-task-tags"><span className={"checklist-status status-"+task.status}>{statusName(task.status)}</span><span className={"checklist-priority priority-"+task.priority}>{task.priority} priority</span><span>{categoryName(task.category)}</span></div>
   <h3>{task.title}</h3>{task.description?<p>{task.description}</p>:null}
   <div className="checklist-task-meta"><span className={overdue?"is-overdue":""}>{task.due_date?(overdue?"Overdue · ":"Due ")+formatDate(task.due_date):"No due date"}</span><span>Assigned: {assigneeName(task.assigned_to,assignees)}{task.assigned_to===currentUserId?" (you)":""}</span>{task.completed_at?<span>Completed {formatDate(task.completed_at.slice(0,10))}</span>:null}</div>
  </div>
  {canManage?<div className="checklist-task-controls"><div className="checklist-task-status-actions">
   {task.status==="todo"?<StatusAction eventId={eventId} task={task} status="in_progress" label="Start"/>:null}
   {task.status==="in_progress"||task.status==="blocked"?<StatusAction eventId={eventId} task={task} status="done" label="Complete"/>:null}
   {task.status==="in_progress"?<StatusAction eventId={eventId} task={task} status="blocked" label="Block"/>:null}
   {task.status==="blocked"?<StatusAction eventId={eventId} task={task} status="in_progress" label="Resume"/>:null}
   {task.status==="done"?<StatusAction eventId={eventId} task={task} status="todo" label="Reopen"/>:null}
  </div><button type="button" className="checklist-text-button" onClick={()=>setEditing(!editing)}>{editing?"Close editor":"Edit"}</button><ArchiveAction eventId={eventId} task={task}/></div>:null}
  {editing&&canManage?<form className="checklist-edit-form" action={action}>
   <label>Task name<input name="title" minLength={2} maxLength={160} defaultValue={task.title} required/></label><label>Notes<textarea name="description" maxLength={1000} rows={3} defaultValue={task.description}/></label>
   <div className="checklist-form-grid"><label>Category<select name="category" defaultValue={task.category}>{categories.map(([k,label])=><option value={k} key={k}>{label}</option>)}</select></label>
    <label>Priority<select name="priority" defaultValue={task.priority}>{priorities.map(([k,label])=><option value={k} key={k}>{label}</option>)}</select></label>
    <label>Due date<input name="dueDate" type="date" defaultValue={task.due_date??""}/></label>
    <label>Assign to<select name="assignedTo" defaultValue={task.assigned_to??""}><option value="">Unassigned</option>{assignees.map(p=><option key={p.user_id} value={p.user_id}>{p.display_name} · {p.role}{p.user_id===currentUserId?" · you":""}</option>)}</select></label></div>
   {state.error?<p className="checklist-form-error" role="alert">{state.error}</p>:null}<button className="dash-button" type="submit" disabled={pending}>{pending?"Saving…":"Save changes"}</button>
  </form>:null}
 </article>;
}
function ArchivedTask({eventId,task,canManage,assignees}:{eventId:string;task:PlanningTaskRecord;canManage:boolean;assignees:PlanningAssignee[]}){
 const [state,action,pending]=useActionState(restorePlanningTaskAction.bind(null,eventId,task.id),{} as PlanningTaskActionState);
 return <article className="checklist-task-card is-archived"><div><span className="checklist-status">Archived</span><h3>{task.title}</h3><p>{task.description||"No notes."} · {assigneeName(task.assigned_to,assignees)}</p></div>
  {canManage?<form action={action}><button className="dash-outline-button" type="submit" disabled={pending}>{pending?"Restoring…":"Restore task"}</button>{state.error?<small role="alert">{state.error}</small>:null}</form>:null}</article>;
}
export function EventChecklistManager({eventId,eventTitle,currentUserId,canManage,view,tasks,archivedTasks,assignees,audit}:{eventId:string;eventTitle:string;currentUserId:string;canManage:boolean;view:"active"|"archived";tasks:PlanningTaskRecord[];archivedTasks:PlanningTaskRecord[];assignees:PlanningAssignee[];audit:PlanningTaskAuditRecord[]}){
 const [filter,setFilter]=useState("all");const [search,setSearch]=useState("");
 const selectedTasks=view==="archived"?archivedTasks:tasks;
 const completed=tasks.filter(t=>t.status==="done").length;
 const overdue=tasks.filter(t=>t.due_date&&t.due_date<localToday()&&t.status!=="done").length;
 const filtered=useMemo(()=>selectedTasks.filter(t=>(filter==="all"||t.status===filter)&&(!search.trim()||(t.title+" "+t.description+" "+categoryName(t.category)).toLowerCase().includes(search.trim().toLowerCase()))),[selectedTasks,filter,search]);
 const memberLabels=new Map(assignees.map(m=>[m.user_id,m.display_name]));
 return <div className="checklist-manager">
  <section className="checklist-summary"><article><small>ACTIVE TASKS</small><strong>{tasks.length}</strong><span>On this event</span></article><article><small>COMPLETED</small><strong>{completed}</strong><span>{tasks.length?Math.round(completed/tasks.length*100):0}% of active tasks</span></article><article><small>OVERDUE</small><strong className={overdue?"is-overdue":""}>{overdue}</strong><span>Past due and not complete</span></article><article><small>ARCHIVED</small><strong>{archivedTasks.length}</strong><span>Retained history</span></article></section>
  {view==="active"&&canManage?<CreateTaskForm eventId={eventId} assignees={assignees} currentUserId={currentUserId}/>:null}
  <section className="checklist-list-panel"><div className="checklist-list-heading"><div><span className="dash-eyebrow">{view==="archived"?"RETIRED TASKS":"YOUR EVENT TASKS"}</span><h2>{view==="archived"?"Archived tasks":"Plan, assign, and complete."}</h2><p>{view==="archived"?"Archived tasks remain available for audit and can be restored.":"Use statuses and due dates to keep the event moving. Changes are recorded in the task history."}</p></div><span className="checklist-count">{selectedTasks.length}</span></div>
   {view==="active"?<div className="checklist-filters"><label>Filter by status<select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All statuses</option>{statuses.map(([k,label])=><option value={k} key={k}>{label}</option>)}</select></label><label>Search tasks<input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search tasks or notes"/></label></div>:null}
   {view==="archived"?(archivedTasks.length?<div className="checklist-task-list">{archivedTasks.map(task=><ArchivedTask key={task.id} eventId={eventId} task={task} canManage={canManage} assignees={assignees}/>)}</div>:<div className="checklist-empty"><span>✧</span><strong>No archived tasks.</strong><p>Archived items will appear here and can be restored.</p></div>)
   :(filtered.length?<div className="checklist-task-list">{filtered.map(task=><TaskCard key={task.id} eventId={eventId} task={task} assignees={assignees} canManage={canManage} currentUserId={currentUserId}/>)}</div>:<div className="checklist-empty"><span>✧</span><strong>{tasks.length?"No tasks match your filter.":"Your event checklist is ready."}</strong><p>{tasks.length?"Try another status or search phrase.":"Add the first task, assign a teammate, and give the work a clear deadline."}</p></div>)}
  </section>
  {view==="active"&&canManage?<section className="checklist-history-panel"><div className="dash-eyebrow">AUDIT TRAIL</div><h2>Recent task changes</h2>{audit.length?<ol>{audit.map(entry=><li key={entry.id}><span>{entry.action}</span><strong>{memberLabels.get(entry.actor_id)??"Workspace member"}</strong><small>{new Intl.DateTimeFormat("en",{dateStyle:"medium",timeStyle:"short"}).format(new Date(entry.created_at))}</small><em>{entry.changed_fields.join(", ")||"Task update"}</em></li>)}</ol>:<p>No task changes have been recorded yet.</p>}</section>:null}
  {!canManage?<p className="checklist-readonly-note">You have read-only access to this event checklist. Contact a workspace owner or planner to change task details.</p>:null}
 </div>;
}
