---
module: institute-setup
domain: testing
content_type: Troubleshooting
status: canonical
updated_on: 2026-12-13
owner: frontend-team
audience: humans-and-agents
---

# Validate School Identity

## Calendar dates after institute updates

Run `npx vitest run src/redux/academicAPI/AcademicCalendarApi/institute-date-cache.test.ts src/redux/academicAPI/AcademicCalendarApi/calendar-day-cache.test.ts src/utils/academic-calendar-selection.test.ts`, then `npm run ts`.

In the in-app browser, use an isolated academic year and board. Open Calendar Management to create the medium's calendar with a May end date, return to Institute Setup and extend the board through June, then save a summer vacation spanning May and June. Verify the saved range survives reload and that a later board-date shrink excluding the vacation is rejected without removing it.

## Academic Setup year context

Run `use-academic-setup-year-context.test.tsx` and `use-academic-setup-workspace.test.tsx` under `src/components/academic-setup`.
They cover the shell year, explicit initial year, manual selection, unavailable-year fallback, late context hydration and selected-year query/cache behavior.
In browser verification, begin with a newer shell year and an older year first in the API list; Academic Setup must open the shell year, while explicitly provided years and manual changes retain their requested year.
Run `academic-setup-route.test.tsx` for exact View and permission initialization.
In the Codex browser, check that a direct link without View starts no year or hierarchy requests, an ordinary viewer can browse both, and the authorized first-login Academic structure dialog can still open.

## Academic field formatting

Run the focused settings, preview, and API tests with `node --require ./src/test/patch-vite-windows-net-use.cjs ./node_modules/vitest/vitest.mjs run src/components/academic-setup/academic-field-formatting-popover.test.tsx src/components/academic-setup/academic-field-formatting-model.test.ts src/redux/InstituteSetup/academic-field-formatting-api.test.ts --pool=threads --maxWorkers=1`.
Check all-Default initialization, fresh settings on reopen, preview-only create formatting, exact edit-name preservation, failed-save drafts, dirty-close confirmation, and permission hiding.

Batch regressions: run `src/components/academic-setup/academic-formatting-batch.test.tsx`, `src/components/institute-field-formatting/institute-formatting-batch.test.tsx`, and `src/components/custom-select/select-all.test.tsx` with the same Vitest command. Cover checkbox and bulk selection, mixed/empty selections, unchanged unselected rules, official board exclusion, one-request saves and retained drafts after failure. Both formatting Playwright suites include batch checks across desktop, tablet and phone; finish with a Codex in-app browser smoke test.
Uppercase coverage checks ASCII and authoritative Unicode previews, saved mode 4, and preservation of existing names across desktop, tablet, and phone widths.
The synthetic production-screen fixture under `e2e/fixtures/academic-field-formatting/` supports responsive and theme checks without accessing school data.
Run its focused Playwright configuration, then perform the final smoke in the Codex in-app browser.
The [backend testing guide](../../../Shikshamitra-BE/docs/modules/institute-setup/testing.md#academic-field-formatting) owns tenant, permission, and authoritative create-time tests.

## Performance regressions

Run the focused Vitest suites under `RoomCreateManagement`, `basic-information`, `school-identity/hooks`, `reports/hooks`, `redux/InstituteSetup`, and `use-academic-setup-workspace.test.tsx`.
They exercise real RTK Query cache behavior, page/search/filter arguments, independent Undo operations, multipart and Blob transport, failed-save drafts, selected-year hierarchy and pending-only report polling.
Run `npm run ts` and zero-warning ESLint over changed source files.
The ignored `.artifacts/institute-setup-performance/browser` fixture uses production screens and generated data, including 1,201 rooms; its smoke checks establish local frontend behavior only.
Finish interactive verification in the Codex in-app browser and keep screenshots and logs out of commits.

## Reports

Run `node e2e/institute-reports/revoke-download.mjs` with a fresh synthetic reports fixture on port 4331. Check that cancelling leaves the completed file available. Confirming once should change the row to Revoked, remove the download action after reload and block the old link. Already downloaded copies remain accessible. Use `?access=view` to check the action stays hidden for viewers. The fixture tests the interface. Verify actual school, owner and permission checks with the backend incident drill.

Run `report-source-permissions.test.ts` for exact source View, Reports View, separate AccessSignature, revoked catalogue filtering and fail-closed metadata. Browser coverage includes document category/count flows, identity configuration/counts, three responsive widths and denied-source/signature choices. Fixture modes `?access=no-documents`, `?access=no-identity` and `?access=no-signatures` test frontend enforcement even when the fixture serves all dataset definitions. Actual tenant/scope/revocation enforcement is covered by backend API tests.

The browser suite also checks that an AI shift request displays an extra Total hours column, with same-day and overnight example values, before explicit approval. Pass an alternate fixture base URL as the final argument to `node e2e/institute-reports/check.mjs` when the default port is in use.

Run `node e2e/institute-reports/session-guard-check.mjs` against the same fixture to check single-file downloads and saved-report regeneration after a school switch, source grant revocation, or leaving Reports.
The fixture holds responses until each transition and also verifies authorized actions while the original session remains active.

Run `npm run ts`, focused ESLint on `src/screens/setting/reports`, `src/redux/InstituteSetup/instituteReportsApi.ts` and the route, and focused Vitest for `institute-report-permissions.test.ts` plus `report-filters.test.ts`. Backend contracts and file-format tests are owned by the [backend testing guide](../../../Shikshamitra-BE/docs/modules/institute-setup/testing.md#reports).

The browser fixture is `node node_modules/vite/bin/vite.js --config e2e/fixtures/institute-reports/vite.config.mjs`. It serves the production screen at `http://127.0.0.1:4331` with explicitly synthetic APIs; it never contacts a school database or AI provider. `?access=view` and `?access=none` exercise frontend permissions. Run `node e2e/institute-reports/check.mjs` for automated UI coverage, then perform the final smoke in the Codex in-app browser. Check 390/768/1440 widths, both themes, keyboard access, manual/AI flows, preview failures, table utilities and downloads. Regression cases include Institute Setup provider-error copy with retained prompt, the exact single-division prompt preview, and no division prefilter on manual class summaries. Browser fixture downloads are synthetic; backend tests verify actual PDF/Excel/CSV bytes.

## School Documents

| Check | Command |
| --- | --- |
| Validation, multipart mapping, real RTK editor failures/concurrency, menu/permissions | `node --require ./src/test/patch-vite-windows-net-use.cjs ./node_modules/vitest/vitest.mjs run src/screens/setting/school-documents src/screens/security/role/school-documents-permissions.test.ts --pool=threads --maxWorkers=1` |
| Typecheck | `npm run ts` |
| Focused lint | `npx eslint src/screens/setting/school-documents src/redux/InstituteSetup/schoolDocumentsApi.ts --max-warnings 0` |
| Browser fixture | `node node_modules/vite/bin/vite.js --config e2e/fixtures/school-documents/vite.config.mjs` |
| Real API browser workflows | `node e2e/school-documents/check.mjs` |
| Access loss with an open preview | `node e2e/school-documents/access-loss-check.mjs` |
| Download ownership with a delayed file response | `node e2e/school-documents/download-session-check.mjs` |

Start the isolated backend bridge from the [backend testing guide](../../../Shikshamitra-BE/docs/modules/institute-setup/testing.md#school-documents) first. The frontend fixture listens at `http://127.0.0.1:4324` and uses the production screen, components and RTK Query with the real ABP API and disposable in-memory SQLite. Authentication and outer workspace are explicitly synthetic. `?access=view` and `?access=none` exercise frontend access states; backend permission enforcement is proven by API tests. No school data is modified.

The access-loss check intercepts detail and file responses in the same frontend fixture and can run without the backend bridge.
It verifies that a forbidden or missing detail refresh closes the open file preview and conceals cached details until a fresh successful read.
The download check also runs without the backend bridge.
It verifies allowed and denied downloads, plus cancellation after the dialog closes, the active account or school changes, or the View grant is lost.

Final in-app browser acceptance must follow automated checks and cover create/edit/reload, grouped image/PDF preview and download, failure/retry, dirty-close confirmation, read-only access, deletion, keyboard focus, both themes and 390/768/1440 widths. Keep screenshots and logs under ignored `.artifacts/school-documents/`.

TL;DR: run focused form/permission tests and typecheck before browser acceptance. [Backend testing](../../../Shikshamitra-BE/docs/modules/institute-setup/testing.md) covers inheritance, storage, documents and authorization.

| Check | Command |
| --- | --- |
| Form/editor/permission boundaries | `npx vitest run src/screens/setting/school-identity/identity-form.test.ts src/screens/setting/school-identity/hooks/use-identity-editor.test.tsx src/screens/security/role/school-identity-permissions.test.ts` |
| Types | `npm run ts` |
| New feature lint | `npx eslint src/screens/setting/school-identity src/redux/InstituteSetup/schoolIdentityApi.ts --max-warnings 0` |
| Documentation | `node scripts/docs/validate-docs.mjs --module institute-setup` |
| Synthetic production-screen fixture | `node node_modules/vite/bin/vite.js --config e2e/fixtures/school-identity/vite.config.mjs` |
| Automated fixture workflows and responsive states | `node e2e/school-identity/check.mjs` |
| Organization image save, isolation, history, reset, selectors and responsive states | `node e2e/school-identity/organization-check.mjs` |
| User/role permission catalogue and disabled Delete | `npx playwright test --config e2e/security/school-identity-permissions.config.ts` |

Final browser acceptance must use the Codex in-app browser after automated checks. Cover defaults and partial overrides, parent selection, loading/error/retry, upload rejection, keyboard file selection, preview/download, unsaved cancellation, signature restrictions, copy confirmation, reset, and history. Check a narrow screen, both supported themes and focus visibility. Clearly label any test fixture and distinguish it from live API acceptance.

The permission fixture uses the production permission form and RTK Query client with synthetic catalogue responses. Its user and role cases verify disabled Delete choices, enabled View/Add, no initial write, keyboard configuration changes, exact changed-only saves and persistence after reload in light/dark at desktop, tablet and phone widths. It does not authenticate to a deployed school or prove deployed backend acceptance; the [backend tests](../../../Shikshamitra-BE/docs/modules/institute-setup/testing.md#school-identity-checks) validate the real catalogue and rejection contract.

Store screenshots, generated PDFs and fixture state under ignored `.artifacts/`; never commit credentials, authentication state, or test outputs. Deployment and database migration are separate release actions, not evidence that browser acceptance has occurred.

The fixture imports the production screen and shared components, with synthetic permissions and mock API responses. It does not authenticate or write to a school. Copy the synthetic `school-identity-preview.pdf` produced by the backend PostgreSQL test into `.artifacts/school-identity/preview.pdf` before testing PDF preview/download. The fixture serves those real generated bytes; draft content and authorization require the backend tests. Missing PDF fixtures produce a visible preview error rather than a fake document.
Run the fixture on port 4519 for `node e2e/school-identity/setup-branding-check.mjs`.
The concurrency scenario commits an independent logo change before the first save and verifies that the original draft cannot take the refreshed version.

## Academic Setup regressions

Reordering uses the production `YearSetup` screen and real RTK Query against the disposable ABP/SQLite bridge.
Start the bridge described in the [backend testing guide](../../../Shikshamitra-BE/docs/modules/institute-setup/testing.md), then run `node node_modules/vite/bin/vite.js --config e2e/fixtures/academic-reorder/vite.config.mjs` on port 4325.
Run `node e2e/fixtures/academic-reorder/check.mjs` against a fresh bridge for saved stage/class/division order, reload/default-list and medium-wide class-list agreement, append behavior, cancellation, failure/retry, keyboard reordering, phone dark layout and frontend view-only access.
The fixture labels synthetic sign-in; it does not contact a school database.
Backend tests own actual permission, tenant and UserScope enforcement.
Run focused Vitest on `academic-order-dialog.test.tsx`, `academic-order-action.test.tsx`, `academic-order-stale.test.tsx`, `src/redux/class/class-order.test.ts` and `src/redux/class/class-order-options.test.ts`, full TypeScript and changed-file ESLint.
Finish with a Codex in-app browser smoke on the same fixture; evidence belongs in ignored `.artifacts/class-division-reorder/`.

| Check | Command |
| --- | --- |
| Stage-scoped duplicate names, legacy/new API errors, onboarding contracts | `node --require ./src/test/patch-vite-windows-net-use.cjs ./node_modules/vitest/vitest.mjs run src/components/academic-setup/standard-form-model.test.ts src/components/academic-setup/onboarding-standard-form.test.tsx src/components/academic-setup/onboarding-division-model.test.ts src/utils/academic-setup-error.test.ts --pool=threads` |
| Fixture with production forms and real backend endpoints | `node node_modules/vite/bin/vite.js --config e2e/fixtures/academic-setup/vite.config.mjs` |
| Automated form/API, retry, room preservation and responsive checks | `node e2e/fixtures/academic-setup/check.mjs` |
| Division validation and current/legacy conflict parsing | `node --require ./src/test/patch-vite-windows-net-use.cjs ./node_modules/vitest/vitest.mjs run src/components/academic-setup/onboarding-division-model.test.ts src/utils/duplicate-division-error.test.ts src/utils/academic-setup-error.test.ts --pool=threads` |

Start the Academic Setup bridge described in the [backend testing guide](../../../Shikshamitra-BE/docs/modules/institute-setup/testing.md) first. The fixture listens at `http://127.0.0.1:4322`, uses production `ClassForm`, `DivisionForm`, shared dialogs, toast parsing and RTK Query, and labels its authentication and outer workspace as synthetic. It writes only to disposable local SQLite. A fresh bridge provides Class 1 and Class 3; restart it before rerunning the complete script.

The final Codex in-app browser smoke verifies inline duplicates, successful corrected submission, division editing and reopening, room availability, initial strength derived from room capacity, and room-free initial setup. Division capacity regression checks cover editing an assigned division, warnings above seating capacity, and refreshing room list and edit details while preserving the room assignment and physical seating. Browser fixtures use the disposable ABP backend for room lookups and division writes. Evidence is ignored under `.artifacts/academic-setup/`. These checks cover the local fixture. The broader existing `api-problem-details.test.ts` has an unrelated admission-form approval message failure.

Division regression coverage also checks that known duplicates send no POST, that a name created after opening the form returns a specific HTTP 409 and an editable draft, and that corrected submission survives reload. Screenshots include the division duplicate error at 390, 768 and 1440 pixels in light and dark themes.

## Shift tenant isolation

Run `standard-management-form.test.tsx` under `src/components/academic-setup` to verify that editing a class shows its existing shift when the first catalogue page does not include it.
Check that the class keeps its saved shift ID on an unchanged submission, that a matching catalogue entry replaces the saved option when available, and that unrelated shift metadata stays out of the list.

| Check | Command |
| --- | --- |
| Identity transition and cached bearer token | `node --require ./src/test/patch-vite-windows-net-use.cjs ./node_modules/vitest/vitest.mjs run src/redux/auth/load-session.test.tsx src/redux/session-cache.test.ts --pool=threads` |
| Production grid and standard form | `node node_modules/vite/bin/vite.js --config e2e/fixtures/shift-isolation/vite.config.mjs` |
| Automated isolation, forged foreign CRUD/reference and own edit | `node e2e/fixtures/shift-isolation/check.mjs` |
| Delete failure, dialog recovery, and successful retry | `node e2e/fixtures/shift-isolation/check-delete-feedback.mjs` |

The delete-feedback check uses the production grid and mutation client with controlled HTTP responses.
It verifies actionable feedback for class assignments, a separate request failure, keyboard dismissal, no duplicate error toast, and a successful retry.

Start the backend bridge using the command in the [backend testing guide](../../../Shikshamitra-BE/docs/modules/institute-setup/testing.md) before the Vite fixture. The fixture at `http://127.0.0.1:4321` uses the production grid, ClassForm, LoadSession, session cache and RTK Query. Shift and standard requests go to the real ABP HTTP pipeline in the bridge; authentication, permissions and school context are synthetic. It never writes to QA/Staging.

The automated run expects a freshly started bridge: DDVS has four shifts, Swaminarayan is empty, and a host-only legacy shift exists. It creates and edits one synthetic Swaminarayan shift. Restart the bridge before rerunning the complete script. Save evidence to ignored `.artifacts/shift-isolation/`. Final Codex in-app browser acceptance verifies both grids, the dropdown and an owned edit after automated checks. Stop the two test servers when finished.

The existing shift form emits React warnings about nested block elements inside a paragraph. This is an unrelated baseline markup issue; the isolation checks distinguish these warnings from uncaught runtime exceptions.

## Room form

For Rooms deletion, verify Undo restores the row without sending DELETE.
After Undo expires, the room remains pending until the server responds.
A dependency error restores the row without success feedback, and only a confirmed deletion in the current session produces a success notice.

Capacity regressions in `room-capacity.test.tsx` and `room-capacity-race.test.tsx` use the real forms, Redux and RTK Query with controlled HTTP responses. They cover immediate full-floor feedback, blocked native submission, permission-aware building editing, save/cancel/failure recovery, retained room details, same-floor room edits, unchanged full limits, refresh retry and server conflicts. Start the synthetic browser fixture with `node --require ./src/test/patch-vite-windows-net-use.cjs node_modules/vite/bin/vite.js --config e2e/fixtures/room-capacity/vite.config.mts`; it uses synthetic HTTP data and never writes school records. Run the focused Playwright spec in `e2e/institute-setup/room-capacity.spec.ts`, then finish with the Codex in-app browser. Keep evidence in ignored `.artifacts/room-capacity/`. This does not establish deployed backend acceptance.

Run `node --require ./src/test/patch-vite-windows-net-use.cjs ./node_modules/vitest/vitest.mjs run src/screens/setting/RoomManagement/BuildingManagement --pool=threads` for building-floor validation, exact-capacity and unused-capacity reductions, rejected-save draft retention, successful retry, supported error envelopes and recovery after refreshing room counts.
Final Codex browser acceptance should cover invalid reductions without a write, a capacity conflict after opening the form, failed and successful usage refresh, retained values, corrected submission and interaction locking during a pending save.
Use controlled sample responses or disposable data and keep browser evidence in ignored `.artifacts/`; these UI checks do not establish staging deployment.

Run `node node_modules/vitest/vitest.mjs run src/screens/setting/RoomManagement/RoomCreateManagement` for layout validation, legacy partial grids, dynamic column fields, per-column stepper limits, separate preview dialogs, zoom, Escape, draft/focus restoration, reusable feature creation, failed-save preservation and successful retry. The tests use real components and RTK Query with controlled network responses.

Focused room-layout regressions live in these suites under `src/screens/setting/RoomManagement/RoomCreateManagement/`:

| Test path | Coverage |
| --- | --- |
| `src/screens/setting/RoomManagement/RoomCreateManagement/services/room-layout.test.ts` | Zero values, explicit empty layouts, retained rows, derived totals and invalid numeric inputs |
| `src/screens/setting/RoomManagement/RoomCreateManagement/components/room-zero-layout.test.tsx` | Zero-column saves, zero-student previews, positive restoration and reopening a saved zero-value room |
| `src/screens/setting/RoomManagement/RoomCreateManagement/components/room-form-preview-focus.test.tsx` | First-error focus once per invalid attempt, usable preview after validation and focus on resubmission |

Final Codex browser acceptance should save and reopen zero values through Add Room and Update Room, check the no-seating preview, restore positive seating, and open the preview after an invalid submission before retrying.
Use disposable or controlled sample data and keep evidence in ignored `.artifacts/`; the [backend layout checks](../../../Shikshamitra-BE/docs/modules/institute-setup/testing.md#room-layout-and-features) own HTTP and persistence acceptance.

The final Codex browser smoke used the production form with labelled sample data and a temporary sample API because the local authenticated API was unavailable. It verified column fields, calculated capacity, visual benches/seats, feature selection/reuse, submission, scrolling, light/dark themes and phone/tablet/desktop widths. This is UI evidence only; the [backend testing guide](../../../Shikshamitra-BE/docs/modules/institute-setup/testing.md#room-layout-and-features) owns database acceptance. Evidence stays in ignored `.codex/room-preview/`.

## School Shifts

Verify both catalogues against the disposable shift-isolation backend bridge.
Run focused Vitest, ESLint, TypeScript and browser checks for shift forms, employee creation and schedule changes.
Check keyboard access, dirty-close behavior, loading/error states, future cancellation, stale writes and independent cache invalidation.
Perform the final smoke test in the Codex in-app browser after automated checks.
