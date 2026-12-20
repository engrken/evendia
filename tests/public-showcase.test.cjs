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
  assert.ok(explorerPage.includes("PublicExplorer"));
  assert.ok(explorer.includes("fictional sample data"));
  assert.ok(explorer.includes("Nothing here connects to a customer account"));
  for (const forbidden of ["createClient", "supabase.from", "supabase.rpc", "fetch("]) {
    assert.equal(explorer.includes(forbidden), false, "public explorer must not access production data: " + forbidden);
  }
  assert.ok(explorer.includes("setSampleRsvp"));
});

test("public explorer covers organizer, guest, client, admin, privacy, verification and support areas", () => {
  for (const view of ["overview", "events", "website", "guests", "seating", "client", "invitation", "admin", "verification", "privacy", "support"]) {
    assert.ok(explorer.includes('"' + view + '"'), "missing public demo area: " + view);
  }
});

test("all application sign-in and recovery actions fail closed while login is disabled", () => {
  assert.ok(authActions.includes('EVENDIA_AUTH_LOGIN_ENABLED!=="true"'));
  assert.ok(authActions.includes("Sign-in is temporarily disabled"));
  assert.ok(authActions.includes("Account recovery is unavailable"));
  assert.ok(authActions.includes("Password updates are unavailable"));
});

test("auth callback cannot exchange a code into a browser session while login is disabled", () => {
  const guard = callback.indexOf('if (process.env.EVENDIA_AUTH_LOGIN_ENABLED !== "true")');
  const sessionExchange = callback.indexOf("exchangeCodeForSession");
  assert.ok(guard >= 0 && sessionExchange > guard);
});

test("organizer, client and administrator layouts redirect before reading private data", () => {
  const routes = [
    ["app/dashboard/layout.tsx", "from(\\"workspace_members\\")", "/explore?view=organizer"],
    ["app/client/layout.tsx", "from(\\"event_client_members\\")", "/explore?view=client"],
    ["app/admin/layout.tsx", "rpc(\\"has_platform_admin_grant\\")", "/explore?view=admin"],
  ];
  for (const [file, privateRead, view] of routes) {
    const source = read(file);
    const guard = source.indexOf('EVENDIA_AUTH_LOGIN_ENABLED!=="true"');
    const privateAccess = source.indexOf(privateRead);
    assert.ok(source.includes(view), file + " must redirect to the relevant public walkthrough");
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
    const source = read(file);
    assert.ok(source.includes("/explore?view=" + view), "route is not redirected: " + file);
    assert.ok(source.indexOf('EVENDIA_AUTH_LOGIN_ENABLED!=="true"') >= 0, "route must honor the login pause: " + file);
  }
  for (const file of ["app/auth/sign-up/page.tsx", "app/auth/forgot-password/page.tsx", "app/auth/update-password/page.tsx"]) {
    assert.ok(read(file).includes('redirect("/explore")'), "auth recovery/registration route must be paused: " + file);
  }
});

test("account invitation acceptance is paused while signed-in access is disabled", () => {
  assert.ok(read("app/client-invites/[token]/page.tsx").includes('EVENDIA_AUTH_LOGIN_ENABLED!=="true"'));
  assert.ok(read("app/client-invites/[token]/page.tsx").includes('redirect("/explore?view=client")'));
  assert.ok(read("app/workspace-invites/[token]/page.tsx").includes('EVENDIA_AUTH_LOGIN_ENABLED!=="true"'));
  assert.ok(read("app/workspace-invites/[token]/page.tsx").includes('redirect("/explore?view=organizer")'));
});
