const test = require("node:test");
const assert = require("node:assert/strict");
const { buildSeatingHistoryEntries } = require("../.test-dist/lib/seating/history.js");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const guests = [{ id: "g1", first_name: "Ada", last_name: "Lovelace" }];
const charts = [{ id: "r1", name: "Reception" }];
const tables = [{ id: "t1", chart_id: "r1", name: "Table 1" }];

test("history describes a guest assignment without exposing database IDs", () => {
  const entries = buildSeatingHistoryEntries(
    [{ id: "b1", summary: "Guest seated", change_count: 1, created_at: "2026-12-20T00:00:00Z", applied_at: "2026-12-20T00:00:00Z", undone_at: null, discarded_at: null }],
    [{ id: 1, batch_id: "b1", table_name: "event_seating_assignments", operation: "INSERT", old_data: null, new_data: { id: "a1", guest_id: "g1", table_id: "t1", seat_number: 4 } }],
    guests, charts, tables,
  );
  assert.equal(entries[0].details[0], "Seated Ada Lovelace at Reception · Table 1 · seat 4.");
  assert.equal(JSON.stringify(entries).includes("g1"), false);
  assert.equal(JSON.stringify(entries).includes("a1"), false);
});
test("history explains table moves and capacity changes", () => {
  const entries = buildSeatingHistoryEntries(
    [{ id: "b1", summary: "Table moved", change_count: 2, created_at: "now", applied_at: "now", undone_at: null, discarded_at: null }],
    [
      { id: 1, batch_id: "b1", table_name: "event_seating_tables", operation: "UPDATE", old_data: { id: "t1", chart_id: "r1", name: "Table 1", position_x: 40, position_y: 50, capacity: 8, shape: "round" }, new_data: { id: "t1", chart_id: "r1", name: "Table 1", position_x: 55, position_y: 50, capacity: 8, shape: "round" } },
      { id: 2, batch_id: "b1", table_name: "event_seating_tables", operation: "UPDATE", old_data: { id: "t1", chart_id: "r1", name: "Table 1", position_x: 55, position_y: 50, capacity: 8, shape: "round" }, new_data: { id: "t1", chart_id: "r1", name: "Table 1", position_x: 55, position_y: 50, capacity: 10, shape: "round" } },
    ],
    guests, charts, tables,
  );
  assert.match(entries[0].details[0], /Moved Table 1 from 40%, 50% to 55%, 50%/);
  assert.match(entries[0].details[1], /capacity 8 → 10/);
});
test("history distinguishes undone and discarded redo branches", () => {
  const batches = [
    { id: "applied", summary: "Table moved", change_count: 1, created_at: "a", applied_at: "a", undone_at: null, discarded_at: null },
    { id: "undone", summary: "Guest seated", change_count: 1, created_at: "b", applied_at: "b", undone_at: "c", discarded_at: null },
    { id: "discarded", summary: "Room added", change_count: 1, created_at: "d", applied_at: "d", undone_at: "e", discarded_at: "f" },
  ];
  const entries = buildSeatingHistoryEntries(batches, [], guests, charts, tables);
  assert.deepEqual(entries.map((entry) => entry.status), ["applied", "undone", "discarded"]);
});
test("history preserves labels for deleted tables", () => {
  const entries = buildSeatingHistoryEntries(
    [{ id: "b1", summary: "Table removed", change_count: 1, created_at: "now", applied_at: "now", undone_at: null, discarded_at: null }],
    [{ id: 1, batch_id: "b1", table_name: "event_seating_tables", operation: "DELETE", old_data: { id: "t2", chart_id: "r2", name: "Family table" }, new_data: null }],
    guests, charts, tables,
  );
  assert.equal(entries[0].details[0], "Removed Family table.");
});
test("database migration keeps history private and exposes authenticated undo/redo only", () => {
  const sql = readFileSync(path.join(process.cwd(), "supabase/migrations/20261220020859_evendia_seating_change_history_undo_redo.sql"), "utf8");
  assert.match(sql, /enable row level security/);
  assert.match(sql, /from public, anon, authenticated/);
  assert.match(sql, /grant execute on function public\.undo_event_seating_change\(uuid\) to authenticated/);
  assert.match(sql, /grant execute on function public\.redo_event_seating_change\(uuid\) to authenticated/);
  assert.match(sql, /current_setting\('evendia\.seating_history_suspended'/);
  assert.match(sql, /is distinct from/);
});
test("public undo/redo wrappers use invoker mode and private helpers enforce organizer access", () => {
  const sql = readFileSync(path.join(process.cwd(), "supabase/migrations/20261220021616_evendia_seating_history_security_and_indexes.sql"), "utf8");
  assert.match(sql, /create or replace function public\.undo_event_seating_change[\s\S]*?security invoker/i);
  assert.match(sql, /create or replace function public\.redo_event_seating_change[\s\S]*?security invoker/i);
  assert.match(sql, /wm\.role in \('owner','admin','planner','editor'\)/);
  assert.match(sql, /grant execute on function private\.undo_event_seating_change_internal\(uuid\) to authenticated/);
  assert.match(sql, /event_seating_change_log_batch_fk_idx/);
});
