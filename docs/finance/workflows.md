---
module: finance
domain: workflows
content_type: How-to
status: canonical
updated_on: 2026-12-09
owner: frontend-team
audience: humans-and-agents
---

## Shared permission editing

The original [Security editor layout](../security/workflows.md) is retained, with complete catalogue coverage and independent action toggles.
Do not enumerate grants from a fixed CRUD list, infer action bundles, or restore revoked access through reseeding.
The backend [security standard](https://github.com/gyanmirai/Shikshamitra-BE/blob/main/docs/common/security/permission-consistency.md) owns authorization and approved repair rules.
Existing backend operations that share one permission identifier remain one capability until a separately approved domain change.

# Trace Finance frontend workflows

Finance tables right-align monetary body values, including embedded detail, receipt,
reconciliation and report tables. Shared-table columns use `cellSx.textAlign: 'right'`
so headings retain their existing alignment; custom MUI amount cells use `align="right"`.

## View Finance insights

Open **View full insights** from the workspace header or the active worklist's action row.
The drawer shows metrics from the workspace's existing scoped queries. A change to the academic
context, table filters, or page updates the applicable metrics in the drawer.

| Workspace | Insight coverage |
| --- | --- |
| Setup Guide | Configuration checks for settings visible in the guide. |
| Collections | Matching student count across pages. Status, total fees, collected fees, outstanding fees, overdue fees, and concessions for the current page. Outstanding fees include overdue fees. |
| Charges, Refunds, Concessions, and Adjustments | Workflow counts for the current filters. Groups follow the owning worklist definitions. |
| Receipts, Structure Assignment, and Policies & Rules | Matching record count and a current-page breakdown of receipt kinds, assignment coverage, or policy status. |
| Incomes and Expenses | Matching entries and the current page's activity sources. |
| Cash Management and Reconciliation | Cash activity and the academic-year available cash balance, and payment verification counts for the selected method and month. |
| Audit Trail, Reports, and Notifications | Matching and loaded events, report availability and export statuses, and sample notification template rules for the active tab. |

The action is available on the operational workspaces. Settings pages and record-level forms
retain their existing page actions. Missing academic context and failed requests have dedicated
drawer states.

## Admission fee handoff and assignment

The assignment list distinguishes pending Finance selection, prepared admission fees, assigned fees
and issues needing review. Assigned rows open View; prepared rows open their saved review and an
authorized Complete handoff action. Both are excluded from new bulk assignment.

`AssignmentWorkflow` queries current student/year contexts before mounting the form, including when
the row's assigned flag is stale. It prefills confirmed admission selections once without replacing
edits on background refresh. Fees & dates shows verified From admission periods and policy versions;
one-time/full-charge treatment and authorized custom/service sources remain available as configured.
Bulk requests retain each student's own joining date, source reference and confirmed optional selections. Different confirmed
structures require separate groups. Review displays saved proration evidence and current balances.

New single and bulk assignments keep structure, policies, amounts and dates on one screen. Preview shows the server-calculated totals and evidence in the drawer. Assign Fees uses that preview from the same footer. Existing assignment corrections and policy edits keep their stepper.

Preparation completion previews and commits through the existing client, then refreshes context and
assignment/Admission/dues cache tags. It does not run another new-assignment wizard. The
[backend workflow](../../../Shikshamitra-BE/docs/modules/finance/workflows.md#admission-to-finance-assignment)
owns source verification, calculations, uniqueness and history preservation.

## Loading Finance lists and academic filters

Refunds, Adjustments, Concessions and Charges show '-' until the current scope's status counts arrive; a returned zero stays zero. Status/page requests retain the last loaded counts through `hooks/useFinanceStatusCounts.ts`. Changing academic year, board, medium, class, division, search or header criteria clears those retained counts before the new response. Counts are display state, not independently calculated totals.

The table stays mounted and shows its shared body skeleton during initial loads and status fetches. It shows a successful empty result only after the current query resolves. `components/FinanceClassDivisionFilter.tsx` forwards the reference query's loading state to both shared CustomSelect controls, including labeled busy regions. Class and Division share the same medium lookup; the assignment list also loads its Division control from that query. Refund, Adjustment, Concession and Add Charge forms pass the same reference-fetch state to their direct Class and Division controls, including lazy-query refetches. Other fields and navigation stay usable.

## Loading create and edit forms

Use field-shaped skeletons while fetching form records or dependent options. Finance's
`components/FinanceFormSkeleton.tsx` provides responsive field, switch, section and row
placeholders; the owning form chooses the layout. Proration preserves its general-information
grid, presets and collapsed fee-head rows. Payment terms preserve their information grid and
installment rows. Category, charge, account-entry, fee-structure and assignment forms have
their own layouts. Shared `CustomSelect` already skeletons its loading control; native student
and income-category autocompletes use `FinanceFieldSkeleton`.

Finance student dropdown options display the student's name and any available GR and roll
numbers on one line. Long labels can be truncated to fit the dropdown.

Keep titles and footers mounted. Show skeletons before evaluating a completed-empty or missing
prerequisite result, and retain existing error/retry handling. Scope changes must not display
the previous record's fields. When only dependent options or schedule dates are loading, keep
the other controls and their entered values in place. Skeletons are for fetching only: saving,
submission and preview mutations keep the existing fields, interaction locks and action progress.

Collection, Refund and Proration forms show a checked, locked default switch when an Active
policy will become the academic year's first default. The server resolves automatic assignment
at save time. Refund groups selectable fee heads by category and Proration displays each fee
head's category in its configuration row. Policy saves lock the drawer controls and show progress
on Submit.

## Review a bank account's activity

When adding or editing a bank account, enter the required IFSC Code and optional UPI ID in **Account details**, immediately after Account Purpose. The optional **Documents** section accepts one PDF, DOCX, PNG or JPG/JPEG file up to 5 MB. Select a new file to replace the existing document, or remove it before submitting the update. In the bank account view drawer, the Documents section shows the saved filename and download action.

In Bank Accounts, open an active account's action menu and choose **Set as default**. After confirmation, the account displays a **Default** badge. Archiving the current default removes its Default badge. Staff can set another active bank account as the default.

Open a row in Bank Accounts to view its activity. The right drawer opens immediately and shows loading or saved-selection recovery in its body. Close remains available during loading. The drawer
contains Income and Expense tabs, with masked identity, academic-year
context, header and section help, and a header close button. Each tab uses the shared
server table with column filters, search, sorting, columns, pagination, density,
fullscreen and complete Excel/PDF export. Income includes incoming activity and
cash credits. Pending amounts and cash in transit are separate columns. Expense
shows outgoing activity. The Filters icon beside **Activity period** opens the transaction filters.
Choose **All** to clear an individual filter. The account and transaction tables use skeleton
rows during reads and refreshes. Each movement opens its authorized evidence. Provisional payments
remain in that evidence view until they belong in a confirmed register.

Add income, Add expense and Deposit cash open the existing owning flows with
validated bank/year context. Noncash forms preselect the bank; changing to Cash
clears it. Deposit cash retains the existing year-wide amount preview. Closing
or completing an entry returns to the preserved bank drawer, list criteria,
selected panel and panel criteria. Source-register links search all academic
months for the reference. The return target is restricted to the bank workspace.
Academic-year changes immediately hide the previous year's activity; errors
show the shared table Retry state. The drawer uses full width on narrow screens;
the table owns record scrolling while its header, controls and footer remain usable.

## Required fee setup selections and names

All live Finance Income and Expense Category dropdowns offer None first, using its persisted
category ID from the owning routing lookup. General category administration lists exclude it.
None excludes the corresponding amount from Accounts income/expense rows and totals while
retaining source/payment evidence. None stays selected after blur and passes
required validation. An unselected field remains required. The frontend does not invent an empty-ID None.

Payment Terms trim names before validation, generated-code derivation and submission. Duplicate
comparison normalizes whitespace and case within the backend's tenant/academic-year scope.
Create, edit and revision requests retain the trimmed display name. A server duplicate-name
response stays attached to the name field while the user makes whitespace/case-only changes;
a genuinely different name clears that conflict without losing the installment schedule.

## Refund request form presentation

The Add/Edit Refund installment table displays the eligibility response's collection `status`, using the same labels as Collections (including Partial Pending). It does not infer status from a receipt allocation's paid amount or use the refund workflow status. Missing collection status displays an em dash.

Paid charges and paid late fees follow the refund policy version explicitly assigned to the
student. Editing the policy creates a new version; existing assignments require an explicit
policy update before that version applies. Student-based eligibility includes settled sources
from the linked account as well as historical student receipts. Receipts from different payment
accounts must be refunded in separate requests; multiple receipts for one account remain
selectable together.

Refund detail drawers show only installments carrying a refund in the selected request, grouped under their fee heads.
Shared accordions and embedded tables display Installment, Paid amount and Refund amount; paid values come from the selected installment response, and the summary uses the request refund amounts.
Student-wide paid/refunded totals and due-collection statuses are excluded from this breakdown.
Reject is offered only before approval, including when an older response still contains an approved Reject action hint.
The refund worklist omits the Actions column on Completed, Rejected and Failed tabs; row opening still provides the refund detail view.
The worklist sends the selected board, medium, class and division with the global academic year. Historical refund rows show the student's placement from that refund year after promotion.
The [backend request-detail contract](../../../Shikshamitra-BE/docs/modules/finance/references/fee-refund-payout-workflow.md#edit-a-pending-request) owns the saved amount semantics.

Refund worklist rows and details show **Requested by** as Parent or Staff separately from the lifecycle status. Pending parent requests awaiting staff review display an unassigned method. Opening Approve from the worklist or detail presents the policy-allowed refund method, required reason and relevant recipient details for parent requests. Previously saved parent details are prefilled for confirmation. Cash uses the existing routing fields and permission-aware cash approval; other methods retain the ordinary approval and later payout flow. Staff-created requests keep their current approval dialog. The [backend parent request contract](../../../Shikshamitra-BE/docs/modules/finance/references/fee-refund-payout-workflow.md#parent-origin-requests) defines validation and settlement rules.

Pending refund rows expose Edit only when the server returns the `edit` action.
Editing opens the existing request form with its saved allocations, partial amounts, beneficiary details and reason.
Parent-origin allocation edits defer payment details to approval and preserve previously saved values. The update revalidates the edited allocations on the server.
Board, Medium, Class, Division and Student stay disabled in Student Information, and allocation selection stays on the original receipt.
Saving updates the same request and keeps it Pending, including for administrators; it does not submit again or approve the request.
A changed or approved request must be reopened before editing can continue.
The [backend edit contract](../../../Shikshamitra-BE/docs/modules/finance/references/fee-refund-payout-workflow.md#edit-a-pending-request) owns authorization, recalculation and concurrency checks.

The refund request page uses shared `FormSectionCard` groups with field and section spacing `2`.
Fee-head installments use embedded `CustomizableTable` instances inside separate shared
`CustomAccordion` sections, with neutral headers, borders and selection. Expansion is independent
of selection and preserves entered amounts; invalid installments reopen their section on submission.
Radio buttons and checkboxes inherit the configured project theme. All installments remain visible
without pagination, with no colored left stripe.
For a partial refund, enter a **Total refund amount** in a fee head and choose **Distribute total**
to replace the installment amounts for that head. Use **Total refund amount across fee heads**
and **Distribute across fee heads** beside **Refund type** to replace the amounts across all eligible
heads in the request. After you select installments, the fee-head header shows the selected count,
the maximum refundable amount for that selection, and the entered refund amount.
Both actions split the amount evenly across eligible installments, redistribute any share above an
installment's refundable balance, and select the rows that receive money. When sources span more
than one payment account, select an installment from the intended account first. The form retains
receipt restrictions, supports edits to individual amounts, and sends the same allocation lines for
server policy validation. In an expanded fee head, **Amount per installment** and **Apply** appear
beside the fee-head total and become available after you select installments. Apply sets one amount
on each checked installment up to its refundable balance. The fixed footer keeps Cancel and Submit reachable.

## Copy policies, refund details and Demand Draft dates

Copy Fee Structure checks linked policies before enabling submission. Each supported policy
shows its name, source snapshot, current active version and version selected for the copy.
New copies select the current Collection/Refund version of the same policy; the source retains
its historical snapshots. Retired structure-level concession attachments are identified as
legacy information and are not copied; concession request policy selection remains separate.
Unavailable policies block copying. A policy changed during submission produces a named
version error; **Refresh and select current versions** reloads the selection without losing
the target name. Retries retain the existing idempotency behavior.

Refund Policy details anchor header/section help to the visible info icon while retaining
the keyboard/touch target and panel collision handling. The header shows the policy status,
and the drawer shows saved eligibility, payout channels, expense category, and default
paying bank account.

Demand Draft reconciliation displays **DD Issue Date** and **Payment Date** independently.
Missing issue dates remain unavailable. See the [backend date contract](../../../Shikshamitra-BE/docs/modules/finance/api.md#demand-draft-collection-dates)
for persisted values and historical limitations.

Credit/debit card reconciliation displays the stored holder and masks the final four digits as
`•••• 0123`. Missing historical evidence remains unavailable; see the
[backend card evidence contract](../../../Shikshamitra-BE/docs/modules/finance/api.md#card-collection-evidence).
Payment-method tab summaries open beside the focused or hovered tab within the visible workspace,
with consistent Pending, Approved, Rejected and Total counts. The badge shows processed/total,
where processed is Approved plus Rejected.

## Table row actions

Across Finance tables, show the first three permitted actions directly using
`AdaptiveThreeDotsActions` with `directActionLimit={3}`. Show the three-dot menu only
when more actions exist, and include only the fourth and subsequent actions in it.
Keep this split on mobile, preserve action order and disabled states, and continue
applying each action's existing permission and workflow checks.

Open record details from the row instead of a View action. Use the shared table's
`getRowAction` to retain the existing detail callback, permission and availability
checks, plus keyboard activation and focus return. Keep inline buttons, links,
checkboxes and action menus independent of opening the record. Fee ledger rows
open their detail dialog; selection remains on their existing checkboxes. Omit
Actions columns when viewing was their only operation. History, schedule selection
and other distinct operations retain their own labels and action rules.

## Finance help and feedback

Refund rows open a right-side detail drawer using the Concession Policy view header,
section cards, and saved-field styling. The refund worklist remains mounted behind it.
Student Information, Refund Information, Refund Timeline, fee-head details, approver
notes, and settlement history share one scrolling body. Close remains available in
the fixed footer; approval/rejection actions retain the server's eligibility rules.
On phones, fields stack and installment tables scroll within their own sections.
Fetch errors offer Retry without presenting incomplete details as a loaded request.

The Collections Fee Details view groups the student profile and fee overview in one summary
card above Payment History and the fee detail tabs. The profile and fee metrics sit side by side
on wide screens and stack within the card on smaller screens. Payment History starts with the
latest payment and scrolls within its
section, with sticky column headers. Fee Breakdown opens by default. Concessions, Additional
Charges, and Adjustments are available when the scoped response contains matching data.
Adjustments shows applied credits from the fee overview and fee-head breakdown.
Payment History and the fee detail tabs have adjacent help. Fee Breakdown, Additional Charges and
Payment History use local typed header filters over their complete loaded detail arrays. Identity columns stay left and
status stays right on desktop; right pins release on phones to leave the amounts reachable.
Payment methods use the shared enum labels. Receipt downloads use saved receipt document IDs
from the detail response and require the exact InvoiceReceipt View permission. Uncached PDFs
are generated by the existing receipt endpoint on demand; missing receipt documents show
unavailable, and a failed download retains the row for retry. Payment History calls rejected
instruments Rejected and retains their original transaction status and amounts.

Paid principal, concession, net fee and any excess/refunded cash follow the backend
[Finance balance contract](../../../Shikshamitra-BE/docs/modules/finance/product.md#data-integrity-rules).
Original payment history amounts are preserved. The synthetic component fixture is
`e2e/fixtures/fee-details`; it makes no finance requests or transactions.

Finance screens, tables, forms, dialogs, and drawers retain their information icons and tooltip
explanations. Omit informational banners, visible section/page explanations, character counters,
and nonessential field hints. Keep field validation, API/load errors and
retry actions, blocking restrictions, concise empty/loading states, saved record descriptions,
and transaction confirmations. Financial calculations, permissions, and submission rules are unchanged.

## Admission and withdrawal proration results

Finance's existing Proration Policy editor remains the only configuration surface. Its helper explains automatic use of the active academic-year default for new preparation and retention of the saved version.

`FeeProrationResult` uses shared detail components for saved policy/version, joining/service dates and applicable monetary results. The common collection panel renders it in Admission Payment and Onboarding Fees. No additional section appears when Finance returns no result, including regular full-year cases. Withdrawal batch preview uses the same component per affected student. Ledger View details include separate withdrawal credit and explanation. Student screens contain no policy selector, override form or client-side proration formula.

Applied withdrawal/correction invalidates Finance fee details, collection, adjustment/refund eligibility and audit tags. Preview alone does not invalidate money data. [Backend Finance workflow](../../../Shikshamitra-BE/docs/modules/finance/workflows.md#registration-joining-date-and-withdrawal-proration) owns business rules and permissions.

## Shared read-only details

Finance policy views, Accounts income/expense transaction dialogs, concessions, charges,
student fee details, receipt previews and receipts generated after collection use
`src/screens/finance/components/detail-view.tsx`. `DetailSection` extends the common `FormSectionCard`.
`DetailField` follows Subject Information with muted sentence-case captions and regular body values.
`DetailGrid` uses one, two or three columns based on the section's available width.
Descriptions and notes span the row, and related tables use the full content width.
The body owns scrolling while dialog headers and action footers remain reachable.

This is a presentation contract: existing feature queries remain the source for saved
amounts, student context, policy versions, approval statuses and receipt documents.
Finance owns these views; existing action permissions, payment/approval commands,
academic scope and server calculations remain in their owning workflows. Missing
student facts show an unavailable marker rather than sample student data.

## Concession request presentation

An empty concession table uses the shared table `emptyAction` slot for the contained
Request button below its message, matching Charges and Fee Category. The Add grant
controls its visibility; filtered-empty results retain the table's clear-criteria action.

For a server-confirmed tenant-wide administrator, the creation Class dropdown shows the full
medium catalogue, matching Collections. Other users retain the server's exact creation scope.
After choosing class and division, Student shows the first ten available records with name,
GR number and roll number where available. Typing searches all students within the selected
academic filters; scrolling or keyboard navigation loads subsequent pages. Failed searches
offer the shared retry action. Choosing another academic scope clears obsolete student results.

Changing a policy or concession type refreshes eligibility. Keep the selected labels, fee count
and document requirements visible for the same student, academic year, request and assignment
while the eligible installments reload. Save, Submit and preview require the current successful
eligibility response; retained display data cannot authorize them. An eligibility error keeps
the selections visible with the existing retry action. A scope change discards the retained display.

Pending cards keep icon-only Approve and Reject controls for their respective permission holders,
using the green approval badge and red close-circle icons from Leave Center. The card header has
no leading decorative icon. Saved requests in the Pending bucket can be decided without a separate
submission action when the server permits it. Decisions still require server eligibility,
independent-checker identity and the existing mandatory-document approval checks.
Final requests do not offer Approve or Reject.

Approve loads fresh eligibility and a server-calculated fee impact before opening the same
confirmation dialog from the worklist or the student view. A blocker or preview error keeps
the current view open and shows the shared error toast. Approve controls are disabled during
preparation, and the selected request shows progress.

View Concession shows six student facts in one row at desktop container widths: student name,
GR number, roll number, class, division, and combined Board / Medium. Board and medium names
come from the saved student record. Student Information uses the same DetailSection, DetailGrid
and DetailField components and saved-label styling as the Concession Policy view. Narrow layouts
wrap these facts. The view fills the available workspace height with an independently scrolling
body and a reachable Close footer. The status tabs use the Finance worklist row and stay
available while requests load. The first load shows card-shaped skeletons. A same-scope refresh
keeps the cards visible and uses skeletons for the status counts. A failed read offers Retry.
The request grid uses three columns in wide containers, two in mid-width containers, and one in
narrow containers. Each request occupies one column, with 8 px gaps. Card bodies group request
amounts, request date, and refund facts. Approval messages are hidden on summary cards, and up to
three documents are shown when the full list is available through All documents or Manage documents
for editable drafts. Status tabs and card badges use semantic colors and document counts use
neutral labels. Shared ThreeDotsActions renders green Approve and red Reject icons with tooltips
and accessible names. Card icons retain 44 px touch targets.
View details opens the read-only right drawer for the selected request. It loads saved request
details and the existing read-authorized allocation context for pending and approved requests.
Fee Breakdown groups instalments under each fee head with original fees, requested input values
with their units, applied subtotals and the server total. Approved/reversed rows use stored
allocations, including zero remaining concession. Pending INR values come from the server context;
raw percentage inputs are never displayed as currency. Pending proposals have separate subtotals
and retain the saved requested total. Rejected/cancelled requests explicitly show no applied benefit.
Document status uses upload metadata even when preview URLs are redacted by permissions.
Concession Details displays the policy name and version. The drawer omits the internal policy code
and the Approved badge for approved and reversed requests.
The drawer uses the Student Information reference typography, combines the GR number with the student name, includes roll number, and keeps two fields per row in Student Information and Concession Details (stacked on mobile). Each fee head uses the shared accordion with a visible subtotal. Remarks and activity are omitted. The drawer includes section help, one body scroll, and Close controls in the header and footer. Changing student or
academic year closes it. Linked refunds appear when present. Review/submit, Edit, Approve, Reject, Reverse, Delete and refund creation
retain their existing permission, state, reason and confirmation workflows.

Concession requests retain student scope above common FormSectionCard sections. Concession
Details contains policy/type, eligible fees and compact installment inputs for request-entered values.
New **Fixed by policy** requests include all fees in the current server eligibility response.
Reopened requests retain any saved fee scope. Review the server calculation, then choose
**Supporting documents** to continue. Request
Summary shows only server-calculated eligible fees, concession and net payable; Supporting
Documents sits below it with the existing file requirements and field-level missing-evidence
errors. Fee Breakdown uses CustomAccordion. The request form has no remarks field.
Inspecting a fee opens its original/paid/eligible breakdown without changing fee selection or
request totals. The cards stack at narrow container widths. Save draft and the permitted submit
action appear in the fixed footer. Policy/type use the shared searchable CustomSelect with required
markers and touch/submission-gated ShakingTextField validation. Shared section headings use
subtitle1/600, Title Case, neutral icons,
help controls and 16 px spacing. FormBusyRegion locks the fields and header navigation while
saving. Draft saving stays locked through validation and command completion. Editable installment
rows show original, paid and eligible amounts beside compact concession inputs. Request-entered
installment values retain raw decimal text while editing and convert to numbers at the existing command boundary. Policy-fixed
values remain read-only. The review keeps eligible fees, concession reduction and net payable in
one compact summary; only the server preview supplies those amounts. Its layout remains present
while calculations refresh. Approval presents installment amounts in labeled columns with the
existing server impact review and confirmation in a persistent footer. Required documents,
maker/checker permissions, refund behavior, allocation rules and API commands remain unchanged.

New request-entered fixed concession amounts must be positive whole rupees under the
[backend monetary rule](../../../Shikshamitra-BE/docs/modules/finance/product.md#whole-rupee-monetary-rules).
Typing `0.1` keeps that text visible with a whole-rupee field error; it does not display an
estimated reduction of ₹1. Invalid installment values block preview, confirmation and submission.
Percentage entries accept up to two decimal places and their estimate uses the shared rounding
rule. Empty installment entries are omitted intentionally. Preview and submit fingerprint the
same explicitly entered installments, including when sibling installments have been left empty.
Submit failures prefer the actionable server detail over the generic problem title and retain
the form values. Current-source `Finance:Concession:010020` means the preview's inputs or live
balances changed; it is not a maximum-concession violation.
Draft updates send the concurrency stamp paired with the reviewed editor values rather than
silently fetching a newer stamp before saving.
Submitting an updated draft uses the update response stamp, including after a failed submission.
**Submit and approve** keeps the confirmation open with button progress during the draft update
and submission. Failed attempts show an error in the confirmation and preserve the reviewed form.
Background detail refreshes do not replace an open editor's values or stamp.
Concession errors preserve specific server reasons and otherwise explain known state, eligibility,
policy-version and concurrency codes; support references include the API trace ID when supplied.
Unknown codes remain visible with the fallback message instead of being assigned an assumed cause.

Fee-head eligible totals and installment counts remain visible beside their selection controls;
the detail panel shows one fee's installment breakdown at a time. Fixed request-entered
concessions show the policy maximum once, plus entered and remaining totals; each row's allowance
includes its current value and excludes amounts entered elsewhere. Reaching the shared limit
explains how to release allowance. Supporting-document rows keep Upload/Replace beside the status
and filename. Missing required documents show named error helper text below their upload controls
in request forms and approval document dialogs, without a yellow warning banner. The helper clears
after upload and returns if a required document is removed; optional documents show no required error.

Collection payment, transfer, cheque and issue dates share the same `DD/MM/YYYY` picker and typed
validation. Picker values remain Dayjs objects during segment edits; invalid and past dates block
submission. The server repeats validation and preserves the selected institution-calendar date
through provisional receipts, reconciliation month filtering and final receipts. See the
[backend collection workflow](../../../Shikshamitra-BE/docs/modules/finance/workflows.md#non-cash-collection-and-reconciliation).

## Fee settings and charge authoring

Payment Terms display usage across all versions with a class, Fee Structure, Fee Head and version breakdown. Create, Edit and Duplicate show the current-to-new default and current-default usage when Default is on; saving a replacement requires Confirm/Cancel. The server impact is refreshed before confirmation. Changing the board default retains existing structure version pins. Archived Fee Category mapped-head status switches are disabled with a restore-category explanation.

The Fee Category table applies category name and description text filters, fee-head-count numeric filters, status options, and single-column sorting on the server before pagination. Active and Archived categories appear together by default; the Status column can optionally filter either state. Clicking a category row, or pressing Enter or Space on a focused row, opens its detail view; View is not an Actions-column item. The fee-head drawer loads the full category detail, so its search, filters, and sorting cover every mapped head even if the parent table page changes. Its status switch sits in the Actions column and is disabled while the category is archived.
Archive confirmations in Fees Settings, Accounts Settings, and Policies & Rules name the record and explain that it will be unavailable for future use. Select **Archive** to confirm. The app supplies an audit note automatically where the server requires one. Existing references stay on saved records. A current default policy requires a replacement before archiving. Archived bank accounts are unavailable for new payments, including when saved routing references them. Delete confirmations can show usage counts and related records to explain deletion restrictions. Restore makes eligible records available for selection again.

Fee Categories can be archived while their heads are mapped to fee structures or assignments. Their mapped heads remain on existing setups and are excluded from new setup choices.
Export retrieves every page matching the current query and visible column order; cancellation or incomplete results do not produce a partial file.
Category details keep one income-category value per fee head, labeled concession badges, wrapping text, and responsive cards inside the shared scrollable dialog.
The category editor numbers fee heads with the same neutral circular badges as payment-term installments. Category and fee-head names accept letters, numbers, and whitespace; input filters special characters and Yup validation blocks invalid names before submission. Descriptions retain punctuation.

Editable Finance names use the shared `src/utils/finance-name.ts` rule: Unicode letters and combining marks, numbers, and whitespace. This covers concession types and document requirement labels, charge categories and charges, income/expense categories and entries, budget categories/subcategories, bank/branch/account holders, receipt books, policies, fee structures, payment terms and installments, and collection/refund payment names. Typing and pasting filter punctuation and symbols; submit validation also rejects invalid loaded names. Existing length, required and uniqueness rules still apply. Copy suggestions use `copy`/`copy 2` without parentheses. Selected record IDs, codes, payment references, UPI IDs, descriptions and notes retain their separate contracts.

Fee-head usage restrictions use a compact neutral message with an amber icon. “View usage”
expands the server's student, assignment, fee-structure and payment-term counts and the existing
permission-gated review links. Missing counts are reported as unavailable. The removal and
deactivation guards remain unchanged. These warnings belong in the affected action dialogs;
editing a fee category does not display a usage warning beneath each fee head.

To use a fee head for approved student transport, open the standalone Fee Head form and select
**Transport** in **Module**. In **Fee Heads & Terms**, add that head as an optional variable fee
with a payment frequency matching the school's Transport Pricing Model. The student's assigned
structure displays the new Transport fee and dates after Finance sync completes. See the
[Finance synchronization rules](../../../Shikshamitra-BE/docs/modules/finance/references/student-fee-assignment.md#apply-an-approved-transport-fee).

Charge authoring keeps academic scope and selected students in the form. Search and quick filters narrow results without removing selections; Select All applies to matching results, and All students in scope remains the complete eligible academic scope. Failed reloads preserve selections and offer retry. Invalid selections are removed only after an authoritative scope load and a visible notice. The persistent footer checks the canonical Add/Update grant, required values and audience. After creation the worklist opens the tab for the charge’s returned status. Cancel and back use the unsaved-changes guard. Fee Structure Policies validate Collection before Next/Review while retaining optional Refund and incomplete draft saves.

## Accounts setting forms and history

Income Category, Expense Category and Bank Accounts use `AccountCategoryVersionDrawer`, matching
Policy Version History: a searchable newest-first version sidebar, selected-version
author/date/action and a Field/Before/After table. Category history shows changes to name, status,
description, effective dates and deactivation reason, including values that were cleared. It omits
unchanged fields, tags, internal codes and account head IDs. The version list and changes
scroll independently. Pagination appears inside the Versions sidebar when more than one page is available.
Close the drawer with the header button or Escape. Changes uses the shared rounded accordion and history cards have
8 px gaps. Bank account numbers remain masked in the comparison. All three drawers identify missing
legacy audit details and distinguish loading, no history and request errors, with
Retry on errors. Category and bank-account forms use the same section cards as
Academic Subject forms.

| UI behavior          | Implementation                                                                                                                                                                                        |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Names and limits     | Preserve entered case, numbers, symbols and Unicode; trim at save; show Income 40, Expense 128, bank names 100 and Purpose 500 limits; validate in Formik rather than relying only on HTML maxlength  |
| Duplicate failures   | Create/edit failures map to the Name or Account Number field and remain visible in a form alert; entered values are retained                                                                          |
| Bank UPI             | Render/export the server's `maskedUpiId`; keep full detail values only in the edit form                                                                                                               |
| Mobile tables        | Keep the identifying Name/Bank Name column on the left; disable right-side status/action pinning below the small breakpoint so it cannot cover names                                                  |
| Status accessibility | Each switch names its action and selected record                                                                                                                                                      |
| Bank deletion        | Confirmation identifies bank, branch and masked account number; the primary action reads Delete                                                                                                       |
| Income deletion      | Only inactive, unused categories can be deleted. The Delete action explains status and dependency restrictions. A successful delete closes the confirmation and refreshes the list. Failed deletes show the reason in the dialog. |
| Exports              | Feature-specific filenames; Hindi/Gujarati exports use shaped embedded-font text; Actions remain excluded                                                                                             |

The [backend contract](../../../Shikshamitra-BE/docs/modules/finance/api.md#category-and-bank-settings-data) owns validation, masking and history persistence.

Bank-account effective dates use the common themed MUI date picker with `DD/MM/YYYY`
display and Dayjs/null form values. Effective from is required; Effective to may be
empty or on/after the start date. Invalid or incomplete typing and
dates outside the common picker range (1900–2099) block submission. Changing the
start revalidates the end. Submission preserves the selected calendar days as UTC
start-of-day/end-of-day timestamps; an empty end is sent as `null`.

## Cash Management

Cash collections generate their receipt immediately. Add Expense records the actual payment time and uses the academic year's pooled available cash automatically, without a receipt selector or cash payment reference. The form shows available cash and blocks amounts above it. Submit opens a confirmation with the exact amount and payee. Record expense sends the request to the server for validation and allocation. The single [Cash Management workspace](./references/cash-management.md) shows academic-year collected, spent, deposited and available cash. Board, Medium, Month, search and column filters affect table records only. Deposit cash opens one bank-selection dialog for the entire available academic-year balance, with optional notes and supporting document; it records the deposit directly without manual approval or individual receipt selection. Details retain original collection, expense and deposit evidence. Existing legacy transit alone retains its authorized bank-credit confirmation. Definitive stale-state responses refresh the latest balance without replacing the draft; uncertain responses retain the exact original request for retry.

## Accounts source activity

`/finance/accounts/activity` shows final fee and charge receipts alongside
confirmed refund subledger entries for the selected academic year. The table
keeps collection/refund tabs, search and server pagination. It requires
`Finance.Accounts.Activity.View`; source navigation requires the corresponding
Fees view grant. “Not posted” means these source actions have no General
Accounts journal. This screen does not update account balances or reports.
The backend contract is in
[Accounts source activity](../../../Shikshamitra-BE/docs/modules/finance/references/accounts-source-activity.md).

## Late-fee charge in Fee Collection

A positive late fee returned by the collect-form API is shown at the top of the Fee Ledger in
the Additional Charges list as a **System generated** charge. The waiver action is available on
that charge row. Selecting and collecting it sends a `lateFeePayments` allocation using its
`sourceId` (`DueFeeId`), while ordinary charges continue to use `chargePayments`.

Collections renders the server's `totalCharges` and `pendingCharges`, including system-generated late fees.
Paying only fee installments sends no late-fee allocations; unpaid Additional Charges remain visible and selectable individually or through **All Charges** when collection is reopened.
The collapsed **Student information** section's **Total outstanding** uses the current collect-form `summary.pendingFee` plus its charge `pendingAmount` values, so a stale Collections row cannot hide unpaid charges.
Payment and waiver mutations invalidate the Collections and fee-details tags, refreshing subscribed grid, ledger, and details queries together.

The fee-head/month ledger does not show or select the same late fee a second time. These generated
rows are collection-only and do not appear on the Charge Management screen.

Month, Fee Head, and Status filters apply to both fee installments and Additional Charges in
both ledger views. The entry badge counts the matching installments and charge rows; a filter
with no matches shows an explicit empty state. Charges keep their own collection status, so a
Pending system late fee does not appear under Paid, Overdue, or Partial Pending merely because
its source installment has that status. Generated late fees follow the source installment's
month and fee head; manual charges have no installment month or fee head and appear only when
those filters are All. Filtering preserves the collector's existing selections.

Fee-line status and overdue classification come from the backend; see the
[Finance product rules](../../../Shikshamitra-BE/docs/modules/finance/product.md).

## Fee Collection selection and receiving bank

Fee details label completed installment payouts **Refunded to date**, across all refund
requests. A positive pending amount appears separately as **Refund awaiting payout**, with
the server's refund reference/reason when available. Zero or absent pending values omit that
field. Pending payout context does not change Paid, Concession or outstanding amounts.

Collection Policy's **Automatic Payment Priority** section selects **Installment first (earliest due)**
or **Fee structure order**. The latter follows the saved fee head sequence and pays each head's
earliest dues before moving to the next head.
The collect form receives the assignment's pinned `allocationBasis`, policy identity/version,
`allocationDueFeeOrder` and `allocationRevision`. With no fees or charges selected, entering an
amount allocates across eligible outstanding fees from the complete ledger in the returned order,
then eligible Additional Charges from top to bottom. Only funded fees and charges are highlighted
and shown in review; validation and the command include the full eligible candidate set.
Entering the full collectible outstanding amount includes the charges without an excess-amount error.
Selecting any fees or charges explicitly limits collection to those items. Entering or editing
the amount updates the ledger checks and Pay now and Remaining for the funded rows, including a
partially funded final row. Later amount edits can still fund additional items from the same
candidate set. Unchecking the last automatic
highlight clears the amount; manual selections still limit the collection. Group by remains editable, and grouping, sorting and display filters never change
payment priority or the amount-only candidate set. No fee-head priority editor is introduced.
Configured fee rows have numbered positions; table sorting and summary dragging cannot change
the automatic allocation sequence. Charge ordering remains in its existing separate group.
Review Payment shows each funded installment and charge on its own line. Installments show their
scheduled label when available. The cashier can confirm or preview the receipt only when the
amount to collect matches the allocation. Collection submits every candidate due ID,
including unfunded rows, and the revision through `automaticAllocation`. A changed-policy/balance rejection refreshes the form and requires
another review; an uncertain network outcome retains the original retry key.
Policies and historical snapshots without the setting retain **Existing selection order**.
Existing assignments continue using their pinned version until refreshed through the assignment workflow.
Backend rules: [collection allocation contract](../../../Shikshamitra-BE/docs/modules/finance/api.md#automatic-collection-allocation).

Collect Fees shows the student identity, academic year and total outstanding above expandable
fee-head cards and a payment summary. The Fees for this student card shows the collection policy
name and version resolved by the collect-form response, even when filters are collapsed.
Each fee-head card has independent group selection, a selected
amount/count badge, and an embedded shared table showing Fee Period, Due Date, Total, Paid, Pending and
Status. The payment term appears beside the fee head. Fee heads with one installment in the full
ledger appear first in the fee-head view with a **One time** chip. The Filters button expands Month, Fee Head, Status,
Group by and all four selection presets. Grouping by month uses the same cards and preserves
selection, payment drafts and allocation order; additional charges retain a separate group.
Fully paid fee-head titles are struck through based on the full schedule. Typing a collection
amount updates ledger checks without expanding ledger groups and collapses both payment summary groups.
View opens the row's full breakdown, including adjustments, proration, concessions, refunds, reconciliation
and the existing waiver controls. The compact read-only dialog groups due period, installment
and status in Fee Details (Charge Details for charges), followed by Amount Breakdown with a
prominent outstanding amount. Its shared section grid uses two columns when space allows and
stacks on narrow screens; the scrollable body keeps the outlined Close action reachable.
Adjusted amount shows the recorded installment adjustment to two decimal places. An overdue installment
with an adjustment and principal still due also shows its Partial Pending settlement status.
Charge Details shows applied waiver dates, amounts and reasons in Waiver history when the server
returns the authorized records.
The record header and each section expose a keyboard-accessible information control, following
the Policy view's section typography and help pattern.
The group list owns vertical scrolling and each embedded table contains horizontal scrolling.
For legacy policies, sorting never reorders the selected allocations.

Payment summary keeps its heading and outlined Clear All action above a scrollable
payment-details body. Selected rows appear first with Fee item, Term and Amount columns,
drag handles and trailing remove actions for legacy policies. Pointer, touch and keyboard dragging reorder legacy fee rows
or charge rows within their own allocation groups. Fees retain precedence over charges; the
displayed order within each group is used by both payment review and the submitted allocations.
The neutral dark Collect action, outlined Cancel and Collecting now amount stay in a stationary
footer across the bottom of the collection form, outside both columns and their scroll regions.
Amount to collect and one Payment Method dropdown share a row when the panel has room. All policy-permitted methods and their required details remain
available directly in the dropdown. Receiving-bank lookup is preserved. Cash uses only Amount to
collect; the form has no Cash Received field or Change to return panel. The policy/version priority
line and automatic-allocation guidance paragraphs are omitted from the summary.

The student identity card uses compact padding and a smaller avatar. Selected-item rows are
compact, with a separate field group below. Summary guidance lives in the header info tooltip;
fields show validation errors without routine instructional helper text.
Collect and Cancel remain in the bottom footer; mobile stacks the payment summary after the fee groups. Hidden selections
are counted visibly when filters exclude them. Review Payment provides the confirmation action.
Checkout closes after the receipt toast.

Selection Filters operate on the student's complete ledger independently of the Month,
Fee Head, Status, and grouping controls, which only change the visible rows.
**All Pending** selects collectible fee installments; **All Charges** selects unpaid
Additional Charges, including generated late fees.
**First 6 Month** and **Last 6 Month** use the academic-year month sequence, including
months whose installments are already paid, and select only collectible installments.
Combining selection filters adds their matching rows without duplicates.
Unticking a filter removes its contribution while preserving rows retained by another
active filter or a manual selection.
Manual row changes update the selection controls, counts, and checkout totals together;
a partially selected active filter scope is shown as indeterminate.
Paid and other noncollectible rows cannot enter the payment selection.

Checkout receiving-bank options come from the academic-year collection routing lookup.
Their labels retain the server's masked account identifier or account name.
Missing identifiers omit the separator and missing-value suffix; a bank with no usable
display fields shows **Bank account (details unavailable)**.
The selected option and payment-review label use the same normalized label, while the
submitted bank-account ID remains the server-issued identifier.

TL;DR: trace Finance workflows from the menu route to the App Router page, then screen folder, client, mapper, and backend contract.
Use this page to pick the first files for common Finance changes.

## Trace charge management changes

Charge changes start at `/finance/charge-management`. The workspace has Pending, In Process, Completed and Rejected tabs with server counts. Each row and detail header displays the server `workflowStatus`; the student table distinguishes approval, collected, waived and outstanding amounts. Ordinary staff requests need an independent checker; administrator creation shows a final confirmation and returns approved lines. Collection/waiver and reconciliation decisions invalidate the charge cache so rows move between tabs after settlement or reversal. The active tab is preserved when returning from detail. See the [backend lifecycle contract](../../../Shikshamitra-BE/docs/modules/finance/references/charge-management-end-to-end.md#four-state-batch-lifecycle) and [admin confirmation flow](./references/admin-request-auto-approval-ui.md).

## Concession decisions

Student-specific Refund, Adjustment, and Concession dialogs show the student's name, roll number, GR number, class, and division in a **Student Details** section in the dialog body. Refunds for staff or applicants display **Payer Details** instead.

The Pending concession table offers View, Edit, Approve and Reject according to staff permissions and the server's available actions. The immutable requester ID must be present, and the signed-in requester or submitter cannot decide the request unless they are an administrator. Both decision dialogs show the student's name, GR number, roll number, and class and division. The approval dialog provides an optional note field. The rejection dialog requires a reason. Both dialogs open over the current view, and confirming a decision refreshes the rows and status counts. The View Concession controls apply the same identity restriction. The backend enforces the decision rule independently of these UI guards.

### Concessions and Collections table controls

Both workspaces use `CustomizableTable` with a contextual title, column filters, visible filter chips, server search/sorting/pagination, and sticky Status/Actions columns on the right.
Finance table headings are left aligned; numeric body cells may keep comparison alignment through `cellSx`.
The rightmost Actions column explicitly sets `align: 'left'`, `sticky: true`, and `stickyPosition: 'right'`, with no sorting, filtering, or export data.
Its controls align to the left inside that cell. Use `AdaptiveThreeDotsActions` with two direct actions and the remaining permitted operations in the overflow menu.
Payment terms and the fee-structure list expose Columns, current-page Export, Fullscreen, and server column filters. Header criteria intersect the current context and search before the server counts and pages the results.
The table's controlled `page` is zero-based, but `onServerPagination` reports one-based server pages. Collections and Charges pass that callback page directly to their API state; Concessions and Refunds subtract one for their zero-based state. This keeps Next and Previous from skipping records.
Student filters include the displayed GR number; Class/Division filters match the combined value, including division.
Money columns use raw balances for numeric comparisons and ranges, while displaying the shared INR format.
Concessions keeps the raw request timestamp for calendar-day filtering. Its status badges and
filter offer only Pending, Approved and Rejected, matching the operational tabs. Saved drafts
display as Pending and are included by that filter. Selecting a status switches to its tab and
replaces a conflicting status criterion while preserving other filters. Server criteria expand
each displayed group to its existing workflow statuses; saved states and action eligibility stay intact.
Changing a concession tab clears only the status filter and resets to page one; other filters and sorting survive.
Collections offers Pending, Paid, Overdue and No Fee Assigned, the statuses its summary read model can produce.
Query errors appear with Retry in the table region, and neither table applies filters only to the currently loaded page.
The shared Columns/Export/Fullscreen utilities remain available; table export reflects the loaded table rows and excludes Actions.

1. Inspect `src/app/(auth-route)/finance/charge-management/**`.
2. Inspect `src/screens/finance/ChargesManagement/**`.
3. Inspect `src/redux/finance/ChargeManagement/chargeApi.ts`.
4. Inspect `src/redux/finance/ChargeManagement/chargeMappers.ts`.
5. Confirm backend behavior in `../../../Shikshamitra-BE/docs/modules/finance/api.md`.

The current workspace creates and reviews charge batches, while Fee Collection collects approved student lines and displays charge receipts. It uses academic-year filters, exact action permissions, explicit audience modes, concurrency stamps and server pagination. Full paid-charge refund handling, audience preview/fingerprints and command idempotency remain follow-up work. Follow [Charge Management frontend flow](./references/charge-management-frontend-flow.md) for the current state, target interaction sequence and acceptance coverage.

The collection ledger shows installment names in a separate **Installment** column beside
**Due Period**. Saving a non-cash payment shows one success toast with the received amount,
pending-verification status, and the Finance approval step in Reconciliation that confirms the
payment and issues an official receipt. Receipt **Download** and **Done** buttons use one spacing
unit of padding.

## Trace collection and receipt changes

When the complete collection ledger has no collectible fees or charges, Collect Fees shows
“No outstanding fees or charges to collect. Items with no outstanding balance cannot be selected.”
as informational feedback instead of asking for a selection. Existing eligibility rules keep
settled rows unavailable; unpaid charges and late fees remain selectable even when principal
fees are settled. Display filters do not determine this state. The Amount to collect field is
disabled without validation feedback when the complete ledger has no collectible items.
Payment methods appear in the order Cash, Cheque, UPI, Bank Transfer, Credit Card, Debit Card and
Demand Draft, subject to the collection policy's online-payment setting.

The Collect Fees student card lists class and division, GR number, and roll number. Its
amounts include concessions, charges after waivers, and completed refunds when positive.
Both group views show the outstanding amount or the amount selected for collection and
the selected count, such as `1/12`. The footer's Collect action shows the payment amount.

Collection Policy's **Receipt Generation** section uses the existing section card, `CustomSelect`, Formik/Yup and `ShakingTextField`. Staff choose **Single combined receipt** or **Separate fee and charge receipts**. Older policies retain separate receipts. The details drawer displays the saved choice in a corresponding section; its help explains that fees-only or charges-only payments produce one document.

The collect-form response exposes `receiptGrouping` from the resolved policy version. Separate receipts put principal fees on the fee document and all additional charges, including late fees, on the charge document, with independent numbers and downloads. Combined receipts include both components in one document returned as `feeReceiptId`. Receipt previews use the returned IDs; historical fee-only responses retain their original totals. Reconciliation displays one row per original provisional document. Its shared decision form explains that separate fee/charge documents for one payment are verified together; mutation cache invalidation refreshes both rows.

The backend owns policy resolution, verification, receipt amount snapshots, retry behavior and fee refund eligibility: [receipt grouping contract](../../../Shikshamitra-BE/docs/modules/finance/references/collection-policy-end-to-end.md#receipt-grouping-for-fees-and-charges).

Fee collection and receipt flows span Finance and shared fee client folders.

The Collections table shows **Pending Fees** as the server's total outstanding fee
balance, including future and overdue installments. Student summary and Fee Details explain
this scope with **Includes future and overdue installments**. Principal excludes the separately
displayed additional charges. See [staff pending balances](../../../Shikshamitra-BE/docs/modules/finance/api.md#staff-collection-pending-balances).
There is no separate Overdue Fees column in the
table, column selector, or table export. For example, ₹6,000 pending plus ₹6,000
overdue appears as ₹12,000 Pending Fees; the Overdue status remains visible.

The Receipts workspace opens on **All months** within the selected academic year,
board, and medium so a newly collected payment is visible regardless of the year's
starting month. The Month selector can narrow the list to a calendar month or return
to All months; changing the academic year clears that month filter. Month values follow
the [backend receipt contract](../../../Shikshamitra-BE/docs/modules/finance/api.md).
Filter changes reset server pagination. Successful fee collection invalidates the
shared Receipt cache tag so an already loaded receipt list refreshes.

The Collections status column renders the API's `NoFeeAssigned` status as a neutral **No Fee Assigned** badge and includes it in the status column filter. The [backend product rules](../../../Shikshamitra-BE/docs/modules/finance/product.md) own classification and export semantics. The badge and filter option regression is covered by `src/screens/finance/FeeCollection/Components/FeeCollectionTable.test.tsx`.

| Workflow            | Inspect first                                                                          |
| ------------------- | -------------------------------------------------------------------------------------- |
| Fee collection      | `src/app/(auth-route)/finance/fee-collection/**` and `src/redux/feeCollection/**`      |
| Invoice and receipt | `src/app/(auth-route)/finance/invoice-receipt/**` and `src/redux/invoiceAndReceipt/**` |
| Receipt rendering   | `src/screens/finance/viewReceipt/**`                                                   |

### Direct late-fee and charge waiver

Fee Collection applies full-balance waivers directly through the existing waiver command.

1. Collection Policy and Charge Management contain no waiver fields.
2. Additional Charges uses the shared collection table to display original, collected, waived, and outstanding amounts. Eligible rows expose a waiver toggle; the existing detail action remains available. Explicitly ineligible and settled rows have no action.
3. The exact `Finance.Fees.FeeCollections.ApplyWaiver` permission controls the action. The collector opens the shared `CustomDialog`, reviews the named charge and full remaining amount, and enters a mandatory reason (up to 500 characters). `FormSectionCard`, Formik/Yup, `ShakingTextField`, and `SubmitButton` provide the standard form interaction.
4. Waiver amount defaults to the pending balance. An authorized cashier can reduce it and see the remaining balance before applying.
5. `Apply waiver` sends the entered amount for validation against the live remaining balance. Existing RTK Query tags refresh collection, fee details, charges, and audit queries. A fully waived charge is removed from payment selection; a partially waived charge stays collectible at its refreshed balance; waiving an installment's late fee preserves selected principal.
6. There is no global setting, pending request, approver action, or `/finance/waiver-management` route.

The dialog locks fields and dismissal during submission. Dirty cancellation uses the shared `ConfirmDialog` through `useUnsavedNavigation`, preserving the parent collection draft. Errors retain the reason and request identity; an unconfirmed network/server result freezes the submitted amount and reason and offers `Retry waiver` with the same payload and idempotency key. Closing an unconfirmed result explains that it may already have applied and that closing does not undo it; reopening the same source retains its retry identity, amount, and reason. Waivers remain non-cash reductions with no payment receipt.

See the [Fee Collection waiver contract](../../../Shikshamitra-BE/docs/modules/finance/references/fee-collection-waiver-end-to-end.md).

## Trace concession and adjustment changes

### Adjustment workspace

The adjustment workspace follows Refund Management's shared finance presentation while retaining the [backend adjustment contract](../../../Shikshamitra-BE/docs/modules/finance/api.md).

| Surface              | Frontend behavior                                                                                                                                                                                                                                                                                     |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Worklist             | Shared full-height table, academic context controls, status groups, server search and supported text/number/date header criteria. Status, page, page size, search and header criteria are URL-backed; changing academic context resets the page. Counts come from the visible query's academic scope. |
| Create               | Student Information, Adjustment Information and Fee Installments sections. Enter a reduction for each selected outstanding installment or apply a bulk amount to the checked installments. Bulk actions select eligible installments when nothing is checked. Cancel/Submit footer; successful saves close the form, failed saves retain entered values. |
| View                 | Contextual right drawer above the mounted worklist, with student/request information, source fee lines, allocation history and review notes. Fetch failures expose Retry and retain Close.                                                                                                            |
| Approval             | Full-page review previews the original pending balance, adjusted amount and final pending balance for each selected installment. An installment becomes Paid at zero pending and stays Partial Pending if principal remains. Legacy transfers and family paid credits use their recorded allocation workflow. |
| Permissions          | Add gates creation only. Approve and Reject are distinct grants; list and detail actions also require the matching server `availableActions` entry and an independent checker. A server `unavailableReason` is shown in the detail drawer when credit transfer is unavailable.                        |
| Amounts and recovery | Decimal drafts remain strings until validated. Adjustment money displays opt into two decimals through the shared formatter. Saving locks conflicting controls; confirmed navigation discards the owned form. Retrying an unchanged allocation payload reuses its idempotency key.                    |

The Create form loads eligibility for the selected student and academic year. Returning to the form refreshes unmet prerequisites. Once eligible installments are loaded, returning focus keeps the draft ready to submit. Submit opens a confirmation with the student, selected installments, adjustment amounts, and the pending balance after approval when available. Confirm adjustment sends `POST /api/fee-adjustments`, which revalidates the selected installments and amounts. If a later payment or credit makes a saved adjustment amount exceed the balance, the request needs editing before approval.

The Approved worklist group includes partially applied and fully applied requests. Its row labels show the actual application state. A successful administrator submission returns an applied status and refreshes the worklist and fee details. [Backend administrator approval contract](../../../Shikshamitra-BE/docs/modules/finance/references/admin-request-auto-approval-contract.md).

Across charge, concession, adjustment and refund workspaces, list totals come from server-scoped queries. The Finance dashboard shows review counts for the selected academic year and links to worklists filtered before counting and pagination. The Finance sidebar opens the standard worklists. An HOD can review a teacher's request, and the Principal can review requests from the HOD and the teacher when the server confirms their access. Decision controls require the exact action grant and the record's server `availableActions`. Class-teacher charge requests enter Pending review even when their category does not ordinarily require approval. Until the charge audience preview contract exists, the confirmed All selection submits explicit IDs from the scoped lookup. Refund approval and payout remain separately permissioned.

Concession and adjustment workflows should preserve approval and audit behavior.

| Workflow    | Inspect first                                                                                                                  |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Concessions | `src/screens/finance/Concession/**`, `src/screens/finance/ConcessionAdmin/**`, and `src/redux/finance/ConcessionManagement/**` |
| Adjustments | `src/screens/finance/adjustments/**` and `src/redux/finance/adjustments/adjustmentApi.ts`                                      |
| Audit Trail | `src/screens/finance/AuditTrail/**` and `src/redux/finance/audit/financeAuditApi.ts`                                           |

### Concession Type and evidence lifecycle

Document Name accepts punctuation and other special characters, with required, length and
duplicate-name validation.

Saving a used Concession Type opens the shared version dialog. **Create version for future use**
keeps the name displayed on existing requests. **Create version and update existing uses** also
refreshes the name shown on eligible requests in scope and requires a reason. Submitted and decided
requests retain their recorded name, evidence, and amounts.

1. Settings shows active and inactive types so historical configuration stays visible. The list and archived count wait for the selected academic year before sending requests, including on a direct first visit.
2. `Add Concession Type` and record edit open the same responsive drawer, with General Information and Document Requirements sections. The form collects a Concession Type Name, description, and document definitions with mandatory/optional, maximum file size, and accepted formats. New document rows start with backend defaults. Edit shows matching field skeletons while details load; the header and Cancel/Submit footer remain visible, with Submit disabled until the record is ready. Failed detail requests offer Retry. Saving locks fields and dismissal; unsaved changes use the existing guarded close path.
3. The server is authoritative for normalized-name uniqueness. Active types cannot be deleted. After deactivation, Delete is available only while the type is unused; used types remain undeletable and lock document-definition changes.
   Archive removes the type from new request choices. Draft and pending requests retain the type already on the request. The blocked Delete dialog lists requests using that type for staff with Concessions View access. The list shows the student, GR number where available, request date, and status. Draft and pending requests appear first. Request visibility follows the Concessions workspace scope.
4. A new concession request lists active types only. Editing an existing request may resolve its inactive historical type.
5. Before upload, the shared upload control filters extensions and checks size; the concession upload API repeats extension, MIME, signature, and size validation. The backend expires unattached staged files after 24 hours. Saved evidence opens in the shared preview dialog through an authenticated request-scoped URL only when `ViewDocument` is granted.
6. Missing mandatory evidence blocks approval. Optional evidence is shown and uploadable but is not required.
7. Version History opens from each row's action menu with searchable versions in newest-first order, author and date for the selected version, and a Field/Before/After comparison table. Missing field-level audit data is identified. Back to details opens the separate record view. The header close button and Escape return to the list.

### Concession request and approval

The policy field includes an eye action on its right edge. It opens a read-only dialog for the
selected immutable version, with General Information, Calculation Rules and Application Scope.
The dialog uses the request context's policy values and preserves the draft when closed.
Request-entered percentage and amount fields appear inside each eligible fee accordion. Opening
an editable fee starts its draft. Only installments with a positive concession enter the request.
The accordions show one editor at a time and preserve installment values, checked rows, and bulk
drafts when collapsed. The request-wide allowance beside the editor heading shows the maximum,
entered and remaining concession, including when the remainder reaches zero.
Partial concession offers Split a total, Same per installment, and Enter by installment.
The two bulk methods use Apply on checked installments. Total concession proposes the full
eligible amount for the open fee and uses Apply to populate its installments. Its breakdown hides
the editable concession column. Apply is available when the policy and request allowance accept
the entire amount.
Enter by installment shows the table directly. Percentage inputs show the
per-installment maximum. Fixed-amount breakdowns show the request-wide maximum, entered total,
remaining allowance and the amount available for each installment. Filtering the displayed rows
does not divide the policy limit: every selected fee continues to share the same request cap.

The concession request uses the shared stepper and section cards. Student Information contains the academic filters and student selection. Concession Details contains the fee assignment when needed, the policy and type, eligible fees, installment inputs, and the impact preview. Supporting Documents contains uploads, the request summary, and the permitted submission action.

Concession Details keeps policy and type across the top, followed by Choose Eligible Fees. Fee
Summary sits beside the fee accordions on wide panels and below them on narrow panels. Grouped
installment rows omit repeated fee names. Fees with policy-set amounts can be reviewed before
using Include fee. Remove fee excludes the fee from the draft.

Back and forward navigation preserve form values. Supporting documents advances from Step 2.
Save draft uses the existing requirements for a resolved student, assignment, policy, and type,
and returns to the register after saving. Reopening a draft with a valid fee preview opens
Supporting Documents. If the fees need attention, it opens Concession Details. A changed server
preview sends the user back to Concession Details to review the amount before submitting.

The request form loads active policies for the selected academic year and fee assignment, defaults the designated policy when present, and requires the user to select one policy before calculation. Preview and save commands include the selected policy and immutable version. Concession management presents three operational buckets: Pending includes Draft and Pending, Approved includes Approved/Partially Reversed/Reversed, and Rejected includes Rejected/Cancelled; cards retain the exact audit status.

1. The request form selects academic context and student, then loads the assignment-derived context. When the server reports more than one current assignment, the form uses the shared select component to require one explicit assignment before showing its policy and types. The policy name, code, version, calculation method, limits, installment scope, eligible heads, and due rows are read-only server values; there is no policy selector.
2. Policy-fixed modes render server preview values without editable money fields. Request-entered percentage and fixed-total inputs are validated for usability, while the rendered concession and net payable always come from the matching latest preview.
3. Save Draft remains available after student, year, type, and assignment context resolve even when fee selections or mandatory evidence are incomplete. Submit requires the current authoritative preview and all mandatory evidence. Removing all evidence sends an empty replacement list.
4. The register and student request cards offer Edit for Draft and for the requester's own Pending requests when the server returns the `edit` action. Pending requests use **Save changes** and stay Pending for review. Delete is available only for Draft.
5. The approval dialog shows any automatic refund outcome from the server preview. **Approve** sends the optional note, preview fingerprint and request stamp. If the request or balances change, **Refresh amount** loads a new preview and requires fresh confirmation. The note stays available while recovering from a failure. Reversal follows its own preview and confirmation flow and sends allocation due-row stamps.
6. Buttons require both the matching `Finance.Fees.Concession` permission and the server-provided available action. Administrators can approve or reject their own concession requests; ordinary creators and submitters remain blocked. Apply the same decision eligibility in the request cards, review dialogs and register. The backend verifies current configured administrator membership, exact action permission and record scope. Detail views render the stored lifecycle timeline. Opening a View-only detail does not call an approval mutation.

## Trace settings changes

Finance settings routes are split across fees and accounts.
Use `src/constants/finance-menu.ts` to confirm active visibility before changing navigation.

### Payment Term lifecycle

The create/edit drawer uses shared `FormSectionCard` sections for General Information and
Installment Schedule. Each installment has its sequence number outside its field card. Wide
drawers align the name, coverage dates, invoice date, due date, allocation and remove action in
one row; smaller drawers wrap to two columns, then one. Required field errors appear after
touch or submission, with live allocation-total feedback retained.

The read-only drawer follows the Concession Policy section-card layout, with General Information
and Installment Schedule sections, saved values, and section help. The header shows the payment
term's lifecycle status. Use the table's Version History action to inspect immutable snapshots.
The header close button and Escape return to the list. General Information reuses the Concession
Policy detail section. History reuses the policy version sidebar and Before/After table. Versions are searchable
by version, author, date, or reason. Comparisons use recorded schedule snapshots only; term identity
and defaults are not retroactively attributed to older versions. Missing preceding snapshots are
explicitly identified. Saved version details expands the full snapshot and installment schedule.
Close remains available while loading.

After selecting a board, **Apply Template** configures the schedule preset, payment due-date rule, and invoice-date rule together.
Days Before Due appears only for the X-days rule and is limited by the shortest generated start-to-due gap; Generate preview stays disabled while that value is invalid.
For a specific invoice date, enter one date per generated installment within its start-to-due range before generating the final preview.
The preview shows each installment's start/end, due date, invoice date, and allocation; applying it replaces the local rows and invoice rule together after the replacement warning.
Changing dialog inputs invalidates the previous preview, and Cancel preserves the drawer's current schedule and rule.
The Installment Schedule includes compact invoice-rule controls for manual entry, alongside the link to Apply Template; there is no separate bottom Invoice Schedule section.
Create, Edit, and Duplicate use the same controls and validation; the selected invoice rule remains visible beside the schedule.
One schedule-level toggle controls invoice creation for every installment; manual and template-generated rows inherit its value.
The form labels the demand date as **Invoice Date** and the coverage range as **Installment Start-End Date** while preserving the existing save contract.

1. The drawer exposes the same editable lifecycle as HR Attendance Policy: `Draft` or `Active`. Archive remains a separate guarded action.
2. Saving as `Draft` keeps the schedule unassignable. Saving as `Active` atomically publishes an immutable version; the backend derives its activation date inside the selected board period.
3. Every installment period and any configured due date must be inside the selected board's own start/end dates, which may be narrower than the academic year. The installment range accepts typing or pasting `DD/MM/YYYY - DD/MM/YYYY`, with strict calendar-date, date-order, and board-period validation. Invalid or incomplete input clears the stored range and blocks saving until corrected. The calendar button remains available and initially opens at the selected range or, for an empty range, the board's start month. Payment Due Date and specific Invoice Date support keyboard entry as `DD/MM/YYYY`; calculated Invoice Dates remain read-only. Empty single-date calendars start at the installment start date, or the board start date when no installment start has been entered. Values retain the existing date-only API contract.
4. Fee Structure lists published and superseded versions of active terms and stores the explicitly selected version ID. Existing pins never upgrade automatically; see [the active workspace flow](./references/fee-structure-workspace.md).
5. Student fee assignment creates immutable DueFee schedule snapshots for the full year.
6. The Payment Terms list marks the selected board's default with a yellow star. The editor keeps the saved default's switch on and only allows saving it as Active. To replace the default, select another Active payment term as default for the same board and confirm the change.
7. The list separates current and archived records and presents one user-facing status: `Draft`, `Active`, or `Archived`. Internal version lifecycle states remain available in version history and assignment checks.
8. Activation is a one-way Draft-to-Published version action exposed through row actions. Confirm **Archive** to remove the term from future selection. Existing fee structures and student schedules retain their pinned versions. Restore returns the term to Draft or Active according to its saved versions.
9. Version History opens in the details drawer as a simple audit table showing version/status, action, creation date and user, and change reason. Its paged data is loaded only when the history tab opens.
10. A user with Delete permission can confirm removal of an unused Draft, including a draft revision. The list refreshes after the API confirms deletion. The confirmation shows fee-structure usage, a required default replacement, or any server validation that blocks deletion.
10. Collection shows an installment only when its server-calculated bill generation date has arrived. If a structure is assigned late, all dates already reached are available immediately.

The four bill-generation rules are: installment start date, X days before due date, due date, and a specific per-installment date. The frontend previews calculated dates, but the backend remains authoritative.

A single-installment payment term can be saved with Payment Due Date empty; if another installment is added, every row requires a date. Invoice dates must be on or after both the installment start and selected board start, and on or before the payment due date when one is configured. Due-date-based invoice rules require a date; with no payment due date choose installment start or a specific invoice date. Historical dates remain allowed for backfilled terms. Days Before Due accepts whole days from 1 through the smallest start-to-due gap across all installments and identifies the limiting installment. The date picker, inline validation, and Submit readiness use these same bounds. Create, Edit, Duplicate, and applied templates revalidate immediately; Submit stays disabled until all form checks pass, with a tooltip explaining the correction needed.

The Payment Term editor follows the Collection Policy drawer: a bounded width on desktop, full width on mobile, one scrolling form body, and fixed Cancel/Submit actions. Name/status and description/default controls share rows on desktop and stack on mobile. Drawer and section guidance uses keyboard-accessible information tooltips. Default replacement and mapped-term impact stay beside the related fields; the auxiliary live summary and validation-checklist sidebar are omitted. Loading and saving lock the form and close actions with a progress overlay, and closing a changed form requires a discard decision.

Publishing an edit opens the shared usage confirmation. **Cancel** returns to the editor with the draft values. **Create version for future use** saves a new version and keeps existing fee structures, assignments, and dues on their recorded versions.

Within Installment Schedule, the installment cards have a bounded internal scroll area. The section title, Apply Template, Add Installment, invoice controls, and validation messages remain outside that list. Short lists keep their natural height; long lists scroll within the section, with the drawer footer outside both scroll areas. Adding an installment reveals and focuses its name field without scrolling the surrounding form.

The shared vertical navigation keeps every ancestor of the active page expanded, including Finance groups whose nesting differs from the URL structure. Clicking an active ancestor cannot hide the current page; unrelated groups can still be opened and closed. Direct access, reloads, and route changes use the same behavior across modules.

### Fee Structure policy defaults

When a new Fee Structure opens, the Policies form loads the academic year's active Collection, Refund and Proration policies. It fills an untouched empty selection only when that family has one eligible current default. Staff can choose a different policy; saved structures keep their explicit version pins. Proration is required for setup completion and publication, while incomplete drafts remain savable. Missing or ambiguous defaults require explicit selection.

The selected class uses a primary underline. The selected structure alone has a left accent and filled sequence badge; clicking its name, number or status uses the same unsaved-change guard. Delete remains independent. Fee Structure hides version captions in headings, payment-frequency rows and policy choosers without changing saved version IDs. Default policies use a star. The chooser's preview styling covers the whole row, including its separate Select action; its read-only details keep the standard policy module presentation unchanged.

Policy match indicators require known coverage of every structure fee head. Readiness starts collapsed before a check and when there are no errors or warnings; issue results reopen it, with warnings expanded. A fresh clean result collapses it again. Unchanged-revision save validation uses a toast while preserving the editor. The Copy dialog keeps actions at the bottom and its current-version refresh action compact. Summary policies use the same responsive columns as the metrics above them.

The policy chooser shows name, detail and Select-action skeletons during initial loading. Cached choices remain visible during refresh. Structure sequence badges use the same small dimensions and typography in selected and unselected rows.

All four policy editors use the same Default control. A current Default explains why it cannot
be cleared or moved to Draft, and the archive action requires staff to designate a replacement
first. Default selection uses the policy's current immutable version; manual choices and explicit
clears are retained when lookups refresh. The backend owns the
[default invariant](../../../Shikshamitra-BE/docs/modules/finance/product.md).

Use **Edit** on a Collection, Concession, Refund, or Proration Policy to update its general
information and rule settings, including accounting fields where applicable. Select **Submit**
to review the version change before saving.

### Collection Policy form

The create/edit drawer follows the Concession Policy form: a bounded desktop width,
full width on mobile, independently scrolling section cards, and fixed Cancel/Submit
actions. General information pairs name/status and description/default controls.
Drawer and section guidance is available through accessible information tooltips.
Status uses the shared dropdown with option help; late-fee selectors have associated
labels and consistent sentence-case field names.
The escalation slab section allows up to 10 slabs and disables Add Slab when the limit is reached.
The collection policy table omits Online Pay, and the create/edit form has no online-payment toggle.
The late-fee switch supports keyboard interaction. The selected
status still determines whether submission saves a draft or activates the policy.
Saving locks the form, close, and footer actions with a visible progress overlay;
unsaved changes retain the discard confirmation. The configuration form omits the
auxiliary live summary, illustrative payment simulation, and validation checklist.
The Collection Policy View groups name, year, default selection, version, and description in
General Information. It shows the saved payment priority and receipt choice, and displays
late-fee settings and their income category when late fee charges are enabled.

### Proration Policy form

The Proration Policy editor uses the same bounded drawer, section cards, information
tooltips and fixed Cancel/Submit footer as Concession Policy. Name/status and
description/default controls share rows on desktop and stack on mobile. The form
body owns scrolling, with no summary or validation-checklist sidebar and no submit
shortcut. Fee-head admission and early-withdrawal settings remain independent;
presets and inline validation are retained. Loading and saving lock the form and
close actions; unsaved changes retain the discard confirmation. The separate View
drawer shows the version in General Information and lists the saved admission and early
withdrawal settings for each fee head in Fee Head Configuration. The editor compares Admission
and Early Withdrawal in separate columns. Search for a fee head and select **Edit** on its row
to change existing rules or configure another active fee head. Both rule settings open inline.
Admission presets apply to all recurring fee heads without expanding their rows.

Fee Head Configuration bounds its fee-head rows in a dedicated internal scroll area. Its title, search, admission presets, and section errors stay outside that list, while Cancel/Submit remain in the drawer footer. Scrolling does not change expanded rows or entered rules. The drawer body still provides access to General Information on short screens; list scrolling does not move that body or the document.

### Collection Policy history and audit

1. The row action menu exposes Audit Trail and Version History only when Collection Policy `View` is granted.
2. Both drawers lazily load the immutable Collection Policy version stream when opened.
3. Version History compares each snapshot with its predecessor and shows field-level changes, actor, timestamp, action, status, and reason when present.
4. Audit Trail presents those same immutable records as create, update, clone, archive, and unarchive lifecycle events, so policy audit evidence cannot drift from version history.

Collection, Concession, Refund, and Proration use the same audit drawer and date-grouped
activity rows. The header close control and Escape dismiss the drawer. Policy identity and
activity count remain visible while the timeline scrolls, and pagination appears when events
span multiple pages. Each event shows its action, actor, and time. Expanding it shows the
recorded reason and Before/After values when available.

Refund Policy's Clone action asks for a target academic year before creating the draft. If
validation fails, the dialog keeps the chosen year and shows the reason so the user can retry
or choose a different year. Switch the workspace to the target year to view a cross-year copy.

The version-history drawer uses a searchable snapshot list and a separate scrolling
comparison. Accessible info icons explain read-only history, the Latest badge,
recorded change reasons, and Before/After values. The selected version remains
visible when a search returns no matches, and clearing search restores the list.

Editing a Collection, Concession, Refund, or Proration Policy opens a confirmation with scoped
fee structure usage. **Create version for future use** saves the edited policy as a new version.
Existing fee structures and concession requests keep their recorded versions.

Publishing a Charge Category edit uses the same dialog. With Charges View and Update permissions,
staff can refresh the category name shown on eligible existing student charges. With Transport Fee
Configuration Add permission, staff can apply the version to eligible active configurations for
future billing. Existing student charges and Transport dues retain their recorded category versions.

Income and Expense Category edits and edits to used Bank Accounts use the same two version
choices. **Create version for future use** preserves the names shown on existing records.
**Create version and update existing uses** requires a reason and refreshes the names shown in
eligible income and expense register rows. For Bank Accounts this option applies to bank name
changes. Posted amounts, account identifiers, and saved payment evidence keep their original values.

Collection, Concession, Refund and Proration Policy version drawers share Payment Terms'
rounded history cards. Changes starts expanded.
Saved version details starts collapsed and displays the selected recorded snapshot, including
unchanged settings. Selecting another version closes the saved-details card. Both cards keep
their info controls independent of expansion. Concession Type history uses the same Changes
card; its field-change-only audit response does not provide a complete saved snapshot.

Concession, Refund, Collection and Proration policy histories show the settings available in
their forms. Conditional fields follow the settings recorded on each side of a comparison.

### Combined Finance configuration tables

Fee Category, Charge Category, Concession Type, Payment Terms, Collection Policy, Concession Policy, Refund Policy and Proration Policy show all lifecycle statuses in one table without Current/Archived tabs.
Creation stays permission-controlled in the page header; Archive and Restore follow each row’s status and default rules. Delete still checks saved references.
Fee and charge categories omit the fixed `isActive` query; concession types use `includeInactive: true`; payment terms and policy tables use `includeArchived: true`.
Pagination, search, status filters and Fee Category exports use the same combined query.

### Concession Policy workspace

Each policy workspace opens directly to one full-height table containing Draft, Active and Archived policies, with server search and optional status filtering. Values use the same concession labels in the table, form fields and detail view;
missing or invalid dates display `—`, and amounts use the shared Indian currency formatter.
Create/edit, details, audit and version drawers share a header and stable footer. The form body
owns scrolling, stacks fields on narrow screens and locks interaction while saving. Section
guidance uses accessible info tooltips. The form presents status once in the Status field;
the read-only drawer shows status in the header and the active version in General Information.
Policy name and Status share a row; Description and the concise Set as default toggle
share the next row on wider screens. The create/edit form has a neutral Submit action, no
submit shortcut, and no policy-summary, balance-preview or completion-checklist sidebar.
Collection, Concession, Refund, and Proration Policies can be archived while saved records reference them. Set a replacement before archiving the current default. Choose **Restore** from the policy row, then select **Restore as draft** in the confirmation. Review and activate the policy before using it again.

All four policy editors accept punctuation and other special characters in Policy name, trim
names and collapse repeated internal whitespace at the payload boundary. Server duplicate-name
rules appear inline under Policy name, retain entered values,
and explain that conflicts may exist in Current or Archived for the academic year. Row clones
omit a proposed name so the server can choose an available copy name across both lists.
Concession percentage and maximum-percentage entry preserves raw decimal text while typing,
allows up to two fractional digits, validates precision, and converts to numbers only on save.

Status, value source, calculation method and application scope use option info tooltips in the
menu and beside the selected value. Descriptive dropdown helper text is omitted; validation
errors stay inline. The four scope options are unchanged. Automatic refund creation is enabled
only for the scope including paid installments and is cleared when an unpaid scope is selected.
The approval impact panel describes automatic or manual refund creation. Approved student
request cards show the paid concession and creation mode; Refund Add permits the manual
creation action when the server reports eligibility. The mutation refreshes concession and
refund caches. Business rules and historical-version behavior are owned by the
[backend concession contract](../../../Shikshamitra-BE/docs/modules/finance/references/concession-policy-end-to-end.md).

When approval automatically creates a positive refund, the approver reviews the amount to refund, the portion applied to outstanding fees, and the original receipt allocations. Select a payout method from **Refund method** and enter the recipient details. For cash, select an expense category and use **Approve and pay cash** once the recipient has received the cash. This action confirms the handover, completes the refund, and records the cash expense in **Cash Management → View expenses**. UPI collects the recipient name and UPI ID. Bank transfer collects the beneficiary name, bank, account number, and IFSC. Cheque and demand draft collect the payee name. Those four methods first appear under **Approved** in Refund Management. Staff enter the paying school account, expense category, and payment reference through **Record payment**, which moves the refund to **Completed**. For concessions that create no automatic refund, the approval form omits payout fields.

If a payment needed for the refund is awaiting verification, the approval preview explains the block. After the payment clears, verify it in **Finance → Accounts → Reconciliation** and reopen the approval preview.

Policy audit events are grouped by date, newest first, with expandable Before/After field
comparisons. Version history uses keyboard-accessible snapshot selection and identifies the
newest snapshot as Latest, independently of policy status. Both drawers use the same neutral
diff table, resolve policy and academic-year references to names, and offer retry on failure.
Apply On uses the form's exact labels for numeric, serialized and named snapshot values,
including All installments, including paid. Equivalent numeric/name representations do not
produce an Apply On change. Change/reason help opens beside its info control, and truncated
activity policy names expose the full name on pointer hover or keyboard focus.

Actual request eligibility and amounts remain server-owned. The offline
[verification fixture](../../e2e/fixtures/concession-policy/README.md)
mounts the actual components with synthetic data for responsive and lifecycle checks.

## Student fee assignment

In **Manage Fee Structure**, a star appears before **Published** on the class default. The first
publication becomes the default automatically. To replace it, select another published structure
and choose **Set as class default**.
New individual and class-bulk assignments preselect the class default when no confirmed
admission selection applies. Staff can change the selection before previewing and assigning.

Student row checkboxes and select-all require a specific Class selection. They stay disabled
for All Classes or an empty selection. Changing class clears selected students; inactive and
already assigned students remain ineligible.

The active assignment drawer, typed client, permissions, retries and verification fixture are documented in [Student fee assignment](./references/student-fee-assignment.md).

## Income, expense, and bank routing

The implemented selectors, retired Account Heads route, lookup permissions, cache updates, and rollout checks are documented in [Income, expense, and bank routing](./references/income-expense-routing.md).

## Variable fee structure assignment

See [variable fee assignment](./references/variable-fee-assignment.md) for the active fixed/variable and required/optional conditions.
Included variable heads require a student amount before preview and commit; skipped optional heads create no dues.

## Whole-rupee amount display

Collection policy numeric entry uses plain decimal text: exponent notation, signs,
extra digits and more than two fractional digits are rejected before storage.
Grace is 0–365 whole days; charging cutoffs and finite slab endpoints are 1–365.
Rates are 0.01–100%; amounts and optional ceilings are 0.01–999999. Empty ceilings
mean no limit. Slab days begin after grace, start at charging day 1 and must be
continuous without overlaps and within the configured cutoff; the last slab may
remain open-ended. Backend validation applies the same bounds on policy writes.
Invalid configuration blocks submission and simulation; excessive compound
results require a ceiling or shorter preview rather than displaying huge totals.
Closing a Finance policy or Payment Term editor ends its form session. Confirmed
discard restores defaults on Create and saved source values on Edit/Duplicate.

Collection, concession, refund and proration editors, fee-head overrides and policy details no longer show a selectable rounding field. The client sends the system RoundUp rule (RoundUpRupee for proration), and the server remains authoritative for amounts and caps. Shared monetary formatters round upward and show no decimal places, including receipts, library charges, admission payments, transport amounts and payroll displays. Percentages retain fractional precision.

Installment previews use server amounts: ordinary installments discard fractional shares and the last installment receives the remainder, preserving the rounded fee total. See the [backend monetary rules](../../../Shikshamitra-BE/docs/modules/finance/product.md#whole-rupee-monetary-rules) for calculation order, caps and historical compatibility.

The Fee Structure payment-term dialog shows every installment in sequence with aligned date,
allocation, and read-only INR amount columns. Its local amount preview uses the fixed fee-head
amount and current allocations with the same whole-rupee/remainder rule; it does not save amounts.
Incomplete or invalid allocations display an em dash until corrected. Variable fee amounts remain
`Calculated during assignment`. The footer stays reachable while the schedule scrolls, and changes
apply only to the owning Fee Structure; the published Payment Term is preserved.

## Income and Expenses workspaces

See [the workspace contract](./references/income-expense-workspaces.md) for separate registers, academic-year months, selected-record details, manual creation and automatic refund visibility.

## Finance form sessions and table actions

Finance tables show the first three permitted actions directly; only additional actions use the
more menu. Actions retain their disabled explanation when a required fee assignment is missing.
Collections supports Status sorting through the server query, before pagination. Collect Fees
is unavailable for an unassigned student, while assignment and view flows remain reachable.
Fee Adjustment is hidden from Collections row actions. The collection empty state fills and
centres in the available content area.

Finance editor Cancel, X and navigation share an in-app discard confirmation. Keeping changes
preserves the current form; discarding, successful submission or closing ends the form session.
Add starts with defaults, and Edit loads only the selected record. Saving locks navigation and
confirmation controls. Browser unload protection exists only while an open form is dirty.
Archive and Delete confirmations lock dismissal while the request is running.

Fee Category names collapse repeated whitespace before validation and saving. Duplicate errors
identify Current or Archived categories and explain restoration for archived conflicts. The API
repeats normalization and uniqueness checks. Payment Term generated-code conflicts appear at the
name field, preserve entered data, and use one error notification path. Payment Term codes are
unique within the academic year; changing Board alone does not resolve a code conflict.

## Receipt and provisional receipt workflow

The cashier confirms directly in Review Payment for every payment method. For non-cash methods,
Review Payment shows the reference details and records the payment for Finance verification.
In Collections, **Preview receipt** opens the draft PDF for the reviewed allocation. If the
policy issues separate fee and charge receipts, the viewer can switch between them. Closing the
preview returns to Review Payment. The receipt number is assigned on collection.
After collection succeeds, a toast confirms receipt generation and checkout closes automatically.
Collections refreshes the student balances, and authorized staff can download the PDF from **Receipts**.
When the collection form is embedded in Admissions, its existing receipt download and retry controls
remain in the payment result.

1. In Fee Collection, cash offers one action to collect and issue a Receipt. All non-cash methods offer one action to record and issue a Provisional Receipt.
2. Receipts lists fee, charge, and combined document types using the server label. Payment method and verification/link status are visible. The Receipt (Charge) option is included in the receipt-type filter.
3. Open a receipt to see the recorded payment method, provisional/official cross-reference, and PDF. Download PDF uses the server-provided filename.
4. Reconciliation shows only non-cash payment method tabs, starting with Cheque, with the existing approval/rejection workflow. Saved Cash-tab links fall back to Cheque. Cash receipts remain available in Receipts.
5. Approval/rejection invalidates receipt list/detail cache tags as well as reconciliation and collection data, so reopening Receipts shows the updated linkage.

Backend rules and PDF contract: [Receipts and provisional receipts](../../../Shikshamitra-BE/docs/modules/finance/references/receipt-lifecycle.md). Bank-statement import and automatic matching are outside this delivery.

## Missing form prerequisites

Finance forms share `FormPrerequisiteState` through the Finance route/permission adapter. A successful empty lookup for the current year and form context replaces the dependent body with a centered explanation, a permitted setup/review link and **Refresh options**. Headers, Cancel and entered values stay mounted; submission is guarded. Setup opens in a new tab, and returning refetches options. Users without the destination's View and relevant action grant see administrator guidance. Loading, denied, failed, skipped and filtered searches are not missing setup.

| Forms                                           | Prerequisites covered                                                                                                                                                         |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Refund, Proration and Collection policies       | Refund/proration fee-head setup; expense or income mapping when activating; non-cash refund bank. Collection late fees use a common rule without fee-head selection or setup. |
| Fee heads, Fee Categories and Charge Categories | Fee category and income mappings                                                                                                                                              |
| Payment Terms and Fee Structures                | Board/calendar; active heads; published board/year terms; required policy selections for publication                                                                            |
| Fee Assignment and Concession Requests          | Matching published structure; student assignment; active concession type and policy                                                                                           |
| Charges and Collections                         | Charge category; assigned obligations; bank for non-cash collection                                                                                                           |
| Refund Requests, payouts and Adjustments        | Assigned refund policy; eligible paid sources; explicit pending-verification responses; payout category and bank                                                              |
| Manual Income/Expense and Cash Management       | Category; non-cash bank; available cash; deposit/approval bank                                                                                                                |

Draft and optional choices retain their existing rules: all-head refund drafts, disabled late fees, cash collection without a bank, approved charge-only collection and incomplete fee-structure drafts remain available. Historical mappings and saved version pins remain visible. Cash command retries retain their original uncertain-outcome payload; the server remains authoritative for balances, eligibility and publication.

## Receipt and reconciliation list criteria

Receipts uses the API offset and page size for pagination and sends toolbar search to the receipt list endpoint.
Month, receipt type and academic selectors combine with the search; changing criteria returns the list to its first page.
Search supports receipt number, student name and GR number.

Reconciliation sends page, page size and search for the selected academic year, month and payment method.
The Verification status selector requests All, Pending, Approved or Rejected before pagination.
Changing scope resets the page while retaining the typed search and page size.
Receipts and the six active reconciliation methods send serialized header criteria to their list APIs. Criteria apply to the complete authorized parent/search result before count and pagination. Amounts use numeric operators; cheque and transaction identifiers retain text semantics. Columns, current-page Export, and Full screen remain available. The retired Cash, Online Gateway, and Wallet components retain search/paging with unsupported header menus disabled. Column sorting remains unavailable.
Columns, current-page export and fullscreen utilities remain available.

The direct-access Adjustments screen maps its Rejected tab to the backend rejected status and renders the mapped student GR number.
Its legacy first-100 list remains a separate limitation; the route is absent from active navigation.

Audit Trail uses one authoritative search value for the field and keyword chip. Typing updates those controls immediately and waits 400 ms at the API query boundary. Reset and explicit clears commit the cleared/default query immediately and cancel pending search callbacks. Reset preserves initial student/correlation/deep-link filter defaults; re-entering a prior keyword performs a new filtered query.

Direct Finance routes: Fee Head and Receipt Book remain implemented behind their existing exact View guards although their menu children are commented out. Their header criteria use server results before count/page. The direct Adjustments list controls server paging, global text and header criteria instead of loading the first 100 rows for local filtering. Student GR and roll identifiers remain searchable as text; the existing wire status mapping and financial actions remain intact.

## Collection group checkboxes

A fully settled fee or charge group shows checked, disabled group and table-header checkboxes, matching its checked, disabled rows. Groups with collectible balances continue to derive selected and partial states from the collectible rows only. Bulk selection never adds settled items to the payment allocation.

## Cash activity and net charge summaries

Collections includes a bold sticky `Total (displayed rows)` footer above pagination. It sums the eight amount columns in the currently loaded page, so page changes and search or header filters update the displayed totals. Column visibility and horizontal scrolling preserve alignment. Loading and errors hide the footer; unavailable row amounts show as `—` instead of being treated as zero. The footer is display-only and does not add records, actions or export rows.

Collections shows server-calculated Total Charges after applied waivers, Paid Charges for active collected payments, and Pending Charges after waivers and active payments. Paid Charges sits between Total and Pending with numeric sort/filter, right-aligned INR values, column visibility and export support. Its tooltip explains payments awaiting verification; waived and reversed amounts are excluded. Missing amounts in older cached responses show `—`, while an actual zero shows ₹0. Fully waived unpaid charges contribute zero to all three; ledger details preserve gross, collected and waived evidence.

Cash Management uses `activitySummary` for Collected, Spent and Deposited. Selected-month activity follows each collection, expense payment and confirmed credit date, including payments funded by earlier cash sources. All months shows all scoped activity. Academic-year cash available remains cumulative and is not replaced by the monthly activity difference.

## Concession request policy names and installment headers

Policy options and the selected field show only the policy name. Preview/save retain immutable policy/version identities, and explicit policy details retain version information. Bounded installment-entry headers use an opaque theme surface above floating input labels so labels scroll underneath the headings.

The policy field's view icon opens the same read-only `FinancePolicyDetailsDrawer` used in Policies. It displays the selected request-context version and academic year without fetching a newer policy version or refreshing eligible fees. Escape and the header close button return focus to the view icon and preserve the request draft. The request context does not include the policy description, so this view displays `—` for that field.

Fixed-amount installment entry omits the redundant Reduction column because the entered amount is already the rupee reduction. Percentage entry retains Reduction to show the calculated rupee amount; the Concession Impact summary remains available for both methods.

## Bulk concession installment entry

For request-entered concessions, each fee head's breakdown offers **Apply to all installments**
and **Auto-distribute equal** above its installment table. Eligible rows start checked; the header
checkbox selects all or clears the bulk targets and shows a mixed state for a subset. Checkboxes
only choose which rows a bulk action updates: unchecking a row preserves its current amount and
does not exclude a positive entered amount from the request. Manual row editing remains available.

Apply sets an exact amount or percentage on every checked row. Auto-distribute divides the entered
total within eligible row capacities, reallocating amounts from capped rows and putting the rounding
remainder on the last checked row with capacity. Fixed concessions retain the backend's whole-rupee
rule (₹5,000 across six rows is ₹833 on five and ₹835 on the last); percentage totals retain two
decimal places. Both actions respect the allowance shared across all selected heads, including
untargeted manual values, and reject an invalid batch without changing any entries. Bulk drafts and
targets reset with student, assignment, policy version, concession type or eligible-row changes.
Policy-fixed concessions keep their existing automatic calculation.

## Review Finance setup

Open Finance > Setup guide to follow Accounts Setup, Fee Settings, Policies & Rules, Fee Structures, Finance Workflows and Review & Finish.
Accounts starts with Income Categories, then Expense Categories and Bank Accounts.
Fee Category forms own the fee-head creation and income mappings; the guide does not expose a separate retired Fee Head menu item.
Each configuration setting embeds its existing Finance management screen, including the native table and authorized add/edit dialogs or drawers. The active stage lists its permitted settings in the shared setup navigation on desktop. On smaller screens, use the Setup step selector and settings tabs.
The guide owns the step heading; standalone routes keep their usual breadcrumbs and actions.
Submit or close the native editor before changing steps or academic year. Background checks preserve the mounted screen and its draft; closing an editor refreshes configuration presence.
Expandable setup guidance explains the dependency order without replacing the working screen.
Configuration steps use the compact setup shell and fill the available width and height with the native table. The shared title/help header contains the academic-year selector and refresh/exit controls. Each setting's native actions sit beside its heading or mobile setting tabs. Configuration status stays visible beside expandable guidance, and the compact footer keeps save feedback and navigation together.
The native form retains ownership of drafts, validation, exact action permissions and financial writes.

Active configuration available means relevant active records were found; it does not prove every class, mapping or payment method is ready.
Do this later saves a deferred item without marking its configuration complete.
Finance Workflows explains prerequisites and provides authorized links. Staff can finish the guide before performing financial transactions.
Finish review records the review separately from configuration presence and exits the guide after a successful save. Pending and inaccessible settings remain explicit.
Saving progress does not change policy versions, assign fees, generate dues or approve requests.
Changing the selected year remounts the guide, loads its own saved progress and discards stale year results.
The backend [Finance workflows](../../../Shikshamitra-BE/docs/modules/finance/workflows.md) own persistence, scope and permission rules.

## Configure Finance notifications

Open **Finance → Notifications → Templates**. Choose a payment, receipt, upcoming fee, or overdue fee event. Add a starter draft or write a template for the selected scope. Preview uses sample content. Publish the version before enabling its rule.

In **Rules**, choose a scope, open **Configure**, select a published template, and enable the rule. The table identifies inherited rules. Saving an inherited rule creates an override at the selected scope. In-app notices go to the verified primary guardian with access to the relevant Finance feature.

**Delivery History** uses the current academic year. Filter by event or delivery state to see which notices reached the guardian inbox. Guardians can open payment details and download authorized receipts, or open fee details to see an installment's due date and current balance. See the [Finance notification API](../../../Shikshamitra-BE/docs/modules/finance/api.md#finance-notifications).
