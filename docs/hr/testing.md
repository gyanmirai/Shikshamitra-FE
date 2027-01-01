---
module: hr
domain: testing
content_type: Reference
status: canonical
updated_on: 2026-12-31
owner: frontend-team
audience: humans-and-agents
---

# Validate HR frontend changes

## Slow HR requests

Run `initial-workspace-reads.test.tsx` and `payroll-component-session.test.tsx` for direct HR entry and school-wide payroll queries.
Check the initial authorized page subscription, the denied-page fallback, the approval deadline and a client navigation with the same mounted header.
On Earning Component, Deduction Component and PF Rules, resolve the year after mounting and verify one initial list GET per screen.
Exercise search, paging and a changed payroll month separately.
When timing direct visits, record document TTFB, school access, page requests and final settlement including background reads.
Report a saved-session process restart separately from a browser cache miss against a running host.

Hold responses open in the local Playwright fixtures and check the screen before releasing them.
Use `hr-navigation-performance.guest.spec.ts` for approval settings, report templates, academic years and school training periods.
Fixed table headers and search controls should appear before rows arrive.
Keep actions that require saved settings, a period or an academic year unavailable until those prerequisites resolve.
Delay year selection and check the policy headers, calendar grid and absence of selection warnings.
After an empty period response, Development Setup and School CPD should keep their headers.
In `hr-payroll-ui.guest.spec.ts`, hold the combined register response and verify that approval settings load independently while payroll actions remain unavailable.
For direct visits, time session verification, first visible columns, staff identities and final register separately.
Open the salary editor with delayed registration data and cancel without editing, then repeat with an edit to verify navigation protection.
Use `hr-ui-polish.guest.spec.ts` for the selected payroll register columns, policy prerequisites and section reviewers without salary access.
Use `hr-payroll-ui.guest.spec.ts` for ESIC coverage changes and registration searches.
A changed selection must hide previous rows and defer empty messages until the request finishes.
For captured reports, wait for the authorized result to define its columns.
These fixtures check rendering and request order with synthetic records.
Measure real latency separately.

## Staff and HR workflows

Use `RenderRole.test.tsx` and `chnage-status-form.ui.test.tsx` to verify that staff cannot change their own role, overwrite a restricted role or reverse a completed exit.
Run `npx playwright test --config e2e/hr/staff-service-book.config.ts` to verify status-driven exit, exit corrections, read-only access and separate clearance reviews on narrow screens.
Run `staff-exit-corrections.test.tsx` to cover second-person approval and the exit impact list.
Run `staff-final-settlement.test.tsx` to cover settlement validation, access, stale saves and removal.
Run the rehire case in `e2e/hr/hr-navigation-performance.guest.spec.ts` with the local Next.js server to verify that a returning employee starts with a blank linked form.
The same suite covers independent Staff Directory and Staff Onboarding access, read-only actions on phones, empty status filters, retrying failed candidate reads and a single request for a sorted directory page.
Use `employee-onboarding/initial-load.test.tsx` for individual action grants and filtered paging.
Use `employee.loading.test.tsx` and `employee-form.photo.test.tsx` for permission, date and multipart checks.
Run `leave-early-return.test.tsx` to cover ending leave early and reviewing a balance credit.
Run `leave-approvals.test.tsx` with `leave-policy-form-model.test.ts` to cover year-wide pending requests and preservation of offset calendar dates.
Run `hr-event-settings.test.tsx` to cover reviewed batch edits, stale versions, read-only access, removed rules and the missing email provider.
Run `delivery-history.test.tsx` for school totals, filters and guarded retries.
Use the browser to check the delivery tab at mobile and desktop widths and confirm that the test email dialog only offers the signed-in operator.
The leave approvals, payroll approval panel and monthly payslips tests also open a record from a notification link.
Check `profile/index.test.tsx` for tab links and `pf-rule-form.test.tsx` for hyphenated PF codes.
Use `runPayroll.test.tsx` to verify TDS confirmation, the submitted tax inputs, incomplete-month guidance and cancellation before adjustment removal.
Run `salary-payments.test.tsx` for independent review permissions, stale bank revisions, unanswered writes and partial payment results.
Check server paging, unfiltered month totals, cross-page selections, the 1,000-person limit, rejected unknown outcomes, and clearing drafts after a school change or permission denial.
Run the salary payments scenario in `e2e/hr/payroll-overview.spec.ts` with `e2e/hr/payroll-overview.config.ts` for a synthetic 32-person selection across two pages and a changed account on the second page.
Check that clearing a filtered batch removes its original document IDs while preserving separate selections, even when off-page staff change and the match count stays the same.
Run `node scripts/hr/sync-salary-payment-contract.mjs --check` to compare the versioned salary payment example against the sibling `Shikshamitra-BE` checkout.
Use `--write` only after reviewing the wire changes, then rerun `salary-payments.contract.test.ts`.
Use `runPayroll.test.tsx` and `payslip-correction-lines.test.tsx` to verify manual and calculated TDS are mutually exclusive, paid tax remains read-only and renamed manual lines retain their source.
Run `payslip-document-freshness.test.tsx` for a payment hold received during an edit.
The synthetic `e2e/hr/hr-payroll-ui.guest.spec.ts` checks unsupported TDS years, changed bank details and independent resolution at 390 and 1366 pixels.
These browser fixtures verify client behavior only.

Use the synthetic directory and tax reader cases in `e2e/hr/hr-ui-polish.guest.spec.ts` to verify that a directory reader makes no payroll request and a tax viewer has no add action.
The same file checks the HR Events layout at three widths, previews, unsaved navigation, filtering and one reviewed write including hidden changes.
It also checks that leave and appraisal notices open their records.
Run the same fixture with `-g "attendance notification|attendance email|device events|delivery history filters"` for history recovery, rule opt-in and removal, rejected saves, paging, scope loss and explicit retries.
The narrow delivery view checks a pending bookmark, oldest-first server ordering, queue age, ten-row pages, an empty refresh, a cleared filter, denied access and browser Back.
The fixture uses synthetic responses and does not send mail or record punches.
The [request tests](../../src/redux/hr/notification-history-api.test.ts) verify bounded queries and reject stale tenant or operator requests before transport.
Run the bulk review case in `e2e/hr/hr-payroll-ui.guest.spec.ts` to check that five explicitly selected 100-row pages submit exactly 500 unique staff IDs in one request.
The salary setup and onboarding Playwright configurations cover selection of Karnataka before preview.
These checks use simulated API responses.

Run the local production build with `E2E_BASE_URL` pointing to its loopback origin.
Run `npx playwright test e2e/hr/hr-navigation-performance.guest.spec.ts e2e/hr/hr-attendance-import.guest.spec.ts --project=chromium-guest --workers=1` with synthetic API responses.
The browser checks the file bytes and absence of a second text read, cancellation during transfer and renewed access checks when returning to a report page.
The download and cancellation scenarios simulate a browser without a file picker.
The streaming scenario uses a synthetic file handle and verifies the workbook bytes after the writable stream closes.
The old import bookmark must open Device Integration and return to batch history after confirmation.
Use `hrTableExportApi.test.ts` and `use-hr-table-export.test.tsx` for authentication, session changes, cache behavior, unavailable files and retries.
Run the leave policy case in `e2e/hr/hr-ui-consistency.guest.spec.ts` for inline errors, keyboard focus, the status label and preservation of unsaved values.

Start with the affected area in the coverage map.
Before merging, run the HR suites and check the changed paths with ESLint.
For shared table exports, run `hrTableExportApi.test.ts` and `use-hr-table-export.test.tsx`.
Check that dismissing the Excel picker creates no job and that cancelling mid-transfer aborts the writable file.
Verify a complete workbook on a browser with the picker and on the Blob fallback.
Confirm rejected access, changed school or operator, and a truncated file cannot commit a download.

Use the backend [HR test guide](https://github.com/gyanmirai/Shikshamitra-BE/blob/main/docs/modules/hr/testing.md) for contracts and persistence.

```sh
npm run docs:hr:check
npm run ts
npm run test:hr
npm run build
git diff --check
```

Run these checks locally before merging, because GitHub Actions does not run them.
Pushes to `main` only build the app, and staging deployment is a manual run on `main`.
Run `node --test scripts/deployment/frontend-workflow.test.mjs` after changing the deployment workflow.

## Local HR regression plan

Use a disposable school with synthetic staff and isolated mail capture.
Keep the report worker running for generation and downloads.
Record the frontend and backend commits, permissions, school date, data setup, browser size and observed result for each failure.
Reproduce with the real API first, add a regression, then repeat on the integrated branches.
Keep simulated errors separate from signed-in checks.

| Area | Acceptance checks |
| --- | --- |
| Staff and onboarding | Create directly and through onboarding, inspect the setup email, verify wrong-school denial, password setup, replay rejection and first sign-in, discard an invite, retry a failed invite and prevent a second submission. |
| Calendar, policies and leave | Check retired bookmarks, restricted navigation, holiday dates, half-day details and overlapping leave. |
| Attendance | Check missing status, explicit keep, clear and replace, wrong school dates, locked rows and scope boundaries. |
| Components and compensation | Duplicate both names on add and edit, retain the draft, correct and save, then verify PF month boundaries, paging and retry in template and staff editors. |
| Payroll and documents | Preview with incomplete settings, correct blockers, review, retry an interrupted lock and compare the payslip to the locked result. |
| Performance and notifications | Exercise employee and reviewer actions separately and verify denied users cannot see delivery details. |
| Reporting | Sort, filter, reload, generate two periods and compare downloaded rows with the authorized API total across pages. |

Check navigation and horizontal overflow on every static HR route.
Repeat interactive cases at 390, 768 and 1440 pixels in light and dark themes where supported.
Use the backend release checks for PostgreSQL concurrency, payroll close and authorization.
Track opt-in suites, untested roles and external delivery separately from passing checks.

## Coverage map

For the HR dashboards, run the tests in `src/screens/hr/hr-dashboard`, `src/screens/hr/components/dashboard`, `src/screens/hr/attendance-dashboard`, `src/screens/hr/payroll/payroll-home` and `src/screens/hr/leave-request`.
Then run the browser suite against synthetic data:

```sh
npx playwright test -c e2e/hr/hr-dashboards.config.ts
```

It covers the four operational dashboards and Policies & Rules at 390, 768 and 1440 pixels in both themes with accessibility checks.
Check the keyboard order of the policy links and expand the ranked tasks on a phone to verify that urgency groups follow the six-item limit.
Check that the dashboard title and Refresh share a row on phones and the Leave Center arrows and Home and End keys reveal complete tabs.
Use the quiet payroll scenario on desktop to confirm that a short blocker message stays compact beside six months of history.
It also covers one read per screen, no writes, partial grants, failed areas, stale refreshes, revoked access, retired URL keys and stable headings while loading.
Open the fixture with `?scenario=quiet`, `empty` or `failed`, `?theme=dark` or `?grants=` to inspect a state by hand.
Module counts come from overview data and must not request or depend on a staff page.
Backend tests prove counts beyond 100 records, distinct appraisal deadlines, tenant isolation, and review drill-down scope.
Finish with signed-in local Codex browser checks against the real backend for existing authorized HR, principal, and supervisor accounts.
Mocked browser contracts supplement API scope tests rather than proving database authorization.

Use this table to choose validation:

| Change area | First checks |
| --- | --- |
| Employee list, profile, documents, or status | `e2e/hr/employee/**`, employee Redux tests, employee screen tests |
| Staff draft isolation and conditional saves | Run `employee-form.sections.test.tsx`, `staff-record-editor.test.tsx` and `employee-profile-revisions.test.ts` for cross-tab drafts, implicit submits, step revisits, late responses, conflicts and failed reads, including academic permissions. |
| Employee profile dashboard | `employeeApi.contract.test.ts`, `employee-dashboard-utils.test.ts`, and the employee profile browser flow |
| Employee onboarding and public applications | Status graph, full finalization validation, academic permission, explicit role-approval and employee-group audience, incompatible role-selection clearing, forward-step opt-in, busy-dialog close, public validation, table export, and shared-toast unit tests, plus `e2e/hr/employee-onboarding/employee-onboarding.spec.ts` |
| Employee I-card designer or export | `src/screens/hr/i-card/i-card-builder-utils.test.ts`, I-card client contract tests, and `e2e/hr/employee/employee-email-icard-regression.spec.ts` |
| Payroll settings and component dependencies | Earning and deduction component utility tests, salary-template editor utilities and client contracts, ESI URL normalization, direct saves, server query, stale edits and idempotent retries, conditional enrollment, dirty-form, settings screen, and client contract tests, plus focused settings flows |
| Compensation builder and revisions | Salary calculation contract tests, revision client tests, Monthly salary and Monthly cost to school examples, effective-month behavior, direct save, revision history, one-time component separation, and empty numeric component editing |
| Payroll run, readiness, adjustment, lock, or slips | Payslip-selection tests, compensation provenance and drift display tests, ESI government-share display tests, `e2e/hr/hr-module-full-cycle.spec.ts`, and run payroll client tests |
| Attendance and imports | Attendance status-mapper tests, attendance client contract tests, attendance import month tests, and focused Playwright flows |
| Leave center, requests, approvals, or policies | Leave utility tests, leave API contract tests, leave policy archive and restore screen tests, and HR calendar E2E |
| HR policies | `hr-audit-format.test.ts`, `PolicyAuditDrawer.audit.test.tsx`, server-paged policy workspace tests, and HR calendar E2E |
| Professional management | Professional management client and screen tests |
| Reports | `reporting-workspace.test.tsx`, captured result tables, API helpers, and authenticated template/generation checks |

## Validation recovery checks

Exercise prerequisite, field, network and forbidden responses with synthetic values.
Keep the draft on failure, return focus after closing setup, retry a failed refresh and clear old feedback on success.
Check discard and keep-editing behavior with the keyboard at narrow and desktop widths.
See the [route and lifecycle matrix](references/validation-recovery.md).

```sh
node --require ./src/test/patch-vite-windows-net-use.cjs ./node_modules/vite/bin/vite.js --config tests/browser/hr-recovery-fixture/vite.config.mjs --configLoader runner
```

Open the [isolated fixture](http://127.0.0.1:4196/hr/employee) in the Codex in-app browser.
The fixture uses real mutation actions with synthetic responses.
Confirm authenticated flows separately.

## Payroll and documents

Run the [payroll workflow](workflows.md#run-payroll-preview-feedback) with the synthetic fixture in `e2e/hr/payroll-overview.config.ts`.
The finalization refresh scenario checks that the register requests only the approval summary before the operator opens the batch list.
Run `payroll-approval-panel.test.tsx` for linked decisions, review-only access, handoff and retry after a summary error.
The linked approval scenario opens a decision beyond the first 25 batches.
It pages through a 500-person batch, checks one versioned roster read per targeted return attempt and blocks submission when only 499 people arrive.
Reopening must recover the complete list without requesting more staff table pages.
Run `src/redux/runPayroll/payroll-return-roster.test.ts` for version, count, identity, action, cancellation and HTTP error checks.
The combined batch scenario uses HR, a reviewer with no salary access and a principal at desktop, phone and tablet widths.
Hold the batch page after finalization and check the confirmed status before and after releasing the read.
If a previous batch version returns, the panel must offer a read refresh without allowing a second decision.
The workflow layout regression checks wide, tablet and phone layouts, including the section and final approver controls.
Run the direct approval entry cases in `e2e/hr/hr-navigation-performance.guest.spec.ts` against a local production build with the `chromium-guest` project.
Hold the session response to confirm no payroll settings are requested before the school and its permissions are verified.
Confirm the browser makes one combined account request and does not open the permission editor catalogue.
Check that the settings request precedes secondary workspace reads and that the header recovers from failure, denial and stalled settings.
Measure direct visits separately from in-app navigation and record both the page heading and the Approval Process controls.
Use staging request timings to separate server latency from browser queuing.
Use two routes inside a height-constrained workspace to check the entire Settings breadcrumb and the save action at 390 x 844 and 768 x 1024.
Verify that an existing route for a different academic year stays selected and cannot be duplicated when the selected year is listed first.
The monthly regressions cover stale batches, mixed resubmissions and opening the current decision after a return.
Check that the reviewer requests only submissions, HR cannot lock directly and the principal can finalize after review.
The approval panel component tests cover ambiguous section routing, targeted returns, waiting batches and salary redaction.
Use a disposable school with synthetic staff for any persisted test.
Check the [calculation matrix](https://github.com/gyanmirai/Shikshamitra-BE/blob/main/docs/modules/hr/testing.md#final-calculation-audit-matrix) before changing salary behavior.

| Scenario | Required observation |
| --- | --- |
| Salary setup | Switching templates invalidates stale previews and keeps protected fields read-only |
| Open an existing month | Loading the register does not recalculate payroll |
| Record many salary payments | An unanswered request retries with the same key, and anyone not recorded is listed with a reason |
| Change staff or month during a request | Late responses cannot replace the current register, payslip or recipient |
| Review and handoff | Missing attendance and stale results block review, and only eligible rows reach the named batch |
| Lock and retry | Confirm the exact batch, recover its receipt and verify a single issuance |
| Delivery | Test missing recipients, partial failures, revoked access and duplicate submissions |
| Export | Check the saved file, authorized rows, selected columns and order |

### Salary template loading

Run [the editor tests](../../src/screens/hr/payroll/setting/salary-template-editor.test.tsx) to catch accidental imports of employee address data.
Open the new and edit routes from [Salary Templates](./routes.md) with an empty browser cache against a production build.
Check the requests through the first editable Template name field and confirm the global city catalog stays unloaded.
Import `SectionCard` from `staff-information-card` directly to keep address controls out of the editor.

### Browser settlement regressions

Use the [backend payroll browser fixtures](https://github.com/gyanmirai/Shikshamitra-BE/blob/main/docs/modules/hr/testing.md) with a new disposable loopback database for each run.
Keep automatic email off and configure the capture transport.
Use the trusted local HTTPS API, enable preview workers, and point a local frontend at that API with the matching synthetic client.
Set `E2E_BASE_URL` to the frontend's `http://localhost` origin including its port, and set `PAYSLIP_BROWSER_FIXTURE_OUTPUT` to the private identity file generated for this database.
Run `npx playwright test --config=e2e/hr/payslip-settlement.config.ts` once per scenario.

| PAYSLIP_SCENARIO | Setup and browser checks | Independent backend check |
| --- | --- | --- |
| `doc` | Prepare the paid document, history employee and target attendance. Verify delivery history, replace twice, correct one working day, settle, recalculate and lock one reviewed row. | `verify-settlement-result` |
| `matrix` | Prepare the document matrix without target attendance. Record payment and restore the missing working day, then settle the arrears. | `prepare-settlement-attendance` |

Use a fixture month with a working first weekday and the next month available in the academic year.
Both tests write data and require fresh fixtures after any interrupted run.
Keep identity files, test outputs and document captures private and out of Git.

### Settings acknowledgement recovery

Simulate a lost response and keep the pending changes available until the server confirms the saved state.

### Document status freshness and preserved drafts

Refresh issued document status without overwriting open edits.
Check that an obsolete download cannot become available after a correction.

### Real query employee history selection

Switch between two issued employees with distinct recipients while the first request is pending.
Repeat with a late failure.

### Delivery requester visibility

Check requester labels for authorized users and the fallback for an unavailable account.

### ESIC Setup and staff review

Use a disposable school with synthetic staff and run `esi-statutory-settings.test.tsx` alongside `esi-statutory-employees.test.tsx`.
The optional `e2e/hr/esi-configuration.guest.spec.ts` writes configuration and requires a local FullDemo environment with `ESI_LOCAL_E2E=1`.

1. Open ESIC Setup with a fresh session and calculation enabled.
   Check one configuration read, one rule read and one attention read for the suggested month, with no impact preview until review or editing.
   Measure navigation to the staff count separately from opening **Review Staff** to the first usable rows.
2. Compare the count with the review summary for an operator and a restricted viewer.
   Check a warning-only employee, an empty staff list with an earning classification issue and the default review filter.
3. Change months while a response is pending and retry a failed attention request.
   Previous rates or totals must not appear for the new month, and a failed read must not report zero issues.
   Include a scheduled version with a different calculation mode from the current school month.
4. Edit registration details and compare the draft totals with saved staff review and export results.
   Cancel the edit and confirm the draft disappears without a save.
   With external handling selected, verify that rates and staff status are hidden.
5. Save enrollment changes for a synthetic employee and check that the staff count and open review refresh together.

## E2E environment

ESI unsaved-navigation checks must cover sidebar links, Keep editing, Discard changes, Escape, focus return, and browser back/forward.
The workspace uses cancellable Navigation API traversal in supporting browsers and retains the native unload warning for page reload or exit.
Run `esi-unsaved-navigation.test.tsx` and verify the current supported browser at 390x844, 768x1024, and 1440x900 without adding synthetic history entries.

Use these environment variables for browser tests:

| Variable | Use |
| --- | --- |
| `E2E_HR_EMAIL` | HR or admin login |
| `E2E_HR_PASSWORD` | Password for HR or admin login |
| `E2E_HR_FULL_CYCLE=1` | Enables the mutating payroll full-cycle spec |

Keep `E2E_HR_FULL_CYCLE` unset for read-only checks.
Use scoped credentials from the approved store and never copy them into fixtures or reports.

## Acceptance gates

Verify the [route and permissions](routes.md), [client](clients.md) and [workflow](workflows.md) together.
Exercise allowed, denied and partial access, including a scope change during a request.
Check loading, empty, failure, keyboard and responsive states in the in-app browser.
Record skipped checks and distinguish synthetic fixtures from authenticated end-to-end coverage.
