"use client";
import Link from "next/link";
import {useActionState,useEffect,useState} from "react";
import {useRouter} from "next/navigation";
import {createSupportCaseAction,replyToSupportCaseAction,type SupportActionState} from "./actions";

export type WorkspaceChoice={id:string;name:string};
export type EventChoice={id:string;title:string;workspace_id:string};
export type SupportCaseSummary={
  id:string;workspace_id:string|null;workspace_name:string|null;event_id:string|null;event_title:string|null;
  category:string;subject:string;status:string;priority:string;created_at:string;updated_at:string;
  last_message:string|null;last_message_at:string|null;
};
export type SupportMessage={id:string;author_id:string;author_role:string;is_internal:boolean;body:string;created_at:string};
export type SupportCaseDetail={
  id:string;requester_email:string|null;workspace_name:string|null;event_title:string|null;category:string;
  subject:string;status:string;priority:string;created_at:string;updated_at:string;closed_at:string|null;
  messages:SupportMessage[];
};
const statusLabels:Record<string,string>={
  open:"Open",in_progress:"In progress",waiting_on_requester:"Waiting for you",resolved:"Resolved",closed:"Closed"
};
const categoryLabels:Record<string,string>={
  account_access:"Account access",workspace:"Workspace",event_management:"Event management",
  privacy_request:"Privacy request",abuse_safety:"Abuse or safety concern",bug_report:"Bug report",other:"Other"
};
function date(value:string){return new Intl.DateTimeFormat("en-PH",{dateStyle:"medium",timeStyle:"short"}).format(new Date(value));}

export function NewSupportCaseForm({workspaceOptions,eventOptions,clientMode=false}:{workspaceOptions:WorkspaceChoice[];eventOptions:EventChoice[];clientMode?:boolean}){
  const router=useRouter();
  const [workspaceId,setWorkspaceId]=useState("");
  const [eventId,setEventId]=useState("");
  const [state,action,pending]=useActionState(createSupportCaseAction,{} as SupportActionState);
  useEffect(()=>{if(state.caseId)router.push((clientMode?"/client/support/":"/dashboard/support/")+state.caseId);},[state.caseId,router,clientMode]);
  const visibleEvents=eventOptions.filter(event=>!workspaceId||event.workspace_id===workspaceId);
  function chooseEvent(value:string){
    setEventId(value);
    if(value){
      const event=eventOptions.find(item=>item.id===value);
      if(event&&!clientMode)setWorkspaceId(event.workspace_id);
    }
  }
  return <form className="support-new-form" action={action}>
    <div className="support-form-heading"><div className="dash-eyebrow">OPEN A SUPPORT CASE</div><h2>How can we help?</h2><p>Send a private request to the Evendia support team. Do not include passwords, payment-card numbers, or unnecessary sensitive information.</p></div>
    {workspaceOptions.length&&!clientMode?<label>Related workspace (optional)
      <select name="workspaceId" value={workspaceId} onChange={event=>{setWorkspaceId(event.target.value);setEventId("");}}>
        <option value="">Account-level request</option>
        {workspaceOptions.map(workspace=><option key={workspace.id} value={workspace.id}>{workspace.name}</option>)}
      </select>
    </label>:<input type="hidden" name="workspaceId" value=""/>}
    {eventOptions.length?<label>Related event (optional)
      <select name="eventId" value={eventId} onChange={event=>chooseEvent(event.target.value)}>
        <option value="">No specific event</option>
        {visibleEvents.map(event=><option key={event.id} value={event.id}>{event.title}</option>)}
      </select>
    </label>:<input type="hidden" name="eventId" value=""/>}
    <label>What is this about?
      <select name="category" defaultValue="account_access" required>
        <option value="account_access">Account access</option>
        <option value="workspace">Workspace and team</option>
        <option value="event_management">Event management</option>
        <option value="privacy_request">Privacy or personal-information request</option>
        <option value="abuse_safety">Abuse or safety concern</option>
        <option value="bug_report">Bug or technical issue</option>
        <option value="other">Other</option>
      </select>
    </label>
    <label>Subject
      <input name="subject" minLength={4} maxLength={120} required placeholder="A short summary of the issue"/>
    </label>
    <label>Message
      <textarea name="body" rows={6} minLength={10} maxLength={4000} required placeholder="Describe what happened, what you expected, and any steps that may help us reproduce the issue."/>
    </label>
    {state.error?<p className="support-feedback support-feedback-error" role="alert">{state.error}</p>:null}
    {state.message?<p className="support-feedback" role="status">{state.message}</p>:null}
    <button className="dash-button" type="submit" disabled={pending}>{pending?"Submitting…":"Submit support case →"}</button>
    <p className="support-form-footnote">This inbox is in-app only. Evendia will not send email notifications while SMTP is disabled.</p>
  </form>;
}

export function SupportCaseList({cases,clientMode=false}:{cases:SupportCaseSummary[];clientMode?:boolean}){
  const base=clientMode?"/client/support/":"/dashboard/support/";
  if(!cases.length)return <div className="support-empty"><span>✧</span><h3>No support cases yet.</h3><p>When you open a request, its status and conversation will appear here.</p></div>;
  return <div className="support-case-list">{cases.map(item=><Link className="support-case-card" href={base+item.id} key={item.id}>
    <div className="support-case-card-top"><span className={"support-status support-status-"+item.status}>{statusLabels[item.status]??item.status}</span><small>{date(item.updated_at)}</small></div>
    <h3>{item.subject}</h3>
    <div className="support-case-meta"><span>{categoryLabels[item.category]??item.category}</span>{item.event_title?<span>Event: {item.event_title}</span>:null}{item.workspace_name?<span>{item.workspace_name}</span>:null}</div>
    <p>{item.last_message??"No messages yet."}</p>
    <span className="support-case-open">Open conversation →</span>
  </Link>)}</div>;
}

export function UserSupportConversation({supportCase,clientMode=false}:{supportCase:SupportCaseDetail;clientMode?:boolean}){
  const router=useRouter();
  const [state,action,pending]=useActionState(replyToSupportCaseAction.bind(null,supportCase.id),{} as SupportActionState);
  useEffect(()=>{if(state.message)router.refresh();},[state.message,router]);
  const base=clientMode?"/client/support":"/dashboard/support";
  return <div className="support-conversation">
    <div className="support-conversation-heading">
      <Link href={base}>← Back to support inbox</Link>
      <span className={"support-status support-status-"+supportCase.status}>{statusLabels[supportCase.status]??supportCase.status}</span>
    </div>
    <section className="support-ticket-summary">
      <div className="dash-eyebrow">{categoryLabels[supportCase.category]??supportCase.category} · {supportCase.priority.toUpperCase()} PRIORITY</div>
      <h1>{supportCase.subject}</h1>
      <p>Opened {date(supportCase.created_at)}{supportCase.event_title?" · "+supportCase.event_title:""}{supportCase.workspace_name?" · "+supportCase.workspace_name:""}</p>
    </section>
    <section className="support-messages">
      <h2>Conversation</h2>
      {supportCase.messages.map(message=><article className={"support-message"+(message.author_role==="platform_admin"?" support-message-admin":"")} key={message.id}>
        <div><strong>{message.author_role==="platform_admin"?"Evendia Support":"You"}</strong><time>{date(message.created_at)}</time></div>
        <p>{message.body}</p>
      </article>)}
    </section>
    {supportCase.status!=="closed"?<form className="support-reply-form" action={action}>
      <label htmlFor="support-reply">Add a reply</label>
      <textarea id="support-reply" name="body" rows={4} maxLength={4000} required placeholder="Write a reply or add information requested by the support team."/>
      {state.error?<p className="support-feedback support-feedback-error" role="alert">{state.error}</p>:null}
      {state.message?<p className="support-feedback" role="status">{state.message}</p>:null}
      <button className="dash-button" type="submit" disabled={pending}>{pending?"Sending…":"Send reply →"}</button>
    </form>:<div className="support-case-closed">This case is closed. Open a new case to contact support again.</div>}
  </div>;
}
