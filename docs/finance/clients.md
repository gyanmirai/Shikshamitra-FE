---
module: finance
domain: clients
content_type: Reference
status: canonical
updated_on: 2026-11-17
owner: frontend-team
audience: humans-and-agents
---

# Find Finance frontend clients

## Admin dashboard

`src/redux/finance/financeDashboardApi.ts` supplies the overview and activity queries and the
period checklist query. The initial overview returns authorized academic filter options and
year-wide work. Scoped fee balances and period activity use the selected academic placement;
review request counts use the selected date interval and permitted academic-year scope. The
checklist query runs for Analytics and Period Checklist, and assignment coverage loads in
Overview. Query keys include the signed-in tenant, user and initialization context.

## Permission and academic filters

The staff worklists for Collections, Charges, Concession, Adjustment, Refund, Invoice and Receipt,
and Fee Structure Assignment use the selected year's Finance work context to constrain their
board, medium, class, and division choices. All Classes and All Divisions include every permitted
placement in the current selection. The Redux query uses the UserScope cache tag.
Board and Medium show loading placeholders while their academic options load. Class and Division
keep their placeholders through scope initialization and the medium's standards request, which
returns both classes and divisions.

The Security editor groups the exact actions provided by the backend catalogue. Finance worklists
check the caller's current grant and the server's allowed actions before offering a row command.
The Adjustment worklist uses the existing update and delete mutations for pending requests.
The edit form passes the request ID to eligibility so it can show the credit held by that request.
The create form shares the class-by-medium reference query with the worklist, reusing its cached
catalogue and existing class invalidation tags.
See [Staff access and academic scope](../../../Shikshamitra-BE/docs/modules/finance/api.md#staff-access-and-academic-scope).

## Fee Structure editor reads

Only the active structure renders its workflow body. The card keeps its in-memory
draft, action permissions and mounted form state when another structure is selected.
Policy and term catalogs start on the first activation of that editor; visited editors
retain their shared subscriptions so returning does not reset a completed multipage
catalog or an unchanged publication review. The year-wide fee-head catalog stays
shared. Schedule detail and window-focus refresh run only for the active editor.
Explicit catalog refresh traverses fresh pages, including defaults on later pages.

Copy sources use the existing scoped class reads with at most four concurrent
requests. Results preserve class order and every saved structure; a failed class read
returns an error instead of an incomplete source list.
Payment Term source-year options are requested when the Clone dialog opens, subject to the existing Clone permission.

Internal Finance navigation generally defers route downloads until navigation.
Collection, Refund, Concession and Proration Policy routes allow Next.js partial
prefetching, using their own route loading boundaries. Editor, detail, audit and
version panels load when opened. The policy list keeps matching cached results
visible during background refreshes. On direct entry, the existing academic year,
board and user-scope requests start alongside session-context verification and the
header reuses those recent results. The policy route guards and API cache invalidation
remain in effect.

## Adjustment worklist loading

The Adjustments route has a content loading boundary and allows partial route prefetching.
Its list loads first; creation, editing, details and decision components load on demand.
On direct entry, academic year, board hierarchy and user scope reads start alongside
session-context verification. The header reuses recent completed reads, and the list
uses the selected year's scoped board hierarchy for class and division choices when
available, falling back to the existing medium standards query when needed. Class,
division and UserScope changes invalidate the board hierarchy cache. Same-query list
refreshes retain current results while displaying a progress indicator.

## Admission assignment context

`src/redux/finance/studentFeeAssignment.ts` exposes the typed `assignmentContexts` read query
(`POST /student-fee-structure/contexts`) for a student-ID batch and academic year. It supplies
authoritative assignment state, confirmed admission selections, source dates, policy versions and
prepared evidence before the wizard mounts. Context refreshes when the drawer opens and after an
already-assigned conflict; it subscribes to Admission, dues, policy and structure tags. Assignment
commits invalidate the shared Admission/dues tags. Bulk eligibility is fixed for the opened batch so partial-success refreshes
do not discard results or falsely complete failed students. Source date and optional-selection merges
are handled by `assignmentAdmissionContext.ts`; monetary calculations remain on the backend.

## Inline feedback

`src/theme/module-feedback-styles.tsx` applies the shared Finance alert appearance to
`/finance` and its child routes, including portalled dialogs and drawers. Existing MUI
`Alert` messages use a paper background, divider border, neutral text, compact padding,
and a severity-colored icon. Render the message directly without adding generic
Info/Warning/Error/Success headings. Preserve meaningful issue titles, alert semantics,
and recovery actions. Toasts retain their shared styling.

## Bank account activity

The bank-account list waits for the selected academic year before fetching.
Its GET request has a 30-second timeout; failures use the shared table error
and Retry action. Same-year refreshes retain the current rows with refresh
progress instead of replacing the table with initial-loading skeletons.
Activity selection uses the native History API for local URL state. Academic-year
hydration does not navigate the route; an actual year change clears the selected
account without reloading the page.

`src/redux/finance/BankAccountManage/bankAccountActivityApi.ts` injects typed
activity, deposit, movement-detail and complete-export operations into the
existing Finance API. `BankAccountActivityDrawer.tsx` reads `currentData` only
for the selected bank and academic year. Credit and Debit request incoming and
outgoing activity respectively; cash credits remain in Credit. Each tab keeps
independent search, column filters, sorting and pagination and shares the date
period. Pending amounts and cash in transit remain separate from recorded credit.
Exports send the selected direction's normalized query and
visible column order to the server, rather than exporting the loaded page.
Bank, income, expense, cash, collection, refund and reconciliation tags refresh
the projection after owning mutations; returning to the drawer refetches it.
The [backend Finance API](../../../Shikshamitra-BE/docs/modules/finance/api.md)
owns permissions, monetary sources and historical-attribution limitations.

`feeStructureWorkspace.ts` exposes `useGetStructureCopyPoliciesQuery` for the scoped
`GET /fee-structures/{sourceId}/copy-policies` preflight. The copy form sends returned
current snapshot IDs through the existing draft-create mutation, which revalidates them.
See the [backend contract](../../../Shikshamitra-BE/docs/modules/finance/api.md#fee-structure-copy-policy-preflight).
Reconciliation rows expose nullable `paymentDate`; the DD table prefers the saved instrument
payment date and uses the recorded collection date for legacy instruments.

Bank Transfer reconciliation reads the stored `transactionReferenceNumber`, `transferDate`
and `accountHolderName` from `instrumentDetails` and the masked `bankLabel` snapshot.
It does not substitute receipt creation time for a missing transfer date.
Collection retains the form's `transactionId` key, accepted by the backend compatibility mapper.
Receipt details expose `paymentInstruments`; receipt previews use the server-generated PDF.
See [bank transfer evidence](../../../Shikshamitra-BE/docs/modules/finance/api.md#bank-transfer-evidence).

Admission collection responses and Records withdrawal preview rows share the output-only `src/redux/finance/fee-proration-result.ts` type. Existing Admission collection queries read/prepare the result. Existing transition mutations invalidate affected Finance owner caches after applied withdrawal or correction. Fee ledger line types expose a separate withdrawal-credit amount/explanation. No new Student route or policy mutation is introduced.

Refund eligibility and request types in `src/redux/finance/RefundManagement/feeRefundManage.ts`
support the separate **Paid charges** and **Paid late fees** groups with distinct selection keys. `FeeHeadRefundTable` preserves the charge/payment/
receipt references when selecting one row or a whole group. `buildFeeRefundApiPayload` sends
`chargeId` for charge payments, `lateFeeDueFeeId` for late-fee payments, and `dueFeeId` for fee dues, with each line's `sourceReceiptId`.
Selections span eligible receipts, heads and months. Edit and replacement payloads preserve the original lead `originalReceiptId` independently of selection order; responses expose `sourceReceipts` for receipt-number display and search.
Replacement hydration and the refund detail table retain charge names and amounts.
For Full requests, the client preserves selected source amounts and lets the server apportion formula limits and caps, including sources whose payout share rounds to zero. The legacy policy partial-refund flag does not lock the request's Full/Partial choice.

Refund eligibility receipt entries include the original payment's nullable
`financeFeeAccountId`. Selection uses this identity to keep legacy student receipts and
account-linked receipts in separate requests while permitting multiple receipts for one payer.
An explicit assigned-policy update invalidates cached refund eligibility; editing the policy
alone does not replace the assignment's saved version.
See the [backend contract](../../../Shikshamitra-BE/docs/modules/finance/api.md#paid-charges-in-refund-requests).
Focused checks: `RefundSelection.test.tsx` and `RefundForm.test.tsx` in the refund form folder.

Refund detail responses include `concurrencyStamp`; `useUpdateFeeRefundMutation` sends it to `PUT /fee-refunds/{id}` with the edited payload and invalidates the existing refund cache tags.

The fee refund worklist requests `summaryOnly: true` through `useGetFeeRefundsQuery` and opens the full detail endpoint for individual records. Changes to academic context, search or filters reset the page before the new list query starts.

The Refunds and Collections routes permit partial Next.js route prefetching through their loading boundaries. Direct authenticated entry starts the existing academic-year and user-scope reads during session verification. The refund creation/edit form and decision form load only when opened.
The edit form preserves unchanged masked beneficiary account/UPI values; entering a replacement uses ordinary payment-field validation.
Create and replacement requests keep their existing mutation paths.
See the [Pending edit contract](../../../Shikshamitra-BE/docs/modules/finance/references/fee-refund-payout-workflow.md#edit-a-pending-request).

Collection Policy forms, summaries and saved details use calendar days for the grace period.
Create/update and fee-head override requests omit `gracePeriodType`; the calculation selector has been removed.
See the [backend policy contract](../../../Shikshamitra-BE/docs/modules/finance/api.md) for legacy snapshot compatibility.

Collection Policy create/update/clone/read/version responses carry `allocationBasis`; no priority
list is sent. `src/redux/feeCollection/feeCollection.ts` types the collect form's resolved basis,
policy identity/version, ordered due IDs and opaque revision. Student and Admission collection
share `automaticAllocation: { revision, dueFeeIds, chargeIds }`, including unfunded selected dues.
The server recalculates money and rejects stale or altered allocations. See the
[backend contract](../../../Shikshamitra-BE/docs/modules/finance/api.md#automatic-collection-allocation).

TL;DR: Finance clients live mostly under `src/redux/finance/**`.
Several older fee and receipt surfaces still use shared clients outside that folder.

The Charge Category list waits for the selected academic year before fetching, including
on a direct first visit and while the global academic context is being restored.

Charge Category deletion uses `useLazyGetChargeCategoryUsageQuery` in
`src/redux/finance/chargeCategory.tsx` for a fresh dependency preflight. The confirmation stays
open while checking or deleting, blocks unknown usage, and shows the category name, charge count,
student assignment count and permitted charge names when used. Review charges opens Charges
Management for callers with Charges View; unused categories require an explicit Delete action.
`Finance:Charge:010028` refreshes usage after a dependency appears between check and confirmation.
See the [backend deletion contract](../../../Shikshamitra-BE/docs/modules/finance/api.md).

Active Fee Structure editor, typed client and browser checks: [workspace implementation](./references/fee-structure-workspace.md).

## Client map

Use this table to find the first integration file.

| Surface                       | Client source                                                                                                                 |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Shared Finance API base       | `src/redux/finance/financeModuleApi.ts`                                                                                       |
| Charges                       | `src/redux/finance/ChargeManagement/chargeApi.ts`                                                                             |
| Charge mappers                | `src/redux/finance/ChargeManagement/chargeMappers.ts`                                                                         |
| Student charge grouping       | Charge line endpoint in `src/redux/finance/ChargeManagement/chargeApi.ts`; `studentChargeDataApi.ts` is obsolete/comment-only |
| Concessions                   | `src/redux/finance/ConcessionManagement/**`                                                                                   |
| Adjustments                   | `src/redux/finance/adjustments/adjustmentApi.ts`                                                                              |
| Audit Trail                   | `src/redux/finance/audit/financeAuditApi.ts`                                                                                  |
| Reconciliation                | `src/redux/finance/reconciliation.ts`                                                                                         |
| Accounts Activity             | `src/redux/finance/accountsActivityApi.ts`                                                                                    |
| Receipt Book                  | `src/redux/finance/receiptBookApi.ts`                                                                                         |
| Fee collection                | `src/redux/feeCollection/**`                                                                                                  |
| Direct charge/late-fee waiver | `src/redux/feeCollection/feeCollection.ts`                                                                                    |
| Invoice and receipt           | `src/redux/invoiceAndReceipt/**`                                                                                              |
| Fee structure                 | `src/redux/finance/financeFeeStructure.tsx`                                                                                   |
| Fee categories                | `src/redux/feeCategory/feeCategoryApi.ts`                                                                                     |
| Payment terms                 | `src/redux/finance/paymentTerm.tsx`                                                                                           |
| Collection policies           | `src/redux/finance/collectionPolicy.ts`                                                                                       |
| Concession Types              | `src/redux/finance/concessionType.ts`                                                                                         |
| Categories and settings       | `src/redux/finance/*Category*`, `src/redux/feeCategory/**`, and `src/redux/feeHeadManage/**`                                  |

Fee-head module options are defined by the numeric `FeeHeadModule` enum in `src/redux/feeHeadModule/feeHeadModuleApi.ts`. Fee-category and fee-head clients send the selected number, or `null` when no module is selected, so create and edit forms use the same value type as backend responses. Both Fee Head entry surfaces load active Income Categories for the selected academic year and send the required `incomeCategoryId`. Lists and details show the Income Category; used Fee Heads keep this selector locked. Account Head selectors are retired.

Collections owns academic filter state in `FeeCollection/index.tsx` and passes it to its table. `useFinanceAcademicFilters` subscribes to standards by medium and uses `currentData`, so changing class/division or returning from a student view does not force another standards request or reuse another medium's options. Selecting a division preserves the class; changing a class clears only its division, and changing board, medium, or academic year clears both. Refreshing the same valid academic year preserves selections. The collection request and visible paginator switch to page 1 together when academic filters change, avoiding a request for the old page in the new scope.

The Collections index requests `StudentRecordsOnly` and uses the returned roster for its
page totals and table export. The collect form reads completed refunds from
`summary.refundedAmount` within the selected student's academic context.

Payment Term create/update requests send `status` as `Draft` or `Active`. The client does not collect or send a version-effective date; when `Active` is submitted, the backend derives the next valid activation date inside the board period and publishes that version in the same unit of work. Board list responses provide `startDate` and `endDate`, which are the UI and API validation boundaries for installment periods. Payment-term responses use named enum values; the API client also normalizes legacy numeric enum responses at the boundary so form controls and derived bill-generation dates receive one stable string contract.

The installment-template dialog calls `POST /finance/payment-terms/templates/preview` with the selected board, preset, due-date choice, and dialog invoice rule (`demandGenerationRule` / `demandOffsetDays`).
For `SpecificDate`, `specificDemandDates` supplies calendar dates in installment sequence order.
The dialog first obtains server-generated period boundaries to validate offsets and specific dates, then presents the complete server-generated schedule before applying it.
Applying updates the local Formik rows and invoice rule together; the ordinary create/update request remains the persistence boundary and the backend revalidates the full schedule.

Invoice creation is controlled once for the complete payment-term schedule. The editor synchronizes that choice to every installment's `demandEnabled` field, and manual or template-generated installments inherit the current choice.

The Payment Terms workspace selects an Education Board at the top and sends its `boardId` when querying one paged master-record list with `includeArchived: true` and no fixed status. Search matches names and codes without regard to case. Its Status column presents one lifecycle value, `Draft`, `Active`, or `Archived`. Draft terms are activated from the row actions through `POST /finance/payment-terms/{paymentTermId}/versions/{versionId}/publish`. Restoring an archived term preserves its underlying Draft or Active state. The default star sits beside the name and is labeled “Default payment term” on hover and keyboard focus. Details come from `GET /finance/payment-terms/{paymentTermId}`. History lazily queries `GET /finance/payment-terms/{paymentTermId}/versions` and groups saved changes by installment. Only an Active term can be selected as default. Create and update requests that select a new default atomically clear the previous default for the same board. Other boards retain their own defaults.

The Concession Type settings client includes inactive records for administration and history, while the request form receives active types only for new requests. The row action menu loads audit-backed history from `GET /concession-types/{id}/versions`. Delete is shown only for inactive, unused records. Its document contract uses `maxFileSizeBytes`, `acceptedFormats`, and `isRequired`. New document rows use local defaults of 5 MB and PDF/JPG/JPEG/PNG, so opening the form does not make a defaults request. Supporting files use the concession-scoped multipart upload endpoint in `ConcessionManagement/concessionManagementApi.ts`, which returns an opaque uploader-owned staged URL. The UI renders the shared `UploadButton` and `DocumentPreviewDialog`; saved evidence preview uses the authenticated request-scoped download route and is gated by `ViewDocument`.

Concession evidence retains the scoped `UploadButton` workflow because each document has server-defined limits and a staged/authenticated preview contract; the generic uploader has a fixed 5 MB limit and different URL normalization. Compact outlined document cards reuse `FileThumbnail` with the filename only, so thumbnails do not fetch protected evidence. Native file-chooser returns do not refresh fee eligibility. Actual returns from another setup tab/window still refresh prerequisites. Document-only edits do not invalidate the financial preview; financial inputs and eligibility changes do.

`ConcessionManagement/concessionManagementApi.ts` is the single concession-request client. It owns typed context, calculation preview, draft, submit, detail, evidence, list, approval context/preview, approve, reject, withdraw, delete-draft, reversal preview, and reversal endpoints. Context responses may require an explicit fee-assignment selection before active concession policies and types become available. The form selects one active policy and sends its exact version on preview/draft/create/update; the policy is not selected in Fee Structure. Submit and approve send the latest server fingerprint; existing-request commands send the request stamp, approval and reversal lines send due-row stamps, and mutations retain one idempotency key for retries of the same logical action. Detail and list contracts include server-derived available actions, while detail/student views include timeline entries. The client invalidates concession request, posting, and account views after balance-changing actions. The retired duplicate `concessionRequestApi.ts` client must not be restored.

The Concessions route uses a route loading skeleton and partial navigation prefetch. The list loads before the request form, decision form and detail view, which are imported when opened. On direct entry the authenticated session bootstrap starts the same year, board and user-scope requests used by the header. The worklist can reuse responses for the identical query for up to 30 seconds on remount; request mutations invalidate the existing concession tags and session ownership changes clear the shared cache.

Collection Policy Version History and its policy-specific Audit Trail both lazily query `GET /finance/collection-policies/{id}/versions`. The immutable version stream is the canonical source for create, edit, clone, archive, and unarchive events; the UI renders the same records either as field-level version diffs or as a lifecycle audit timeline. Both row actions require the Collection Policy `ViewVersions` permission.

The Charge Management client uses typed core contracts, sends academic year and server paging/search, and accepts batch workflow filters 0..3. List and detail consume `workflowStatus` rather than treating the stored approval `status` as the lifecycle. The four tab counts come from the server. Approval/rejection/void invalidates charge and collection details; collection/waiver and reconciliation decisions invalidate charge lists/details. Full timeline, preview/fingerprint, create idempotency and paid-charge correction contracts remain gaps. The route/client consolidation and cache requirements are in [Charge Management frontend flow](./references/charge-management-frontend-flow.md).

The Charges list loads category options for the selected academic year and defaults to **All Categories**.
The Due Date picker includes both selected days, using the same local calendar as the Due Date column.
Category and due dates apply to every status tab and its total. **Clear charge filters** removes both
selections while retaining search, academic scope, and the active tab.

## Backend contract source

Income Categories, Expense Categories, and Bank Accounts are independent masters. Account Heads editors and lookups have been retired. Workflow selectors use `src/redux/finance/financeRoutingApi.ts` and `FinanceRoutingFields`, with the owning operation's permission and selected academic year. Options expose category labels and masked bank labels. Collection and refund changes invalidate the related Income/Expense register tags.

The routing client normalizes bank labels once with `bankAccountOptionLabel.ts` before
storing lookup results, so collection dropdowns, selected values, and payment review
receive the same safe display text.
Canonical server labels retain their masked identifier; delimited missing-value tokens
are omitted, with compatibility fallbacks to `maskedAccountNumber` or
`accountHolderName` when supplied.
Bank-only labels also include an available masked identifier or account holder name.
The mapper never reads a full account number and never changes the bank-account ID.

Fee Collection resolves selection months from the selected academic year's
server-provided `startDate` and `endDate`.
The existing academic-month lookup remains a compatibility path for older context
responses without dates; collectors with dated context do not need Fee Structure
settings access to use the six-month selection controls.
Preset and manual selections retain separate ownership, so removing a preset preserves
rows selected manually or by another preset. Completed ledger refreshes reconcile existing
selections with current collectible rows: paid/missing items are removed and reduced
balances replace stale amounts. Refreshing never adds newly arrived obligations to checkout.

Income/Expense manual entry forms send category IDs, and the backend validates active categories of the correct type. Source-linked automatic entries cannot be edited or deleted through those forms. General Accounts journal posting remains unavailable.

Focused coverage: `src/screens/finance/settings/account-settings-forms.test.ts` and `src/screens/finance/ChargesManagement/Components/UpdateChargeForm/UpdateChargeValidation.test.ts`. See [Income, expense, and bank routing](./references/income-expense-routing.md) for the implemented contracts and rollout checks.

The current late-fee waiver client owns the scoped paged queue, due-line history, request, approve, and reason-bearing reject operations.
The approved but unshipped target removes that queue and approval client, and neither Collection Policy nor Charge Management exposes waiver settings.
Fee Collection receives server-derived `canWaive` actions and uses one reason-only command that applies the full live remaining balance for an eligible late fee or approved charge as described in [Fee Collection waiver end to end](../../../Shikshamitra-BE/docs/modules/finance/references/fee-collection-waiver-end-to-end.md).

Backend Finance behavior is canonical in [Finance backend APIs](../../../Shikshamitra-BE/docs/modules/finance/api.md).
Confirm request and response behavior there before changing a client shape.

## Cache and mapper rules

Successful concession Create and Submit commands invalidate both `concessionRequest` and
`feeRefund`: administrator submission can approve immediately and create linked refunds.
This refreshes subscribed Refunds queries and expires inactive cached lists before the next
visit. Failed commands preserve the loaded refund queries. Explicit approval and manual
linked-refund creation retain their existing refund invalidation.

The collection ledger preserves `refundAmount` / `refundDescription` as completed-payout
history and maps optional `pendingRefundAmount` / `pendingRefundDescription` separately
through both month and fee-head views. The paid summary and installment amounts display the
server's gross paid values under the [collection contract](../../../Shikshamitra-BE/docs/modules/finance/api.md#installment-refunds).
Refund creation, approval, rejection, cancellation,
payout failure, legacy processing and reversal refresh subscribed collection forms and fee
details so awaiting-payout context does not remain stale.

Keep these rules when changing Finance clients.

| Rule                                         | Reason                                                                 |
| -------------------------------------------- | ---------------------------------------------------------------------- |
| Normalize backend fields in mapper utilities | Screens should not duplicate DTO alias logic                           |
| Use exact query args for cache updates       | Optimistic updates need the same cache key as the query                |
| Keep mutation invalidation predictable       | Financial records must refresh after status changes                    |
| Keep backend DTO changes as the fallback     | Prefer frontend mappers unless the backend contract blocks correctness |

## Student fee assignment

The active assignment drawer, typed client, permissions, retries and verification fixture are documented in [Student fee assignment](./references/student-fee-assignment.md).

## Income, expense, and bank routing

The implemented selectors, retired Account Heads route, lookup permissions, cache updates, and rollout checks are documented in [Income, expense, and bank routing](./references/income-expense-routing.md).

## Cash Management client

Cash Management uses `src/redux/finance/cashManagementApi.ts` for list/detail, action-owned options, approval, deposit dispatch and bank-credit confirmation. The register form reads year-wide cash options with operation `expense` to show pooled availability and block amounts above that balance; cash expense requests omit the source receipt, source concurrency stamp and payment reference. The backend allocates the expense against available cash. Collection and cash mutations invalidate the Cash Management and affected register tags. See [cash client and retry behavior](./references/cash-management.md).

Cash expense forms request category options with routing operation `cash-expense`; other payment methods retain `expense-entry` and the existing optional payment reference. The cash category response contains no bank accounts and does not require Cash Management View or bank-settings access.

Expense cash options contain only positive pending balances. Approval submits `countedAmount` equal to the current `remainingAmount`, including zero; original `amount` and `spentAmount` remain display evidence. The unchanged approval endpoint finalizes the net bank deposit and Income, while legacy deposit/credit endpoints remain available through server capability flags.

## Separate Accounts register client

`src/redux/finance/accountsActivityApi.ts` owns direction/month/year/category/search/paging, selected-record details and manual creation.
`src/redux/finance/financeRoutingApi.ts` adds income-entry and expense-entry operations with owning Add permissions.
Manual requests include payer/payee and a stable UUID idempotency key retained on retry. Noncash requests include bankAccountId and the optional paymentReference; cash expense requests omit both bank routing and payment reference.
Register list/detail queries subscribe to Income, Expense, Fee Collection and Fee Refund cache tags.
Use [the workspace contract](./references/income-expense-workspaces.md) for UI behavior and backend ownership.

## Receipt lifecycle client fields

Collection, charge, receipt-history, reconciliation and mobile receipt downloads share the backend's classic PDF composer and configured school identity; the frontend does not reconstruct printable monetary totals.
Receipt History opens the PDF first, with saved receipt, settlement and payer details alongside on desktop and below on smaller screens. Preview, Print and Download PDF share one authenticated PDF response. Retry fetches the document again after a PDF load error.
Refunds use `useDownloadRefundReceiptPdfMutation` from `feeRefundManage.ts` for the authenticated `GET /fee-refunds/{id}/receipt/pdf`, returning `{ blob, fileName }` with the server Content-Disposition filename.
`RefundReceiptDialog` uses the shared canvas `PdfPreview`, revokes object URLs, retries only the PDF read, and reloads when the same payout changes from provisional to final.
The refund detail view exposes the preview only for Processing/Completed requests and retires an open preview if the payout becomes ineligible.
Presentation, legacy balance handling and payout-state rules belong to the [backend receipt contract](../../../Shikshamitra-BE/docs/modules/finance/references/receipt-lifecycle.md).

Collection responses optionally expose `feeReceiptAmount` and `chargeReceiptAmount`, the actual
issued document totals. `collectionReceiptAmounts.ts` prefers these amounts, including receipt
replays. When absent, the legacy contract places paid late fees on the fee receipt whenever a
fee receipt exists; only a charge-only response places them on its charge receipt. Receipt IDs
control which documents the form displays and downloads.

Reconciliation list queries for every payment method wait until `queryParams.academicYearId` is available, matching the tab-count query guard. Initial academic-year hydration must not send an empty GUID to the API; selecting another year or month resumes querying with that scope.

The feeReceiptApi list/detail contract adds paymentMethodLabel and pdfFileName. ReceiptPreviewDialog displays the method and downloads the authenticated PDF blob using pdfFileName. Receipt kind enum values remain unchanged; display labels use Provisional Receipt / Receipt. The combined document label is supplied by the backend. Reconciliation approve/reject mutations invalidate receiptType.receipt. Tab counts still include cashOfficial in the API contract; the Reconciliation screen renders only non-cash tabs and falls back to Cheque for unsupported tab parameters.

Direct Receipts entry starts the year's academic context, board list and current user's scope reads during account verification. The route has a prefetched loading boundary. The receipt list reuses results younger than 15 seconds when returning to the same filters, with collection and reconciliation invalidations still refreshing the affected data. Receipt preview code, detail and PDF requests load when a receipt is opened.

Reconciliation PDF downloads also use `/v1/fee-receipts/{id}/pdf`. The mutation returns `{ blob, fileName }`; `fileName` comes from the exposed Content-Disposition header (UTF-8 filename preferred). Approved rows select the linked receipt ID, and their preview displays the official number.

Collection PDF downloads use that same endpoint for both `feeReceiptId` and `chargeReceiptId`;
receipt scope does not select a separate charge-receipts API. Each preview tracks its own
loading/failure state and retries only the PDF GET. Collection, receipt and refresh errors are
handled in their owning regions so a PDF failure cannot report the accepted payment as failed.

Receipt and reconciliation list clients carry serialized `filters` alongside the existing search/context/paging params. Receipts keeps loaded rows visible during a refresh, shows a persistent retry action if that refresh fails, and gives first-load failures the shared table error and retry state. The reconciliation workspace passes numeric payment-method tab IDs; its shared query hook accepts those IDs, numeric strings and named methods, and enables server header filters for the six active methods. Unsupported legacy methods omit the server-filter callback. Applying/clearing criteria resets the page while preserving search and page size. Adjustment list requests carry existing `filter` text plus serialized `filters`, `page` and `pageSize`; the displayed total comes from the server.

Adjustment list and detail responses carry `availableActions` and `unavailableReason`. The client maps those fields into the worklist and detail view, and requires distinct Approve/Reject grants before offering a decision. The charge, concession and refund workspaces likewise intersect exact grants with each record's server actions. Existing list endpoints do not expose a request-owner or assigned-reviewer filter.

Adjustment creation includes an `idempotencyKey` in the JSON body; an unchanged form payload reuses the key after a failed or uncertain attempt. Editing an adjustment uses the same body contract when that client flow is enabled. Apply still sends its separate `Idempotency-Key` header.

For a same-installment adjustment, the apply context returns the selected installments, their
current pending balances, and their saved adjustment amounts. The client sends those installments
and amounts in one approval batch. Successful approval invalidates Collections and fee details so
the installment view can show the recorded adjustment and remaining balance.
Approval requires a current apply context. An obsolete unpaid-transfer response leaves approval
unavailable and offers Retry after the backend is updated.

`src/redux/finance/financeWorkContextApi.ts` loads the selected year's server creation scope and request capabilities. Charge, concession and refund create forms restrict board, medium, class and division choices to those IDs. Concession creation uses the complete academic catalogue when that year's response explicitly confirms `canViewAllTenant`; an absent or stale response never grants this exception. Its class subscription uses the same medium catalogue and `currentData` as Collections, so options from another medium are not reused. Adjustment creation requires the server's `adjustment.add` capability and the Add grant. Staff creation produces a Pending request. Configured administrators with the required approval grants can apply the adjustment immediately. List filters retain the broader academic hierarchy so a manager can reach reportees' review records. Each module's backend list predicate controls which rows and counts are returned.

Concession's Student field uses `PaginatedSearchSelect` and `useLazyGetStudentsByScopeQuery`.
It loads ten records for an empty query, sends every search to the scoped server lookup, and
loads further ten-record pages with `skipCount`. Search is applied before pagination by the
server. Changing year, board, medium, class or division remounts the picker and invalidates its
old results. Required scope and edit-mode guards prevent unintended lookups.

Charge detail student lists declare Collected, Waived and Outstanding as numeric filters. Equals, Greater Than, Less Than and Between compare raw currency amounts, including fractional values; INR formatting is applied only to the displayed cell.

Cash expense Paid, adjustment target Applied Amount and collection outcome Paid/Pending after also use numeric criteria over raw amounts. Cash expense Payment date uses date criteria over the recorded datetime. These detail menus are independent of the table toolbar; hiding that toolbar does not disable the per-column filters.

Cash Management's existing page response adds `activitySummary` (`collected`, `spent`, `deposited`) for the activity cards. `summary` still describes filtered source rows, while `yearSummary` and `availableCash` retain cumulative academic-year positions. Query month/year and existing non-month scope are unchanged.

The collection summary response adds `paidCharges`; `FeeCollectionTable` sends its numeric sort/filter criteria to the existing summary endpoint and preserves it in the shared column picker and export flow. The optional client field supports older cached responses without inventing a zero balance. Backend ownership: [charge balance projection](../../../Shikshamitra-BE/docs/modules/finance/api.md#staff-collection-charge-balances).

The collection summary also exposes `refundAmount` separately from gross `paidFees`. `FeeCollectionTable` displays Total Fees, Total Concession Amount, Refund Amount, Paid Fees, Pending Fees, then the existing charge/status/action columns. Refund Amount uses the shared INR formatter, column picker/export and server numeric filter/sort wiring. Refund timing and balances are owned by the [backend collection contract](../../../Shikshamitra-BE/docs/modules/finance/api.md).

Refund Charge Amount appears after Paid Charges and shows the refunded charge total for each student. The footer sums the displayed page, and sorting, filtering, and export use the numeric `refundChargeAmount`. See the [backend collection contract](../../../Shikshamitra-BE/docs/modules/finance/api.md#staff-collection-charge-balances).

## Finance setup guide client

| Source                                                    | Responsibility                                                                         |
| --------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `src/redux/finance/setup/api.ts`                          | State query and progress mutation injected into the existing Finance module API        |
| `src/redux/finance/setup/types.ts`                        | Typed year-scoped configuration and guide progress responses                           |
| `src/screens/finance/setup/use-finance-setup-progress.ts` | Resume, deferred settings, save locks, safe navigation and explicit concurrency reload |

Cache arguments include tenant/user identity and academic year.
Only `currentData` matching the selected year is displayed.
The query provides the guide and owning category, account, term, policy and structure tags.
Successful progress writes update the same scoped cache; failed writes preserve the current position.
The twelve configuration screens are lazy-loaded by `FinanceSetupManager.tsx`. The embedding header adapter preserves standalone breadcrumbs and native actions, reports open editors, and prevents guide/year navigation until editors close.
Owning mutation tags, editor closure, focus and explicit refresh update configuration checks; background refreshes never unmount the active screen.
Backend contracts are owned by [Finance API documentation](../../../Shikshamitra-BE/docs/modules/finance/api.md).

Finance table search fields use the exact placeholder `Search` through the shared table’s `searchFieldProps`. Keep search fields, existing accessible labels, query handling and filtering unchanged when applying this presentation convention.

## Policy read performance

The four policy workspaces use the academic-year catalogue and the year-only user scope response for the global year
picker. These requests start during session initialization so the picker and list can reuse them. Board and medium
options are fetched again when a route requiring them is opened.

Policy tables reset their offset before requesting a different academic year while preserving search, filters and page size. Collection default choices are skipped until its editor opens; Collection and Proration request only the first active default candidate.

All four version clients accept either the existing policy ID argument or `{ id, skipCount, maxResultCount }`. Policy version and audit drawers page 20 records at a time and request one extra predecessor for an accurate comparison at the page boundary. Snapshot parsing/diffs occur for the selected version or expanded audit event. Only the first page marks its newest record as Latest; version search applies to the current page.

## Accounts read freshness and history

Read-only Accounts registers, cash workspaces and bank/category settings use a 60-second mount freshness window.
Explicit retry, mutation invalidation and monetary form refreshes retain their authoritative re-read behavior.
Cash bank selectors subscribe to the same `bankAccount` tag invalidated by bank-setting mutations.
Category and bank lists render current-query data, skip missing/unauthorized academic context and keep failures distinct from empty results.

Bank, income-category and expense-category version clients accept either a legacy string ID or `{ id, skipCount, maxResultCount }`.
The history hook requests 50 records per page and resets on selection/close; the shared history surfaces expose total-count navigation.
Backend history/count semantics remain owned by the [Accounts read architecture](../../../Shikshamitra-BE/docs/modules/finance/architecture.md#accounts-read-boundaries).

Bank Accounts opens the drawer shell immediately and loads the activity content on demand.
A saved bank outside the current list page resolves through the selected-detail endpoint and is checked against the active academic year.
Changing years closes that selection. Lookup failures offer Retry in the drawer, and closing the drawer clears the saved selection.

## Fee settings and assignment read boundaries

The structure navigator requests summaries and activates full detail queries only for visited editors.
Visited editors stay mounted so unsaved drafts survive structure switching.
The scoped catalogue supplies complete lightweight choices; selected term schedules and selected collection/refund policy impact details load separately.
Fee Head categories use active options plus the saved selection rather than the first paginated register page.
Duplicate Fee Head names use the server's category-scoped validation and field error instead of an incomplete register-page hint.
Payment Terms uses the selected year's Academic hierarchy query for boards.

Assignment lists omit unused work context.
A known single assigned view requests `includeEditDetails=false` and loads its canonical detail separately; editing and bulk selection retain full context.
Assignment-specific cache tags identify year/student records and student lists.
Successful assignment commands invalidate affected students, while external payment, admission and financial changes invalidate assignment eligibility through the dedicated tag.
Existing balance and monetary invalidations remain in place.
