---
module: hr
domain: attendance-register
content_type: Reference
status: canonical
updated_on: 2027-01-01
owner: frontend-team
audience: humans-and-agents
---

# Attendance register workspace

Expand a staff member to review the expected work interval, recorded school-local punches and missed time at the precision returned by the backend.
The Missed time cell displays a reason when the full duration cannot be determined.
The day editor for protected records offers Keep saved punch, Replace punch and Clear punch separately for In and Out.
Editing only remarks preserves the saved status, clock and instant on both ordinary and protected records.
Register timing refreshes after accepted changes and when the register reopens.

Backend query, scope and export semantics are owned by [the HR API contract](https://github.com/gyanmirai/Shikshamitra-BE/blob/main/docs/modules/hr/api.md#attendance-register-query-composition).

The register at `src/screens/hr/attendance-tracking/index.tsx` starts with 50 staff per page and keeps its expandable staff/day tables and adjustment dialogs.
The first page requests summaries without day data and fetches days for the selected staff member on expansion.
On direct entry without a query string, the register can start its first summary while the workspace renders.
This requires a newly verified school session, all three HR route grants, the current academic year and matching live user scope.
On this path Redux records successful tenant verification immediately and batches the workspace render with the first authorized request.
The header mounts alongside the register so the school name, logo and year picker can load independently of the navigation menu.
The menu mounts on the next commit without waiting for a low-priority transition between header responses.
Session failures and other routes retain their normal notification timing.
The screen subscribes to the same scoped summary and starts the request itself if the academic reads finish later.
Reopening the register still refreshes its data.
An explicit year takes precedence.
An unresolved or restricted year leaves the summary pending until the header resolves the selection.
The employee link from the dashboard retains its own period and employee scope.
Adjustment dialogs mount when editable days are available and remain mounted during an open adjustment or save.
The header holds the bulk adjustment action.
The toolbar groups keyboard-accessible month navigation with the shared date range picker and keeps filters and request status visible.
Returning to the current month uses month-to-date, and custom ranges can span up to 366 days between endpoints.
Division options start loading when filters open, and department typing is debounced.

The optional panel uses shared `CustomSelect` and `PaginatedSearchSelect` controls. Divisions are the existing academic organization assignments (`educationMediumStageIds`), not class/student divisions. Empty selection means all authorized divisions, including unassigned staff where the existing server scope allows it. Selected divisions match **any**, and combine with every other criterion using **AND**. Staff searches are paginated and a selected ID is independent of the lookup text. Department uses the existing server substring match (case sensitive). Teaching/non-teaching is the staff group; designation and employment-status controls are deliberately absent because the register has no supported designation filter or arbitrary lifecycle-status query.

Present, half day and absent filter attendance days before calculating staff totals. Editable/locked filters payroll state using the existing server behavior. Exception options are All, Needs attention, Absent, Half day, Missing punch and Locked; these select staff within the already filtered day set. The range stays visible when the panel closes. Applied chips and their count remain visible and removable; Reset restores the current month-to-date range and clears domain filters and table search while retaining sort.

Every filter, search, or sort change resets paging and day selection.
Page changes clear day selection, and expanded details follow the staff ID.
Single-column sorts on Staff, Attendance, Group, and Department use the grouped register endpoint with stable employee-ID tie ordering.
Column filters and other sorts use the operational table endpoint for the staff list.
Each list route requests staff summaries without day rows.
Expand an employee to load attendance days for that employee and the active register range.
New scopes use `currentData` so previous-scope rows do not appear under the new criteria.
A 30-second read timeout exposes the table's retry action.
Reopening either register view revalidates its scoped query.
Attendance, staff, policy, and payroll updates invalidate the cache.
Adjustment controls require the Attendance Tracking Add permission and server `canEdit`.
The per-staff adjustment and selection controls become available after attendance days load for that employee.
The day table keeps Adjust on the right edge while users scroll through punch and timing columns.
On phones, Status scrolls with the other day fields to leave room for the date and action.
The page checkbox selects editable days already loaded on that page.

Excel/PDF use the existing complete HR export workflow with the same query, including the division array and sort. The backend export source calls the same grouped reader and replaces paging with each export batch. Selection/action controls are excluded from the exported columns. Expanded day tables retain their existing filtered day export.

The register uses the existing backend paging, filter and sorting contracts.
The table's optional row key controls expansion identity, and the shared range picker supports keyboard access through its calendar button.

## Adjustment recovery and capture modes

Single and bulk correction dialogs use the editable days' capture modes.
Punch controls apply only to time-based days.
For a mixed selection, the screen submits compatible groups and applies the selected punch operations only to the timed group.
Same-status remarks edits on status-only days keep saved evidence, and a classified status-only change clears both punches.
Unmarked days keep their employee and date as the target until an attendance record exists.

Single-row corrections check the updated or skipped outcome and retain the dialog and server reason after a skip.
Bulk corrections reconcile every attendance ID or employee and date within its submitted group.
Partial or skipped results retain remarks, reason and remaining targets, and show staff and date-specific feedback.
An editor refresh rebinds a stale target by employee and date, including after a record was created for that day.
The next attempt excludes confirmed successes.
Fully confirmed updates close the draft and show success.

Incomplete or contradictory acknowledgements and rejected bulk requests retain the draft and disable immediate retry.
Close and refresh the register before submitting again because some writes may already have completed.
Submitting locks fields, repeat submission and dialog dismissal.
The backend remains authoritative for locks and scope.

## Regression checks

`src/redux/hr/attendance-register-query.test.ts` covers indexed HTTP array serialization and reset/legacy compatibility. The fixture in `e2e/fixtures/attendance-register` mounts the actual screen with synthetic data and supports repeatable desktop/mobile checks for filter composition, reset/empty, editing, paging, sorting, month navigation and captured export scope. See its README for commands and test-double limitations. The backend register API regression covers OR divisions combined with staff/group/search/department, paging/reset and unauthorized-stage rejection against an in-memory test database.
