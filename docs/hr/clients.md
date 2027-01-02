---
module: hr
domain: clients
content_type: Reference
status: canonical
updated_on: 2027-01-02
owner: frontend-team
audience: humans-and-agents
---

# Find HR frontend API clients

The directory uses `employeeApi.ts` to verify the latest exit before creating a linked employment period.
Only the create request sends `previousEmploymentId` inside the multipart `Data` field.
Status changes refresh `staff-service-book-api.ts` and record a permanent exit on the server.
Its scoped clearance query reads current Library visibility plus the two review flags after exit.
Equipment and settlement reviews use milestone types 11 and 12.
`staff-final-settlement-api.ts` reads, saves and withdraws the final settlement, and refreshes employee and Run Payroll data after each attempt.

`employee-icard-template-api.ts` retains the existing template, scoped school-logo, protected asset, and PDF endpoints. The staff builder writes schema version 2 through `employee-builder-state.ts`: `layoutJson` preserves front/back canvas elements and explicit `widthMm`/`heightMm`; `printSettingsJson` declares millimetre units and duplex/output settings. The legacy adapter converts prior margin/gap points once and keeps custom styles and palette bindings. The saved legacy field list is synchronized with visible configured staff bindings so backend field gates remain meaningful. Backend rendering and validation remain owned by [HR API documentation](https://github.com/gyanmirai/Shikshamitra-BE/blob/main/docs/modules/hr/api.md).

The PDF response handler keeps successful responses as blobs and parses failed responses as JSON so structured configuration details reach the builder. An unreadable error body receives safe export guidance.

`employee-icard-template-api.ts` exposes an explicit lazy `/employees/i-card/templates/photos/{employeeId}` read with the raw photo DTO and `keepUnusedDataFor: 0`.
The staff builder provides selected cardholders and allowed preview values to the shared studio; the photo editor requests the full source only for the chosen record.
Record-keyed `photoEdits` stay in component memory and are included only in PDF requests, never reusable template writes.
`use-card-photo-edits.ts` removes deselected staff drafts and resets them when organization or academic context changes.
Saving a template retains the unsaved-photo dirty state.
On-device removal shares the explicit lazy Transformers.js/MODNet worker with Student cards; public model/runtime downloads do not upload the photo.
Backend ownership remains in the [HR API documentation](https://github.com/gyanmirai/Shikshamitra-BE/blob/main/docs/modules/hr/api.md).

`esi-policy-api.ts` loads `GET /payroll/statutory-schemes/esi/policies/{id}/archive-review` when the archive confirmation mounts, refetching cached reviews. The dialog uses `currentData`, rejects loading/failed/wrong-policy reviews, and submits the reviewed concurrency stamp with `confirmed: true`. Reviews share statutory and salary-template invalidation tags; failed mutations refresh dependencies before retry. See the [backend policy contract](https://github.com/gyanmirai/Shikshamitra-BE/blob/main/docs/modules/hr/api.md#named-esic-policies).

`hr-setup-readiness-api.ts` reads `/api/hr/setup-readiness` while the HR dashboard’s **Check HR setup** wizard is open.
Show the optional leave allocation warning in the checklist and final summary, even when all checks are ready.
The server determines whether the operator can see the warning.
Its cache key includes tenant/user/year context, and it shares owning policy, shift, component, template, and statutory invalidation tags.
The HR dashboard receives the current saved setup flag in its existing overview response and refreshes it after an explicit check.
Run Payroll and other HR workspaces open without a checklist request.
Embedded editors retain existing mutation endpoints and permissions.
The [backend readiness contract](https://github.com/gyanmirai/Shikshamitra-BE/blob/main/docs/modules/hr/api.md#hr-setup-readiness) owns readiness rules.

`employeeOnboardingApi.ts` carries structured `workAssignment` in invite/detail/public/finalization data. `work-assignment-field.tsx` reads `academicOrganizationOptionsApi` directly, using `currentData` and refetch-on-mount to avoid validating with a previous year's response. Summary labels are supplied by the backend. Finalization sends the reviewed assignment and `workAssignmentConfirmed`; role and Academic Permission payloads retain their independent contracts.

The onboarding list (`src/screens/hr/employee-onboarding/index.tsx`) starts with the paged application list.
Staff Directory and Staff Onboarding suspend the ordinary list query while server-side column criteria use the table-query reader.
Opening a candidate suspends both lists on the onboarding screen.
Only a matching detail response can populate the candidate view.
Failed reads offer Retry without using a list row as a substitute.
`finalize-page.tsx` imports the separate `finalize-workflow.tsx` module so the initial list does not load the salary/statutory wizard and its address/stepper dependencies.
Keep the wizard out of list-module re-exports since its route owns those imports and lookup requests.

TL;DR: use this page to locate RTK Query clients and backend contract ownership for HR screens.
Backend endpoint behavior is canonical in `https://github.com/gyanmirai/Shikshamitra-BE/blob/main/docs/modules/hr/api.md`.

`hr-setup-review-api.ts` supplies on-demand evidence for the Policies & Rules overview.

Policy screens request only the current workspace's data and required policy lookups.
`hr-policy-api.ts` defines RTK Query endpoints and re-exports the types in `hr-policy-contracts.ts`.
The leave request form uses `/leave-management/my/effective-policy` for self-service, with no employee ID in the request. HR-managed leave retains the policy assignment preview client.
For HR staff balances, [the leave overview](../../src/screens/hr/leave-request/use-leave-overview.ts) requests the 100-row history fallback only if a bucket lacks pending days.
[Staff history](../../src/screens/hr/leave-balance/leave-balance.tsx) subscribes to the filtered or sorted table instead of the ordinary page while column criteria are active.
Self-service keeps its own history reads for access checks.
`use-policy-assignment-data.ts` owns assignment pagination and employee and group lookups.
`use-policy-audit.ts` loads history for the selected target.
`use-policy-impact.ts` owns impact previews and prevents concurrent confirmation submissions within the workspace.
The policy assignment editor owns the draft and resolution preview reads, while the assignment commands share the same payload for impact preview and save.
The policy version workflow owns history, comparison, and restore requests and their permission checks.
Archive lists and leave year-end settlements load when opened.
The settlement drawer gets the run totals and up to 25 staff rows in one paged request.
Sorting and the blocked-staff filter apply to the full run on the server.
A separate export request loads all matching rows only when requested.
The attendance policy list uses its paged results for calendar names and default-policy status, and loads calendar options when the editor opens.
Focusing or hovering over a permitted policy link on the overview prefetches its first page for the selected academic year.
See [setup review integration](references/setup-review.md) for mounting, cache and API details.

Staff Directory's Academic Permission step passes `employeeId` to `employeeApi` scope queries and mutations. They use GET/PUT `/api/employees/{employeeId}/academic-permission`, preserving the hierarchy response, academic-year payload and cache invalidation. Standalone Security callers omit `employeeId` and continue using the global User Scope APIs. The [backend HR API contract](https://github.com/gyanmirai/Shikshamitra-BE/blob/main/docs/modules/hr/api.md) owns draft delegation and scope enforcement.

`src/redux/hr/pf-coverage-api.ts` owns PF school-coverage history and effective-dated writes, invalidating PF, salary, and payroll caches.
`payslip-availability-api.ts` reads the authorized read-only availability endpoint when no issued document exists for the selected employee and month.
It shares the salary-slip cache tag with issued document readers; successful payroll locking invalidates that tag as well as payroll rows.
Monthly and embedded payslip views read the summary only after matching issued-document metadata is available and use selection-matching `currentData`.
`esi-configuration-api.ts` carries automatic ESIC settings, effective months, and component-treatment updates from Earning Component; `statutory-scheme-api.ts` carries optional configuration drafts for impact preview.
Salary-template and compensation clients carry PF enrollment declarations and backend eligibility decisions.

`employeeApi.ts` supplies `getEmployeeAssignableRoles` at `/employees/assignable-roles` for the Add/Edit Staff Role field, with role-cache invalidation.
Finalize onboarding uses `roleApi.getRoles` at `/identity/roles/all`, the same query as Security, and retains that endpoint's existing authorization.
`finalize-role-field.tsx` subscribes only while Finalize is open, refetches on each opening and on focus/reconnect, and offers explicit refresh/retry. Security role mutations invalidate the shared role tag.
Only explicitly onboarding-approved Employee roles compatible with the selected staff group appear; empty and failed reads never introduce fallback roles. Continuing/finalizing requires a successful completed read and an eligible selected ID. A failed refresh preserves the draft while blocking stale choices.
The Add Staff form submits personal information through `addBasicInformation` without `policyOverride` or policy-list requests.
Policy inheritance is owned by the [backend policy resolver](https://github.com/gyanmirai/Shikshamitra-BE/blob/main/docs/modules/hr/references/policy-architecture.md).
Explicit policy assignments use their existing authorized policy/profile clients separately. Creation errors retain entered values.

Staff Directory subscribes to the paged `getEmployee` query while the directory is visible and reuses responses less than 30 seconds old.
After the Staff Onboarding list loads, it prefetches the default first directory page for users with Staff Directory View permission.
Both screens share the default query arguments and freshness window.
Employee mutations retain their existing cache invalidation.
The table uses `currentData` so background refreshes keep the current rows visible and a newly requested page never displays the previous page's staff.
Staff profile and edit screens load their code when opened.
The profile keeps its breadcrumbs and return navigation visible while a shared content-shaped skeleton covers code and data loading.
Directory refreshes keep matching cached rows visible with a labelled progress bar in reserved space above the table.

## Client map

The reporting-manager field uses `employeeApi.getReportingManagerOptions` at `/employees/reporting-manager/options`, with server search and the existing employee cache tag. It retains the selected `kind` (`Employee` or `TenantAdministrator`) in Formik, includes `reportingManagerKind` on both onboarding and profile updates, and restores it from the reporting-manager response. Administrator login IDs are never sent to employee-detail reads. Deploy the [backend reporting-manager contract and migration](https://github.com/gyanmirai/Shikshamitra-BE/blob/main/docs/modules/hr/api.md) before this selector.

The separate `getEarningComponentOptions` and `getDeductionComponentOptions` queries retrieve complete dependency metadata from the existing paginated endpoints, preserving academic-year parameters and component cache tags. `payroll-component-options.ts` requires complete, consistent pages and stops on abort, request failure or lack of progress. Record tables retain their existing pagination; percentage forms subscribe only when those choices are needed.

Use this table before searching `src/redux`:

| Client                             | Endpoint families                                                                             | Backend owner                   |
| ---------------------------------- | --------------------------------------------------------------------------------------------- | ------------------------------- |
| `hrOperationalDashboardApi.ts`     | HR overview, attendance dashboard, payroll overview, team leave overview and server-paged staff reads | HR operational dashboard, payroll and leave |
| `employeeApi.ts`                   | Employees, profile tabs, status, documents, reporting, search                                 | HR employees                    |
| `employee-icard-template-api.ts`   | I-card templates, assets, and PDF download                                                    | HR employees and I-card         |
| `employee-payroll-api.ts`          | Earning and deduction lists, options, changes, and impact previews                            | HR payroll settings             |
| `compensation-revision-api.ts`     | Direct effective-dated compensation save, history, and activation readiness                    | HR payroll compensation         |
| `runPayrollApi.ts`                 | Generation-bound reviews and lock, adjustments, salary slips, PDFs                            | HR payroll operations           |
| `payroll-preview-run-api.ts`       | Read-only month lookup, explicit calculation, status polling, and paged results                   | HR payroll operations           |
| `statutory-scheme-api.ts`          | ESI rule, earning classifications, registration details, exceptions, staff attention and employee impact | HR payroll statutory settings   |
| `esi-configuration-api.ts` | ESIC settings read and direct save with concurrency stamp and idempotency key | HR payroll statutory settings |
| `attendanceApi.ts`                 | Attendance tracking, employee attendance, import preview, confirm, template, flat register, adjust | HR attendance and leaves        |
| `attendanceRegisterApi.ts` | Grouped summaries and employee days share the same RTK Query endpoint across direct entry and the screen | HR attendance and leaves |
| `attendanceImportApi.ts`           | Automated attendance runs, rows, lock, unlock, save rows                                      | HR attendance imports           |
| `leaveApi.ts`                      | Leave policies, leave requests, actions, balances                                             | HR attendance and leaves        |
| `hr-policy-api.ts`                 | Work calendars, policies, assignments, impact, versions, audit                                | HR policies                     |
| `appraisals-api.ts` | Scoped year, staff lookup, reviews, cycle launch, additional assignment batches and revision-checked decisions | HR Staff Appraisals |
| `teacher-performance-pilot-api.ts` | Personal start, development setup, coaching transitions, CPD claims and worksheet | HR staff development |
| `hrReportsApi.ts`                  | Narrow existing payroll salary-document preview/export adapter                                  | HR reports                      |
| Calendar clients                   | Event and holiday type APIs, event and holiday APIs, employee selection                       | HR calendar and Calendar module |

The calendar grid, details and dashboard use the same dates from `calendarApi.ts`.
The grid waits for FullCalendar to report its visible interval, including adjacent days in a month view.
It sends `visibleStart` and exclusive `visibleEnd` with each local midnight's UTC offset and caches pages by interval, user, tenant, year and filters.
The annual dashboard omits both boundaries.
Ordinary events use both date-time picker values in the browser's time zone.
The event editor requires a positive duration, stores an online meeting's HTTP or HTTPS link in `venue` and uploads new posters through the authenticated files API before saving.
Choose a PNG, JPEG or PDF up to 5 MB and keep images within 16 megapixels.
Reopening an event reuses the saved file reference and excludes untrusted URLs from previews and downloads.
Event details display ordinary event clocks in the same browser time zone as the date pickers.
The editor restores repeat settings from `recurrenceJson` with a calendar-only end date and shows them in event details.
Older UTC picker timestamps use the India school date.
Use Edit schedule to change an existing recurrence without switching frequency.
Cancelling the schedule dialog preserves the previous repeat settings.
The visible calendar uses the server's dated meeting occurrences and keys each one by item type, series ID and written day.
Details keep the original meeting ID and the annual dashboard counts the series once.
Meetings and older events with two midnight boundaries use their written dates and separate clocks.
Holiday dates include the final day.

The biometric attendance history screen owns batch paging, locking, and downloads.
The [device client](../../src/redux/hr/attendance-device-events-api.ts) requests ten punches at a time from `GET /api/hr/attendance/device-events` and sends the optional status filter to the server.
Only an explicit confirmation calls `POST /api/hr/attendance/device-events/{id}/retry`.
Retry invalidates attendance, import and event queries even when the response is lost.
The [email client](../../src/redux/hr/notification-history-api.ts) reads `/api/attendance/automated-notifications` and creates or deletes one rule per attendance status.
Delivery History requests ten records at a time from `GET /api/attendance/notifications`.
The bookmark stores the optional `deliveryStatus` and one-based `deliveryPage`.
The client sends only known statuses to the API and resets paging when the filter changes.
Pending requests use `NotificationTime asc` and display waiting times estimated at the completion of the request.
Other requests sort by descending queue time and ID.
The [HR event client](../../src/redux/hr/hr-notification-events-api.ts) reads and saves `/api/hr/notifications/events` with the concurrency stamp from the last read.
The [delivery client](../../src/redux/hr/hr-delivery-api.ts) requests ten rows from `GET /api/hr/notifications/deliveries` and keeps the user's filters and page in the URL.
School totals remain visible while filters and pages change for the same verified school and operator.
Only the selected page supplies delivery rows and retry actions.
Attendance email rules stay visible with edits disabled while their updated values load.
Retry posts the source and current token to `/api/hr/notifications/deliveries/{id}/retry` and invalidates the owner's history even after an unconfirmed response.
Test email posts only a request ID to `/api/hr/notifications/test-email`.
The collection PUT sends only changed events and replaces the matching session's cached settings with the response.
A failed write refreshes the server versions without replaying the draft.
The bounded catalogue is filtered locally using `eventSearch` and `eventState`.
The URL retains the existing `events`, `attendanceLeave` and `employee` tab keys.
Record links use [useLinkedRecord](../../src/screens/hr/hooks/use-linked-record.ts), which accepts only a record ID and clears itself when the record closes.
All three clients check the expected tenant and user at request time, use separate cache keys per session owner and release unused data immediately.
The batch detail workspace owns its row queries, edit draft, and discard confirmation, and mounts only when an operator opens a batch.
The remarks input is a draft editor and is excluded from sorting, filtering and export.

The staff profile Attendance tab requests the complete selected interval in one bounded employee-wise read.
The server supports up to 91 inclusive days and returns one row per date.
The table pages the loaded interval locally and enables export only when the returned rows match the server total.

## Cache and invalidation rules

Operational overview queries use existing HR dashboard, employee, attendance, leave-policy, onboarding-application, professional-review, and payroll tags.
Each dashboard screen consumes one endpoint, while the separate staff endpoint remains available.
Appraisal list, detail, and evidence queries include a client-only access identity, refetch on entry, and discard unused data immediately.
The client-only access key isolates identity and grants in RTK Query without sending that key to the API.
Dashboard queries keep unused data for 300 seconds so a return visit paints at once, and refetch on every mount.
The API client clears its cache on identity changes, and `currentData` prevents showing a previous date or scope.
The retired combined summary and Main preview are not used by the main HR dashboard.

Staff Salaries keeps staff and month in the URL and updates those client-side query inputs without a route request.
Picking a staff option reuses its display name and the paginated picker reuses cached option pages.
The Payroll Settings link prefetches the salary template list on pointer hover or keyboard focus for users who can open it.
The destination uses the same RTK Query entry and template mutations invalidate it.

Use these expectations when reviewing client behavior:

| Mutation                                               | Expected invalidation                                                                        |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| Attendance save, import, lock, unlock, or adjust       | Attendance views and payroll preview assumptions                                             |
| Compensation save or supersede                           | Salary structure, activation readiness, run payroll, and slips                               |
| One-time salary component update                         | Salary structure, run payroll, and slips                                                     |
| Payroll review, adjustment, or lock                    | Run payroll rows and salary slips                                                            |
| Leave create, approve, reject, or cancel               | Leave lists, balances, HR dashboard, and payroll impact                                      |
| Policy create, update, assignment, restore, or archive | Policy workspace, impact, audit, effective preview, and dependent payroll or attendance data |
| Staff appraisal mutation | Refresh active StaffAppraisals queries, retain no unused records and key requests by tenant and user. |
| Staff development mutation | Refresh the active account's development queries on success, loss of access or revision conflict. Keep an unconfirmed draft open on a transient failure. |

Development dialogs wait for their affected record or roster query to refresh after a successful save.
Dependent write actions stay disabled during a refresh so the next dialog opens with the latest revision.

## Contract rule

`src/redux/hr/payslip-api.ts` owns issued document metadata/PDFs, version history, delivery attempts, Send/Resend, school settings, payment recording, non-monetary detail replacement and unpaid correction read/start/calculate/review/cancel/apply contracts.
It uses the shared authenticated API service and invalidates salary-slip tags after mutations.
Payment recording also invalidates payroll views.
Correction application invalidates payroll views as well as document and correction queries.
`src/redux/hr/salary-payments-api.ts` owns the monthly salary payment list, bank sheet download, bulk payment recording and payment exception commands.
The payment view skips the separate issued-document list.
`use-payment-page.ts` requests the active month's selected status with one sort, indexed filters, search, `skipCount` and `maxResultCount` (25 by default, 100 maximum).
`totalCount` follows the filters while `summary` covers all three statuses for the month.
The actor and permission key scopes the local cache only.
`use-payment-selection.ts` keeps selections across pages, requests all matching unpaid rows through `POST /payroll/salary-payments/selection` and checks off-page IDs again before opening either batch dialog.
An incomplete response, changed eligibility or changed revision prevents applying an unchecked selection.
The separate HR table export job `hr-salary-payments` receives the active status and complete criteria for a masked Excel or PDF export.
Each bank sheet sends the reviewed document IDs, their opaque bank revisions and explicit confirmation for changed accounts.
The dialog rejects newer account revisions and requires another review before a fresh request.
The bank sheet is passed straight to the browser download, so full account numbers never enter the Redux store.
Recording and payment review invalidate salary-slip and payroll views.
Unchanged payment requests reuse a dialog-local idempotency key on retry.
An incomplete receipt or unknown outcome requires verification with the same evidence.
Unrecognized sheet or review states block the list until a successful refresh.
Payment references from the API are display-only masks.
The individual payslip uses `paymentExceptionPending` to prevent editing during a hold, including after refresh in an open dialog.
Correction controls consume recorded attendance, original totals, candidate components and concurrency stamps from the server.
An active correction can include `approval` with `required`, `approverName`, `canComplete` and `blockedCode` for the current user.
Calculate sends `adjustments` only when one-off amounts changed, as the complete list of editable lines.
Lines posted by other HR features are read-only and are never sent.
Run Payroll adjustments and correction edits use `isManualSalaryTds: true` only for a reviewed manual amount and `salaryTds` only for calculated withholding.
The server returns `MANUAL_SALARY_TDS` or `SALARY_TDS` as the adjustment source.
The editor preserves that distinction across label changes and a full-list correction, and keeps paid TDS read-only.
For a paid payslip the dialog offers earnings and deduction refunds only, and the API enforces the same limits.
The client cannot submit statutory amounts, totals or a conflicting calculation basis.
Current selection data, rather than retained previous query data, determines delivery history.
Delivery responses include `idempotencyKey` so the selected history can acknowledge a previously unconfirmed Send request.
An unconfirmed retry reuses its document-specific key; an explicit Resend after acknowledgment uses a new key.
Delivery responses retain requestedBy as audit identity and provide requestedByDisplayName resolved by the server within the school tenant.
The history label uses that name, or Unavailable/Not recorded when the corresponding fact is absent; it never looks up arbitrary user identities from the browser.
The employee/month selection and returned current document ID determine which stored artifact is displayed.
The client never regenerates an issued PDF or fabricates a fallback document after an API failure.
`payslip-pdf-viewer.tsx` renders that private stored-artifact URL with PDF.js and a worker bundled from the installed package.
The preview and print content contain those rendered PDF pages, not a second salary template.
Download retains the original stored bytes.

The durable payroll preview client is a pending coordinated release and requires the additive backend schema.
`src/screens/hr/payroll/run-payroll/use-payroll-preview-run.ts` owns month/run URL state, bounded polling, debounced search, and late-response protection.
Run Payroll delegates review, locking, and adjustment commands to the payroll command hook.
The register column builder owns table presentation, selection controls, and row action rendering.
The policy lifecycle hook owns archive, restore, and default commands and uses the existing policy impact confirmation.
Onboarding finalization builds form defaults and the submitted API request in separate modules.
The workbench still owns the selected period and staff selection, and the adjustments card renders the current staff draft.
The adjustment editor loads active earning options only while an authorized reviewed row is open and an earning is being edited. It sends the selected `earningComponentId` with the adjustment and retains it during edit. Register readiness blocks finalization when `payslipSchoolDetailsReady` is false.
The Run Payroll register reads the selected month through `/payroll/run/register` and passes the same criteria to the generic export.
Approval Workflow keeps its existing deferred header to prioritize the settings request.
On other direct HR entries the school year list and the signed-in user's scope with `yearsOnly=true` begin alongside session verification.
The header uses the same tenant and user cache key and leaves board and medium loading to screens that need them.
A year-only response cannot grant access to a board.
On direct entry to the Attendance Register or Staff Directory, the guarded page mounts before the navigation list and school branding.
The Directory retains its year picker during this render.
The direct register entry waits for the current session, year list and year scope in any order without waiting for the picker.
After the school session is verified, the register subscribes to the same tenant and navigation logo queries as the header while the presentation code loads.
The app shell owns the signed-in account's existing notification preferences read and passes its result to the toast provider.
Neither the header reads nor preferences gate the attendance query.
It checks the route, session and permissions again before dispatch and uses the mounted screen's query key.
If the current year cannot be proven, the screen retains control of year selection.
Expanding a staff row constructs its day details, and opening Profile loads the employee card.
Neither action is required for the first page of staff.
The HR access check renders no private content while the session is verified.
The authorized workbench starts school approval settings independently of year selection.
Once the period is ready, the default register request includes `compact=true` and `includePreview=true`.
Its `previewLookup.currentRun` describes the latest scoped attempt, which may differ from the completed register on display.
Linked preview IDs and running attempts still use the status endpoint.
Keep column headers visible during the combined read and withhold actions until the verified result arrives.
Section-only reviewers never mount register or preview reads.
The compact `registerItems` carry the displayed columns, review and submission state, issue codes and the adjustment flag that protects Unmark.
When the server omits `registerItems`, the client reads full `items` without requesting a second copy.
Opening a compact row requests the same register with `includePreview=true`, `month`, `academicYearId`, `employeeId`, `page=0` and `pageSize=1`.
Each drawer session and preview run has a separate cache key, and unused detail responses expire immediately.
The drawer checks the staff identity, month, preview and row state before displaying the breakdown.
Review, export and locking retain their existing permission and freshness checks.
The register cache key uses the actual request criteria.
When a current preview completes and the loaded page belongs to a different generation, the screen refreshes that page once before allowing generation-bound actions.
Only the requested generation can establish stale rows or complete the operator's calculation feedback.
`src/redux/runPayroll/payroll-approval-api.ts` reads workflow settings and submissions, reads section, role and eligible reviewer options, sends versioned commands and invalidates the payroll register after a successful mutation.
Save workflow sends one versioned `PUT /payroll/run/approval-settings/workflow` for the chosen mode, section routes, approvers and reason.
The authorized Payroll Settings link prefetches the same approval settings query on hover or focus.
Opening the editor within ten seconds reuses that response, and successful workflow writes invalidate it.
On direct entry the server hints that the browser can connect to the API while scripts load.
The page still waits for the school session and the existing payroll grants before requesting approval settings.
The workspace defers school branding, the academic selector and notification reads until the first settings result, an access decision, navigation away or a two-second deadline.
Opening the editor from another screen leaves the mounted header alone.
The section menu groups the complete options by `academicYearId` using the global year, without filtering saved routes or parsing labels.
Section review handoff reuses the selected generation and staff IDs.
The combined workflow checks `POST /payroll/run/section-options` for staff with multiple routes and sends their chosen section IDs in `sectionAssignments` to `POST /payroll/run/section-reviews`.
The combined progress table links each section submission to its principal submission by `cycleId`.
Returning part of a combined batch includes the chosen employee IDs in the decision and retry identity.
Run Payroll reads `GET /payroll/run/submissions/summary` for the selected month and academic year while the approval panel is closed.
The batch picker requests `GET /payroll/run/submissions/page` in groups of 25.
A notification passes `focusId` directly so links work beyond the first page.
Review-only and combined progress tables fetch the latest decisions across pages to keep their filters and totals complete.
The staff table uses `GET /payroll/run/submissions/{id}/staff` with a maximum of 100 rows per read.
When a combined return needs staff beyond the current table, the picker makes one `GET /payroll/run/submissions/{id}/return-roster?version=N` request.
It accepts only a current pending batch with the same ID, version and count, permission to return it and a complete list of distinct staff IDs.
It keeps only staff identity and review section details.
An unverified roster blocks submission.
Reopen the confirmation for a fresh read after a failure.
Handoff still checks the complete history for previous submissions and outstanding corrections.
The client drops unused counts, lists and batch details so reopening can select a new principal decision after another operator resubmits.
Only an HTTP 404 on a supported paging route enables the corresponding older read during rollout.
The return roster has no fallback to the salary detail pages.
Review-only access mounts the submissions inbox without loading the register, settings, summary or preview clients.
Salary totals, amount columns and review sheet actions require the server's `salaryVisible` flag and register access.
The same client reads scoped batch details and uses the server’s allowed actions.
The existing lock client accepts a section review override reason when an authorized payroll issuer provides it.
Pending review sheets reuse the HR table export client with an exact selection or submission version.
The monthly workbench consumes the background-run contract instead of invoking synchronous readiness calculations, and Payroll Overview reads `GET /api/payroll/run/overview`. Payroll Checks treats zero-count placeholders without a calculated preview as unavailable.

Staff attendance history maps the employee-wise lifecycle and approved half-day statuses from the backend contract and displays stored punch values as wall-clock times. The Leave Center staff selector includes the employee code in its searchable option label.
Weekly offs and unmarked days have their own labels and are not counted as absent.
Only the requested employee page is fetched, and the backend summary remains unfiltered.
Payroll Structure and Payslips staff pickers use `getEmployeeOptions` at `/employees/options`, returning only ID, name, status, and `hasMore`.
Payroll Structure requests 25 active staff per page; Payslips requests 10 staff per page without a status filter so historical staff remain selectable.
Both pickers use server search results directly and stable fetch callbacks to preserve the search debounce across renders.
The shared picker invalidates earlier requests as soon as input changes, blocks pagination until the first page resolves, cancels scheduled searches on unmount, and offers retry for failed pages while retaining completed pages.
The workbench keeps the last completed page visible during recalculation and disables review, adjustment, and locking until current results are available.
Salary calculation errors use the shared problem-details parser so allocation discrepancies include the server's gross, allocated amount, and difference.

Do not infer backend behavior from a client helper alone.
Confirm request and response behavior in `https://github.com/gyanmirai/Shikshamitra-BE/blob/main/docs/modules/hr/api.md` and backend `Application.Contracts/HR/**`.
The salary-template RTK Query client is `src/redux/hr/salary-template-api.ts`.
It owns the complete template list, active-template choices, active component catalog, atomic active create or update, calculation, version history, default selection, and archiving through the shared authenticated API service.
The calculation contract includes Monthly salary (GROSS) and Monthly cost to school (EMPLOYER_COST) salary bases, effective month, optional employee context, target variance, and ESI preview details.
The separate employee-independent `previewSalaryTemplate` mutation posts current rules to `/payroll/salary-templates/preview` without invalidating cached templates.
Create/update send the returned preview token with sample amount and effective month; saved-template employee calculations retain their existing endpoint and authorization.
Salary navigation protection compares editable fields and the registration forms against their saved values.
Late registration data, school coverage changes and automatic defaults can invalidate a preview without creating unsaved edits.
The compensation-revision client saves recurring results directly through the employee-scoped compensation endpoint, reads immutable history and readiness, and never converts system statutory preview lines into editable salary rows.
The ESIC Setup page and form share the `getEsiConfiguration` subscription.
When the form enables calculation for a valid month, `statutory-scheme-api.ts` reads that month's rule.
It also requests `GET /payroll/statutory-schemes/esi/attention?monthYear=MM-yyyy` when the saved version for the selected month enables calculation.
The initial staff status uses only the saved count and earning classification flag.
Review Staff posts the saved month and table filters to `/payroll/statutory-schemes/esi/impact-preview`.
Valid unsaved edits with calculation enabled use a separate impact request with `configurationDraft` after 500 ms without changes.
ESIC settings save directly with a concurrency stamp and idempotency key, without submitting a preview fingerprint.

ESIC saves invalidate payroll, payslip, salary setup, and statutory query tags.
Enrollment and exception changes invalidate the shared statutory tag so active attention and impact queries refresh.
Failed settings loads display an error instead of assuming ESIC is enabled.
The server owns the effective current month and derives compensation protection from the selected basis.

ESIC exception month inputs serialize to the first day of Start month and the inclusive last day of End month.
The existing EffectiveFrom and EffectiveTo contract remains date-based, with server validation of month boundaries.
Completed SUPERSEDED payroll runs may return their previous rows with IsCurrent false and CanLock false.
Cached rows never override the status response when determining whether payroll actions are available.

## HR display and import contracts

Staff wording is presentation-only; RTK Query URLs, field keys, tags, enums, and permission keys retain their employee identifiers.
Policy lookup APIs remain available to assignment previews and authenticated regression tests after removal of the standalone lookup page.
Attendance download columns are Staff Code and Staff Name, while the backend normalizes Staff and Employee header aliases into the existing employee fields.

## Paid correction settlement

The payslip RTK Query client exposes settlePayslipCorrection with correction ID, concurrency stamp, target month and preview run ID.
The settlement control reuses startPayrollPreview and getPayrollPreviewStatus rather than introducing another payroll calculator.
Use currentData and the active month/academic-year selection to prevent cached or interrupted target results enabling Apply settlement.
Invalidate payslip and payroll tags after an acknowledged settlement, then require the ordinary payroll regeneration/review workflow.

The payslip settings form adopts a completed successful settings read only when the draft is clean.
The form prepares the PDF renderer and one worker in parallel with settings retrieval.
Only the first sample viewer can claim the worker, and closing the page releases any unused worker.
The preview still uses the current presentation and only renders the PDF returned by the server.
An acknowledged save excludes the read that was already in flight, including a response arriving after a second consecutive save.
Pending or failed refreshes cannot replace the saved baseline with retained cache data.
Background refresh failure has its own Retry state and does not report an acknowledged write as failed.
Failed writes retain the draft and its idempotency key; transport and empty-response failures use concise settings-specific retry messages.

## Controlled employee account email

src/redux/hr/employee-account-email-api.ts exposes typed read and change operations through the shared authenticated API service.
GET /employees/{id}/account-email returns employeeEmail, accountEmail, userName, userId and the joint concurrencyToken.
PUT sends email, reason, confirmEmployeeVerified, concurrencyToken and an idempotencyKey retained for the same failed payload.
Only successful writes invalidate employee and salary-slip tags; failed writes retain the form and caches.
The backend [HR API contract](https://github.com/gyanmirai/Shikshamitra-BE/blob/main/docs/modules/hr/api.md) owns Identity synchronization, audit, permissions, scope, transaction and credential behavior.
No arbitrary payslip recipient or separate contact field is sent.

## Staff payroll profile integration

`src/redux/hr/employee-payroll-profile-api.ts` owns the typed profile-details PATCH and invalidates the existing employee/payroll tags.
PayrollProfileWorkspace owns the bank and attendance integration request.
It requires both Employee List View and Payroll Structure View.
Only Employee List editors with Payroll Structure Add can open the bank editor.
The RTK Query key separates editable and masked responses and discards unused details immediately.
Compensation and policy reads use their independent grants.
The personal information view shows PAN and Aadhaar only to Employee List editors.
Salary preview and revision requests send the selected jurisdiction as statutoryProfile.
Template previews and saves use the same field for the reviewed sample.
Professional tax rules send jurisdictionCode.
Salary changes reuse the compensation workspace; policy changes reuse direct employee override, disable-override, and impact-preview clients.
The backend owns permitted groups, atomic validation, and authorization in [HR API contracts](https://github.com/gyanmirai/Shikshamitra-BE/blob/main/docs/modules/hr/api.md).

## Enrollment and salary document clients

`src/redux/hr/statutory-profile-api.ts` owns effective profile reads/writes and the bounded registration readiness list.
Profile writes invalidate only the affected employee salary/profile tags and Run Payroll evidence.
`src/redux/hr/esi-configuration-api.ts` carries independent eligibility/calculation component IDs.
`src/redux/hr/payslip-api.ts` reads Institute Setup school details alongside document preferences.
Settings writes send presentation, automaticEmail, concurrencyStamp and idempotencyKey.
School identity fields are read-only and the form offers no payroll-specific logo upload.
School Identity cache invalidation refreshes the displayed document settings.
`src/redux/hr/hrReportsApi.ts` retains existing preview/export jobs for payroll_statement and payroll_register.
The salary document workspace uses the ordinary preview only without table criteria. Search, filters and sorting use the operational table request without launching a second preview. Monthly Payslips reuses matching issued-list data for up to 15 seconds on mount and still revalidates on focus or tag invalidation.
Salary save responses include the saved statutory profile so the editor adopts the new concurrency stamp atomically.

## Reporting workspace client

`src/redux/hr/hrReportingWorkspaceApi.ts` owns catalogue/options, template revisions, designer preview, private runs, captured rows, cancellation/retry, and downloads.
Template management requests the editable library; the generation chooser requests the published library.
The design catalogue loads only when opening design or report options.
History and captured-result routes request their own data without waiting for templates or the catalogue.
The generation form loads as a separate client chunk when opened.
HR route loading boundaries keep the shared application shell mounted and allow Next.js to prefetch the loading shell for dynamic routes.
Generation submits a template ID, revision, and declared parameters only.
The server resolves fixed rules and source permissions.
Client sorting/filtering is disabled on captured result pages to avoid applying conditions to only one page.
Staff choices use scoped server search and preserve selected labels.

## School CPD and staff self-service clients

The personal routes use `src/redux/hr/staff-self-service-api.ts` for capability, attendance, and current issued payslip reads and download.
Personal attendance and payslip screens hide data and PDF actions during refresh or after a failed read.
The account menu retains attendance and payslip availability for 30 seconds after closing, keyed by tenant and user.
It rechecks on every open and offers a retry if the check fails.
Changing the signed-in tenant or staff account resets the selected date, payslip page and download status before the new queries run.
The training workspace uses `src/redux/hr/school-cpd-api.ts` and its `SchoolCpd` invalidation tag for periods, population, records and progress.
Both clients key query data by the authenticated session owner and discard unused cached results.
Documents download directly through the authenticated transport, with no PDF or workbook binary cached in Redux.
The client discards a pending download response if the authenticated session ends or the account changes before the file opens.

## Employee salary summary client

compensation-revision-api.ts exposes getSalarySummary for GET /payroll/employees/{employeeId}/salary-summary with month=YYYY-MM.
The response supplies full-month totals, recurring lines and server-authored PF/ESIC/PT decisions without registration identifiers.
Salary setup, employee payroll registration and statutory settings invalidate this read model through the existing RTK Query tag families.
Salary-template calculations return the same statutory-summary contract for preview presentation.
The frontend does not calculate financial totals or infer eligibility from registration-number presence.

## Shared HR table exports

`src/redux/hr/hrTableExportApi.ts` owns create, status, cancel and authenticated download calls under `/api/hr/table-exports`.
`use-hr-table-export.ts` captures the current query and ordered data columns, polls a background capture and downloads only a completed file.
The export waiter checks after 350 ms, 700 ms and 1,400 ms, then every two seconds while pending.
Where supported, the Excel click asks for a destination before submitting the job.
Dismissing the picker skips submission.
The authenticated transfer checks file type, nonempty content and any available unencoded length.
It writes directly to the selected file with backpressure and closes it only after a final session check.
Browsers without a usable picker and PDF exports use a Blob download.
It discards the file if the school, operator or session changes during transfer.
Neither file bytes nor temporary download URLs enter the Redux cache.
Cancel export requests cancellation while a job is pending and aborts the browser transfer once a file is ready.
Closing the table also aborts an active transfer.
Captured report history, run metadata and result pages leave the query cache after their final subscriber leaves, so revisiting a page checks current access again.
Paginated sources never collect pages in the browser for export.
`use-report-preview-export.ts` captures an unsaved definition through the Build-protected pipeline before exporting the complete captured result.
Backend API and access ownership are documented in `../../../Shikshamitra-BE/docs/modules/hr/references/hr-table-exports.md`.

## Named ESIC policy contracts

`src/redux/hr/esi-policy-api.ts` owns policy list/options, create, immutable version creation and archive calls under `/payroll/statutory-schemes/esi/policies`.
The salary editor prefetches the ESIC policy options used by the form.
Once the employee read succeeds, the editor starts the statutory profile request alongside pending salary history, with the requested month or the school's default.
PF rules load for the effective month after coverage and applicability checks.
Writes carry concurrency and idempotency values and invalidate statutory, template, salary, employee-payroll and Run Payroll caches.
Template defaults use `defaultEsiManagementMode`, `defaultEsiPolicyId` and `defaultEsiExternalReason`.
Calculation and compensation contracts use `esiManagementMode`, `esiPolicyId` and `esiExternalReason`.
Preview signatures include all three values; salary-template save additionally binds them to the server preview token.
Calculation responses include selected policy identity, resolved rule/version and contribution breakdown.
Backend policy invariants and migration ownership live in [HR API contracts](https://github.com/gyanmirai/Shikshamitra-BE/blob/main/docs/modules/hr/api.md).

### Reporting table criteria

Report history and captured rows use POST query endpoints with typed search, column filters, sorting and pagination.
The table view state lives in the page URL and is restored by reload and browser history.
`useHrTableExport` captures the same report criteria and visible ordered columns for complete server exports.
Template management and template selection use the shared table over the accessible library.


### Leave impact and version history

`leaveApi.ts` posts exact proposals and academic-year/date scope to `/leave-policies/impact/preview`. Its separate nullable metric contract distinguishes calculated zero, unavailable and uncalculated outcomes. Detail pages post the same assessment/fingerprint to `/leave-policies/impact/details`; totals distinguish accessible and redacted records. Owning employee/request/payroll read grants still apply. Errors and stale assessments require refresh, never a zero fallback.

Active edits/default replacement attach `X-HR-Policy-Impact-Token`; edits carry the reviewed `impactScope` in the body, and default/archive actions carry `X-HR-Leave-Impact-Scope`. The server revalidates the proposal and current state. `hr-policy-api.ts` extends only the shared version type with `leave`; history/compare use existing Leave View and new-draft restore uses existing Leave Add. Restore invalidates the leave policy cache. Leave history calls its authorized direct version endpoint and does not use the generic table-query/export grant.

### Operational table criteria

`hrOperationalTableApi.ts` and `use-hr-table-query.ts` provide the shared typed query adapter for operational HR table instances, including Register and I-card staff selection. Existing readers remain the unfiltered fast path. Active header criteria use POST `/hr/table-query` with the canonical domain query, typed criteria and zero-based offset/size. Raw response envelopes preserve existing mappers and editing metadata. The field catalog gates header controls; the backend independently validates fields and types. Own mutation tags invalidate criteria views. `useHrTableExport` sends matching criteria and visible columns to the existing complete export workflow. Register retains its native period/division/domain scope and uses the same typed header-criteria path; I-card staff selection reuses the existing authorized employee reader with a narrow field allowlist. Captured reporting retains its owning contract.

The [column capability matrix](references/hr-column-capabilities.md) enumerates every discovered data column and dynamic schema. `staff-directory-column-capabilities.ts` supplies the real directory labels/filter types to the screen and its browser contract. Shared headers show an unsorted neutral affordance, preserve categorical choices and retain explicit computed search accessors without raw fallback.

## Employee Work Shifts

src/redux/hr/work-shifts-api.ts owns HR catalogue, active options and employee assignment APIs.
EmployeeWorkShift and EmployeeShiftAssignment cache tags are independent of the school Shift tag.
Employee creation sends initialWorkShiftAssignment with a workShiftId and effectiveFrom date.
Profile updates do not send a schedule change.
See [backend contracts](https://github.com/gyanmirai/Shikshamitra-BE/blob/main/docs/modules/hr/api.md) for validation and ownership.


## Staff personal-info preservation

`personal-info-update-payload.ts` builds create, profile update, and family requests for both employee forms.
Only creation sends the initial shift assignment.
The family editor treats an untouched India default as an empty contact and sends null to clear an empty relation.
Personal and family cards use `profile-card-actions.ts` to save the selected fields together with the saved values of other cards on the same tab.
`use-profile-forms.ts` keeps separate drafts, saved values and pending writes for each staff profile tab.
Copying a staff address into a family card reads the saved address and excludes unsaved personal changes.
Family and work history reads supply an ETag that stays with the draft until a successful save or explicit reload.
Both staff editors send this version in `If-Match` and require a readable version before editing existing records.
On 412 or 428 the profile keeps local edits until the user chooses to discard them and reload.
Cancel restores only the selected card or work history section.
Creation and photo replacements send multipart form data with `Data` and the selected `ProfilePicture`.
Personal information updates without a new photo use JSON.
Saved staff photos load through an authenticated `GET /employees/{id}/profile-picture` when a photo is available.
`use-employee-photo.ts` owns the preview URL and cancels stale reads on employee or session changes.
Photo bytes and local object URLs stay outside Redux.
The directory and profile editors block saving while a photo loads and discard late reads after cancellation, a staff change or a newer selection.
Failed saves leave edits open for correction.
Profile and public onboarding share `staff-location-validation.ts` for optional state and country fields.
Use `staff-record-integrity.test.ts` and `staff-record-editor.test.tsx` to verify incomplete rows, calendar dates and cancellation.

Both the Staff Directory edit form and profile Information tab use `personalInformationInitialValues` from `src/screens/hr/employee/personal-info-initial-values.ts` (re-exported by `employee-form.tsx`) and the shared update payload builder.
`personal-info-update-payload.ts` and `work-experience-payload.ts` send calendar-only `YYYY-MM-DD` values for date of birth, date of joining and work-experience dates. Edit forms and the directory read these values with the shared `date-only` utilities.
The shared address selector uses `city-catalog.ts` to filter district-only Gujarat entries, consolidate known aliases and retain distinct towns with district qualifiers. Existing saved city values remain editable without automatically rewriting them.
`personal-info-supplementary-fields.ts` retains loaded designation, qualification, and identification-mark values, including explicit nulls, without inventing blank defaults for fields absent from a response.
The update builder includes known values and leaves undefined fields out of serialized JSON.
The [backend personal-info contract](https://github.com/gyanmirai/Shikshamitra-BE/blob/main/docs/modules/hr/api.md#employee-api-families) owns omission-versus-clear behavior for older clients.
Run `npm test -- src/screens/hr/employee/personal-info-update-payload.test.ts` for saved-value round trips, null/empty clearing, partial responses, and stale-form resets.
