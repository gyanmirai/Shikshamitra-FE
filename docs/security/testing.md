---
module: security
domain: permissions
content_type: Troubleshooting
status: canonical
updated_on: 2026-12-31
owner: frontend-team
audience: humans-and-agents
---

# Validate Security frontend changes

## Account session termination

Run `node scripts/qa/security-suite.mjs src/layouts/components/sign-out-button.test.tsx src/layouts/components/account-menu.test.tsx --maxWorkers=1 --testTimeout=30000`. The account menu offers ordinary logout and password-confirmed logout on all devices. Verify cancellation, failed verification, current-account binding, password clearance after submission and account changes, and local logout after a successful server response. For a staging rehearsal, use two independent sessions for one synthetic account and a separate account in the same school. Check that global logout rejects both prior sessions without invalidating the separate account. Keep credentials and tokens out of traces and screenshots.

After successful revocation the client checks both the latest rendered account and a fresh NextAuth session before clearing local state. Exercise a second sign-in in another tab while the server request is in flight. The subsequent NextAuth cookie sign-out remains a separate operation, so a cookie replacement in the narrow interval after the fresh session check can still be affected by local logout. Server grant revocation is bound to the original authenticated account.

## Password-policy feedback

Run `node scripts/qa/security-suite.mjs src/utils/api-problem-details.test.ts src/screens/login/hooks/use-reset-password-form.test.tsx src/screens/host-tenants/services/tenant-password.test.ts src/layouts/components/change-password-dialog.test.tsx --maxWorkers=1`. Verify that a weak-password response explains how to choose another password, retains the form for retry, and does not complete the reset. The reset form continues to use a generic error for unrelated failures. The backend identity password validator is authoritative. Do not copy the offline password blocklist into the browser or send a candidate password to an external password-checking service.

## Rich-text previews

Run `node scripts/qa/security-suite.mjs src/utils/sanitize-html.test.ts --maxWorkers=1`. The tests use DOMPurify in jsdom and check safe formatting, permitted editor classes, removal of external CSS resources, rejection of layout-overriding styles, stripping of executable markup and empty output when a DOM is unavailable. Only literal text alignment, foreground and background colors are retained from inline styles. Other rich-text styles and arbitrary CSS classes are discarded. The screening applies to previews that use the shared sanitizer. Review other rendering contexts and server-generated email and document templates separately.

## Assisted authenticator recovery

Run `npx vitest run src/screens/login/components/login-credentials.test.tsx src/screens/security/user/recovery-dialog.test.tsx --maxWorkers=1`. Check school and account binding, withheld actions for other roles and self, independent review, denial, rejection of a changed session, and clearing private data after each step. In a synthetic rehearsal, verify both administrators and the owner use separate sessions. Check the email handoff, failed-code retry and separate reactivation. Do not capture credentials in screenshots or traces.

## User and role pagination

Run `node --require ./src/test/patch-vite-windows-net-use.cjs node_modules/vitest/vitest.mjs run src/screens/security/identity-pagination.test.tsx src/screens/security/identity-table-export.test.ts src/screens/security/user/user-table.test.tsx --pool=threads`.
The tests cover bounded page requests, offsets, global search, page-size and sorting resets, error/retry without stale rows, last-page recovery after role cache invalidation, assigned roles, and complete/cancelled/incomplete exports.
Run the synthetic browser suites with `node node_modules/@playwright/test/cli.js test --config e2e/user-directory.config.ts` and `node node_modules/@playwright/test/cli.js test --config e2e/security/role-management.config.ts`, then finish with an in-app browser smoke test. These fixtures exercise the production tables with simulated API data; they do not verify a deployed backend or school records.

## Department entry

Run `npx playwright test --config e2e/security/department-access.config.ts` against the loopback fixture.
The real Department screen receives synthetic tree responses for denied, temporarily unavailable, empty, and populated states at desktop, tablet, and phone widths.
Backend tenant administrator enforcement is validated separately.

## Protected admin permissions

`use-permission-draft.test.tsx` covers blocked edits and programmatic submits for protected role/user catalogues. `e2e/security/admin-permissions.spec.ts` uses the real shared form and synthetic API responses to check both dialogs, disabled controls, and zero writes at desktop/mobile sizes. Run `node --require ./src/test/patch-vite-windows-net-use.cjs node_modules/@playwright/test/cli.js test --config e2e/security/admin-permissions.config.ts`, then complete the final in-app browser smoke test. These fixtures do not prove deployed backend authorization.

## Visibility prerequisites and role shortcuts

Run the prerequisite logic and shared-editor tests with one worker, followed by the dedicated
desktop/mobile fixture and Role Management browser checks:

```sh
node --require ./src/test/patch-vite-windows-net-use.cjs node_modules/vitest/vitest.mjs run src/screens/security/role/visibility-prerequisites.test.ts src/screens/security/role/permission-visibility-prerequisite.test.tsx src/screens/security/role/permission-inline-editor.test.tsx src/screens/security/role/permission.test.tsx --pool=forks --maxWorkers=1
node --require ./src/test/patch-vite-windows-net-use.cjs node_modules/@playwright/test/cli.js test --config e2e/security/visibility-prerequisite.config.ts
node --require ./src/test/patch-vite-windows-net-use.cjs node_modules/@playwright/test/cli.js test --config e2e/security/role-management.config.ts
```

The tests cover inherited visibility, explicit user denial, module ancestors, alternate navigation
paths, provider-ineligible prerequisites, disabled controls, cancel without changes, and confirmed
visibility/action saves. Role shortcuts open the selected role's existing dialogs and retain
management permission guards. Complete the final smoke test in the Codex in-app browser.
The fixture contains synthetic records and does not validate deployed DDVS access.

## Academic navigation

`src/utils/academic-navigation-access.test.ts` covers every active Academic menu leaf, independent View and visibility grants, empty groups, first accessible landing, direct URLs, nested seating routes, legacy aliases, and unaffected non-Academic navigation.
Class Teacher Assignment, elective actions, syllabus question actions, Grade Entry, and Result Creation have focused allowed/denied action tests in their screen folders.

```sh
node --require ./src/test/patch-vite-windows-net-use.cjs node_modules/vitest/vitest.mjs run src/utils/academic-navigation-access.test.ts --pool=threads --maxWorkers=1 --no-file-parallelism
node node_modules/@playwright/test/cli.js test --config e2e/academic/academic-permission-navigation.config.ts
```

The browser fixture uses production navigation and the Academic route layout with synthetic permissions.
It verifies denied direct access, immediate revocation, loading, nested seating access, both themes, and contained layouts at 390/768/1440 widths.
Finish with the Codex in-app browser.
Synthetic grants validate frontend behavior, not deployed role configuration or backend endpoint dependencies.

## Shared permission feedback

Run `permission-denied.test.ts`, `api-problem-details.permission.test.ts`, `service.permission-feedback.test.ts`, `normalize-permission-response.test.ts`, `service.auth-session.test.ts`, and `customQueryAndMutation.test.ts` with Vitest. Keep the broader `api-problem-details.test.ts` results explicit, including unrelated domain-message failures.
Cover JSON/ABP/RFC/legacy errors, empty and HTML 403 bodies, report blobs, specific scope/business messages, missing endpoint metadata, unchanged status/code data, current/stale authentication ownership, and no request-derived labels.
Run `node node_modules/@playwright/test/cli.js test --config e2e/security/shared-permission-feedback.config.ts` for real shared API/parser/toast/Snackbar behavior with synthetic responses. The fixture exercises actual HR, Transport, Library, and Academic hooks through automatic, manual, and legacy handlers; it also verifies duplicate notices, explicit suppression, close behavior, and nonpermission errors.
Finish with Codex in-app browser checks at desktop and narrow widths. These checks prove shared feedback behavior, not deployed access grants or acceptance of every application workflow.

TL;DR: validate permission mappings, override persistence, review/discard, and the responsive matrix using current evidence.

## Student three-action permission contract

The current backend registry groups profile workflows under Student List (32 feature groups, 109 unchanged action leaves). Run `student-record-menu-permissions.test.ts`, `student-record-permissions.test.ts` and `student-permission-actions.test.ts` to verify menu-only rows, complete bundled action coverage, unchanged navigation guards, partial grants, explicit denials and unsupported Delete operations.
The action identifier remains `Add`; the displayed label is Add/Update.
The October 30 final in-app browser check uses the real permission form with a disposable synthetic catalogue. Role and user editors omit all five extra profile rows; Delete targets four existing actions, Add/Update targets six, and View revocation includes its dependent actions (16 total). Hidden features disable Allow while retaining role Revoke and user Deny/Follow role. A six-action Deny save survives close/reopen; keyboard navigation skips disabled Allow, and a six-action Follow role save survives another reopen without changing visibility. Review/discard and the existing draft flow remain intact. Light/dark checks at 390/768/1440 widths show no document-level horizontal overflow. Saves affect only the synthetic fixture, not school grants or deployed role configuration. Browser evidence is `.artifacts/student-record-menu-browser/final-user-desktop.png`.

The final local Security regression run passes 253 tests across 33 suites, with full `npm run ts` and the configured Security ESLint scope passing. It includes route composition inventory, runtime Public Inquiry Links guards, actual user-row guards, hidden-feature override persistence, and structural deployment-workflow assertions. The static inventory follows rendered layout composition and rejects unused guards and sibling bypasses. The main-only deployment workflow now calls the reusable Security Regression gate before building. Earlier four Security failures and the route-inventory failure are resolved; this is local verification, not a GitHub Actions or deployment run.

A later whole-checkout typecheck found seven unsupported Testing Library `exact` query options in three concurrently added Student contact tests. Removing those options preserves exact accessible-name matching for string names. The three suites pass 37 tests and their scoped lint passes; no production behavior changed in this follow-up.

```sh
node --require ./src/test/patch-vite-windows-net-use.cjs node_modules/vitest/vitest.mjs run src/screens/security/role src/utils/permissions.test.ts src/components/progress-bar/progress-bar.history.test.tsx src/components/three-dots-actions/index.test.tsx src/constants/student-record-menu-permissions.test.ts src/constants/student-record-permissions.test.ts src/constants/student-route-permissions.test.tsx src/screens/security/user/user-management-guards.test.tsx --pool=forks --maxWorkers=1 --no-file-parallelism
npm run ts
```

## Login and session redirect regression (2026-10-16)

The global loader previously ran private verification on public pages and signed out after every bootstrap failure. A red regression run reproduced that behavior (16 failed / five passed before the loader fix). Because Auth.js sign-out broadcasts across tabs, a public-page failure could also invalidate an open staff workspace. The original browser incident did not retain its failing HTTP response, so its exact transport status is not claimed.

The recovery suite covers anonymous/valid/invalid sessions on both public route families, context and permission failures, explicit retry, malformed responses, genuine 401/inactive-school invalidation, token/tenant transitions, A-to-B-to-A races, employee-response ownership, and cancellation on public navigation/unmount. Guard tests verify fail-closed retry UI, unchanged host/school/setup landing, and same-user tenant changes. Cache/service regressions preserve current-session invalidation while rejecting stale auth side effects; refresh and credential-request regressions preserve the existing policies.

For cold authenticated entry, `src/redux/auth/load-session.test.tsx` verifies that the first protected query reuses the initial tenant session received after loading.
Retained session props, unknown expiry and tokens within the refresh buffer must still trigger a lookup.
Changing tenant and role must invalidate the previous query and recheck the new employee and permissions.
Check the session request count separately from server latency because NextAuth can refresh its provider after a broadcast.
Run `src/app/school-session-provider.test.tsx` and `src/app/parent-registration-providers.test.tsx` alongside the session tests.
On direct HR entry verify one browser session lookup, parallel live access and year reads and no protected page request before permission verification.
Check a cross-tab account change while the first lookup is pending and confirm public registration still performs no private bootstrap.
Repeat with a sign-out after the response arrives but before the provider mounts.
Check both `/admission-registration` and `/admission-registration/` with a signed-in browser and expect zero session and school access requests.
Test blocked and absent BroadcastChannel separately, along with a delayed read, a page exit and an intervening public visit.
For production timings, record process readiness, document response, script transfer, browser session start and finish, any token refresh and the first school request separately.
Compare empty and primed HTTP caches on the same connection profile and verify a protected non-HR route.

Use `src/redux/auth/authSlice.test.ts` and `load-session-recovery.test.tsx` to verify one session request and no early access.
Confirm that missing or malformed school permissions and mismatched schools block initialization.
A verified empty list grants no access.
Host sign-in uses only the verified tenant-management capabilities.
Time the account request and the first usable controls after sign-in and on a fresh protected page load.
The first protected directory read must still wait for verification.

Run these focused files with one worker on memory-constrained Windows workstations:

```sh
node --require ./src/test/patch-vite-windows-net-use.cjs node_modules/vitest/vitest.mjs run src/redux/auth src/redux/session-cache.test.ts src/redux/service.auth-session.test.ts src/components/auth-route-layout/index.test.tsx src/components/normal-route-layout/index.test.tsx src/redux/host-tenants/session-context.test.ts src/redux/host-tenants/workspace-landing.test.ts src/auth-token.test.ts src/auth-request.test.ts src/utils/permissions.test.ts --pool=threads --maxWorkers=1 --no-file-parallelism
```

The authenticated localhost browser check verified an existing-session login landing, public inquiry alongside the staff tab, staff-page reload, explicit logout, fresh DDVS sign-in, and return to the protected Public inquiry links table. No applicant, permission, or school-setting mutation was submitted. Failure injection is covered by component/request fixtures rather than live API disruption. Staging/production acceptance and a full-repository build are separate gates.

Final focused validation passed 147 tests across 20 files: 30 loader/recovery cases, 20 cache/service/token-refresh cases, and 97 route/slice/credential/permission and existing Academic/HR transport cases. Strict ESLint passed all 22 changed source/test files with repository ignores disabled; the final recovery-test additions passed a separate one-file refresh. Focused TypeScript passed 14 session source/test files with the project theme and Vitest matcher setup included. This does not certify unrelated repository files. Security/Student documentation and scoped whitespace checks passed. Browser screenshots, the scoped typecheck runner and regression log are in `.artifacts/session-redirect-20261016*`.

## Role deletion

`role-delete-dialog.test.tsx` drives the production dialog and RTK Query mutation with HTTP fixtures.
It verifies an actionable 409 reason, retained role/dialog, retry success, pending-request locks and cancel after failure.
The shared query wrapper owns the error toast; the dialog preserves the error inline and emits success before closing so immediate unmounting cannot suppress feedback.

```sh
npx vitest run src/screens/security/role/role-delete-dialog.test.tsx src/redux/customQueryAndMutation.test.ts
```

For browser validation, use the production dialog/client with synthetic authentication and real ABP endpoints backed by a disposable local database.
Check assigned-role rejection, archived-employee rejection, unused-role deletion, retry/cancel and keyboard focus in both themes and narrow viewports.
Do not delete deployed school roles to test this flow.

## Permission editor checks

`permission-bulk-state.test.ts` verifies complete module/submodule traversal, duplicate mappings, role/user provider eligibility, missing catalogues, exact Statutory Schemes revocation boundaries, and preservation of unrelated and visibility grants.
Run its focused suite with the existing grouping tests:

```sh
node --require ./src/test/patch-vite-windows-net-use.cjs node_modules/vitest/vitest.mjs run src/screens/security/role/permission-bulk-state.test.ts src/screens/security/role/account-settings-permissions.test.ts --pool=threads --maxWorkers=1 --no-file-parallelism
```

`e2e/security/permission-bulk.spec.ts` renders the production permission form and API client with a loopback-only synthetic catalogue.
It checks Grant all, Revoke all and user Follow role at all-module, module, submodule, nested-group and feature scopes, including filtered/collapsed descendants, exact eligible payloads and save/reopen persistence.
It also checks keyboard activation, accessible permission descriptions and hover tooltips without visible status lines, WCAG AA accessibility in both themes, control sizes and contained scrolling at 390/768/1440 widths.
The fixture disables hot reload so unrelated workspace edits cannot interrupt a permission workflow.

```sh
npx playwright test --config e2e/security/permission-bulk.config.ts
```

Finish with the Codex in-app browser when available; synthetic API saves do not establish deployed account access.

`institute-setup-permissions.test.ts` covers Shift Management and Academic Setup action discovery for both Role and User providers, independent visibility flags, bulk action names, and missing catalogues.
`e2e/security/institute-setup-permissions.spec.ts` uses the production permission form/client with a synthetic network catalogue. It checks all four existing actions, exact changed-only Edit saves, reload persistence, keyboard selection, accessibility, both themes and 390/768/1440 widths. Backend `PermissionConsistencyApi_Tests` separately verifies the real ABP catalogue and role/user override round trips. Finish with a read-only local Admin DDVS check in the Codex in-app browser; synthetic writes do not prove deployed acceptance.

```sh
npx playwright test --config e2e/security/institute-setup-permissions.config.ts
```

Run from the frontend repository:

```sh
npx vitest run src/screens/security/role src/utils/permissions.test.ts src/components/progress-bar/progress-bar.history.test.tsx src/components/three-dots-actions/index.test.tsx
npm run ts
node scripts/docs/validate-docs.mjs --module security
npm run build
git diff --check
```

Run ESLint on touched TypeScript files.
Run these checks locally before merging feature work.
The [Security Regression workflow](../../.github/workflows/security-regression.yml) also runs on pull requests targeting `main`. Its two checks are `source-security` and `frontend-security`. Deployment stays separate.

To reproduce a frontend test group, run its `node scripts/qa/security-suite.mjs` command from the repository root. Supply explicit files or directories and use `--option=value` for options with values. The [runner](../../scripts/qa/security-suite.mjs) expects every selected `.test.ts` and `.test.tsx` file to report at least one case. Missing files, duplicate results, skipped cases and failures stop the group. The runner removes its temporary JSON report after validation. Run `node --test scripts/qa/security-suite.test.mjs` to check these rules.

The source job scans proposed commits and the merge result with a checksum-pinned Gitleaks release. It redacts findings and ignores inline allow comments. A later deletion cannot remove a secret from earlier commits. Rotate any exposed credential through the incident process before cleaning the branch history. Keep values out of tickets and logs.

The frontend job runs `npm audit --package-lock-only --ignore-scripts --audit-level=high` for both application and development dependencies. A failed audit request or high or critical advisory stops the job. A clean install with scripts disabled precedes TypeScript, session isolation, payroll approval, role, access, lint and documentation checks. Run `pnpm audit` separately when maintaining the alternate lockfile.

After publication, a repository administrator must require both checks for `main`. Verify on an approved disposable pull request by adding a failing assertion to a covered test and confirming that merge is unavailable. Correct it and verify the fresh commit passes. Record only check URLs, commit IDs and outcomes. Never put a real credential in a fixture.
The September 17 staging reference uses compact grouped controls, not individual backend action tiles.
Tests preserve the staging Student bundles and Accounts Settings exceptions while verifying the unchanged server permission IDs.

## Required behavior coverage

| Surface | Evidence required |
| --- | --- |
| Catalogue | Preserve the full response and provider eligibility; submit only changes from mapped controls |
| Matrix | Existing grouped mappings; sibling alignment and consistent indentation for nested groups and features; cards below 1200px, including 900px, and table at 1200px; Feature stays pinned left during table horizontal scrolling; opaque sticky row backgrounds and headers above scrolling content; repeat navigation stays selected; search/collapse never edits grants; inline focus returns to the opener |
| Bulk actions | Separate table Bulk actions column pinned right with direct controls visible during horizontal scrolling; card controls beneath the feature name; 44px selectors and bulk buttons below 1200px and 32px at or above it; compact segmented styling with regular-weight labels and the same 0.12 primary/error/info tints as inline Allow, Revoke/Deny and user Role choices; disabled bulk actions remain neutral; all scopes include hidden/collapsed descendants; deduplicate and exclude ineligible names; preserve neighboring/unmapped grants and separate visibility |
| Visibility | Separate dialog, constants-only modules and nested flags, no API-only rows, missing catalogue entries disabled, no action mutations |
| Direct and inherited grants | Role revoke removes direct grants; user Revoke all persists Deny over role grants; Follow role removes user overrides; role and user saves round-trip through verification |
| Statutory Schemes | View/Edit/Delete controls, five-action Edit group including ConfigureCalculation when present, unavailable Delete disabled, provider restrictions, hidden exact-namespace actions revoked or reset with Follow role, neighboring grants preserved |
| Save | Changed entries only, unchanged grants preserved, pre-save drift check, post-save verification |
| Drafts | Review every changed entry, discard without writes, refetch errors, provider changes, duplicate submission, close during save |
| Browser | Keyboard operation, focus return, dirty Cancel/Escape/history, failed reads/writes, bounded scrolling and 44px actions |

The unchanged API has no compare-and-swap token.
Pre-save drift checks and verified writes do not guarantee conflict-free simultaneous administrator updates.

## Local browser runner

```sh
node --use-system-ca node_modules/@playwright/test/cli.js test --config e2e/security/permission-consistency.config.ts
```

To verify only the authenticated direct academic assignment workflow on desktop and mobile Chromium:

```sh
node --use-system-ca node_modules/@playwright/test/cli.js test --config e2e/security/permission-consistency.config.ts --project chromium --project mobile-chrome --grep "saves and reads back a direct academic assignment"
```

The scenario creates a unique synthetic directory user, saves a direct assignment through the browser, and verifies the saved board and revision through the manual assignment API.

The runner requires `SECURITY_LOCAL_WRITES=1` and explicit loopback-only `SECURITY_BROWSER_URL` and `SECURITY_API_URL`.
Supply the synthetic administrator password through `SECURITY_ADMIN_PASSWORD`.
Use an isolated, freshly seeded FullDemo database and local mail sink.
Trust the ASP.NET development certificate in the system trust store.
Never point the runner at DDVS staging or a production database.

Each browser project covers Chromium, Firefox, WebKit, mobile Chrome emulation, or mobile Safari emulation.
Round trips and retained-dialog smoke cover 390x844, 768x1024, and 1440x900.
Failure/loading/history coverage is an additional case per browser project.
The grant round trips create isolated synthetic roles and users and check inherited permissions from the seeded HR Manager role.
The Statutory Schemes test verifies all six catalogue permissions, including ConfigureCalculation in the Edit group.
It verifies that Revoke all persists explicit user denials, keeps role provenance, and preserves unrelated grants.
Follow role clears overrides and restores the initial effective catalogue.
The read-only dialog checks use existing synthetic records and assert zero writes.
Pointer and keyboard dismissal return focus to the same Role or User row action by record ID.
The directory search receives focus when its row is unavailable or a new search is pending.
Browser setup does not fabricate compensation approvals, alter payroll, or activate ESI.

## Evidence for the approved matrix

### Visibility bulk controls

`src/screens/security/role/visibility-bulk-state.test.ts` covers mapped module/descendant targeting, deduplication, absent catalogue entries, provider eligibility, and exclusion of API-only flags and action permissions.
`e2e/security/visibility-bulk.spec.ts` uses the real shared form and synthetic API fixture to check selected-module and all-module controls for roles and users, search-independent updates, exact changed-only save/reopen, draft restoration, keyboard activation, both themes, responsive containment, and WCAG AA checks.

```sh
node --require ./src/test/patch-vite-windows-net-use.cjs node_modules/vitest/vitest.mjs run src/screens/security/role/visibility-bulk-state.test.ts src/screens/security/role/permission-bulk-state.test.ts --pool=threads --maxWorkers=1 --no-file-parallelism
node node_modules/@playwright/test/cli.js test --config e2e/security/permission-bulk.config.ts
```

The shared bulk-action browser configuration includes the visibility cases at desktop and phone widths, with readability cases also at tablet width. Finish with a Codex in-app browser check against the fixture; synthetic evidence does not validate DDVS role configuration or live backend authorization.

### Matrix validation

The user approved the matrix on October 9. It replaces the September 17 presentation while preserving grouped mappings.
Legacy switch-component tests still validate their helpers but do not prove the new workspace renders correctly.
Run the current matrix entrypoint, form integration, shared table, and inheritance browser suites.
Record current results and unrelated baseline failures in ignored `.artifacts`.
Use the authenticated Codex in-app browser for final visible confirmation after automated checks.

## Permission inheritance regression

`src/screens/security/role/permission-user-result.test.tsx` checks that explicit user Allow/Deny results take precedence in the visible badge while preserving the role default caption, including visibility and partial grouped access.
The inheritance-values browser case checks these separate results in both themes and at desktop, tablet, and phone widths.

`src/screens/security/role/permission-inheritance.test.tsx` drives the real form, RTK Query client, and save verification with network fixtures.
Its eight cases cover editable role defaults, Deny persistence, Allow removal through Follow role, separate visibility, role/provider restrictions, multiple-role union, refreshed defaults, and dependency review/discard without writes.
The loopback-only browser fixture renders the production form and client with synthetic HOD/users and in-memory API responses.
It does not use school credentials or change school data.

```sh
npx playwright test --config e2e/security/permission-inheritance.config.ts
```

The browser suite covers default states, direct single-click changes, repeat-choice no-ops, repeat navigation, Allow/Deny persistence through role edits, Follow role, verified save/reopen, keyboard operation, compact 32px controls at widths of 1200px and above and 44px controls below 1200px, WCAG AA checks, and independent visibility at desktop, tablet, and mobile sizes.
It also checks wheel scrolling in navigation and permission lists for Role/User Module Permission and Set Module Visibility, with the footer remaining reachable and no permission writes.
The draft tests distinguish Deny from Follow role during save verification, preserve dirty drafts, reject override/provider drift, and submit only changed entries.
Use the same fixture in the Codex in-app browser for final visible checks when school credentials are unavailable.
Synthetic evidence does not prove the role membership or grants of a deployed Akshay Patel account.
The backend's safe seeding, exact API authorization, atomic batch validation, and tenant boundaries remain mandatory.

## Academic Permission

Run the tests in `src/screens/security/user/academic-permission*.test.tsx` for direct scope reads, year boundaries, assignment provenance, scoped-hierarchy wildcard protection, unsaved drafts, and access and conflict states.
Use two authorized local sessions on synthetic users to verify that the server rejects a stale revision and keeps the newer assignment.
Verify that a reporting change revokes inherited access after an unrelated edit to the manager's direct assignments.

## Sign-in and renewal rollout

Before deploying either school or host sign-in, configure these values in the server's runtime settings. Use separate credentials for each environment. Local development reads the ignored `.env.local` file.

- Set `OPENIDDICT_CLIENT_SECRET` to the confidential Next.js client's secret. Coordinate rotation with the OpenIddict administrator and verify the registered client, including existing installations.
- Set a fresh `AUTH_SECRET` for Auth.js across all instances in that environment. Schedule reauthentication when replacing it. Revoke previously issued renewal grants through the identity administrator.
- Remove the former public client secret setting and any TLS verification override. Trust the issuing certificate authority on the server. Keep private settings out of the tracked runtime file, build logs and release archives.

Next.js [documents public variable inlining](https://nextjs.org/docs/app/guides/environment-variables). Node.js [documents the effect of disabling certificate verification](https://nodejs.org/api/cli.html#node_tls_reject_unauthorizedvalue).

Run `npx vitest run src/auth-sign-in.test.ts src/auth-token.test.ts`. On staging, use synthetic host and school accounts to check sign-in, renewal, logout and revoked grants. Confirm the session response contains no refresh or identity token. Retain status codes and test labels only. Hold rollout if a required setting is missing or a certificate fails verification. Restore the previous compatible server configuration from the secret store if needed. Never restore tracked credentials.

## Verify an enrolled account

Use a synthetic account with an authenticator already enrolled and a separate unused recovery code. Keep credentials and codes out of test reports. Run the login component tests with `npx vitest run src/screens/login/components/login-credentials.test.tsx src/screens/login/hooks/use-login-form.test.tsx src/auth-sign-in.test.ts`.

1. Submit the correct password. The verification prompt should appear before the workspace opens. Check both a selected school and a host login with an empty school code.
2. Submit an invalid code. Confirm the field clears and the account remains signed out. Choose **Back to sign in** and verify the password is empty.
3. Sign in with a current authenticator code. Sign out and repeat with a recovery code. Sign out again and verify the same recovery code is rejected.
4. Check that logs, browser storage and URLs contain no verification codes or challenge tokens. Record outcomes only.

## Set up an authenticator

In the account menu, choose **Two-step verification**. Confirm the current password, enter the private key in a time-based authenticator app and submit the six-digit code within ten minutes. Save all ten single-use codes in a private password manager before closing. Changing accounts or starting setup again invalidates the previous setup flow. Keep the app and recovery codes separate.

If verification is already on, the dialog keeps the existing key private. Use an account with a confirmed email address. Choose **Replace authenticator**. Enter the password and a separate unused recovery code. Check that cancellation consumes that code and leaves the original app active. Repeat with another unused code and verify the new app. Save the new codes and sign in again. Confirm that the old session and previous codes fail. Check the test mailbox for the change alert. A recovery login and replacement each need their own code. Escalate suspected theft or exhaustion of codes to the incident lead. Confirm the assisted recovery process and test enforcement with the approved pilot cohort before rollout.

Run `npx vitest run src/layouts/components/authenticator-dialog.test.tsx src/layouts/components/account-menu.test.tsx`. Verify that changing accounts during setup discards the old response. Never capture setup keys, tickets or codes in screenshots or traces.


## Required setup

When account context returns `MFA_ENROLLMENT_REQUIRED`, keep the workspace hidden. Offer the authenticator dialog with a sign-out option. Confirm that switching schools clears the prompt and that closing setup signs the restricted account out. After saving the recovery codes, sign in again with the authenticator. A current API response requiring setup must trigger a fresh account context check even if the account was already signed in.

Run `npx vitest run src/components/auth-route-layout/index.test.tsx src/redux/service.auth-session.test.ts src/layouts/components/authenticator-dialog.test.tsx`. The backend owns the privileged-account policy and the validity period for verification.
