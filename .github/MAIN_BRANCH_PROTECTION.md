# Evendia — main branch protection

**Default release model:** direct commits to `main`, production deployment only from `main`, and no routine preview deployments.

## Verified repository state — 2026-12-20

- Default branch: `main`.
- GitHub reports `main` as `protected: false`.
- The repository ruleset list is empty.
- The connected GitHub integration cannot administer branch protection (the branch-protection API returned HTTP 403), so an owner must apply settings in GitHub.

## Protection controls to apply

Open **GitHub → engrken/evendia → Settings → Branches** and add a branch protection rule for the exact branch name `main`.

Minimum controls that preserve direct-to-main commits:

1. Restrict deletions.
2. Block force pushes.
3. Require linear history.
4. Do not allow administrators or bypass actors to bypass the rule unless there is a documented emergency recovery process.

These controls protect branch history but do not make a post-push CI result a pre-push gate.

## CI and production deployment behavior

The Vercel project build command is configured as:

```sh
npm test && npm run typecheck && npm run build
```

Therefore the automatic production build runs the regression suite and TypeScript check before the Next.js build. A failure stops that Vercel deployment from becoming READY. GitHub Actions independently runs the same regression and TypeScript checks.

**Important distinction:** GitHub's "Require status checks to pass before merging" only gates a merge through a pull request. It does not prevent a direct push to `main` from changing the branch ref. To use GitHub as the pre-merge gate, the owner must also enable **Require a pull request before merging** and select the check named **Regression tests and TypeScript**. That mode uses short-lived PR branches; keep Vercel preview builds disabled if the no-preview policy is to remain in force.

Do not claim that required GitHub checks are enforced while direct pushes remain allowed. Under the current direct-to-main model, the Vercel build command is the production deployment gate; GitHub branch protection remains a separate owner action.

## Release verification checklist

- [ ] Owner applies the `main` protection rule.
- [ ] Confirm deletion and force-push protection in GitHub.
- [ ] If PR-only is selected, require `Regression tests and TypeScript` and confirm Vercel does not generate routine preview deployments.
- [x] Vercel build command includes `npm test` and `npm run typecheck` before `npm run build`.
- [ ] Confirm a future production deployment log shows the regression and TypeScript steps before Next.js compilation.
- [ ] Keep public registration, outbound email, and real customer onboarding disabled until their separate readiness gates are complete.
