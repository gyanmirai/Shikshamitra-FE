---
module: hr
domain: workflows
content_type: Reference
status: canonical
updated_on: 2027-01-02
owner: frontend-team
audience: humans-and-agents
---

## Review ESIC policy archive

Open Archive from an eligible ESIC policy. The confirmation loads a fresh dependency review; archive stays disabled while loading, after a load failure, or while live templates select the policy. Review template names/version/status and the separately recorded policy version start/expiry dates. These use `effectiveFrom`/`effectiveTo`, never the successor-derived `appliesUntil`, and do not establish activity or payroll availability. A missing expiry is labeled "no recorded end date". Templates have no effective date range. Save a reviewed usable replacement for the relevant salary month in each live template, or archive an unused template, then reopen the review. Cancel leaves records unchanged. For an unused policy, explicitly choose Archive policy; dismissal and repeated submission are locked until the server responds. Failed writes retain the error and refresh the review. Existing archived selections are not automatically repaired; existing staff payroll and history retain their versions.

# Trace HR frontend workflows

TL;DR: use this page to connect HR screens, clients, and browser tests.

## Desktop lists and payroll navigation

Show the page title once when the only breadcrumb repeats the heading.
Keep navigable ancestors and the current item on detail screens.
Use one spacing unit between the filter card and table, including any reserved refresh space.
The [Staff Directory](../../src/screens/hr/employee/employee.tsx) offers Add staff to authorized users on first use.
On phones and tablets, use the step selector above the staff form to return to a completed step.
In a staff profile, Calendar shows the school events and holidays visible to the signed-in viewer under their own calendar permissions.
The Communication and Library tabs explain that individual history is unavailable in the profile.
Authorized users can open school announcements and the library member directory from these tabs.
Those destinations follow the signed-in user's access and do not automatically select a staff record.
Without an academic year, the calendar prompts the viewer to select one before loading events.
Opening an event or holiday type filter loads its full list, including later pages.
If a page fails, reopen that filter to retry.
Event and holiday forms offer all active types and retain a previously saved retired type when editing.
The forms load audience group names across all pages for the selected school and year.
If a saved group is unavailable or the school context changes, the editor stops so saving cannot silently remove an audience.
Selecting a staff member does not grant access to that person's private agenda.
Clearing search and filters returns to the first page and preserves the page size.
The [desktop checks](../../e2e/hr/hr-ui-polish.guest.spec.ts) cover the directory at 1280 and 1440 pixels.

Open payroll takes the user to Run Payroll from Payroll Overview or Payroll Dashboard.
Payroll Overview passes the selected month.
Generate payroll remains a separate action.

## Recover from HR validation errors

Staff Directory and onboarding share [staff contact and date checks](../../src/screens/hr/employee/staff-personal-validation.ts).
Keep correctable errors beside the relevant controls and preserve the draft when a save fails.
The [HR recovery dialog](../../src/screens/hr/recovery/hr-recovery-provider.tsx) groups server validation by field and suppresses repeated field and message pairs.
Use [HR failure handling](../../src/screens/hr/recovery/hr-failure.ts) for report failures and payroll adjustments to keep technical diagnostics out of user guidance.

## Attendance import history

The [history screen](../../src/screens/hr/biometricAttendance/index.tsx) uses each result's `hasFullBatchScope` and `canDownloadFile` flags from the [import API](https://github.com/gyanmirai/Shikshamitra-BE/blob/main/docs/modules/hr/api.md).
View Details remains available on mixed batches and shows only the staff rows the server returns.
The lock column shows a read-only status when a change is unavailable.
View-only staff can download permitted files and reports.
Upload and row edits require the Biometric Attendance Add grant, and only confirmed, unlocked batches accept row edits.
The [browser suite](../../e2e/hr/hr-attendance-import.guest.spec.ts) covers mixed batches, view-only actions, preview and recovery.
Backend workflow rules are canonical in `https://github.com/gyanmirai/Shikshamitra-BE/blob/main/docs/modules/hr/workflows.md`.

## Device events

In Device Integration, select **Review device events** to review all school dates independently of the import month.
School-wide Biometric Attendance View access is required.
Filter the [drawer](../../src/screens/hr/biometricAttendance/device-events-drawer.tsx) by Pending, Failed or Applied.
Check the range and total for the selected status and use **Refresh** to recheck the current page.
Pending events await the opposite punch from the same provider or a recheck after an interruption.
An ordered pair can mark an unmarked scheduled day under Integrated capture.
Check the attendance date and the time zone shown beside each punch.
Resolve conflicting punches and existing marks through the attendance register.
When the server permits a retry and the operator has Add permission, confirm **Retry event** after resolving the cause.
If the response is interrupted, check the refreshed status before retrying.

## Attendance email

Open **Notification** then **Attendance** with school-wide Notification View access.
Enable each desired status with Notification Add permission or disable it with Notification Delete permission.
Only future attendance changes can queue a message for the marked employee through their current active school login.
One employee can receive at most one message per attendance date and status.
Disabling a rule cancels pending work at the next processing attempt and cannot recall mail already in flight.
Delivery History separates the attendance date from the queue time and shows Pending, Processing, Accepted by provider, Cancelled, Failed or Uncertain.
Choose **Pending** under **Delivery status** for the oldest waiting messages first.
Waiting times are estimates based on the browser clock at the last refresh.
Choose **Refresh** to check the current page or **First page** if the queue has shrunk.
All other views show the newest messages first.
Provider acceptance does not confirm receipt.
Ask the mail administrator to check provider records for uncertain outcomes before contacting the employee again.

## Check HR delivery

Open **Notification** then **Delivery History** with school-wide Notification View permission.
Choose a school total to see that status across HR events and attendance emails.
Use **Delivery status**, **Source** and **Channel** to narrow the list.
Pending shows the oldest queued records first.
**Accepted by provider** does not prove mailbox receipt.
For **Uncertain**, check provider records before contacting the employee again.
For **Failed**, correct the cause first and use **Retry** only if available.
Refresh after a retry to check progress.

With Notification Add permission you can also use **Send test email** on **HR Events** when delivery and email are configured.
Choose **Send to me** and check your verified school login mailbox.
The test does not send staff data or apply draft settings.

## HR event notifications

**Notification** opens on **HR Events** for staff with school-wide Notification View access.
Search by event, category or recipient group and filter by the saved delivery choice.
**Preview** shows an example with fictional values and sends nothing.
**Channels** explains delivery availability, email setup and the planned WhatsApp and SMS channels.
See the [channel checklist](https://github.com/gyanmirai/Shikshamitra-BE/blob/main/docs/modules/hr/references/notification-channels.md).

Notification Add permission is required to change events.
Start with **In app** and add **Email** where supported and configured.
Turning off **In app** also stops that event's email.
Issued and corrected payslips use their own email process.
Group actions apply only to the eligible matching events in that section.
**In app only** turns on matching events and clears event emails.
The footer counts all unsaved changes, including hidden events.
Choose **Review changes** to compare saved and proposed delivery, then **Save changes** to update the school in one operation.
Only new events use the changes.
**Discard** clears the draft after confirmation.
If settings change during editing, compare the latest values and choose **Use saved** or **Keep draft** before trying again.
Removed rules cannot be reactivated here.

Notices open the exact record from the bell or inbox.
A leave notice opens the request in Leave Center approvals with **Approve**, **Reject** or **Review balance credit** when the viewer may act.
The employee's own notice opens the request in My Leave.
Payroll notices open the batch, payslip correction notices open the employee's payslip for that month, and appraisal notices open the review.
Closing the record removes only its own value from the address, so the current filters remain.

## Staff profile replacements

Both Add Staff and the profile editor require a name when contact, occupation or address details are entered for a relative.
A blank relative with only the default India selection sends an explicit clear.
Clear the entire row to remove a contact.
Each work history row needs an organization, designation and start date.
Dates cannot exceed today in India.
An assignment can start and finish on the same day or remain open without an end date.
Changing country clears the previous state and city.
Older work history can show the original address alongside the fields inferred from it.
Check the location before saving because historical commas may separate fields or form part of a name.
Family and work history edits carry the version read when the editor opened.
If another editor saved first, keep a copy of the draft and reload the current record before applying the changes.
Cancel restores the loaded or last saved data.

## Core workflows

Staff policy overrides and policy assignments search active payroll, attendance and leave policies in academic-year pages of 25.
Opening or retrying a search retains the selected names and IDs, including choices outside the first page.
Leave search requires the leave policy view grant.
Staff targeting and group preview samples use the paged employee options API.
Group targeting searches the current academic year and requests member counts without member details.
Lookups support retries and ignore responses from a previous session.
Large work-calendar catalogs support remote search while a linked calendar outside the first page is fetched by ID for the current year.
Review the assignment impact before confirming an override.

Inactive turns off sign-in and ends open sessions immediately, and marking the person Active again turns sign-in back on.
New hires waiting for activation keep their setup login until someone saves Inactive for them.
Left and Retired immediately disable sign-in for the linked account and cannot be reversed from Change Status.
Check the effective date and remarks before saving.
The dialog lists attendance, leave and locked pay after the chosen day, and Update stays disabled until that check finishes.
The directory and service book omit Change Status for completed exits.
The employee status dialog shows advisory Library clearance when Left or Retired is selected.
Saving the exit records the final Service Book milestone with the effective date as the last working day.
Follow up separately in the [Service Book](#staff-service-book).

For a returning employee, choose **Rehire Staff** from the latest exited row after its last working day.
This requires Staff Directory View, Add and Edit.
The blank form links a new period and requires matching identity details and a new joining date no later than today in India.
Complete payroll setup and verify permissions before approving access through **Change Status**.
The previous period stays closed and its personal details and account email are read-only.
The returning employee’s date of birth, joining date, PAN and Aadhaar are fixed for the new period.

For a reviewed row in Run Payroll, open the employee and select Salary TDS under Payroll-only adjustments.
The option appears when the server has published rules for the selected month.
The preview comes from the server and the saved deduction must match its rule and amount.
Enter the reviewed gross salary projection and whole rupees already withheld by all employers through the prior month.
Check annual tax and this month's allocation, confirm the tax case and add the adjustment.
Changing either input clears the confirmation.
Repeat with current totals each month, including the final March reconciliation.
Choose **Manual salary TDS** for cases when no rules are available for the selected month or with exceptions.
Enter the verified amount and explain how it was checked.
An ordinary deduction with a reserved tax name cannot be used to record withholding.
A zero calculation needs no posting.
**TDS review required** blocks locking when estimated salary for the tax year suggests tax is due or the estimate exceeds the supported calculation range.
Open the employee from Run Payroll, then add a TDS adjustment to a reviewed row or enter a reason and select **Record no TDS due**.
The reason lasts for the tax year and the review returns if the estimated salary rises.
Recording a reason needs payroll adjustment permission and recalculates payroll.
**Manual TDS review required** blocks locking when no rules are available for the selected month.
Check the April to March period shown in the staff drawer.
A recurring TDS line alone does not complete the review.
Reconcile it first, then add **Manual salary TDS** to the reviewed row or record why no further TDS is due.
Use the same manual option under **One-off amounts** when correcting an unpaid payslip.
Adjust TDS on an already paid payslip in the next open payroll.
The leave settlement panel prevents early finalization and warns an operator whose own payout is included.
Mark every scheduled day present or absent before review and lock, accounting for any portion covered by approved leave.
Attendance policies use a 2x overtime multiplier by default and display an eligibility warning for 1.5x.
Onboarding and staff edits check for a 12-digit Aadhaar number starting with 2 through 9.
Removing a manual adjustment requires confirmation of its name, amount and type on the current preview.
PF codes accept uppercase letters, hyphens and underscores, including `STD-PF`.

Professional Tax retains entered two-decimal amounts, displays failed save feedback inline, and closes only after a successful create/update. Fields and dismissal remain locked while saving; standalone dismissal/reload protects dirty drafts. The same editor reports dirty, busy, and save state to the HR setup wizard and uses the wizard's existing footer. Payroll day-calculation labels render as complete selectable cards using theme colors. Synthetic coverage: `tests/browser/payroll-policy-drawer.config.ts` and `professional-tax.test.tsx`.

Standalone earnings and deductions use shared section cards and responsive header actions while retaining their permission checks, current-row sessions, calculation-base lookups, and update-impact confirmations. ESIC creation, new versions and saved version details use right-side drawers; the separate archive dependency review remains unchanged. In the HR wizard, ESIC and leave editors stay inline and use the wizard's save/footer and dirty-state owner.

Leave creation, editing and duplication retain their parent table in a drawer. Dirty dismissal preserves the entered draft until explicit discard, and failed saves release the busy lock without clearing values. Manual holidays open a supporting drawer that adds to the unsaved calendar draft. Version restoration and assignment-conflict details use supporting drawers while retaining fresh-version resolution, operation locks and their history/impact parent context. The focused synthetic browser configuration uses port 4218 and covers these paths without school persistence.

Staff Onboarding invites use Organization / work assignment: Specific organization(s), School-wide / not tied to an academic organization, or Decide later. The shared searchable multiselect shows full Board–Medium–Stage labels for the visible academic year. Loading, empty scope, failed lookup with Retry, and unavailable saved selections remain distinct; failed reads retain the draft and block specific assignments. The compact section uses full-label mode cards, a visible academic year, a readable selected-organization summary and neutral legacy reference text.

Candidate, application detail/list and HR review show the saved assignment. The Review step lets HR revise it and requires explicit confirmation below the reviewed selection before continuing/finalizing. Lookup invalidation clears prior confirmation; recovery requires HR to confirm again. Confirmation refreshes display labels from the current scoped catalogue; requests send only mode, academic-year ID and organization IDs. The picker enforces the server limit of 100 distinct organizations. Choosing another year clears specific selections only through the explicit Use current year action. Functional Department stays separate; legacy invitation text is labeled and never prefilled into that field. Assignment does not prefill Academic Permission. See the [backend contract](https://github.com/gyanmirai/Shikshamitra-BE/blob/main/docs/modules/hr/api.md#application-work-assignment) for validation and release order.

For register layout, filter composition and synthetic browser checks, see [Attendance register workspace](references/attendance-register-workspace.md).

Mark Attendance preserves the status loaded for each staff row. Pending can undo a local mark only when that row was originally unmarked; it cannot clear already saved attendance. Approved-leave rows are read-only in this screen, including time and remarks, with guidance to update the leave request first. Bulk marking skips those rows and disables an action when it cannot change any eligible row.

Use this map to find the first screen and client:

| Workflow                   | Screen entry                                                                | Main client                                  |
| -------------------------- | --------------------------------------------------------------------------- | -------------------------------------------- |
| Employee onboarding        | `/hr/employee/onboarding`                                                   | `employeeOnboardingApi.ts`                   |
| HR leadership dashboard    | `/hr/dashboard`                                                             | `hrOperationalDashboardApi.ts`           |
| Employee profile update    | Employee list and profile tabs                                              | `employeeApi.ts`                             |
| Employee profile dashboard | Employee profile Dashboard tab       | `employeeApi.ts`                             |
| Employee documents         | Employee profile documents tab                                              | `employeeApi.ts`                             |
| I-card generation          | `/hr/i-card`                                                                | `employee-icard-template-api.ts`             |

| Payroll component setup    | `/hr/payroll/setting/*`                                                     | `employee-payroll-api.ts`                    |
| ESI statutory setup        | `/hr/payroll/setting/statutory-schemes`                                     | `esi-configuration-api.ts`, `statutory-scheme-api.ts` |
| Compensation revisions     | `/hr/payroll/structure`                                                     | `compensation-revision-api.ts`                |
| One-time adjustments | Monthly payroll from the salary editor | `src/screens/hr/payroll/structure/salary-editor-screen.tsx` |
| Payroll run                | `/hr/payroll/run-payroll`                                                   | `runPayrollApi.ts`                           |
| Monthly Payslips           | `/hr/payroll/payslip-generation`     | `runPayrollApi.ts` |
| Employee Statements        | `/hr/payroll/employee-statements`    | `hrReportsApi.ts` |
| School Payroll Register    | `/hr/payroll/school-payroll-register` | `hrReportsApi.ts` |
| Manual attendance          | `/hr/manual-attendance`                                                     | `attendanceApi.ts`                           |
| Attendance tracking        | `/hr/attendance-tracking`                                                   | `attendanceRegisterApi.ts`, `attendanceApi.ts` |
| Attendance import          | Device or file import screens                                               | `attendanceApi.ts`, `attendanceImportApi.ts` |
| Leave policy setup         | `/hr/leave-policies`                                                        | `leaveApi.ts`                                |
| Leave request and approval | `/hr/apply-leave`, `/hr/leave-approvals`, `/hr/leave-center`                | `leaveApi.ts`                                |
| Policy management          | `/hr/calendars`, `/hr/payrollPolicies`, `/hr/attendance`, `/hr/assignments` | `hr-policy-api.ts`                           |
| Staff Appraisals | `/hr/professional-management/appraisals` | `appraisals-api.ts` |
| Staff development | `/hr/professional-management/**` | `teacher-performance-pilot-api.ts` |
| HR reports                 | `/hr/reports`                                                               | `hrReportingWorkspaceApi.ts`                 |

## Staff development

Open My Work with the applicable personal growth or CPD permission and one active linked employee record in scope.
Select Start my plan to create the current academic year's record when the school has not assigned a mentor.
Record a personal goal, follow up and close it, or defer it with a reason.
For coached goals, the assigned mentor agrees the proposal, saves a private observation and explicitly shares it before follow-up.
Development Setup lets authorized managers configure the current period, assign mentors and close records.
A replacement mentor needs a shared handover to see the summary of the previous observation.
Once the school has CPD reporting periods, follow My training for personal submissions and School CPD for review.
Only the school's configured period participants and reporting rules apply there.

## Staff Appraisals

See [approval, feedback and improvement workflows](references/appraisal-workflows.md).

Choose an academic year, then search by cycle or staff and filter by status.
Open a row to fetch its current review, next permitted action and history.
The review table uses server paging and keeps confidential data out of exports.
Managers select New cycle to configure dates, adapt an English or Gujarati example or build their own criteria, and add staff assignments.
Confirm the launch only after checking the fixed criteria, weights and review period.
Managers can add up to 100 staff per batch by opening an eligible review and choosing Add staff to cycle.
Each batch uses the original cycle settings.
Reviews of staff who have left or retired are marked read-only for eligible managers.
Use Reassign reviewer with a reason if responsibility changes before assessment.
Staff submit reflections and reviewers record evidence, scores, feedback and development plans.
A separate manager publishes the assessment.
Staff acknowledge or dispute published reviews.
An independent resolver records a decision and can correct ratings, preserving the originals.
Coaching notes and CPD records remain separate.

## Staff card designs

New staff templates start with the Staff Professional front and back.
Existing templates retain their saved design; legacy field-only templates use the existing adapter.
Designer keeps the preview in a bounded region beside the independently scrolling configuration panel, or above it on narrow screens.
Phones use a compact step summary and a horizontally scrolling command bar with zoom and Fit first. Fit follows workspace resizing until a manual zoom is chosen.
The studio command bar, tool rail and visible layer list support direct canvas selection, moving, resizing and rotation, with undo/redo, duplication, grouping, ordering, alignment and zoom.
School, Layout, Elements and Print tabs retain the existing configuration controls.
School Identity inheritance, custom logo upload, and the option to hide the logo remain organization-aware.

Select staff in Employee, then return to Designer and choose the Preview person to edit that cardholder's photo.
On phones, Photo opens a compact cardholder chooser and Edit photo action.
The local dialog provides aspect crop presets, position/zoom, rotation/flips, tone adjustments, original comparison, reset, transparent/solid background and erase/restore mask brushes.
Remove background explicitly loads a portrait model for on-device matting, with progress, cancellation and retry after failure.
Inspect hair and edges before applying; portrait matting does not guarantee suitable results for non-person graphics.
Applied copies appear in the selected person's Designer and Review/Export preview, and are sent only for selected PDF records.
Profile photos and reusable templates retain their original data; personal photo drafts remain dirty after saving the template.
Deselection removes the corresponding edit, and organization/academic context changes clear the scoped photo drafts.

Finished width and height are configured in millimetres independently of the design canvas and preview size. Review and Export show both configured sides and the calculated A4 capacity. Paper size, margins, gaps, bleed, safe inset, output side, duplex flip, back rotation, and alignment offsets are configured in Designer. Geometry errors block saving and export with corrective guidance.

Organization changes clear staff selection. Staff pagination and filtering retain explicitly selected cards, and the preview offers one card or a searchable list of selected staff. A global academic-year change retains the original draft and blocks save/export until that year is restored or the operator closes and discards the draft. Missing sample values and images remain visibly unavailable. Back and internal navigation use the shared unsaved-change confirmation; save, upload, and export lock the editor until settlement. Failed saves retain the draft. Exporting a PDF does not record physical printing or distribution.

## Leave Center balance and history

In Leave Calendar, select a medium stage to narrow the current year’s staff before the server counts and pages results.
Search **Medium stage** by board, medium or stage, then choose **All medium stages** to clear the filter.
Changing the school year resets the selection.
If only part of the range loads, check a shorter period before relying on the results.
Changing the date range or filter, or closing the calendar, cancels obsolete page requests.
If the stage list fails, **Retry stages** requests only that list and keeps the current leave events visible.

My Leave reads the signed-in staff member without a selectable employee ID.
A rejected link or forbidden request hides cached history and balances and directs the user to HR.
Only a staff-link error asks HR to verify the profile link.

When shift-relative half days are enabled, choose First half or Second half once and review the displayed leave and work hours.
If the shift or time zone changes before confirmation, reload the displayed hours and confirm the updated choice.
Approved hours remain visible in the request even if the employee's shift changes later.

My Balance uses compact leave-type cards with the shared section header, contextual help, balance status, entitlement-usage bar, and grouped used/pending days.
Finite leave cards reveal accrued days through Balance details; unlimited types explain their unbounded tracking in the same disclosure.
Apply Leave and the active panel actions share the contained tab row, with actions wrapping below the tabs on narrow screens.
Apply Leave from My Balance opens the existing request dialog in My Requests.
For half-day leave, turn on **Half day** and select **Morning** or **Afternoon** in **Half-day session**.
The session appears in **View Leave Request** for staff and approvers.
A missing allocation shows one scoped message, while loading, failed reads, and missing academic-year or employee context remain distinct states.
My Requests owns the single searchable request/history table, including applied date, reason, status, existing request actions, and export.
Submitted By, Organization, and Remarks remain available through Columns without crowding the default request view.
View Calendar opens read-only Month, Week, and Agenda views with leave shown through its final day.
The calendar uses the available desktop workspace height and scrolls within the calendar when needed.
Failed calendar reads show a persistent Retry action for the currently visible date range.
If a request's detail read fails, its dialog stays open and offers Retry for temporary errors.
Unavailable requests show the access or availability message in place of the detail fields.
The staff-profile leave tab retains its existing employee-specific history.

Leave Center opens Team for leave reviewers and My Balance for everyone else.
Team lists requests to decide and approved absences for the next 14 days, without leave reasons.
Approvals shows pending requests across the selected academic year.
Month narrows the rows and export to a single month.
Locked payroll prevents leave approval and cancellation for affected dates.
End leave early is available on another person's approved leave that covers more than one day.
Enter the first day back at work and a reason.
Days in a locked payroll month show as Credit pending until a different person chooses Review balance credit and approves or declines them.
Use the Credit pending status to list those requests.
The request details show the return date, original end date, returned days and credit decision.
HR can enter past dates when applying for another person, while everyone's own leave starts today or later.

Approving unpaid leave on days already marked as worked shows those dates and warns that their pay would be removed.
Approve anyway confirms exactly those dates.
Apply Leave shows the same warning with Submit anyway when the unpaid rule needs no approval, and changing the request asks again.

Apply Leave reads the selected paid-type rule from the current staff/date policy preview for minimum notice, including zero-day and one-day rules. Keep candidate dates selectable: one date's notice requirement must not become a global calendar minimum that hides another date with a different effective policy. Validate the selected date only against its own resolved preview, refresh notice errors when that preview changes, and retain the no-past-date picker rule for the signed-in person's own leave. Loading or failed previews remain submission prerequisites. Requested days and balance warnings are advisory estimates: the server validates the request-date policy and staff work calendar, including weekends and holidays. A local estimate must not block submission; server notice and balance errors stay attached to the draft.

## HR setup wizard

Authorized operators open **Check HR setup** from the HR dashboard when they want to review school configuration.
The dashboard shows the last valid result for the selected academic year when it is available.
Configuration changes or a new statutory month make the check due again.
The wizard opens at the first unresolved step and marks usable existing configuration complete without requiring acknowledgement.
Checklist steps use shared section cards with readable saved-state labels, step headings and completion counts.
A muted summary header explains the setup purpose and confirms that saved progress is available when the user returns.
On tablet and desktop, the horizontal stepper centers the connectors on the step markers and labels completed and in-progress steps.
Checklists, embedded editors and completion share the same viewport-bounded height, with a fixed header, navigation and footer and one scrolling body.
Phones use the full viewport and show the current step and its position as text.
The overall progress bar counts only server-reported ready checks; navigating between steps does not increase completion, and read failures do not display completion progress.
Unfinished items appear first and completed items can be expanded for review.
An intentional zero-day allocation can pass readiness while the warning remains visible on the policy step and completion screen.
**Review Default Leave Policy** opens the existing active default.
If it disappears, recheck setup before editing.
An operator with edit access alone needs a non-archived policy to configure leave.
Optional deductions remain separate from required checks.
Users can configure shifts, policies and calendars, earning components, and salary templates through embedded versions of the existing editors.
The Earning Components step also exposes optional deduction setup to operators with exact Deduction Components View and Add access, including before a template exists. Deductions are not an additional readiness requirement.
Salary Template's Add Earning and Add Deduction actions open the shared modal picker above the wizard. Empty catalogues and components already added have visible guidance. Authorized operators can create another component within setup and return to the mounted salary draft; reopening the picker shows refreshed choices. Cancelling the picker preserves the draft and returns focus to its launcher.
Both component pickers use a compact Component Details section, a required searchable Payroll component field, and Cancel/Submit actions.
Outside the wizard, the matching component setup page opens in a new tab; choices refresh automatically when the picker opens and after returning, without a routine Refresh setup button or persistent success message.
Refresh waits while salary preview or save is pending, preserves valid selections and template entries, and invalidates the previous salary preview.
Failed refreshes retain the draft and selection, disable Submit, and offer inline Retry; removed selections are cleared after a successful refresh.
Cancelling a changed selection offers Keep editing or Discard changes without discarding the parent template.
Missing creation access directs the operator to an HR administrator.
Required deduction and statutory dependencies appear inside the salary step when needed; the salary draft remains mounted while a dependency is configured.
PF Coverage is a separate required check in the Salary Template step, including when the template itself is already usable.
Its setup action embeds the shared coverage editor, using the wizard's single Save and next footer and unsaved-change guard.
Saving refreshes server readiness; missing current-month coverage prevents completion, while either saved coverage decision can satisfy the check.
Role repair remains an explicitly authorized Role Management task in another tab.
Each step saves independently through existing APIs, and the final action rechecks server readiness.
Failed background catalogue reads keep earning and salary-template editors mounted with their entries and an explicit retry action. The earning selector loads the complete paginated catalogue; embedded template loading uses only the wizard's navigation footer.
Closing preserves saved configuration, protects unsaved entries with the existing discard confirmation, and returns focus to the dashboard action.
The launcher stays available whenever an authorized operator wants to check again.
Run Payroll uses its month-specific payroll checks and opens without this school setup wizard.
Read failures display a dismissible retry state rather than missing-setup claims.
This wizard does not change staff creation, finalization, activation, or payroll validation.

## Employee onboarding behavior

Onboarding staff need school-wide scope as well as the permission for each action.
If access is denied, the list and detail pages explain the scope requirement.
Applicants continue to use their invitation link.

Cancel, Close and Escape offer to keep or discard unsaved invitation details.
Discarding or creating an invite clears the candidate and work assignment for the next invitation.
The dialog blocks edits and repeated submissions while creating the link and preserves the draft if creation fails.

Review stays mounted while moving through finalization steps, so returning to it does not refetch the work-assignment catalogue or clear an unchanged confirmation. Assignment edits, catalogue refresh failures, unavailable organizations and changed labels still require reconfirmation. Work assignment never preselects Academic Permission; explicitly chosen access permissions remain independent and survive step navigation.

Salary preview uses the complete unsaved PF/ESIC draft before staff creation. Missing-context responses explain how to review the draft and retry without losing entries or creating staff early.

Staff Directory's Add Staff form opens Personal Information without fetching policy lists or requiring policy-management grants.
Opening Add Staff requires the exact Staff Directory Add action.
With Add alone, the wizard finishes after Personal Information and confirms the new inactive staff record.
The remaining profile steps require Staff Directory Edit.
Salary setup is offered only with payroll navigation and compensation access.
The row's Edit and Change Status actions require Staff Directory Edit.
Profile cards and keyboard submission use the same Edit grant.
Users with only read access can still view their permitted sections.
The Salary Structure shortcut follows the payroll editor's navigation and compensation access checks.
Its profile photo is optional; a selected photo retains the 3MB form limit and is sent as the `ProfilePicture` multipart part.
Saving a basic profile omits `policyOverride`; it uses backend effective-policy inheritance rather than creating an employee-specific assignment.
Missing policy setup does not block profile entry. Payroll/activation readiness and explicit assignment remain separate authorized workflows.
Creation failures keep entered details and allow retry on the same step.
The Role field uses the employee-specific assignable-role lookup, filtered by the server using the caller’s grants.
Changing an existing staff role requires Staff Edit and `AbpIdentity.Users.Update`.
Operators cannot change their own role and must retain an existing role that is outside the assignable list.
The personal profile uses `?tab=` to preserve the selected section when reopening a link.
Existing staff edits retain their independent save flow.
Finalize onboarding refreshes its Security role choices each time the finalization page opens. If a role is missing, review its Employee audience, **Available for employee onboarding** setting and Employee Group Availability in Security; custom and legacy roles are not automatically approved.
Use **Refresh roles** after a Security change in another tab. A failed read shows **Retry roles**, preserves entered staff details and blocks progression with stale role data. Access failures require an administrator to review existing Security role access; onboarding does not grant that access.
Academic Permission organization cards use a single full-card checkbox label, with Space/Enter selection, visible focus and disabled behavior during blocked operations.
The salary step has vertical section navigation for template/amount, statutory deductions and preview, followed by Final Review. Section navigation preserves the mounted salary and statutory drafts; it does not save or finalize.
Only a successful empty active-template lookup shows **No active salary templates**. Authorized users can open **Create salary template (new tab)** using the existing template creation route; users without template creation access are directed to an administrator. Keep onboarding open, publish the template through its separate authorized workflow, return and use **Refresh setup**, then review the choices and preview salary again.
Loading, failed reads and denied template access are separate states. Refresh preserves entered salary/statutory values and invalidates the preview; failed or pending template reads cannot enable finalization from a cached preview. Finalize retains all required-field and salary/statutory eligibility gates and creates inactive staff only.
Backend authorization and error contracts remain owned by the [HR API documentation](https://github.com/gyanmirai/Shikshamitra-BE/blob/main/docs/modules/hr/api.md).

Before submission, onboarding editors with view access can copy an unexpired invitation or replace it while its status is Invitation sent.
Leaving the page or changing the signed-in school or account cancels any pending clipboard action.
The Invitations tab in HR Notifications lists pending invitations.
Pending status does not confirm delivery.
Authorized school-wide editors can customize the plain-text introduction while the application supplies the mandatory link and expiry.
Workflow statuses move forward, while Finalized, Rejected, and Withdrawn applications are terminal and their status selector is disabled.
Deleting an application requires explicit confirmation.
Finalization validates the complete employee record, including Category and Family Caste, before it sends one atomic request containing academic permissions only for a teaching employee.
The dedicated finalization page blocks step changes and Back/Cancel/internal departure while saving, and focuses the first invalid field when validation fails. Its existing unsaved-navigation owner guards internal links and supported browser traversal; a before-unload warning is best effort. Refreshing, closing or a non-cancelable browser traversal can lose the in-memory draft. No new draft persistence or resume guarantee is introduced.
The finalization stepper uses a vertical rail on large screens and a compact horizontal layout below the shared `lg` breakpoint. The active stage also has a readable step count and title. Completion indicators revalidate earlier requirements rather than treating visited stages as complete.
Final Review lists the specific unmet staff, assignment, academic-access, permission, statutory and salary-preview requirements. Correction links reveal the owning step and focus its field or section; unavailable permissions explain which authorized HR action is needed. Turning PF or ESIC off retains the existing required reason. In-platform ESIC still needs an effective policy for the salary month. Missing registration numbers alone do not become new onboarding requirements. Changed salary/statutory inputs and stale server policy responses require a fresh preview; failed finalization retains the in-memory draft and persistent feedback for deliberate retry.
Correction links expand only the target's enclosing accordions before focusing it. A retained PF/ESIC off-reason stays accessible after switching the scheme on, with an explanation that it is unused while on; its existing length validation remains enforced, and the operator can correct or explicitly clear it without changing enrollment.
The public application requires a name for entered family details and organization, designation, and start date for entered work details.
Public date checks use the Asia/Kolkata institution date, and untouched work rows are omitted from the payload.
The public onboarding form requires both a resume and a photo before submission.
Share the entire link privately, including the fragment after `#`.
The public page sends the invitation only in the dedicated API header and omits session cookies.
An invalid or missing fragment shows an invalid link without contacting the API.
Changing the fragment resets the form, including selected uploads.
After a rate limit, keep the form open and wait a minute before trying again.
Keyboard users can revisit completed steps and move to the first invalid field when validation fails.
Selected files retain their upload validation, and backend file rules remain owned by the HR API contract.
Employee role selectors fail closed unless the backend marks the role with Employee `roleAudience` and `employeeOnboardingAssignable: true`, and Admin, Super Admin, Student, and Parent remain excluded.
Missing employee-group metadata remains compatible with both employee groups only after the role passes that explicit onboarding approval.
Changing Employee Group clears an already selected role when its explicit Teaching or Non Teaching classification is no longer compatible.
Role Management lets administrators classify Employee roles as Teaching only, Non Teaching only, or available to both groups and explicitly approve non-reserved Employee roles for onboarding.
Employee document upload, view, and download controls are excluded from exports, and their mutations rely on the shared request layer for one success or failure toast.

## I-card designer behavior

The field palette and the QR code and barcode controls share one visibility state.
Changing card orientation reflows the selected preset so every element remains inside the printable card.
Changing a layout palette color immediately updates preset-bound styles without replacing inspector-customized colors.
The live preview supports one-card navigation and a searchable, scrollable view of all selected employees.
The one-card preview clamps its position whenever the selected employee set shrinks.

## School CPD and personal staff records

The account menu can open a read-only personal attendance calendar and the current issued payslip for a selected month.
My Attendance defaults to the current school date in Asia/Kolkata and uses that date as the picker limit.
My Training displays the employee's records and any available outside claim or correction action.
In School CPD, a coordinator can paste staff codes from a signed roster, resolve unmatched codes and preview the rows before saving.
Removing the optional official-duty nomination reference clears the duty dates and the nomination selections for all attendees.
The period setup supports adding staff by code and correcting their eligible dates.
Use Staff totals to see reviewed minutes and open items before downloading the inspection workbook.

## Employee profile dashboard behavior

The profile dashboard loads attendance, leave balance, pending leave requests, and work-calendar holidays from `/api/employees/{employeeId}/dashboard`.
The signed-in employee path resolves `/api/employees/me` first, while HR users can load the same tenant- and scope-checked dashboard for an accessible employee.
Missing attendance, academic-year, or leave-policy data is shown as an explicit unavailable or not-marked state and is never replaced with sample values.
Approved leave fills an unrecorded dashboard attendance day, while a stored attendance record remains authoritative for the same date.
Stored attendance alone drives the recorded-day count and attendance percentage.
Approved leave remains distinct from recorded absence in the day detail and monthly trend.
Profile tabs use a horizontally scrollable, consistently aligned tab list on narrow layouts.
The Dashboard tab uses four compact metrics, a bounded attendance calendar, the next five holidays, and an attendance trend only when records exist.
A finite leave balance with unlimited leave types displays the finite days separately from the unlimited entitlement explanation.
The calendar only navigates within the period represented by the dashboard response and exposes day status and remarks to keyboard and screen-reader users.
Inactive profile panels and populated trend charts load on demand.
Dashboard refreshes retain the current staff member’s loaded data and offer retry feedback on failure; switching staff shows loading until the matching response arrives.

## Attendance and payroll interaction behavior

Bulk actions skip the signed-in staff member.
An authorized school administrator can edit their own mark individually with an audit reason.
Other operators should ask an authorized colleague or request a correction.
File and device imports by an operator cannot change that operator's attendance.
Correcting a late arrival can change penalties later that month.
If a dependent day is locked, the entire correction fails.

Mark Attendance groups the date, staff group, department and Apply/Clear controls in one responsive toolbar.
Apply commits the draft group/department values and resets paging; changing the date also returns to the first page.
Clear filters removes group, department, table search, column criteria and sorting together while keeping the selected date.
Dirty attendance rows lock scope changes until Reset or Save resolves the draft.
The editable status header has no column filter or sort action; badges and bulk/row controls share the same four aligned tracks.
Department matching is defined by the [backend attendance contract](https://github.com/gyanmirai/Shikshamitra-BE/blob/main/docs/modules/hr/api.md).

Manual attendance uses the India calendar date for today, matching the HR dashboard regardless of browser time zone.
Marking requires Add permission and locking or unlocking requires Delete permission.
Future days cannot be locked.
A holiday closes a row only when that staff member's own calendars have the day off, so other groups can be marked normally.
To record work on a holiday, choose Present or Half Day and enter the reason.
The row then shows Worked on holiday, which adds no pay.
Attendance policy labels its holiday work choice as not applied to pay yet.
Worked time below the policy's half-day threshold counts as absent.
Saved marks keep their status until they are saved, imported or recalculated again.
When the policy turns off manual correction, saved marks and their times are read-only with the reason in a tooltip, while remarks stay editable.
Mark this page as skips those rows.
Reset on manual attendance restores the last loaded day state, including an approved leave status, instead of inventing a new pending state.
Changing the selected attendance date clears the prior date's rows and lock state until the new response arrives, and row, save, reset, and lock actions stay disabled during that transition.
Manual Present and Half Day clock values are retained independently when a user switches between those statuses before saving.
Saving manual attendance invalidates cached attendance, payroll, HR dashboard, and substitution availability/suggestion data after the day data is persisted.

Teaching employees marked Absent or Half Day have an Arrange substitution row action when the user holds both Timetable Management View and Add. When the page has unsaved changes, Save attendance & arrange substitution persists those changes first; a failed save leaves the drawer closed. The date and attendance grid stay disabled during this transition.
The shared quick-substitution drawer is also used from Academic teacher availability. It loads the saved attendance absence window, scoped published periods, and current substitute suggestions. Staff assign one period at a time; unavailable or partial-only candidates are disabled, failures preserve the selection for retry, and successful assignment refreshes period coverage without closing the drawer. Acknowledgement remains a separate state.
Locked saved attendance may still be used to arrange cover. Approved-leave rows, non-teaching employees, Present/Pending rows, holidays, future dates, and dates outside the selected year do not offer this manual-attendance action. Approved-leave synchronization and batch assignment remain separate follow-up work.
The device attendance screen starts with the current month and keeps the empty-state icon and message in the shared empty-state layout.
Selecting a CSV or XLSX file opens a review with the payroll month found in the file, counts, per-row add or replace actions, and errors for skipped rows.
The operator confirms the import explicitly before attendance records change.
Cancel leaves attendance unchanged and allows the same file to be selected again.
The server checks duplicate filenames in the file's payroll month, independently of the history filter.
After confirmation, history switches to the imported month when a different month was selected.
An expired or stale preview requires a new upload.
Payslip content is keyed by both employee and payroll month, and a previous response is not rendered while a new selection is loading.
An empty issued-document list opens availability guidance; access, server and network failures retain a distinct error and retry action.
Percentage-based earning components list only valid earning-component dependencies and surface backend dependency errors on the component field.
Component Add always starts a blank session after a successful edit or confirmed discard. Standalone create/update controls follow the existing backend Add grant; delete remains separately gated. Pending saves lock fields and close/navigation actions until settlement, and embedded updates display their impact decision in a modal above setup.
Percentage calculation bases load complete metadata through cached, sequential pages only when needed. Missing, changing or failed pages show retry guidance rather than a partial catalogue; searching filters the loaded choices while preserving Gross Salary, saved selections and earning dependency validation.

### Policies & Rules navigation

Policies & Rules → Overview provides shared guidance and preserves direct access to Work Calendars, Attendance Policies, Leave Policies, Payroll Policies, and Policy Assignments in the HR sidebar.
Each page shows its current title in the shared header and uses the global academic-year selector without a duplicate year row or navigation tabs.
On policy routes, the primary table fills the remaining workspace and the breadcrumb returns to Overview.
In the leave policy editor, choose an academic year before saving.
If validation fails, focus moves to the first invalid field and individual errors remain beside the affected dates, policy details and paid or unpaid rules until corrected.
Zero paid days are distinct from unlimited unpaid leave.

Open **Review year-end settlements** from the leave policy toolbar for the selected academic year.
Settlement review and actions require school-wide HR scope.
The drawer shows how unused paid leave is carried forward, paid through payroll, or forfeited, with blockers and the payroll month listed per staff member.
Leave Policy Edit allows creating or refreshing the preview.
Payroll Adjustments allows finalizing a clear preview after confirmation.
If the settlement changes after preview, finalization stops and the operator must review a refreshed preview before posting.
On mobile, policy identity and status columns scroll with the table while row actions remain pinned, avoiding overlapping frozen columns.

### Run Payroll preview feedback

If an assigned in-platform ESIC policy has no effective version, review other staff while the affected employee's setup is corrected.
Generate a fresh preview after the change.

Review and unreview require the existing RunPayroll Add action, independently of the Lock grant.
Review, adjustment, lock and preview completions belong to the month/year and mounted session that submitted them.
Navigating away and back does not authorize an earlier completion to reload payroll, clear a new selection or replace a later adjustment draft.
Ignoring an obsolete UI completion does not cancel an already submitted server operation; reopening reads current server state.

The lock, send and approval dialogs warn about selected staff with undecided leave in the payroll month.
The warning does not stop payroll, but locked payroll prevents later approval of that leave.
If the check fails, the dialog says so and still allows the decision.

Before locking reviewed rows, the workbench records the operation ID and selected row count in tab storage for the operator, school, year and month.
It does not persist employee IDs, amounts or override reasons.
After a reload, **Check lock result** reads the saved receipt and refreshes the register without submitting payroll.
Only the original in-memory request supports **Retry same lock**.
When the receipt is missing and the current register refresh succeeds, verify issued payslips before clearing the local reminder.
Clearing a reminder never cancels a submitted operation.
Blocked storage or closing the tab can prevent automatic recovery of the reference.

Opening a payroll month checks for a saved run and resumes existing progress.
Generate payroll starts the first calculation, and Recalculate payroll requests a replacement after a run exists.
Retry lookup and Reconnect repeat reads after a loading or polling error.
The month selector sits on the left, with Payroll checks, Payroll activity when permitted, and Generate payroll or Recalculate payroll grouped on the right.
Payroll checks opens a drawer with readiness checks and the PF and ESIC registration list.
The register supports up to 100 rows per page.
Select all checks eligible rows on the visible page.
Mark Reviewed includes explicitly checked pending rows from previous pages of this preview, up to 500 staff per request.
The header shows the count from other pages and offers Clear selection.
Changing the run, period, search, filters, sort or page size clears the selection.
Lock, Unmark and single-step approval submissions act on the current page only.
Section Review + Principal Approval carries explicitly selected reviewed staff across pages of the same preview, up to 1,000 staff per submission.
Pending rows with missing attendance show Attendance missing in Issues and cannot be selected for review.
Record attendance and recalculate payroll to make those rows reviewable.
Review operations retain the visible rows while the server saves and the current result reloads.
After a saved review with a failed reread, Reload rows retries the read.
Payroll Activity shows recorded reviews, removed reviews, and locks for the selected month and academic year to authorized users with school-wide HR scope.
Review and lock actions appear on the right of the Payroll Register heading when staff rows are selected.
On smaller screens, period and selection actions wrap above the register.
Payroll month stays in the context row.
Academic year comes from the global header selector without a duplicate page label.
Payroll activity is a secondary period action where permitted.
For the approval workflow, the register header also shows month status and the finalized staff count.
The read-only drawer starts closed, opens from the right on desktop, and fills the screen on mobile.
Its checks cover attendance, salary setup, payroll policies, and additional server-reported blockers.
The attendance check links to manual attendance.
For a current preview, **Show staff** opens the register at the specific reported issue.
Under **All staff this month**, open a nonzero count to see **Blocked**, **Ready to review**, **Pending finalization** or **Finalized** staff.
The server counts each group across the month before search and pagination.
**Show blockers** opens the unissued staff with blocking issues when these counts are available.
Older responses use the **Blocking issues** column filter instead.
If recalculation invalidated previous reviews, **Reviews to repeat** shows the count reported by the server and filters to those staff.
These shortcuts replace the current search and filters, keep the sort and page size, and start on page one.
**Show all staff** clears the search and filters.
Clear the selection before using a shortcut so earlier selections cannot silently disappear.
Preview summary values come from the run-level readiness aggregate, including when search returns no employees.
Unavailable checks are not shown as ready, and genuine zero totals remain visible.
Closing the drawer restores focus without changing table selection, search, or pagination.
Changing month or academic year closes the drawer and discards the previous context.
Use **View** on a register row to load that employee's breakdown.
While the details load, the drawer shows the staff identity without amounts or adjustment controls.
Use **Retry** for a failed read, or **Reload register** if the details no longer match the selected row.
Neither action starts a new calculation.
The initial read uses the shared table loader.
When saved staff names arrive before payroll details, the register shows the names and leaves financial and review cells blank with a padded progress indicator above the table.
Recalculation retains completed rows with localized progress.
The active run reports queued, calculating and saving stages for the selected month and academic year.
The progress bar shows a percentage only for valid completed and total staff counts while calculating.
Completing the staff count still leaves the server to save the results and the register to refresh.
Search and pagination show table progress without labelling payroll outdated.
Server-confirmed stale or superseded results show a bottom-right warning toast that instructs the operator to recalculate payroll before continuing.
The toast clears when the state resolves or the operator leaves the month or academic year.
Review, adjustment mutations, and locking require a current loaded preview.
Enter a positive adjustment amount with up to two decimal places and choose earning or deduction separately.
Unmark stays disabled when a selected review eligible for removal has adjustments.
Deselect those staff to unmark the other reviews.
An explicit generate, refresh, or retry shows one completion toast after the requested run and its rows are ready, including empty results.
Failures retain a Retry action, and navigation or changing month/year clears pending notifications.

### Run Payroll approval

The register opens saved working rows and issued payroll for the selected month.
If the direct lock response is interrupted or its processed, skipped and failed counts do not account for the confirmed staff, Run Payroll checks the saved result.
This check refreshes saved data without starting payroll generation.
Changing the signed-in operator or tenant clears selections, open confirmations and unresolved requests from the workbench.
While the result is still unknown, use Check lock result or Retry same lock to recover the exact confirmed submission.
The register can be reopened to check finalized staff and issued payslips after leaving the workbench.
Status and issue filters live in their table columns.
The Staff, Payable days, Net pay and Variance columns support register sorting.
Search, filters and sorting apply before pagination and carry through to the register export.
HR selects reviewed staff who are ready and uses Send for approval to hand the selection to the school's designated principal or admin.
Approval batches shows incoming and outgoing batches, exact staff, earnings, deductions and net pay.
Use the batch picker to move through 25 decisions at a time.
The staff table shows up to 100 people in one sortable list.
For larger batches, review 25 staff at a time by default or search by name or staff code.
Staff, payable days and visible net pay sort across the whole batch.
Search and page changes affect only the display.
The confirmation shows the full staff count, and a targeted return checks all staff before the picker becomes available.
If the full list cannot be verified, close the confirmation, check the latest batch and reopen Return to HR.
An authorized approver confirms the whole batch from its details.
Open confirmations wait while the list or selected batch refreshes.
Changed figures, versions or permissions require the reviewer to close the confirmation and review the latest batch.
Within one confirmation, a retry of the same request reuses its command key.
Changing the trimmed reason or previous batch starts a new command.
While blocked employees remain pending, the register header shows Partially finalized and the finalized staff count.
If evidence changed, the full pending batch returns to HR for fresh review.
A school-wide workflow manager can select Direct Finalization, Section Review, Principal Approval or Section Review + Principal Approval in Payroll Settings → Approval Workflow.
Check the workflow preview, eligible reviewers and final approver as applicable, enter a reason and choose Save workflow.
Combined reviewer counts exclude the selected final approver.
After a version conflict the editor waits for current settings before allowing a new save.
The optional alternate approver can handle submissions the final approver cannot approve.
Principal Approval requires a different approver for each submitted batch. The optional self-finalization switch applies only to payslip corrections for other staff.
Resolve pending batches before switching workflows.
Pause workflow and Resume workflow control availability separately.
Run Payroll links to that page only when a configuration issue affects monthly work.
The link retains the selected payroll month for the return to the register.
Where the school enables it, eligible users can explicitly create a batch for themselves and confirm it separately.
Review sheet Excel and Review sheet PDF use the exact ready selection or pending batch and include the Pending finalization label.

### Run Payroll section review

In Payroll Settings → Approval Workflow, a school-wide workflow manager can assign one review role per school section and see the currently eligible reviewers.
When sections span academic years, School section lists matches for the selected academic year first.
Other years remain searchable because the workflow covers the school and saving replaces the complete set of routes.
HR marks payable rows reviewed in the register and uses Send for section review to hand off the selected staff.
Section review batches shows each available section, its role, the payroll and payable-day evidence, and any recorded decision.
An eligible reviewer can mark the batch reviewed or return it to HR with a reason.
HR uses Lock Reviewed to issue payroll after the ordinary payroll checks pass.
Locking rows with outstanding or returned section reviews requires an override reason in the lock confirmation.
Rows awaiting section review stay selectable for locking and cannot be unmarked or sent again while the review is open.
Recalculating payroll does not clear a returned review for that employee and payroll month.
HR can mark replacement payroll rows reviewed while an older section review remains open.
The school’s paper signature remains an administrative step outside the application.

### Section Review + Principal Approval

HR selects reviewed staff and chooses Send for section review.
When staff match more than one section, select one of their eligible sections before confirming.
Open Approval progress to check the consolidated submission and individual section decisions.
Filter by step, staff count, reviewer or status to find a decision.
The review counts cover all current steps even while filters are active.
The section inbox shows staff attendance, leave and payable days without register access for users with only Review section.
Open a section and choose Mark section reviewed or Return to HR.
For a return with several staff, select the affected staff and enter a reason.
The principal can use Add section to return to select a section together and then adjust individual selections.
Use the consolidated batch to identify outstanding corrections and resubmit the corrected rows through Send for section review.
Resubmit returned staff from one batch at a time and send new staff separately.
If the payroll evidence has changed, the stale batch returns in full for a fresh review.
When a former section reviewer takes over as final approver, the affected staff require another independent section review.
Once all required reviews are complete the batch moves automatically to the principal.
Only the assigned final approver can use Approve and finalize to issue the batch’s payslips.
After a decision succeeds, the batch selector and approval progress show the confirmed status while the details refresh.
If a previous version returns, use Refresh to check the latest figures without submitting the decision again.
The HR lock and section override controls are unavailable in this workflow.
Recording payment is separate.

## Salary template preview recovery

Salary-preview failures use one concise summary, optional validated server amount evidence and a short correction hint.
Subpaise differences remain explicit instead of appearing as a zero mismatch; structural failures without amounts keep generic guidance.
The salary-template editor owns known business failures inline for its exact preview request, retaining amount/rule focus actions, retry and drafts.
Additional server field validation, access, transport and unknown failures retain global recovery with genuine field messages; generated copies of the salary summary are not field errors.
The global salary-preview fallback retains the setup link and Keep editing action without repeating the long new-tab or server-validation explanation.

The salary-template editor keeps failed-preview guidance beside the sample controls and retains every entered value.
Known target/allocation failures highlight the monthly amount and offer correction actions for the amount and earning rules; reviewing earning rules expands the first earning's controls before focusing them.
PF rule failures direct the operator to the selected rule or preview month. The shared salary-error mapper handles exact known codes in both ProblemDetails and ABP responses, including older generic responses; it never renders arbitrary diagnostic data.
Changing rules or sample inputs invalidates any previous preview, and saving still requires a fresh successful signed preview.
After a save conflict, a failed Reload keeps the edited template even if the last successful query returned cached data.
The backend owns the rejection rules and safe error metadata; see its [salary template contract](https://github.com/gyanmirai/Shikshamitra-BE/blob/main/docs/modules/hr/api.md).

## Policy, dashboard, and report behavior

Policy workspaces show page-specific guidance, keep save errors next to the submit action, and search employee assignment targets through the server after two characters.
Work calendars prevent all seven days from becoming weekly offs and constrain effective-date years to 1900 through 2100 before submission.
Holiday Review offers Follow the school calendar or Use only the holidays listed here.
New work calendars follow the school calendar, and editing a calendar keeps its saved choice.
A calendar that follows the school shows its current holidays live and saves only removed school holidays and manual holidays.
Switching to a fixed list copies the holidays shown, so it waits until the school holidays have loaded.
The payroll preview shows calendar days for a month without any working day.
The leave-policy impact drawer is read-only, and archive confirmation is a separate explicit action.
Attendance advanced-rule disclosure preserves both draft values and the save payload; a separate cancelable reset lists the values it will replace with existing form defaults.
Changing the selected work calendar preserves the explicit default-policy choice.
The attendance and payroll policy editors, including those opened from HR Setup, enable the Default policy switch only with the Set Default grant.
Editors without that grant can change other fields but cannot move an existing default policy to Draft.
Dirty policy drawers and the leave editor use Keep editing / Discard changes for local dismissal while retaining existing navigation guards and save locks.
Saved leave rules open separately from the qualitative impact checklist, whose affected-record measures remain Not calculated until an authoritative server assessment exists.
Leave create/duplicate, edit, set-default and archive/restore controls use their exact existing action grants.
Assignment previews show current policies, the server-resolved proposed winner and the selected form values separately. Group previews cover only the selected group unless accessible sample staff are selected; a staff sample includes matching groups and staff override precedence. Loading, denied access and unresolved new-assignment ID ties never borrow selected form values as a winner.
Blocking impact warnings and all returned assignment conflicts open immediately, with exact returned payroll and attendance-evaluation periods available for review.
Impact review compares current and proposed rules using readable field values and operational holiday/weekly-off details. Permission-gated links open exact payroll months or attendance-register date ranges in a new tab, preserving the policy draft. Unavailable rule comparison is stated explicitly; these disclosures do not simulate salary or recalculate payroll.
Open Policies & Rules → Overview to see which policies use work calendars and how payroll workday rules affect leave day counting.
School defaults cover everyday use, and Policy Assignments supports dated exceptions for staff members or groups.
Open Review School Policies to see review statuses for the selected academic year, then expand a policy for details.
Open Staff Policy Check to see the effective policies for a staff member on a date.
Review is optional and policy links remain usable if evidence is unavailable.
See [setup review evidence and limits](references/setup-review.md).
Policy tables query current and archived records independently with server-side search, count, and pagination.
The leave-policy workspace can restore an archived policy as a draft, while employee and assignment selectors continue to request active policies only.
Policy audit entries omit unchanged values and missing editor metadata, render weekly-off numbers as weekday names, and show semantic holiday changes and real holiday-summary counts.
Audit events show the first eight semantic changes and provide a Show N more control without discarding the remaining differences.
The reporting workspace opens Templates with the category rail, one template search, and built-in/private/school filters.
Generate opens a separate parameter page and never opens the designer or changes a definition.
Create/customize opens the full-width guided designer with columns, fixed conditions, advanced options, and preview.
Unsaved changes are guarded when navigating or switching datasets.
School edits retain the published revision until a manager publishes the replacement.
Generated reports show private captured history, status, period, staff selection, warnings, and fixed result rows.
Excel and PDF download from that captured result and expire after seven days.
The server owns row meanings, calculation rules, capabilities, publication, authorization, and cutover behavior.
See the [backend reporting contract](https://github.com/gyanmirai/Shikshamitra-BE/blob/main/docs/modules/hr/references/reporting-workspace.md).
Scheduling, delivery, AI planning, and result sharing are excluded.

## HR leadership dashboard behavior

The English-only `/hr/dashboard` requires the exact `HR.Dashboard.View` grant for every role.
The screen answers what needs action today before it shows totals.
One read of `GET /api/hr/dashboard/overview` supplies every section.

| Section | Shows | Needs |
| --- | --- | --- |
| Needs Your Attention | Ranked work with a count, a reason and a link | Any of attendance, leave, payroll, onboarding or appraisals |
| Attendance Today | Attendance rate, status split and the last seven days | Attendance dashboard access |
| Payroll | Issued payslips and the current step of the month | Payroll dashboard access |
| Who's Away | Staff away today and approved leave for the next seven days | Leave access |
| People | Active staff, onboarding and appraisals | Any of those three grants |

Attention items follow one order: people affected today, then this month's payroll and overdue appraisals, then open queues.
The dashboard groups them under Today, Soon and Open and omits groups without tasks.
The total counts tasks, so multiple tasks can involve the same staff member.
Phones show six items and a control for the rest, and wider screens show them all.
An item links only when the destination's own module and page guards would admit the viewer.
When a section fails or the account cannot read it, the list names that check and never reports all clear.
Payroll adds the one step that moves the month forward, such as recalculating, reviewing, locking or recording payments, and lists blocked staff separately.
Leave items open the Team tab because Approvals lists one month of the selected academic year.
Staff without a work calendar appear as a setup task and are not counted as conflicting records.
The attendance rate is present plus half-day staff divided by the staff expected that day.
Expected staff excludes approved leave, days off and staff without a work calendar.
The rate states how many of them are not marked yet, and a day with nobody expected says why instead of showing 0%.
Selecting an earlier day in the seven-day strip previews it from loaded data without another request.
Use the attendance dashboard for older dates.
Retired filter and date keys are removed from the URL with a dismissible explanation.

Forbidden sections are omitted.
Unavailable and failed sections say so in words and never display zero, while real empty results do.
Role names never substitute for a permission, and backend capabilities and section states constrain displayed content.
For setup operators the first overview request waits for a selected academic year or confirmation that none is available.
Changing the year requests the saved setup status for that year.
Other readers can open the overview independently of year selection.
Refresh performs a read and announces its result without announcing each background poll.
Reads repeat every 60 seconds while focused, on focus return and after relevant cache invalidations.
Failed refreshes retain the last successful data with a stale label, while access denial clears displayed data.
Identity, tenant or grant changes remount the dashboard with a separate cache identity.
Backend rules remain canonical in [HR API documentation](https://github.com/gyanmirai/Shikshamitra-BE/blob/main/docs/modules/hr/api.md#operational-hr-dashboard).

### Submodule dashboards

| Screen | Read | Purpose |
| --- | --- | --- |
| Attendance Dashboard | `GET /api/hr/dashboard/attendance` | Daily status, names to follow up and departments ordered by missing staff |
| Payroll Overview | `GET /api/payroll/run/overview` | Progress through the month, what blocks payslips, net pay and the six-month trend |
| Leave Center, Team | `GET /api/leave-management/team-overview` | Requests to decide and staff away over the next 14 days |

`/hr/payroll/dashboard` keeps its own guard and renders the same Payroll Overview screen.
Department and staff names on the attendance dashboard require Attendance Tracking View.
Payroll Overview requires an academic year and keeps the month inside it.
Payroll steps are exclusive and add up to the staff count.
The issued count includes unpaid, paid and under-review payslips.
Net pay on issued payslips includes all three amounts.
Payroll Overview excludes **Under review** from both **Paid** and **Left to pay** until Finance verifies the transfer.
The HR dashboard also counts disputed payments separately.
Run Payroll View adds the latest calculated total, and Payslip View alone shows issued amounts without progress.
Amounts use the shared payroll currency format and come from the server without client arithmetic beyond the unpaid remainder.
Shortened lists say how many records they show out of the total, and day charts have a text list of their counts.
Departments with nothing marked show the unmarked count instead of 0% present.
Shared sections, bars, lists and wording live in `src/screens/hr/components/dashboard/`.
Bars are plain elements, so these screens load without a chart library.

## Integration rules

Frontend workflows must respect backend data ownership:

| Integration                        | Rule                                                                                                        |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Attendance to payroll              | Attendance mutations must refresh payroll preview assumptions                                               |
| Leave to payroll                   | Paid and unpaid leave state must be visible in payroll impact paths                                         |
| Policy to attendance and payroll   | Effective policy preview must explain the source policy and date                                            |
| Payroll lock to payslip            | Locked payroll snapshot is the source for slip totals                                                       |
| Employee status to module behavior | Inactive, left, and retired employees must not behave as active candidates without explicit backend support |
| Calendar to HR                     | Event and holiday audience selection may involve Calendar module ownership                                  |

## Partial workflow rule

Do not add a route to docs as active navigation until `src/constants/hr-menus.ts` exposes it.
If a page exists but menu access is commented or unclear, mark the workflow as partial.
Bank setup and changes require another payroll editor to approve. The current approved account remains in use. Open **Review bank change** in the staff payroll profile to compare the proposed details with the employee’s bank document. The submitter can withdraw the request. Another authorized editor can approve or reject it. Resolve the pending request before entering a replacement.

The Add Staff wizard uses the same inline bank, attendance and permission-gated PF/ESIC editors as Update Staff once the personal-information step has returned an employee ID. Save & Next validates and saves the open payroll editors before advancing; failed saves retain the step and its draft.
The Payroll step opens the dedicated salary setup screen in a separate `noopener noreferrer` tab. The original tab must stay open to retain unsaved payroll fields; reload, tab closure and crashes do not have persistent draft recovery. Returning to the original tab and choosing Save & Next saves those entries explicitly.
Staff Directory activation reads the existing server activation-readiness endpoint before enabling Update. Loading, failed and missing readiness fail closed; all returned blocker codes receive readable guidance and permission-gated setup actions. After setup, the user explicitly rechecks readiness; the update endpoint remains the final authority. This does not introduce bank or registration requirements beyond the server's configured rules: salary saving owns PF membership decisions, and pending registration can remain nonblocking under the existing policy.
Staff set their first password from the expiring setup link in their welcome email.
The reset page removes the fragment after reading it.
The separate sign-in link prefills the editable school code.
Professional tax rules require the applicable state or union territory, effective start and salary range.
Paise between whole-rupee ranges belong to the lower range, and a wider gap still blocks payroll.
When tax starts just above a limit, start the next range one paisa higher, such as 12,000.01.
New staff salary setup and onboarding also require an explicit state or union territory.
The staff editor starts with the saved revision’s state when available.
Changing the state invalidates a previous calculation.
A salary template uses the selected state only for its sample preview.
If no configured tax rule covers the staff member’s state and earned gross, resolve the critical issue and recalculate before locking.
Salary setup saves amounts and template provenance in the compensation revision, without copying partial salary metadata into the separate bank-details or one-time-component form.
The salary editor initializes from the latest effective revision as of the opening month.
When the operator changes the effective month, the save uses the latest effective revision number for that exact month or null when none exists.
The history badge continues to reflect the server's current revision independently.
Preview, save and onboarding share the salary inputs and readiness checks in `SalaryStructureBuilder.tsx` and `salary-editor-readiness.ts`.
Onboarding sends the statutory profile separately during finalization.
Full-month gross is agreed through salary setup; earned gross is calculated by payroll using payable days and the configured salary-day basis.
After saving an employee as inactive, HR can open **ESIC details** directly from the Payroll onboarding step or salary setup before saving salary or activating the employee.
The action reuses the enrollment drawer and requires Statutory Schemes View; its fields and Save action additionally require ManageEnrollment.
The onboarding drawer omits unavailable contribution totals and the settings-only override history.
Saving registration refreshes activation readiness and clears the previous salary calculation without resetting salary inputs.
Pending PF/ESIC registration appears as a warning and a direct staff-editor action; valid salary setup remains activatable.
While PF applies, the PF card asks whether the person is a pension scheme (EPS) member.
The question starts unanswered and never defaults to Yes or No.
The PF and ESIC registration list shows the answer, and filtering Pension member by Needs answer lists everyone still to review.
Enrollment failures and background refreshes preserve the open draft.
Salary templates pair PF and ESIC under Statutory defaults.
Choose Calculate in ShikshaMitra with a named policy, or Handled outside ShikshaMitra with a required reason.
In ESIC Setup, choose **Calculate in ShikshaMitra** to enter school registration details or **Handle externally** to hide them.
The form opens at the suggested payroll month and uses the latest saved version effective for that month.
The server persists an ESIC-on baseline for new schools with unknown legal registration facts left empty.
Changes apply from the selected effective payroll month without rewriting locked payroll or issued payslips.
Save is direct, without a separate confirmation step.
Errors and background refreshes preserve the draft and original concurrency token.
Older-month setup uses the same save command and server concurrency checks. Protected payroll failures explain the restriction and retain the month and entries. Rate/staff preview failures distinguish an unavailable effective policy from access or temporary request failures; retrying alone does not repair missing policy dates or assignments.
Calculation help uses the ESIC section information control; Change History is an outlined section-header action.
The staff status shows the number of people needing attention under the saved settings for the selected month.
**Review Staff** opens the saved results with the attention filter when any staff have issues, or all staff otherwise.
Review earning classifications separately when prompted, even if no staff need attention.
Valid unsaved changes show a separate draft impact with contribution totals and a count of staff needing attention.
Staff review and exports continue to use saved settings until the changes are saved.
Save and Cancel use compact shared button styling in the stationary bottom-right footer.
Earning classification is managed beside each salary component through its ESIC treatment action.
Employee attention items appear only when relevant.
An optional shared employee table uses server-backed paging, search, and sorting.
Employee details open in the existing drawer, where HR supplies registration facts and supported exceptions.
Navigation and reload guards protect unsaved edits.
Compensation-revision blockers link directly to Payroll Structure with an `employeeId` query parameter that preselects the employee.
Authorized users can add dated, reasoned ESI exceptions from an employee impact row and review the immutable exception history before approval.
PwD enrollment review can record a government-funded employer-share relief period only after the PwD category, start date, and disability evidence are supplied.
The impact preview distinguishes employee, employer, and government ESI funding.
Payslips show earned gross, employee deductions, and net pay.
Payroll document settings offer **Open School Identity** only after permissions load and the caller has both `ShikshaMitra.Module.InstituteSetup` (required by the settings layout) and `InstituteSetup.SchoolIdentity.View`. The destination manages school assets such as the logo; institute name/address corrections require the school administrator's institute setup workflow. Payroll access does not grant School Identity access.
Employer contributions remain in school cost reporting and audit evidence.
Off mode omits ESI amounts and presentation, including empty ESI payslip rows.
Users select a template, choose Monthly salary or Monthly cost to school (CTC), select the effective month, enter the quoted monthly amount, select PF applicability and rule, preview, and review earnings, employee deductions, employer contributions, ESI, target variance, and the formula trace.
Application finalization includes salary template, monthly amount, preview, and PF/ESIC registration in the final Salary and confirm step.
Finalize sends the salary and statutory profile together, and reports success only when the backend returns a persisted compensation revision.
Salary controls stay mounted across back/forward step navigation; failed finalization keeps entered values available for retry.
Cancel and browser reload warn about unsaved changes; discarding or completing a reload clears the unsaved draft and requires re-entry.
Successful finalization leaves the staff Inactive with salary saved, and shows any remaining activation blockers.
Login does not activate staff; an authorized HR user must use the existing activation action.
Direct employee creation retains its separate salary setup flow.
Deploy the backend salary finalization contract before this frontend flow.
Salary setup preselects the school default template, the template salary basis, the joining month, and the template PF defaults.
Users preview and save salary directly as an effective immutable revision without a draft or approval queue.
A later save creates another revision, supersedes the previous effective revision for the same month, and keeps future-effective revisions scheduled.
After salary is ready, users with Employee Edit permission activate the employee as a separate action.
Only effective revisions drive payroll, while one-time earning and deduction components remain a separate editable list.
Salary-history lookup failures expose an explicit retry that retains salary/statutory drafts and loaded history. Retry shares the salary operation lock, keeps saving blocked on failure, and invalidates the preview before successful recovery so the user must calculate again.
System-managed statutory lines stay visible in the calculation but are never persisted as editable employee components.
Run Payroll shows compensation revision provenance and preserves saved salary.
A protected compensation target difference blocks locking when the server reports the corresponding issue code.
Employee payslips omit employer cost and compensation protection details.
Professional-tax settings also control whether tax is deducted in an employee's employment cessation month.
Salary Template settings uses one full-height table for Active, Needs setup, and Archived templates.
The shared inline breadcrumb header owns the Create template action and places reusable-default guidance in its information tooltip.
Dedicated create, edit, and view pages use a continuous form with compact shared controls, a month picker, and a persistent action footer.
Basic Information and compact Statutory Defaults share the desktop top row at a two-to-one width ratio with equal content-driven heights and aligned headers.
Earnings and Deductions use equal-width, 480 px desktop panels with stationary headers and independently scrolling component lists.
Tablet and mobile stack the sections with natural heights, and Sample Calculation spans the page below the component panels.
Statutory guidance stays concise, with longer explanations available through How statutory rules apply.
Compact rows place the name and calculation summary beside the editable value and expand action.
Each row explicitly displays its payroll purpose, including Ordinary, so a component's name cannot be mistaken for its Basic classification.
Expandable details expose formulas, purpose, dependencies, ordering, and removal.
Payroll purpose is explicit template-rule metadata; the editor never infers Basic from a component name. Choosing Basic preserves an existing fixed amount or gross-percentage formula and its entered value.
New rows expand and scroll into view before focusing their first setting; validation expands and reveals invalid rows inside the correct list.
Reordering keeps focus with the moved component when its action remains available.
Preview Calculation scrolls to and focuses the sample section without saving or calculating.
Calculate validates configuration, expands invalid rows, and focuses the first error before sending a preview request.
Create Template or Save Changes creates the version after a current successful preview, with the footer explaining unmet save requirements.
The footer names the first actual missing requirement. Review configuration expands and focuses a missing Basic purpose setting, while a valid configuration offers Preview before creating/saving. Create remains disabled until a current successful preview is available; expired or failed previews offer an explicit refresh/retry action.
The title and breadcrumb return action remain available while loading and when loading fails.
Selecting an editable table row, template-name link, or Edit action opens the dedicated template page directly in edit mode.
The create page requires Add and a template detail page requires View; mutation controls additionally require Edit.
The page guards unsaved navigation and pins the loaded version so background refreshes do not overwrite edits.
View-only users and archived templates open the same editor read-only.
The editor adds, removes, configures, and reorders active earning and deduction components in separate sections.
Save changes validates the complete template and atomically creates the next active immutable version.
Calculate previews the current rules for new and existing templates before saving.
Changes to rules, values, dependencies, order, compensation defaults, PF, sample amount, or effective month clear the result and disable Save until another successful calculation.
Name and description edits retain the preview.
If creation is rejected because the template name is already used, the editor explains how to rename it, focuses the name, and retains the current unexpired preview and configuration.
An empty earning catalogue or active ESIC policy list shows its actual prerequisite and the shared permission-gated setup link. Setup opens in a separate tab; explicit Refresh setup keeps the original form values and invalidates the previous preview.
Catalogue load failures are distinct from successful empty results, and denied salary-component reads explain that salary template View access needs review. Unknown errors do not invent a setup prerequisite.
Late responses for superseded inputs are ignored, calculation errors remain inline, and the preview expires after 30 minutes.
Salary preview shows full-month gross, employee deductions, take-home pay, and cost to school.
The earning, deduction, and employer contribution lines give the basis and rate or rule, including applicable caps, exemptions, and rounding.
The totals and individual lines also show their share of the entered monthly salary or CTC.
The sample does not establish universal employee eligibility.
Basic Information explains that the new version applies to future salary setups while existing employees remain pinned to their saved version.
Template formulas override component-master formulas only when the template generates an employee salary structure.
Add or remove the provident fund deduction to include or exclude PF in the template sample.
Choose its Default PF rule in Statutory Defaults when the deduction is present.
Search by rule name or code in both the template and staff salary editors, or scroll through later pages of matches.
Choices must be active on the first day of the selected payroll month and have a positive staff or employer contribution rate.
For example, an active rule starting 17 December first qualifies in January if it is still in effect on 1 January.
The PF rule form explains the first eligible month and flags date ranges that do not include a month start.
Change Preview month in the template to check a different month without losing the draft.
An unavailable saved rule remains visible so it can be replaced deliberately.
Professional Tax in salary previews and Run Payroll uses the rule active on that same day.
School-level PF management and staff enrollment still determine staff applicability.
Monthly cost to school (CTC) appears first as Recommended and is selected by default on new templates.
One salary-basis selector determines the target and amount label; the backend derives the protection policy.
Viewing or closing this help preserves the draft and preview, including in read-only mode.
Fixed and percentage formulas keep an editable empty numeric value, while remainder and statutory formulas explicitly show that their value is calculated automatically.

## Built-in Gross Salary

Earning and deduction settings offer Gross Salary in the percentage calculation-base selector under System values.
The selected base and fixed or variable value behavior survive save and reopen.
New template rows inherit the master calculation base and configured percentage.
Salary structure generation labels the resolved value Full-month gross and supports Monthly salary and Monthly cost to school (CTC) inputs.
Run Payroll and payslips distinguish Full-month gross, attendance-adjusted Gross Salary, Additional earnings, Total earnings, deductions, and net pay.
Gross Salary is a read-only summary, separate from the regular earning lines that allocate it.
The backend calculation contract and policy behavior are documented in [HR backend workflows](https://github.com/gyanmirai/Shikshamitra-BE/blob/main/docs/modules/hr/workflows.md#built-in-gross-salary).

## Payroll overview navigation and refresh

The payroll overview, monthly payslips and salary-document periods read the selected `month=YYYY-MM` from the URL.
Overview links into Run Payroll and Payslips, salary setup recovery and payroll breadcrumbs retain that month.
Changing month drops the previous preview generation and page while preserving unrelated query fields.
Reload and browser navigation restore the URL month; invalid month values fall back to the current month.

Payroll Overview opens with its own navigation grant.
Run Payroll View or Payroll Dashboard View adds progress and blockers, and Run Payroll View or Payslip View adds amounts.
Without any of these grants the screen makes no payroll request.
The overview links to payroll tasks and blocker recovery destinations only when the user can open them.
Issue links open the register filtered to that issue.
Attendance, salary structure and policy problems link to their staff from the cause itself, and the list below it holds only the remaining issues.

Refresh rereads the overview without starting a calculation.
A failed refresh keeps the last figures with a stale label.
Open Run Payroll to generate or recalculate the selected month.
Known overview blockers use the shared payroll issue labels and recovery guidance, and unknown codes use a safe readable message rather than internal identifiers.

## ESIC editing and stale payroll

ESIC exceptions use Start month and End month fields and apply to complete payroll months.
The employee ESIC drawer uses one guarded handler for Cancel, close, Escape and backdrop dismissal.
Dirty forms offer Keep editing or Discard changes; ordinary saving stays confirmation-free.
Blocking loading and saving prevent competing dismissal, while failures and background refreshes preserve edits.
A successful save remains successful if the subsequent refresh fails.

Employee salary setup uses form-shaped skeletons while preserving the surrounding navigation and action layout.
Background refreshes retain the existing form.
If school PF or ESIC configuration prevents a salary preview, Review & Save points back to Statutory Setup to resolve or retry the affected control.
A completed preview with missing statutory details labels them unavailable.
Superseded payroll previews remain non-actionable and require recalculation and review through the existing payroll workflow.
Payroll readiness displays Needs attention when the server reports an ESIC or compensation blocker, and Preview needs refresh for stale results.
Readiness labels and monetary totals wrap without truncation on narrow screens.
The disclosure uses a labelled keyboard-accessible button with its expanded state exposed.

## Policies & Rules setup guidance

Each policy page describes the rules it owns and uses the global academic-year context.
An absent selection shows “Select an academic year”.
Missing and multiple-default warnings are derived only from a successful current-year query containing the complete unfiltered policy population.
Loading, failed queries, and incomplete pages do not establish missing configuration.
Attendance, Payroll, and Leave show their own default warnings.
Policy Assignments shows relevant default warnings from all three areas and links to settings the user can access.
Opening Leave Policies from a modified assignment requires discarding the unsaved draft explicitly and retains the selected academic year.
Secondary guidance remains available under Details.
An explicit sole-default archive rejection reads “Choose another default before archiving”; reused missing-default and inactive-reference error codes keep their own meaning.
Saving, archiving, assigning, and changing defaults still use impact previews, confirmation tokens, payroll lock blockers, versions, and audit.
Attendance templates use Staff Code and Staff Name; imports accept Employee aliases, including mixed aliases for different fields, and reject duplicate aliases for one field.

## Payslip completion requirements

When a connection fails before mail handoff, wait for the scheduled retry.
If delivery is uncertain, verify the outcome with the mail administrator before requesting another send.
A payslip with an active handoff cannot be changed until the attempt is resolved.

Version 2 correction displays the frozen school-local time on dates with accepted punch evidence.
Use Restore original punch on an eligible side to restore that side from the first issued document and leave the other side available for an independent edit.
Approval-only dates remain visible as read-only attendance.

Before issuance, monthly and employee-profile payslip views explain whether payroll needs preparation, review, locking or document investigation instead of requesting an unavailable official summary.
The availability notice periodically rechecks the selected employee and month and reloads document metadata when issuance becomes available.
Changing selection cannot borrow another employee's or month's summary or PDF; failed reads retain a relevant retry action.
The employee-profile Preview action opens the issued PDF in the shared dialog, and PDF failures leave Preview and Download disabled until recovery.
Salary statements and payroll-register templates include issued documents only, including older saved definitions that still declare the retired draft parameter.
Generic payroll report preview controls retain their existing behavior.

Immutable issued documents, payment recording, document-detail replacement and delivery are implemented with focused regression coverage.
Unpaid reissue and paid later-payroll settlement are implemented with focused regression coverage and authenticated correction/settlement journeys.
On 2026-10-07 the user deferred DOC-15 current Gujarat legal-format verification for both private unaided and government-aided schools, allowing engineering to proceed with the existing document.
The deferred review does not change payroll rules, document immutability, signature fields, permission checks or recipient controls, and does not establish legal certification.
The owning [payslip specification](https://github.com/gyanmirai/Shikshamitra-BE/blob/main/docs/modules/hr/references/payslip-design.md) defines issuance, money, corrections, email and acceptance requirements.
Keep the existing Payslips route, standard breadcrumbs and employee/month controls.
Use one server-generated document for the screen document preview, Print, Download and email attachment.
After the authorized PDF arrives, the viewer loads PDF.js and its dedicated worker in parallel.
Print stays unavailable until every page has rendered.
If the worker fails, Retry starts a fresh worker for the same document.
The PDF zoom control offers fit-width and explicit scales with keyboard-accessible scrolling on narrow screens.
Changing zoom reuses the same rendered pages and keeps the controls outside the A4 print content.

Account-email drafts remain mounted during payslip metadata refreshes, and successful dialog actions return focus to their opening control once it is enabled.
After a successful document Retry, focus returns to Print when the selected PDF is ready, or to Staff member for an empty period.
A changed selection or another focused control cancels this restoration.
Correction breakdowns omit empty sections while preserving explicitly recorded zero-value components.
The logical text reader uses standard tagged text-span replacements only when the stored PDF associates them with actual page content.
PDF.js5.6.205 returns page-specific structure trees without a shared identity for a span continued across pages.
The reader does not deduplicate fields by equal text, because independently repeated fields must remain visible.
New server generation keeps each logical span and its corresponding glyphs on one page, avoiding full-text repetition across page-specific trees.
It retains uncovered text and reports unmapped glyphs instead of guessing employee names or using API facts to repair the preview.
This reader support does not repair already stored untagged PDFs or establish PDF/UA or legal conformance.
Print becomes available only after every selected document page renders and copies those pages using the existing print library.
Changing the selection cancels the previous renderer and cannot publish its pages into the new selection.
Rendering failures keep Print disabled and provide Retry without regenerating payroll facts.
Official documents become available after payroll finalization, with payment status recorded separately.
HR manages distribution; no employee portal is included.
The school can enable automatic employee email after successful locking, with the setting off by default.
Authorized HR can Send and Resend even when automatic email is off.
Show the employee's recorded recipient address and delivery state.
HR repairs a missing or wrong recipient through Change account email in employee information or the selected official payslip.
The action requires both employee Edit and Identity Users.Update; generic personal-information email edits remain protected.
Use the shared Formik dialog for the new email, a reason and confirmation that HR verified the address with the employee.
An email-based sign-in name follows the address; a distinct sign-in name remains unchanged and is shown in the dialog.
Failed writes preserve the draft and retry key, dirty refreshes retain the reviewed concurrency token, and explicit Reload account preserves the draft but requires verification again.
Successful changes invalidate employee and payslip queries without rewriting issued PDFs or clearing failed delivery history.
An explicit new send request retries delivery to the updated recipient; reusing a failed send's request key does not silently resend.
Unconfirmed Send requests retain separate retry keys for each document across employee selections.
When authorized history confirms that key, a deliberate Resend creates a new request instead of replaying the old accepted attempt.
Confirm the response document, request key and supported status before clearing a pending retry key.
Report acknowledged failed, uncertain and provider-accepted attempts accurately instead of claiming every response queued a new email.
Keep delivery history and document revisions under secondary disclosures.
Viewing a replaced revision disables sending and mutation actions.
Recording payment keeps the PDF unchanged and stores a payment reference separately.
Replacing document details requires a reason and uses current employee/school facts while retaining frozen monetary and attendance evidence.
Payment and replacement forms preserve drafts and idempotency keys after failed writes.
Deliberate resend uses the shared confirmation and shows the employee recipient.
Each attempt closes the confirmation even when the response is lost.
Check delivery history before confirming another resend.
Provider acceptance is not labelled as inbox delivery.
Failed document-history loading blocks a draft fallback; HR retries the failed request.
Pending or failed document-status refreshes do not establish current revision, payment or recipient facts and disable payment, replacement, correction and send actions.
The already loaded immutable official PDF stays available for reading and download without another artifact fetch.
Open payment, document-detail and correction forms retain drafts during refresh failures, offer Retry and remain blocked if their source revision has been replaced.
Removing payslip View permission removes protected document and dialog content immediately; exact action permissions and server guards continue to apply.
An authorization or scope denial also hides cached document/history content and revokes its artifact URL; Retry keeps it hidden until a successful current-selection read restores access.
Unpaid corrections require a reason and a replacement retaining the original; paid monetary differences go through later payroll.
Correct payroll opens a compact reasoned draft for an unpaid or paid current revision.
Recorded attendance remains editable without fabricating Present values for missing records.
Recalculate shows issued and candidate earnings, employee deductions, net pay and school cost, with component evidence for HR.
Run Payroll and correction comparisons use `formatPayrollCurrency` to retain authoritative paise in earnings, deductions, settlements and net pay.
Do not apply the Finance whole-rupee display formatter to payroll evidence or introduce renderer-side statutory rounding.
Keep this comparison inside a bounded, keyboard-focusable table container, with compact mobile cell spacing and horizontal scrolling when amounts need more room.
Attendance edits disable review and reissue until recalculated.
For a reviewed paid correction, select a later settlement month and calculate its payroll through the existing preview service.
Apply settlement requires a current successful target preview and the existing payroll Lock permission.
Reissue and settlement follow the school's payroll approval setting.
With an independent approver, only that person can complete the correction, and they must not have started, calculated or reviewed it.
The approver opens it with **Review correction** and needs payslip View, payroll View and payroll Lock.
When self-finalization is allowed, someone with preparation, Submit and Lock permissions can also complete it.
A paused approval workflow blocks completion for everyone.
The dialog names the approver or explains what is blocking completion, and the server makes the final decision.
Changing the month or academic year invalidates the selected target run; interrupted requests from another selection cannot enable settlement.
Successful settlement leaves the paid document unchanged and requires target payroll regeneration, review and locking.
Failed settlement retains the month and shows the server's actionable error.
Review and reissue follow the existing RunPayroll permissions in addition to payslip permissions.
Close protects unsaved edits, failed writes retain the draft, and failed follow-up history refresh is reported separately from an acknowledged write.
An already-started correction-history read cannot replace a subsequently acknowledged calculation or review.
Clean correction forms adopt later successful reads; dirty attendance remains editable through background refreshes.
Each correction attendance row provides the existing compact MUI time inputs beside its status, with persistent labels and a responsive layout.
Time edits use attendance's offset-zero clock contract, preserve untouched timestamp precision, and serialize only when calculating.
Invalid time ranges show a field error without clearing the draft, and time edits participate in the existing discard and background-refresh guards.
Reopening with pending or failed history keeps cached comparison results non-actionable until a successful read.
Retry restores the current correction and concurrency token without creating another draft or calculation.
Cancellation preserves audit evidence and does not discard the issued document.
Clean settings adopt refreshed server values; dirty settings retain their draft and original concurrency token until saved or discarded.
Discard restores the latest observed server baseline.
Internal links and browser traversal use the shared keep-editing/discard guard.
An earlier refresh observed during saving cannot overwrite the acknowledged save response.
Connection and timeout failures show plain save/retry guidance while retaining the draft and its idempotency key.
Server validation and concurrency messages remain actionable rather than being replaced by that connection message.
Preserve compact labelled controls, stable loading/error layouts, draft protection and keyboard focus behavior.

## Staff payroll profile

The Payroll section shares salary and policy summaries between the staff profile and employee editor.
Salary uses server compensation revisions for the current month, with scheduled changes listed separately and estimated net salary explicitly excluding monthly attendance and one-time adjustments.
Change salary opens the existing salary workspace with the employee selected.
Back to staff profile restores Payroll, which refetches compensation on mounting.
One-time adjustments remain in monthly payroll; profile details never submit earning or deduction components.
Assigned policies show their source, the date checked, any assignment start date, and both derived work calendars.
The profile checks today for the current academic year, the first day for a future year, and the last day for a past year.
The assignment drawer defaults its editable effective date to the date checked in the profile.
Change assignment offers organization policies or employee-specific selectors, followed by required date, reason, impact review, warnings, and confirmation.
Lookup failures display retry states rather than organization defaults.
The staff profile edits bank details, statutory identifiers, and attendance integration in a drawer that submits only changed groups.
Both drawers retain failed edits and protect unsaved changes; mobile drawers fill the viewport width.
Employee creation inherits effective school policies; activation readiness remains enforced by the backend.

In Update Staff, those same details are inline fields with their own saved baseline.
Save persists changed groups without advancing; Save & Next advances only after a successful save, or immediately without a write when nothing changed.
Validation failures focus the first invalid field, and failed saves preserve the draft.
Policy changes remain in their separate drawer and never reset the inline draft during employee/payroll refetches.
The edit URL accepts `mode=form&editEmployee=<id>&step=payroll`, loads the selected employee with existing access checks, and never falls back to Add Staff after a failed lookup.
Salary setup opened from this step returns through Back to staff edit and refetches compensation.
Dirty navigation is confirmed, navigation and duplicate actions are blocked while saving, and other steps and creation retain their existing behavior.

## Recurring salary editor

Staff Salaries and Staff Directory share the Set Up Staff Salary page.
The staff payroll salary link and return link use client-side navigation to preserve the application shell.
Hovering or focusing the salary link preloads the editor's independent reads through RTK Query, reusing data fetched within the last 30 seconds.
Salary deep links start reads from the employee ID immediately; employee details still gate form initialization, and failed staff reads offer a retry.
Monthly salary and CTC entries with fractions of a paise block preview and save until corrected.
The standalone editor guides Salary Details, Statutory Setup, and Review & Save while keeping salary and statutory drafts mounted across stage changes.
Forward navigation validates the preceding requirements; correction links reveal the owning stage before focusing it.
Preview salary belongs to the review stage, and the persistent footer offers stage navigation and Save salary.
Saving requires a current server preview, keeps the page open, refreshes history, and clears the draft baseline.
Footer feedback explains calculation readiness, active operations, and completed saves without changing action permissions or enabled states.
The compact employee header includes ESIC access, and the quoted monthly amount uses the shared currency input without rounding its numeric request value.
Invalid amounts show inline errors after blur; saving with a missing customization reason focuses the reason field and preserves the draft.

History starts collapsed, and employee deductions remain separate from employer contributions.
History dates use readable month names, and monthly preview totals remain prominent above their annual equivalents.
Preview and history amounts use the shared payroll formatter to preserve recorded paise without changing calculation rules.
Input changes require recalculation, failures retain the draft, and leaving with unsaved changes requires confirmation.
One-time additions use the monthly payroll link and its existing employee and month selection.
The editor never calls the legacy component-update API or removes existing temporary components.

## Salary editor navigation

Run Payroll displays `PF_WAGE_BASIS_REQUIRED` as a critical readiness issue: "PF wage basis required. Update the salary structure to match the assigned PF rule."
Use the existing Edit Salary navigation to correct the affected structure, then refresh the payroll preview and review the new generation.
Existing readiness controls prevent locking affected staff.
See the [backend calculation release and PF remediation workflow](https://github.com/gyanmirai/Shikshamitra-BE/blob/4d5bdd84f55695c984ea6ececb2f71a269436430/docs/modules/hr/workflows.md#calculation-release-and-pf-remediation) for calculation, release, and historical correction rules.

Payroll Structure and Staff Directory open the dedicated Edit Salary page for the selected staff member.
Staff-profile and staff-edit links return to their original payroll context through a validated same-origin `returnTo` URL.
Existing `/hr/payroll/structure?employeeId={employeeId}&setup=salary` bookmarks redirect to the page with history replacement, including the previous `from=staff-profile` or `from=staff-edit` context.
The editor keeps stage navigation and Save salary in its persistent footer, with Preview salary in Review & Save.
ESIC details open in the existing drawer over the page, with an independent enrollment draft guard.
Closing the drawer preserves salary inputs, and saving enrollment invalidates the salary preview through the existing callback.
One-time adjustments remain in monthly payroll.

## PF enrollment and ESIC calculation settings

Salary setup retains the Gross/CTC choice and one monthly amount.
Authorized HR staff record previous PF membership during onboarding salary setup or later salary updates.
Before preview the salary editor uses gross as an upper bound and the payroll month's PF ceiling to suggest enrollment.
The API confirms coverage using uncapped wages and prior membership.
A mandatory employee in an internally covered establishment must have PF enabled to lock payroll.
Authorized HR can turn PF off with a reason while preserving eligibility evidence.
New voluntary enrollment has no preselected choice, and calculation or saving waits for that choice.
Opting in reveals the PF rule and voluntary consent reference; opting out excludes the PF rule from the request.
CTC setup confirms the requirement from backend-calculated PF wages, while changing salary preserves the draft and requires a fresh calculation.
Existing membership remains visibly Required, and the backend owns coverage and contribution rules described in [the payroll API contract](https://github.com/gyanmirai/Shikshamitra-BE/blob/main/docs/modules/hr/api.md).
The salary calculation returns the enrollment decision and blocks saving when required evidence or enrollment is missing.
The PF settings page records school establishment coverage and its effective month.
Selecting Covered under PF asks for a PF establishment number.
Selecting Not covered under PF allows saving with just the coverage choice and month.
Selecting Handled outside ShikshaMitra also needs only the effective month and turns off in-app PF for all staff from that month.
Salary setup displays the school decision in place of PF enrollment controls, and payroll registration review uses the same decision for the selected month.
Its write requires the exact PF Add capability and backend-confirmed school-wide scope.
The effective month can be in the past while payroll is not locked for the months it covers, and a refused month keeps the entries with the reason.
The page shows a compact coverage summary and opens a focused configuration dialog on request.
Loading and failed reads never claim that coverage is missing; failed reads offer Retry.
Confirmed missing current-month coverage offers Set up PF coverage, while read-only users are directed to an authorized school-wide HR administrator.
The HR setup wizard checks school PF coverage separately from PF contribution rules and embeds the same coverage form.
Coverage entry remains an explicit school decision, with the existing effective-date, evidence, concurrency, and idempotency contracts.
The PF rule workspace uses the shared table, status labels, and permission-filtered row actions.
Create and edit share Rule Details, Contribution Rules, and Effective Dates sections with numeric controls that preserve decimal drafts and zero rates.
Saving locks fields and close controls; failed saves retain the draft and show an inline error.

In ESIC Setup, choose Calculate in ShikshaMitra or Handle externally and select the effective payroll month.
Automatic calculation shows the employee and school shares, optional registration number and coverage start date.
The settings panel owns one scrollable content region and a separate bottom action footer.
Save and Cancel remain compact, content-width and right-aligned at every breakpoint.
The footer reserves safe-area space and does not cover form fields or expanded details.
The page displays server-provided rates as one read-only summary, with calculation help and history available on demand.
School administrators cannot enter contribution-rate overrides or choose wage bases in this form.
Earning Component row actions open ESIC treatment for one earning, with an effective month and explicit statutory classification.
The page-level ESIC treatment action also lists custom staff earnings that are outside the master table.
That dialog uses the existing configuration save client, preserving school registration, calculation mode, concurrency and idempotency while changing one classification.
Treatment editing requires Edit, Activate, ConfigureCalculation, and backend-confirmed school-wide scope.
Failed saves preserve the draft and reuse the idempotency key; a stale concurrency token requires reviewing the latest settings.
Missing classifications link to Earning Component from the ESIC settings page.
Locked payroll and issued payslips retain their original calculation snapshots.

See the [backend contracts](https://github.com/gyanmirai/Shikshamitra-BE/blob/main/docs/modules/hr/api.md#pf-enrollment-and-esic-calculation-settings) for eligibility, effective dates, rates, and immutable payroll rules.

## Shared enrollment and salary documents

Onboarding, Staff Edit Payroll and salary setup reuse `src/screens/hr/employee/statutory-profile-fields.tsx`.
Existing staff use `src/screens/hr/employee/statutory-profile-editor.tsx` for guarded drafts, scheme permissions, concurrency and idempotent writes.
Each compact card shows the Apply switch, status, identifier and contextual Off or Pending warning.
Run Payroll offers a registration review list before preparation and staff-editor links from distinct missing-number and disabled-scheme warnings.
Mark Reviewed acknowledges the displayed warning evidence before locking.
ESIC eligibility and contributions use classified earnings automatically; salary components own the statutory treatment.

Payroll Management > Payslips & Reports opens a sidebar group with separate pages for Monthly Payslips, Employee Statements and School Payroll Register.
Monthly Payslips opens with a searchable history of issued payslips, newest pay period first.
Filter by pay period or search by employee name or code.
Press Enter to search immediately, or pause typing to search automatically.
Clearing the field immediately removes the staff filter, including when you leave and return to the list.
View is unavailable on the previous results while the search text is changing.
Open a matching row to view the issued document.
Find by employee opens the staff and pay-period selectors to check availability, including for payslips that have yet to be issued.
Salary payments opens the month's **Unpaid**, **Paid** and **Under review** lists at `?view=payments`.
The tab counts and net pay total cover the month even when search or filters narrow the table.
Use **Export** for all matching rows in the current status, with masked account and reference details.
Select staff to download a bank sheet or record one payment date and reference for all of them.
The button counts show how many of the selected staff each action covers, and the Bank sheet column explains who is left off.
Select all covers every staff member matching the current search and column filters, across pages.
Earlier selections stay selected when you change the search or filters.
Clearing the checked header removes the original matching group and keeps other selections.
Use **Clear selection** to start over and select at most 1,000 staff at a time.
When bank details have changed or the issued account cannot be verified, confirm the masked accounts with the listed staff and select the confirmation checkbox before downloading.
If the selection or accounts change, choose **Refresh list** and review the payment details again.
Neither action moves money, and the payment reference is masked after saving.
If a payment receipt is incomplete, retry with the same details to check the original result.
Start a fresh selection to record a previously skipped payment once its hold is resolved.
If a transfer is uncertain, use **Report issue** before attempting another payment.
On paid rows you can also report an incorrect or returned transfer.
Give a reason without account or personal details and open **Under review** to check the hold.
An open issue excludes that payslip from bank sheets and ordinary payment recording and pauses correction and document replacement.
An independent Finance reviewer uses **Resolve** and records a verified reference and resolution note.
Confirm a completed payment with its actual date and time, including a replacement transfer if needed.
Only an originally unpaid payslip can return to **Unpaid** through **No payment made** and **Confirm unpaid**.
If confirmation is interrupted, check the latest status and retry with the same evidence only if the issue still needs action.
The Settings action opens the shared payslip and statement settings when permitted.
The centered PDF starts at Fit width in a bounded keyboard-scrollable viewport, with zoom controls outside the PDF scroll area.
The surrounding workspace scrolls independently to delivery history and document versions.
Settings samples retain their Fit page default.
Monthly issuance retains its existing immutable PDF workflow.
Employee Statements places staff, pay-period filters, range shortcuts, and document options in the shared table header.
Press Enter while a staff search is waiting to submit it immediately.
Use the arrow keys and Enter to select a result.
Table search and column filters apply to the statement results, while the shared Columns and Export controls manage the preview.
The table header shows period totals or displayed row totals when table criteria are active.
School Payroll Register uses the shared full-height table with a single payroll month and refresh in the header.
Use Columns in the table toolbar to apply the school or personal layout, select optional columns and reorder them.
Moving an included column keeps the current rows and totals visible and uses the same pending preview if one is loading, including during search, filtering and sorting.
Use Refresh preview to read the latest issued records.
If a salary document refresh fails, the previous rows, totals and report notes stay hidden until a successful read.
Changing the field selection still requests a new preview, and saves and exports use the displayed order.
The chooser lists fixed columns above the scrollable optional fields.
An authorized school-wide payslip settings manager can save the shared layout.
Any authorized register reader can save a personal copy for the same school and reuse it across devices.
A confirmed save applies the returned columns and revision immediately, so further edits can be saved even when refreshing layouts is temporarily unavailable.
Search staff or payroll details in the toolbar and use the existing Export action for Excel or PDF.
The register shows finalized coverage within the operator's staff scope and totals for all matching finalized rows across pages.
The generated file describes included payroll amounts for review and manual handoff.
Sidebar links carry the selected payroll month to the destination, and leaving a report page stops its preview requests and export polling.
Report previews start when the selection is valid, cancel obsolete requests and reject stale responses.
Typed search keeps its debounce.
PDF/Excel use existing export jobs, ownership checks, status, download and expiry.
Salary documents use the shared soft status chips and download actions in the compact toolbar, with one standard success toast when an active export completes.
The report-notes information control beside Preview exposes all coverage and truncation notes in the shared popover; failures retain an announced error and a relevant recovery action.
Payroll Management > Settings > Payslip & statement settings owns Compact/Detailed layouts, optional fields, saved column presets and automatic email.
The settings workspace places shared section cards beside a live A4 sample PDF on wide screens and stacks them on mobile.
The sample starts at Fit page inside a bounded, keyboard-accessible PDF viewport, with Fit width, 25%-200% presets and Zoom in / Zoom out buttons outside the scrolling pages.
Zooming reuses the rendered pages without requesting another PDF; appearance changes generate a new sample and return it to Fit page.
The compact preview header holds Download sample PDF, with optional guidance in its information tooltip and one visible sample-data notice.
The first read-only sample starts as soon as settings load.
Subsequent appearance edits debounce the sample request for 350 ms.
The viewer and Download sample PDF use the same returned bytes from the backend issuance renderer.
Switching a setting back during an update keeps the old download hidden until a fresh sample arrives.
Samples contain explicitly synthetic staff/payroll data and current Institute Setup branding.
Statement columns and delivery do not change this payslip preview.
Reset defaults changes the draft only; Save persists it, and Cancel/navigation use the existing unsaved-change guard.
Saving locks controls and navigation, errors retain the draft, and obsolete sample responses cannot replace the current preview.
The Payslips workspace retains a Payslip & statement settings link and no longer embeds the settings form below its preview.
School name, address and logo use Institute Setup; the settings page displays the returned name and address without editable duplicates.
The existing save, retry, concurrency and dirty-navigation safeguards remain in the dedicated settings form.
Preview loading is labelled and compact rather than reserving a 560-pixel grey block.
Overview matches only the payroll root so sibling payroll destinations do not also select it.
Identity, totals and all nonzero deductions remain mandatory.

Staff Edit Payroll saves its statutory draft before bank changes through Save and Save & Next.
Its navigation guard and busy state include both editors.

## Payroll structure salary overview

The Payroll Structure route stores employeeId and month in the URL and reads the employee-scoped salary summary endpoint.
The overview shows full-month gross, employee deductions, estimated take-home, school cost, PF, ESIC and professional-tax status before editing.
One summary card groups the preview month, totals, salary effective date and full-month estimate guidance.
The four amounts use separate tiles, with a restrained accent on available estimated take-home.
Initial loading follows the same amount-tile and section layout, respects reduced motion, and avoids displaying placeholder monetary values.
Same-staff refreshes retain the visible summary and month context, with progress feedback positioned outside the content flow.
Differences from saved monthly CTC appear as a neutral comparison within the summary, with an absolute amount and a higher or lower label.
The comparison preserves the distinction between school cost and unchanged agreed gross salary.
Unavailable statutory calculations show an incomplete estimate instead of zero totals.
Registration pending appears separately from contribution applicability.
The salary editor defaults routine changes to the current month or a future joining month, and preserves an explicitly selected month.
Changing the effective month reloads that month's statutory profile and asks before discarding unsaved statutory edits, while retaining other salary inputs.
It discloses an older source-template version before allowing a current-template preview.
Registration details, staff customization and salary history use progressive disclosure.
The footer offers Preview salary or Update preview and Save salary; any input change requires a current preview before saving.
Attendance and one-time adjustments remain in Run Payroll.
Links from the overview and editor carry the selected salary month into Run Payroll, where pending registration remains a warning and genuine payroll setup issues still prevent locking.
Salary details and statutory settings use the shared form-section cards and the configured Minimal UI card theme.
The editor has one scrollable form body and a separate persistent footer, with an outlined preview action and a contained save action.
Employee and school contribution amounts stay together when statutory rows stack on narrow screens.

## Consistent table workflow

Use the shared breadcrumb/header, domain filters, optional shared tabs and the main table workspace.
Place one global search inside the table toolbar.
Keep Columns, Export and Full screen independent of column filtering.
Read-only tables offer Excel and PDF using all matching rows and visible ordered data columns.
Compact embedded tables retain the same utilities without full-page sizing.
Editable configuration controls are explicit exceptions in [the coverage checklist](./references/hr-table-coverage.md).

## Select ESIC and review salary

Create or select a named policy in Statutory Schemes, then use its effective-month summary in the template or staff salary editor.
Archived policies remain visible on existing assignments but cannot be newly selected.
Copying a template initializes the employee assignment; later template edits do not replace it.
Change an employee assignment through the existing effective salary revision workflow.
Salary preview keeps amount, basis, month and its single action together.
Explain that this is a full-month estimate before attendance, unpaid leave and monthly adjustments; actual payable salary belongs to Run Payroll.
Show Preview required, Preview needs refresh or Preview ready inline and require a current valid preview before Save.
Invalidate the employee preview when the effective ESIC policy version changes, and submit the previewed version with Save.
If Save reports `HR:Payroll:CompensationPreviewStale`, preserve the draft and require Refresh preview without treating it as a salary-history conflict.
Show gross, estimated deductions, estimated take-home and monthly school cost, then separate earnings, employee deductions and school contributions.
Show PF/ESIC status and actionable target differences without repeated yearly totals.
Failed catalogue requests offer Retry and preserve the draft; missing effective versions require policy setup.
The salary footer explains why Save salary is unavailable and provides a focus action for the relevant salary fields, statutory decisions or preview. An unexplained salary-target difference blocks saving consistently with the existing backend rule; enrollment-explained differences remain allowed. PF/ESIC business failures retain the draft, show safe validation details and offer permission-gated setup actions.
When activation is rejected, the last server-reported blockers remain available if refreshing readiness fails. A confirmed readiness recheck is required before another activation attempt.

## Reporting navigation

Open Reporting > Reports to generate a report or reopen captured results.
Choose Generate report, select a published template, then choose the reporting period and applicable staff filters.
Salary statement templates require exactly one staff member before generation.
PF contributions, ESI contributions and Professional tax each cover one whole month of issued payslips.
Their Check before filing column lists missing or unclear details, and unknown pension amounts show as a dash on screen and stay blank in downloads, never as zero.
Run warnings share one alert so the result table stays in view.
The [backend contract](https://github.com/gyanmirai/Shikshamitra-BE/blob/main/docs/modules/hr/references/reporting-workspace.md#statutory-contribution-reports) owns the row and amount rules.
Generation opens the fixed captured result, where downloads, cancellation, retry, and Generate again retain their existing behavior.
Back from report options restores the template chooser's filters.

Open Reporting > Templates to create, customize, edit, publish, or archive templates according to current grants and ownership.
The management library shows editable drafts and lifecycle status; the generation chooser reads published definitions only.
Archiving a template preserves captured results.

### Reporting table tools

Templates and the template chooser provide shared table search, column filters, sorting, column visibility, Excel/PDF export, density and fullscreen controls.
Reports and captured results apply search, typed column filters and sorting before server pagination.
Exports contain every authorized matching row in the selected column order.
Captured totals and charts describe the original report; filtered exports omit original totals.
Designer preview controls refine the first 50 sampled rows, while preview exports apply the same criteria to the complete captured output.

## Informational and loading feedback

HR workspaces use `src/screens/hr/components/hr-notice.tsx` for routine context, prerequisites,
impact summaries, review reminders, and successful empty results. Informational notices use
outlined paper surfaces, divider borders, primary text, and secondary icons from the theme.
Routine updates announce politely; blocking access/setup prerequisites explicitly retain `role="alert"`.
Warning, error, and success severities retain the shared Alert palette, icons, and announcements.
`HrLoadingNotice` pairs one neutral progress indicator with one polite status message; render it
only while the owning request is active. Policy Impact distinguishes idle, loading, failure, and
loaded previews without a second header progress bar.

The HR audit intentionally retains these exceptions:

| Surface | Reason |
| --- | --- |
| `hrNotification/Components/*`, `events-holidays/request.tsx` | Prominent disclosures that integrations are unavailable or records are demonstrations, rather than routine guidance |
| `employee/employee-dashboard.tsx` data notice; report designer server warnings | Data completeness/unavailability or server warning disclosures retain their existing emphasis and alert announcements |
| ESIC settings draft impact and staff-review summaries | Existing neutral outlined treatment already follows the feedback guide; preserve issue counts and review actions |
| Dashboard alert categories, audit-event badges, attendance/leave states, metrics, charts, selected controls, and small help icons | Colors identify domain states or affordances; they are not equivalent informational/loading banners |
| Shared toast, confirmation, validation recovery, warning/error/success, and table loading components | Preserve their established semantic and recovery behavior; this change is scoped to HR inline context |


## Leave policy review and history

Edit/default/archive actions open a server assessment before applicable operational writes. The drawer shows exact proposed field changes, effective staff, separate assignment/request/settlement references and factual payroll-period exposure. Definitions and date scopes stay visible. Balance changes and salary differences say Not calculated; exposure does not promise a salary recalculation. Drilldowns retain read-scope redaction and display load/permission/stale errors explicitly. Closing, changing academic year or unmounting cancels the pending review; late responses cannot approve another proposal.

Version history reuses `PolicyVersionDrawer`. Recorded snapshots include drafts and an honestly labeled baseline for policies enrolled after creation; GET does not reconstruct earlier history. Compare uses stable Paid/Unpaid rule fields. Restore creates a new nondefault draft with fresh rule IDs and source provenance, leaving the original policy and historical references intact. Existing draft editing, zero allocation, setup review and assignment rule comparison retain their behavior. Backend invariants are owned by [policy architecture](https://github.com/gyanmirai/Shikshamitra-BE/blob/main/docs/modules/hr/references/policy-architecture.md).

## Validation and setup recovery

HR API mutation failures now have a persistent review dialog with a specific safe reason, named validation fields when supplied by the server, and permission-gated setup links where a verified error code identifies a prerequisite. Keep editing returns focus to the original workflow and clears the notice; Dismiss error also clears it. Successful matching mutations and route/account changes clear stale feedback.

Setup links explicitly open in a separate tab. Keep the original form tab open, return to it after setup, refresh the available choices where offered, then review and submit again. Setup never auto-submits the original form. Closing, canceling or being denied access in setup leaves the original form untouched. Reloading or closing the original tab can lose unsaved values and attachments; no HR draft is written to browser storage. See [validation recovery coverage and rationale](references/validation-recovery.md).

## Dedicated Staff Finalization Page

List and application-detail Finalize actions open `/hr/employee/onboarding/{applicationId}/finalize` with a validated return destination containing the list search, status and pagination. The current academic year remains in the existing shared scope. Entry/reload makes a fresh scoped application read; malformed IDs, denied access, missing records and statuses that cannot be finalized have distinct states. The page requires the existing application View and Finalize grants, in addition to its inherited navigation guards; no grant definitions change.

Application/session changes abort the old read, clear its in-memory editor and reject responses for another ID. A temporary same-application read failure preserves edits and locks finalization until retry succeeds. Denied/deleted records hide cached protected content. Step navigation keeps the authoritative Formik, work-assignment, statutory and salary drafts mounted. Academic cards retain one native full-surface checkbox label; unchecked hover is neutral and focus has a separate outline.

Finalization uses the existing atomic endpoint and payload, role/assignment/academic/salary gates and inactive-staff result. Confirmed success is terminal in the current editor and returns to the sanitized onboarding destination using replacement navigation; existing RTK tags invalidate application/staff readers. Late results from an unmounted editor cannot navigate a newer context. Errors retain the draft for explicit retry. Closing a page does not prove an already submitted server operation was rolled back; reopening must read its current application status before another action.

## Work shift workflows

Create a daytime definition in Work Shifts, then select it during employee creation or schedule a change through Work Schedule.
Choose today or a future effective date and review current and upcoming assignments after saving.
Future assignments can be changed or cancelled; the server protects recorded attendance and locked payroll.
Assigned shift times remain fixed; create a new definition for changed working hours.
Inactive definitions retain history but disappear from new-assignment options.

## Payroll settings tasks

Payroll Settings opens `/hr/payroll/setting` with permission-filtered tasks for Salary Templates, Statutory Settings, Component Library, Approval Workflow, and Payslip & Statement Settings.
The component library links to the existing earning and deduction screens; statutory settings links to the existing PF, ESIC, and Professional Tax destinations.
Template editing stays on one continuous page, with the default Monthly salary or Monthly cost to school (CTC) choice in Basic Information.
The sample preview identifies its basis and does not assign an amount to staff.

## Staff service book

Open **Service Book** from Staff Profile to record the school's appointment, probation, posting, terms, exit, handover and issued-document milestones.
The signed paper book is the official record.
Historical entries support partial backfill and an optional earlier employment start date.
Use **Correct** on the latest entry to record a reasoned correction and preserve the earlier entry.
Closing a changed milestone form prompts you to keep editing or discard the draft.
Chronology controls above the milestones display up to 25 records at a time.
**Probation decisions** in Staff Directory lists recorded due dates for staff within the operator's scope.

Upload eligible signed scans in Staff Documents first, then select the file and its version in the milestone.
Use a paper reference for a missing scan or for confidential material held elsewhere.
An issued letter can be downloaded by authorized school staff for manual delivery to the former employee.
The inspection summary contains one employee and one part of the timeline; originals are downloaded separately.

Use **Open Staff Status** for a permanent exit on or after the agreed last working day.
A separate exit entry is available only for history.
Correcting an operational exit milestone preserves the last working day.
Use **Correct exit date** or **Undo exit** under **Exit corrections** for a wrong date or an exit entered by mistake.
A different person with payroll lock permission opens the same Service Book to approve or decline.
The requester can withdraw the request.
After an undone exit, a user administrator chooses **Turn on sign-in** and assigns access scopes again.
Payroll staff can use **Prepare settlement** under **Final settlement** after the exit.
It suggests unused leave and shows the notice that was not worked, and other dues or recoveries can be added by name.
The card shows the payroll month, amounts, net pay and anything that blocks the lock.
Use **Change settlement** or **Remove** until that payroll is locked.
Viewing needs Run Payroll View and editing also needs Run Payroll Adjustments.
See the [backend rules](https://github.com/gyanmirai/Shikshamitra-BE/blob/main/docs/modules/hr/workflows.md#final-settlement) for pricing and later months.
After the exit, refresh the **Clearance checklist** to see current Library loans and custody.
Ask Library staff to verify restricted, limited or unavailable counts.
Use **Record handover review** or **Record settlement review** with a document or paper reference after the corresponding check is complete.
Choose a review date between the last working day and today.
These checks do not record Library returns, issue payments or change staff access.

## Payroll bank funding

The Lock Reviewed Payroll dialog and final approval dialog select an active school bank account for the academic year. The default account is preselected when configured. The dialog shows net salary payable, available and remaining recorded balances. An unconfigured opening balance, unavailable bank or insufficient balance blocks confirmation. Successful locking refreshes the payroll register, bank activity and Finance Expenses. Payroll expense rows are source-owned and appear with the Payroll category.
