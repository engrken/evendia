const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");

const root = process.cwd();
const read = (file) => readFileSync(path.join(root, file), "utf8");
const explorer = read("app/explore/public-explorer.tsx");
const explorerPage = read("app/explore/page.tsx");
const authActions = read("app/auth/actions.ts");
const callback = read("app/auth/callback/route.ts");

test("public explorer is a fictional client-side walkthrough and does not access production data", () => {
  assert.match(explorerPage, /PublicExplorer/);
  assert.match(explorer, /fictional sample data/i);
  assert.match(explorer, /does not connect to a customer account/i);
  assert.doesNotMatch(explorer, /createClient|supabase\\.from|supabase\\.rpc|fetch\\(/i);
  assert.match(explorer, /setSampleRsvp/);
});

test("public explorer covers organizer, guest, client, admin, privacy, verification and support areas", () => {
  for (const view of ["overview", "events", "website", "guests", "seating", "client", "invitation", "admin", "verification", "privacy", "support"]) {
    assert.ok(explorer.includes('"' + view + '"'), "missing public demo area: " + view);
  }
});

test("all application sign-in and recovery actions fail closed while login is disabled", () => {
  assert.match(authActions, /EVENDIA_AUTH_LOGIN_ENABLED!==\"true\"/);
  assert.match(authActions, /Sign-in is temporarily disabled/);
  assert.match(authActions, /Account recovery is unavailable/);
  assert.match(authActions, /Password updates are unavailable/);
});

test("auth callback cannot exchange a code into a browser session while login is disabled", () => {
  assert.match(callback, /EVENDIA_AUTH_LOGIN_ENABLED !== \"true\"/);
  assert.ok(callback.indexOf("EVENDIA_AUTH_LOGIN_ENABLED") < callback.indexOf("exchangeCodeForSession"));
});

test("organizer, client and administrator layouts redirect before reading private data", () => {
  for (const file of ["app/dashboard/layout.tsx", "app/client/layout.tsx", "app/admin/layout.tsx"]) {
    const source = read(file);
    assert.match(source, /redirect\\(\"\\/explore\\?view=/);
  }
  for (const [file, privateRead] of [
    ["app/dashboard/layout.tsx", 'from("workspace_members")'],
    ["app/client/layout.tsx", 'from("event_client_members")'],
    ["app/admin/layout.tsx", 'rpc("has_platform_admin_grant")'],
  ]) {
    const source = read(file);
    const guard = source.indexOf('EVENDIA_AUTH_LOGIN_ENABLED!=="true"');
    const privateAccess = source.indexOf(privateRead);
    assert.ok(guard >= 0 && privateAccess > guard, file + " must redirect before private database access");
  }
});

test("all sign-in entry pages redirect to the matching public walkthrough", () => {
  const routes = [
    ["app/auth/sign-in/page.tsx", "organizer"],
    ["app/(client-auth)/client/sign-in/page.tsx", "client"],
    ["app/(admin-auth)/admin/sign-in/page.tsx", "admin"],
    ["app/(admin-auth)/admin/mfa/page.tsx", "admin"],
  ];
  for (const [file, view] of routes) {
    assert.ok(read(file).includes('"/explore?view=' + view + '"'), "route is not redirected: " + file);
  }
  for (const file of ["app/auth/sign-up/page.tsx", "app/auth/forgot-password/page.tsx", "app/auth/update-password/page.tsx"]) {
    assert.match(read(file), /redirect\\(\"\\/explore/);
  }
});

test("account invitation acceptance is paused while signed-in access is disabled", () => {
  assert.match(read("app/client-invites/[token]/page.tsx"), /redirect\\(\"\\/explore\\?view=client\"\\)/);
  assert.match(read("app/workspace-invites/[token]/page.tsx"), /redirect\\(\"\\/explore\\?view=organizer\"\\)/);
});
