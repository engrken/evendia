const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");

const root = process.cwd();
const migration = readFileSync(
  path.join(root, "supabase/migrations/20261220052325_evendia_invitation_website_link.sql"),
  "utf8",
);
const invitationUi = readFileSync(
  path.join(root, "app/i/[token]/live-invitation.tsx"),
  "utf8",
);
const publicWebsiteRoute = readFileSync(
  path.join(root, "app/e/[slug]/page.tsx"),
  "utf8",
);

test("private invitation resolves only a currently published website for the same event and workspace", () => {
  assert.match(migration, /left join public\.event_websites ew/i);
  assert.match(migration, /ew\.event_id = e\.id/i);
  assert.match(migration, /ew\.workspace_id = e\.workspace_id/i);
  assert.match(migration, /ew\.status = 'published'/i);
  assert.match(migration, /ew\.published_slug is not null/i);
  assert.match(migration, /ew\.published_content is not null/i);
  assert.match(migration, /'website_slug', ew\.published_slug/i);
});

test("website slug is added without weakening the private invitation token lifecycle", () => {
  assert.match(migration, /i\.token_hash = encode\(extensions\.digest\(p_token, 'sha256'\), 'hex'\)/i);
  assert.match(migration, /i\.revoked_at is null/i);
  assert.match(migration, /i\.expires_at > now\(\)/i);
  assert.match(migration, /g\.archived_at is null/i);
  assert.match(migration, /e\.archived_at is null/i);
  assert.match(migration, /security definer/i);
  assert.match(migration, /set search_path = ''/i);
});

test("invitation UI validates the website slug and links without forwarding the RSVP token", () => {
  assert.match(invitationUi, /website_slug: string \| null/);
  assert.match(invitationUi, /const websiteSlug = typeof invitation\.event\.website_slug === "string"/);
  assert.match(invitationUi, /href=\{"\/e\/" \+ websiteSlug\}/);
  assert.match(invitationUi, /View the event website/);
  assert.doesNotMatch(invitationUi, /websiteSlug[^;\n]*token/);
});

test("public event website continues to resolve by public slug and never requests invitation bearer data", () => {
  assert.match(publicWebsiteRoute, /get_public_event_website/);
  assert.doesNotMatch(publicWebsiteRoute, /get_public_event_invitation|p_token|searchParams/);
});

test("published event websites provide privacy-preserving social share metadata", () => {
  assert.match(publicWebsiteRoute, /generateMetadata/);
  assert.match(publicWebsiteRoute, /get_public_event_website/);
  assert.match(publicWebsiteRoute, /alternates:\s*\{\s*canonical:\s*pagePath\s*\}/);
  assert.match(publicWebsiteRoute, /openGraph:\s*\{/);
  assert.match(publicWebsiteRoute, /twitter:\s*\{/);
  assert.match(publicWebsiteRoute, /robots:\s*\{\s*index:\s*false,\s*follow:\s*false\s*\}/);
  assert.match(publicWebsiteRoute, /isValidPublicMediaPath\(content\.coverImagePath\)/);
  assert.match(publicWebsiteRoute, /evendia-public-event-media/);
  assert.match(publicWebsiteRoute, /summary_large_image/);
});

test("public cover path validation and social description use correctly escaped patterns", () => {
  const slash = String.fromCharCode(92);
  assert.ok(publicWebsiteRoute.includes(slash + ".(jpg|png|webp)$/i.test(parts[2])"));
  assert.ok(publicWebsiteRoute.includes(".replace(/" + slash + "s+/g, \" \")"));
});
