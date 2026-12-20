const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");

const root = process.cwd();
const read = (file) => readFileSync(path.join(root, file), "utf8");

test("organizer dashboard replaces placeholder totals with live event planning metrics", () => {
  const page = read("app/dashboard/page.tsx");
  for (const phrase of [
    "getCurrentOrganizerDashboardInsights",
    "Active events",
    "Active guest list",
    "RSVP responses",
    "Confirmed seats",
    "RSVP overview",
    "Planning progress",
    "Quick actions",
  ]) assert.ok(page.includes(phrase), "missing dashboard capability: " + phrase);
  assert.equal(page.includes("Guest management is in preview"), false);
});

test("dashboard analytics are workspace-scoped, role-aware, and minimize guest data", () => {
  const data = read("lib/supabase/data.ts");
  assert.ok(data.includes('.eq("workspace_id", workspaceId)'));
  assert.ok(data.includes('.eq("user_id", context.userId)'));
  assert.ok(data.includes('["owner", "admin", "planner", "editor"]'));
  assert.ok(data.includes('.select("id,event_id")'));
  assert.ok(data.includes('.select("id,event_id,expires_at,revoked_at")'));
  assert.ok(data.includes('.select("id,event_id,response,plus_one_attending")'));
  assert.ok(data.includes("loadAllRows"));
  assert.equal(data.includes("token_hash"), false, "dashboard analytics must not retrieve invitation hashes");
  assert.equal(data.includes("email,phone"), false, "dashboard analytics must not retrieve guest contact information");
});

test("public showcase includes an advanced dashboard snapshot using clearly fictional sample data", () => {
  const explorer = read("app/explore/public-explorer.tsx");
  assert.ok(explorer.includes("ADVANCED ORGANIZER DASHBOARD"));
  assert.ok(explorer.includes("FICTIONAL METRICS"));
  assert.ok(explorer.includes("Sample dashboard only"));
  assert.ok(explorer.includes("Nothing here connects to a customer account"));
  for (const forbidden of ["createClient", "supabase.from", "supabase.rpc", "fetch("]) {
    assert.equal(explorer.includes(forbidden), false, "public demo must stay disconnected from production data: " + forbidden);
  }
});
