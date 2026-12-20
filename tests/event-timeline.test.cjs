const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const path=require("node:path");
const root=process.cwd();
const read=file=>readFileSync(path.join(root,file),"utf8");
const migration=read("supabase/migrations/20261220114200_evendia_event_timeline_run_of_show.sql");
const actions=read("app/dashboard/events/[eventId]/timeline/actions.ts");
const page=read("app/dashboard/events/[eventId]/timeline/page.tsx");
const manager=read("app/dashboard/events/[eventId]/timeline/timeline-manager.tsx");
const dashboard=read("app/dashboard/page.tsx");
const explorer=read("app/explore/public-explorer.tsx");
test("timeline schema stores event-local dates and ordered time ranges with bounded data",()=>{
 assert.match(migration,/create table public\.event_schedule_items/i);
 assert.match(migration,/schedule_date date not null/i);
 assert.match(migration,/starts_at time without time zone not null/i);
 assert.match(migration,/ends_at time without time zone/i);
 assert.match(migration,/ends_at is null or ends_at > starts_at/i);
 assert.match(migration,/category in \('preparation','ceremony','reception','meal','speech','entertainment','photography','transport','other'\)/i);
 assert.match(migration,/status in \('planned','confirmed','completed','skipped'\)/i);
 assert.match(migration,/linked_task_id,event_id,workspace_id/i);
 assert.match(migration,/event_schedule_items_workspace_event_day_idx/i);
});
test("timeline RLS is workspace-scoped and mutation is limited to editable roles",()=>{
 assert.match(migration,/event_schedule_items_select_members[\s\S]*?wm\.user_id=\(select auth\.uid\(\)\)/i);
 assert.match(migration,/event_schedule_items_insert_editors[\s\S]*?wm\.role in \('owner','admin','planner','editor'\)/i);
 assert.match(migration,/event_schedule_items_update_editors[\s\S]*?wm\.role in \('owner','admin','planner','editor'\)/i);
 assert.match(migration,/revoke all on public\.event_schedule_items,public\.event_schedule_item_audit from public,anon/i);
 assert.match(migration,/grant select,insert,update on public\.event_schedule_items to authenticated/i);
 assert.doesNotMatch(migration,/grant delete on public\.event_schedule_items/i);
});
test("timeline writes validate event, assigned teammate, checklist link, and immutable identity",()=>{
 assert.match(migration,/Event timeline access is required/i);
 assert.match(migration,/Timeline items can only be assigned to active members/i);
 assert.match(migration,/The linked task must belong to this event and workspace/i);
 assert.match(migration,/Timeline item ownership and identity cannot be reassigned/i);
});
test("timeline changes create restricted audit history and member removal clears assignments",()=>{
 assert.match(migration,/event_schedule_items_audit_after_write/i);
 assert.match(migration,/event_schedule_item_audit_select_editors/i);
 assert.match(migration,/action in \('created','updated','archived','restored'\)/i);
 assert.match(migration,/workspace_member_removed_unassign_schedule_items/i);
});
test("the public checklist assignee RPC is invoker-only and delegates to a guarded private helper",()=>{
 assert.match(migration,/private\.list_event_planning_assignees_impl/i);
 assert.match(migration,/public\.list_event_planning_assignees\(p_event_id uuid\)[\s\S]*?security invoker/i);
 assert.match(migration,/Editable workspace membership is required/i);
});
test("server actions validate role, time range, dates, categories, and related IDs",()=>{
 assert.match(actions,/getCurrentEvent\(eventId\)/);
 assert.match(actions,/roles\.includes\(membership\.role\)/);
 assert.match(actions,/validDate\(scheduleDate\)/);
 assert.match(actions,/validTime\(startTime\)/);
 assert.match(actions,/endTime<=startTime/);
 assert.match(actions,/categories\.includes\(category\)/);
 assert.match(actions,/linkedTaskId&&!uuid\.test\(linkedTaskId\)/);
 assert.match(actions,/revalidatePath\(base\+"\/timeline"\)/);
});
test("timeline page scopes records and assignees to the active event and roles",()=>{
 assert.match(page,/getCurrentEvent\(eventId\)/);
 assert.match(page,/workspace_id",event\.workspace_id/);
 assert.match(page,/canManage=editableRoles\.includes/);
 assert.match(page,/assigneesResult,tasksResult\]=canManage\?/);
});
test("timeline manager includes chronological grouping, status controls, task links, and print support",()=>{
 assert.match(manager,/grouped\.set\(item\.schedule_date/);
 assert.match(manager,/window\.print\(\)/);
 assert.match(manager,/linkedTask/);
 assert.match(manager,/updateScheduleItemStatusAction/);
 assert.match(manager,/restoreScheduleItemAction/);
});
test("organizer dashboard incorporates run-of-show readiness and navigation",()=>{
 assert.match(dashboard,/scheduleItems/);
 assert.match(dashboard,/Build event timeline/);
 assert.match(dashboard,/Run of show/);
});
test("public showcase uses fictional, browser-local timeline interactions",()=>{
 assert.match(explorer,/Event timeline/);
 assert.match(explorer,/completedTimelineItems/);
 assert.match(explorer,/SAMPLE RUN-OF-SHOW/i);
 for(const forbidden of ["createClient","supabase.from","supabase.rpc","fetch("])assert.equal(explorer.includes(forbidden),false);
});

test("timeline and checklist tables explicitly remove inherited default grants before least-privilege grants",()=>{
 const grants=read("supabase/migrations/20261220115200_evendia_schedule_checklist_least_privilege.sql");
 assert.match(grants,/revoke all on public\.event_schedule_items,public\.event_schedule_item_audit\s+from public,anon,authenticated/i);
 assert.match(grants,/grant select,insert,update on public\.event_schedule_items to authenticated/i);
 assert.match(grants,/grant select on public\.event_schedule_item_audit to authenticated/i);
 assert.match(grants,/revoke all on public\.event_planning_tasks,public\.event_planning_task_audit\s+from public,anon,authenticated/i);
 assert.match(grants,/grant select,insert,update on public\.event_planning_tasks to authenticated/i);
 assert.match(grants,/grant select on public\.event_planning_task_audit to authenticated/i);
});
