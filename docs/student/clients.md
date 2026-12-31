---
module: student
domain: clients
content_type: Reference
status: canonical
updated_on: 2026-12-30
owner: frontend-team
audience: humans-and-agents
---

# Find Student Enrollment Admissions clients

## Admissions Reports

`src/redux/student/admissions/admission-reports-api.ts` injects report options, server-paged preview, requester history, queueing, and the authorized XLSX download into the shared API. Report cache keys include the authenticated owner. The preview cache is released on close. Queue requests send the selected format. The new row is visible during the transition to history, and pending rows poll while that list is visible. The authenticated Admissions PDF route streams ready PDFs inline to the browser viewer. Query and download errors preserve the current workspace.

New reports use the selected global academic year. Saved filters use the original job year and are checked against the current catalog before preview. The queue request keeps the report criteria, search, and sort across all pages. A retry of the same criteria reuses the request key. See the [backend Student API](../../../Shikshamitra-BE/docs/modules/student/api.md) for report permissions, scope, and file lifecycle.

Inquiry family review sends additive `familyLinkOnly: true` on create or `confirm-family`, with `existingFamilyId` and `existingParentApplicantId` identifying the reviewed family/source child. Create retains the current inquiry's `parentRelationship` and all entered contacts/answers; family-only confirmation does not submit a source-parent role. The detail/list `hasLinkedSiblings` value drives informational linked status on either child without replacing the older `siblingFamilyConfirmed` account-proof field. Deploy the matching backend first; family membership is not client permission or portal authorization. See the [backend Student API](../../../Shikshamitra-BE/docs/modules/student/api.md) for validation and scope rules.

Inquiry list arguments accept optional `creationTimeFrom` (inclusive) and `creationTimeBefore` (exclusive) UTC timestamps. The date-range control serializes local day boundaries, sending the day after the selected end as the exclusive bound. Backend list count/paging and CSV queries share these predicates. Deploy the matching FE and BE changes together; old servers do not implement this filter. No database migration is needed.

## Student setup guide client

`src/redux/student/setup/api.ts` injects visit, configuration-state and progress endpoints into the shared API. Cache arguments include tenant/user identity and the selected year, medium and status class; cache-only identity is never sent in a request. Actual configuration remains saved by each existing manager's client. Relevant Admissions, Onboarding and Records mutation tags refresh guide checks.

`useStudentSetupProgress` saves the cursor, deferred keys and review with optimistic concurrency. Same-scope refresh failures retain mounted forms; account/year/medium changes discard old scope data. A conflict requires an explicit saved-progress reload. Numbering status requires a selected class. Assessment slot, template and house catalogue mutations refresh guide configuration checks. The retired Records Policies cursor and deferred key are normalized to current settings. See the [backend Student API](../../../Shikshamitra-BE/docs/modules/student/api.md) for authoritative contracts and permission checks.

Embedded Offering filters do not interpret the guide's `stage` cursor as a School Level ID. Their filter changes remain local; standalone Offerings retain shareable School Level query filters. Missing academic context or unavailable configuration status does not imply a missing management grant.

Applications and Pipeline start the application's two unconditional detail reads on an authorized row click, alongside the route transition (`application-detail/preload-admission-application.ts`). The destination shares those exact RTK Query keys and pending requests; cache lifetimes, invalidation and authenticated base-query handling are unchanged. There is no hover/whole-list prefetch, forced refresh, additional subscription or write. Form reads still require the selected server workflow stage (or explicit form view), but do not wait for the independent application-detail response. Workflow and form use `currentData` so a previous record's result cannot select the next record's form.

When both opening reads succeed in the same auth context and agree on the current active Form stage, the preload also prepares its form data and enabled managed-stage summary before the route mounts. Failed reads, changed auth contexts, inactive workflows/stages and inconsistent stage IDs do not trigger those follow-up reads. Pipeline's saved `stageType` is only an early renderer-code hint; it never selects the stage, grants access or authorizes a command.

`application-detail/application-workspace-panels.tsx` keeps form rendering/correction, decisions, Payment, Seat, assessment detail/history and document preview code in dynamic client chunks. Existing stage/dialog conditions still choose what mounts and which APIs may run; closed correction editors and unselected managed panels do not load their heavy code. The selected Form renderer starts loading alongside form data. Content-shaped skeletons cover panel code loading. Panel permissions, readiness, drafts and command checks remain in their existing owners.

TL;DR: the individual Enrollment Admissions CRM project uses focused RTK Query clients under `src/redux/student/admissions` and invalidates the shared Student Admissions cache tags after mutations.

## Inquiry request ownership

New Inquiry shows **Possible Duplicate Inquiry** for a scoped saved inquiry in the same admission cycle with the same normalized student name and either a matching recorded mobile or a matching date of birth. Name-only lookup results without an eligible family do not interrupt creation. **Back to form** dismisses the warning and retains the draft. Eligible family matches outside the duplicate rule open sibling review.

Inquiry selection and clean close update only `inquiryId` through Next's supported native history integration. The existing route and query subscribers retain Back/Forward and deep-link behavior without requesting another server-rendered page for the same client workspace. Current pathname, deployment prefix, hash and filters are preserved. Initial academic-year restoration does not clear that scope; an actual change from a previously selected year still resets the dependent filters. Permission checks and the management page's busy/dirty navigation guards retain ownership.

An authorized Inquiry row click prepares the existing detail and management keys without subscriptions or forced refreshes. The management page keeps ownership of errors, permissions, Back and dirty-state handling; its runtime form loads from `inquiry-overview-loader.tsx` with the shared loading screen. Opening another record, failed reads and normal mutation invalidation retain the owning RTK contracts.

Inquiry reads distinguish individual IDs, `LIST`, `ACTIVITY`, `PIPELINE`, `CAPTURE`, `COUNSELLORS` and `PIPELINE-OPTIONS` cache tags. Successful Inquiry updates and follow-ups refresh the affected record, worklists and journey history without reloading unchanged capture configuration or counsellor choices. Offering changes still invalidate capture configuration and class availability; explicit class availability checks retain their fresh-read cache key. Failed writes retain cached state. Direct-link editors consume only the current Inquiry ID and keep mounted drafts during same-record background refreshes.

Onboarding skips fee candidates and dependent choices until the current case and existing permission/eligibility checks allow them. Hidden worklists pause their polling while Quick Setup is open and refresh on return; active pending-case polling and fresh activation previews remain. Academic saves reuse the initially fresh case only until a dependent write occurs; unchanged fee saves report no write so the coordinator does not add another case read.

`student-record-app-access-api.ts` reads the current student's App Access snapshot when an eligible Overview opens. The update command sends the exact recipient key, desired state, reason and reviewed concurrency stamp. It replaces the cached snapshot with the server response on success. A denied or ineligible read clears the snapshot. A stale response leaves the reason in the dialog and requires an explicit refresh and confirmation. App Login reads the recipient's `appAccessOff` flag from its current credentials workspace and refreshes it when the panel opens. See the [Student backend API](../../../Shikshamitra-BE/docs/modules/student/api.md#student-records-app-access) for authorization and endpoint contracts.

## Registration print clients

`src/redux/student/admissions/admission-forms-api.ts` carries optional `printSettings` through form reads and create/update payloads; `src/screens/student/admissions/form-dialog/form-dialog-model.ts` supplies defaults for historical definitions.
Its optional `template` supports `simple`, `boxed-grid` and `structured-classic`; legacy reads normalize to `simple`, while new blank/system starters explicitly select `boxed-grid`. Template and spacing are independent radio choices using the existing section components.
The optional `advanced` object uses the shared settings contract in `src/redux/student/admissions/admission-form-print-settings.ts`. Basic and Advanced update the same Formik draft. `advanced.header.layout` stores independently placed header elements as percentages of the printable header frame. The editor and PDF share frame measurements. Headers with no custom placements use the existing defaults and branding settings. Section and field overrides use authored codes, so reopening and cloning preserve them.
The backend owns validation, clone/version retention and frozen application metadata; see the [print contract](../../../Shikshamitra-BE/docs/modules/student/api.md#registration-print-contract).

`src/screens/student/admissions/form-print/admission-application-print-dialog.tsx` refetches the existing application-form query on opening and uses `currentData` after fetching completes.
It prints `persistedValues`, including an explicitly empty array, rather than editor-only automatic prefills in `values`; the absent-property fallback to `values` supports older responses but requires the matching backend for the persisted-answer guarantee.
Inquiry context remains a separate frozen section/value input.
The same application-form response supplies `applicationNumber` and optional `printAcademicDetails` for the filled copy.

`src/screens/student/admissions/form-print/use-admission-print-options.ts` uses the existing lazy form-options query for saved choice labels, selected sibling IDs and repeated-row parent scopes.
It decodes saved runtime-string envelopes before array lookups and requests only the selected printable questions. Restricted sibling catalogue access does not widen permissions or block other answers: an explicit warning accompanies Unavailable values in the PDF.
`src/screens/student/admissions/form-print/use-school-print-branding.ts` reads active-tenant Institute Setup school identity and contact details and the configured logo/banner blobs through the existing School Identity client.
Blank copies and sample-filled Builder previews skip applicant answer-label requests. A hidden school header skips image requests. If a footer still needs the school name, the branding hook loads text only.
`src/screens/student/admissions/form-print/use-admission-print-preview.ts` generates the PDF locally, rejects superseded results and revokes preview object URLs when their request changes or the workspace closes.
Print/download are read-only; only the explicit Save and preview choice calls the existing draft-save workflow.

## Admission form lifecycle

`admission-forms-api.ts` exposes on-demand `getAdmissionFormArchiveImpact` and the existing archive plus new restore commands. The lifecycle confirmation uses the verified impact concurrency stamp, retains the decision after refusal, and blocks duplicate commands and closing during a write. Successful archive, restore and publish invalidate both Admission Form and Admission Offering tags so subscribed form history, offering availability, inquiry catalogue and capture context refresh. Failed writes keep cached state. Offering configuration errors retain form/workflow identifiers for permission-aware recovery links; `restoreForm` on the forms route opens the current archived form's restoration confirmation without submitting automatically. Backend contracts remain owned by the [Student API](../../../Shikshamitra-BE/docs/modules/student/api.md).

## House Management client

The Add/Edit House dialog reuses `ColorPickerCircle` and the single-file `CustomUpload` control. PNG/JPEG logos up to 3 MB are selected in the draft and uploaded through the existing authenticated `/files` API on Submit. The saved `/api/files/{fileName}` reference stays in `logoUrl`; a completed upload is retained for retry if the house save fails. Saved internal logos use the authenticated client and lifecycle-managed object URLs for both dialog preview and table avatars. Existing external logo URLs are preserved when editing.

`src/redux/student/house-management/house-management-api.ts` injects the typed Houses, Students and Divisions queries plus house CRUD, assignment preview/commit and independent leader commands into the shared API. Types live beside the client. Responses use the existing Records Result-envelope adapter. Successful catalogue, membership and leader writes invalidate the `studentType.student` tag with ID `HOUSE-MANAGEMENT` to refresh active roster, count and position queries. Preview is read-only and failed writes retain cached state. House leader changes use the reviewed house concurrency stamp and the house leader endpoint. Division leader changes use the reviewed division concurrency stamp and the division leader endpoint. Membership commits use the reviewed assignment preview token. Server pages are bounded to 100 rows, and selections can span pages within the 500-enrollment command limit. Backend contracts and scope rules are owned by the [Student API](../../../Shikshamitra-BE/docs/modules/student/api.md#house-management).

House and eligible-leader lookups use the shared `PaginatedSearchSelect`, backed by the owning RTK lazy queries. The picker adapts one-based pages to 25-row server offsets, debounces searches for 400 ms, and reloads empty-query choices when medium or leader scope changes. Stable house/enrollment IDs identify options; leader labels include the GR number only when present in the permitted response.

The Create House catalogue's members drawer fetches students by house and medium with its own search and paging. Assign Leaders loads the candidate's exact house or division on demand. The confirmation keeps the matching house or division stamp and sends the candidate enrollment ID for appointment or null for removal.

For entire-division assignment, Assign House looks up the selected division's capability. The drawer sends `targetScope: 'division'` and `includeAssigned`, with the selected division and destination house. The server resolves the eligible roster in preview and commit. The selected-students flow continues to send explicit enrollment IDs.

## Pre-finalization form corrections

`admission-applications-api.ts` exposes `correctAdmissionApplicationForm` for the audited form-correction command. The existing form query supplies `canCorrectForm` and `correctionBlockedReason`; a missing capability does not enable editing. Successful corrections invalidate the existing Admissions application and Inquiry tags, refreshing subscribed finalization previews, Applicant context, linked Inquiry contact and history. Failed writes retain cached data. The editor freezes answers and their concurrency stamp, sends changed values with a required reason, and retains the exact request key and payload after an unconfirmed response. A conflict requires reopening the latest form rather than silently replacing unsaved edits. See the [backend Student API](../../../Shikshamitra-BE/docs/modules/student/api.md) for authoritative permissions and invariants.

## Resume admission client

`admission-applications-api.ts` provides the scoped `getAdmissionJourneyResumePreview` query and `resumeAdmissionApplicationJourney` mutation. The command sends reason, preview stamp, closure ID and a stable request key. Successful changes invalidate Admissions application, applicant, inquiry, offering, task/exam and dashboard tags; failed requests do not invalidate Finance money data. `application-resume-journey.tsx` retains the command key on retry, parses the actual server blocker and refreshes eligibility without discarding the reason. See the [backend contract](../../../Shikshamitra-BE/docs/modules/student/api.md#admission-journey-preparation-and-closure).

## Parent and optional-guardian contact clients

Inquiry and Direct Registration requests add optional `familyContacts` while retaining the original parent/sibling proof fields. Inquiry reads add `primaryContactRelationship`, `guardianResponsibilityConfirmed` and `mainSchoolContact`. Staff capture/edit and Direct Registration send `guardianResponsibilityConfirmed` only after the shared confirmation; public capture never sends trusted confirmation. `parentRelationship` remains Father/Mother-only for sibling proof even when the configured `Inquiry.ParentRelationship` question offers Guardian. The contact helper keeps missing/hidden destination fields empty rather than borrowing another person's contact.

Profile contact editing reuses Records family snapshot/change endpoints, complete retained payloads, expected snapshot, stable request key and existing cache invalidation. Family data adds `mainContactRelationship`, `guardianRelationship` and an affirmative-only optional `guardianResponsibilityConfirmed`. The latter survives the retained approval payload and is contact-policy metadata, not an account-access grant or identity change.

Credentials recipients add `isMainContact` and `relationshipLabel`; `hasLinkedAccount` describes the exact saved recipient. Adult send bodies add `confirmRecipientAccess`. Activation can carry `guardianAccessSelection` separately from `siblingParentSelection`; a persisted case choice is reported through `parentSibling.guardianAccessSelected`, without establishing sibling proof.

The credentials workspace returns `guardianAccessEnabled` from the saved school/case policy, including explicit `false` for Not needed. A checked guardian choice requires a current capability response; older responses require Refresh App Login. An unchecked contact suggestion does not create activation intent. Clearing an edited guardian relationship sends an explicit empty string; omitted/null fields retain their existing value.

The same workspace returns `studentAccessEnabled` and `canEnableStudentAccess`. App Login displays **Enable student login** only with an explicit server capability and current Add authority. `enableStudentAppAccess` posts the required reason and current case stamp to `/student/onboarding/{id}/student-app-access/enable`, then invalidates the case/workspace tags. Its local reason dialog uses the shared dialog, section, busy and unsaved-navigation patterns; changing case or losing authority closes it. After saving, the workspace refreshes and staff separately select Student to send login details. See the [backend command contract](../../../Shikshamitra-BE/docs/modules/student/api.md) for optional access and completed-case behavior.

## Application numbering settings

The Admission Numbering drawer lets staff choose Inquiry or Registration, then School-wide or Board-wise. Board-wise reveals the available board selector for the current academic year. Each selection fetches the corresponding settings and uses its own version, scope and board for server preview, review and save. Switching a dirty context requires discard confirmation. The predefined Numbering Style cards are available for both scopes, above Number Format. Prefix, cycle, starting value and digits are visible where applicable; suffix, separator and optional continuous-year format are available in Advanced Settings. Board-wise presets automatically include the selected board code. History is filtered by number type and identifies board scope. Existing records retain their issued numbers.

The numbering dialog offers Simple, School Prefix and Academic Year presets and a Custom format. An explicit change sends `beginNewSeries` with the draft to preview and save; unchanged settings retain the existing sequence. The server preserves legacy clients' locking and carry-forward behavior when that flag is omitted. Existing applications keep their numbers.

`admission-numbering-api.ts` owns school-wide and board-wise settings through `GET`/`PUT /api/student/enrollment/admissions/application-numbering`. Admission Periods mounts the query only for the duration of its Numbering drawer session. Successful saves invalidate the specific `APPLICATION_NUMBERING` cycle-cache tag; failed saves preserve entered values and the expected settings version. Number allocation is server-owned. The lazy `POST .../application-numbering/preview` query sends the valid draft and selected academic-year ID after a 350 ms debounce; responses show the next available number and whether the requested start is already used, without reserving it. Stale draft responses are ignored, missing academic context prevents the request, and Retry/Refresh explicitly fetch a fresh counter value. Review refreshes the preview before submitting the reviewed settings.

See [backend Student API](../../../Shikshamitra-BE/docs/modules/student/api.md) for permissions, immutable revisions, allocation and migration requirements.

## Admission email and document review controls

`admission-email-values.ts` recognizes Email fields and `format: email` metadata, and normalizes editable scalar/repeated email answers through the shared `normalizeEmail` utility.
Staff/public Inquiry, direct Registration and Registration form save paths send lowercase email values; read-only answers and non-email text retain their existing values.
The backend normalizes known email answers at its existing form-save boundaries; no historical-data migration or identity/account change is introduced.

The Admissions document table exposes one icon-only View control per requirement, including missing-file requirements.
`document-review-dialog.tsx` reuses the protected blob preview, Formik/Yup action fields and existing review commands. `document-table-actions.tsx` owns the More menu with History, Download and authorized original/waiver commands; History reuses `DocumentEvidenceHistory`. The upload dialog uses `FormBusyRegion` for the actual pending request.
Approve and Reject are available inside View only when existing permissions and server capabilities allow them.
Rejection retains the existing replacement-request decision and required reason; the evidence ID and concurrency stamp remain pinned while the dialog is open.
Failed writes retain entered values, pending writes lock competing controls and dismissal, and successful writes refresh the existing checklist cache.
Historical stages remain read-only and existing card-layout consumers retain their controls.

## Unified Student Setup commands

`student-quick-setup-page.tsx` reuses the existing case, placement, identifier, fee, credentials and activation clients, with the optional sibling-parent activation identity described below. The owning screen retains the `case` URL parameter and keeps the worklist mounted but hidden while the full-page student workspace is open. `use-student-quick-setup-academic.ts` retains an editing baseline across refetches and acknowledges each saved field. `student-quick-setup-save.ts` sequences academic saves, fee confirmation, then a fresh activation preview and activation. These commands commit independently, not as a single atomic transaction; failed later steps preserve prior progress. Activation retries retain an idempotency key. The fee section exposes a focused editor handle so the shared page footer can save it with a fresh case stamp; its collection-open state locks navigation without disabling the existing payment adapter. Manual credential sending stays a separate command after activation. The lazy activation-preview hook is an additional export of the existing endpoint, not a new API.

The Student-owned document workspace reuses Admissions document requirements, permissions, action commands and evidence history. View uses the existing authenticated `useDocumentPreview` blob hook; images auto-fit without a zoom toolbar, PDFs use an embedded browser preview, and unsupported formats retain authorized Download through the owning workspace. View and Download require the existing file-access permissions and evidence eligibility. The icon-only row actions keep specific accessible labels and tooltips; no public file URL, new download client or backend permission is introduced. Below `sm`, status moves into the Document cell so the sticky icon actions do not crowd out the file name. Non-applicable documents stay collapsed by default. The inactive-stage read-only notice is a compact caption; genuine missing-document and approval blockers remain visible.

## GR number availability

The GR settings table reads `getStudentGrNumberPreviews` for the selected academic year and displays the live **Next number**, or **Limit reached**. Draft editor output is labelled **Format example** and is not an availability claim. The read-only preview query refreshes on mount/focus, settings saves and successful GR assignment. Setup uses one inline GR recovery message with Retry and GR settings actions; a failed series read does not emit a second generic load toast or show “Next available on save”. The Onboarding message mapper distinguishes the server's `SeriesLimitReached` reason from generic unavailability. Existing save/assignment checks remain authoritative. See the [backend contract](../../../Shikshamitra-BE/docs/modules/student/api.md).

## App Login settings

Student Enrollment prepares case and fee-selection reads only for known onboarding-case rows with the existing Onboarding View permission, after the unsaved-navigation guard permits opening. Credentials and workflow-document summaries prepare only after successful exact-case resolution in the same auth context. These are the same keys used by the destination hooks; legacy rows, placement/candidate lookups, delivery polling and save/activation preflights retain their existing owners.

Setup Status groups **Added today** and **Physical originals pending** under **Filters**. The `today` and `originalsPending` URL flags drive the server worklist query, combine with the academic filters, and can be removed independently through chips. The worklist shows pending-original counts for active and pending students. **Admission & Documents** shows online review and physical checks separately, with both statuses stacked in the document cell on small screens. Staff with the existing edit and original-recording grants can use **Mark original checked** when the case allows it. Saving refreshes the case, document checklist, and worklist through the existing RTK Query cache keys.

Onboarding → Settings contains GR Number and Roll Number only. Retired App Login bookmarks fall back to GR Number. The shared configuration client/provider remains because numbering uses the same schema-version-1 JSON document; legacy login fields are retained as compatibility data.

The numbering table reads saved settings without requesting next-GR previews. The numbering screen owns save and publish toasts, including the outcome of saving and publishing an inherited draft.

Student Enrollment uses the existing credentials workspace and send/link commands. Recipient checkboxes start unselected. Save & Activate captures the reviewed selection, commits activation, then requests only selected login emails. A selected verified existing sibling Parent is linked through the existing command without another email or password. With nobody selected, activation does not prepare accounts or send emails. Pending delivery refreshes independently of setup completion; active unfinished cases expose Check completion through the existing readiness mutation. See [the backend contract](../../../Shikshamitra-BE/docs/modules/student/api.md#app-login-settings).

## Payment collection and deferral

The proration selector represents the valid no-policy state with a non-empty display-only option, so No policy · Full charge remains visible on initial load and after selection. `use-admission-joining-date` and the preview/preparation contracts continue to receive `null` for that choice; named policies retain their immutable version IDs. The academic-year default, policy permissions, joining-date cutoff and Finance calculation remain unchanged.

`admission-joining-date-api.ts` owns the Admissions joining-date state, policy options, read-only proposed-date preview and concurrency-guarded confirmation endpoints. `use-admission-joining-date.ts` keeps the date draft and selected active policy version separate from the saved source; `use-admission-fee-preview.ts` debounces exact date, policy-version and variable-amount arguments and never displays an earlier input's result. Server `canEdit`, `canPreview`, `canSelectProrationPolicy` and `isLocked` capabilities govern capture. Staff with `Finance.Fees.StructureAssign.OverridePolicies` can choose from the active academic-year options; the default is preselected, and a non-default choice requires a reason. The same version is sent to preview and preparation, then displayed from the Finance-pinned snapshot. Confirmation refreshes application, collection and Onboarding state; a failed confirmation refreshes capabilities without preparing fees. A locked/read-only date displays the server value even if a local draft existed. Finance remains authoritative for options, permission, amounts, preparation, payments and receipts. See the [backend Student API contract](../../../Shikshamitra-BE/docs/modules/student/api.md).

`admission-fee-collection-api.ts` adapts the Finance-owned admission application summary, prepare, collect-form and collection endpoints. Reads do not prepare dues. Only Collect Fees submits preparation; the shared Finance form receives an application adapter and explicit academic year, without inventing a Student ID or navigating to Finance. Mutations invalidate application, fee-selection, Finance collection/receipt and Onboarding caches. Receipt access remains independently gated. Successful fee-selection saves also invalidate the same application's Finance collection tag, refreshing its summary and any cached collection form. Failed saves do not refresh Finance as though a new selection was accepted. Payment's Refresh action refreshes the selection and the visible collection summary together; collection remains gated by the Finance response.

Workflow advance accepts `deferFeeCollection: true` with the required trimmed `reason`, expected stage, application stamp and idempotency key. Fee-selection reads include `hasRecordedFeePayment` and nullable `feeCollectionDeferral` (stage, reason, actor and timestamp). Onboarding Fees uses the saved selection and shared loading fields while the relevant reads resolve. Finalization follows the existing decision path. See the [backend collection contract](../../../Shikshamitra-BE/docs/modules/finance/references/admission-fee-collection.md).

## Subject-wise Assessment clients

Session row click and Enter/Space in `assessment-sessions-panel.tsx` use the existing table row-action API and `onSelect` callback; the action selects that session in the Student worklist without changing booking or management requests.

Successful roster refreshes reconcile selected students by both application and stage identity before opening booking/bulk actions. Refreshed capabilities replace old selected snapshots; disappeared, inactive or unconfigured rows leave selection. Loading, failed and paused reads retain the selection until current evidence is available.

Student table selection remains available for its existing batch actions. Bulk Book Session derives its count, enabled state and drawer rows from the existing `studentBookingReason` rule: active managed assessment, scheduling enabled, current server booking capability and exact Offering/stage context. A zero-eligible selection cannot open booking and exposes the reason through the shared tooltip with a focusable disabled-control wrapper. Mixed selections retain every selected table row while passing only eligible students into booking. Individual booking guidance, drawer/server validation and booking commands retain their existing contracts.

`assessment-sessions-panel.tsx` owns the Session worklist and `assessment-session-setup-drawer.tsx` creates/edits sessions without assigning students. `assessment-student-booking-drawer.tsx` and `use-assessment-student-booking.ts` own Student selection and existing-session booking only. Student is first/default; Session/Student URL state controls active-panel reads, with independent search/paging. Required Board/Medium gate list reads; linked scope/session hierarchy restores atomically without clearing link identity. Known booked selections show existing details and skip booking-preview/confirmation reads until eligible students remain. Both Export controls retain loaded-page semantics. Pipeline retains its separate Add Slot/Create & Book flow. `admission-assessment-planning-api.ts` sends optional `stageInstanceIds` to preview; selected rows retain their exact application/stage identity and use fresh server stamps. Confirmation reuses the existing atomic endpoint and cache tags. Uncertain responses replay the exact durable command; no confirmed payment or admission transition is performed by booking.

`admission-assessment-catalog-api.ts` reads `/student/enrollment/admissions/workflows/assessment-catalog` only when the stage uses subject-wise marks.
The existing Workflow View guard owns catalog access; the returned year/Board/Medium/classes and subject suggestions do not require an Academic menu grant.
`admission-assessment-policy.ts` preserves version 1 settings and serializes opt-in version 2 class profiles without clearing unrelated stage settings.
`admission-assessments-api.ts` adds `saveAssessmentResultDraft` at `PUT /assessments/attempts/{id}/result-draft` and extends final results with `subjectScores`.
Both writes invalidate the existing assessment/application/applicant tags and use the current attempt concurrency stamp.
UI result helpers keep nullable blanks, exact decimal totals and frozen attempt profiles; backend contracts own validation and outcomes.

## Finalized application summary reads

Rejected applications use the `reconsiderAdmissionApplication` mutation (`POST applications/{id}/reconsider`) with the current concurrency stamp and required reason. It invalidates the application, workflow and decision history caches. Reconsideration history supplies an optional `action` marker to distinguish the restored Submitted state from the original rejection. The compact terminal decision uses `getAdmissionApprovalPreview` (`finalization-preview?forApproval=true`) and `approveAndFinalizeAdmissionApplication` (`approve-and-finalize`). Both reuse `admission-applications-api.ts` and existing Manage permission. The workflow read supplies `isTerminalStage` and the Principal finalization capability. For an `isAdmissionsReview` stage, the approve endpoint saves a stage recommendation. The workflow read provides the saved recommendation and enables **Continue**. One frozen idempotent finalization command is sent without a guardian-attestation flag; its committed response updates the application and existing Admissions/Onboarding/Records tags. History is deferred until a finalized record is reviewed. Readiness, contact selection and Finance handover remain server-owned; see the [backend Student API](../../../Shikshamitra-BE/docs/modules/student/api.md).

The finalized application summary reuses the application/workflow and decision-history reads, plus `getStudentOnboardingCase` only with the exact `Students.Onboarding.View` grant and a linked case. Case and fee-selection evidence use `currentData`, withhold failed or mismatched results, and refetch on mount. Decision history includes nullable `actorName` from the recorded actor; the assigned counsellor is never substituted for finalizing staff. No write, monetary calculation or new endpoint is introduced.

The summary and separate workspace footer share the same case-read guard and existing RTK Query cache. Onboarding status `Completed` replaces Continue Onboarding with View in Student Records, targeting the case's exact Student through the existing profile route and Student List View permission. The completion label remains informational without Records access. Pending, in-progress and provisioning cases keep their existing Setup link; loading, failed and mismatched case reads cannot supply an onward link. Workspace navigation locks apply to both destinations.

## Daily Attendance workspace reads

The dated roster's requiresCorrectionApproval flag makes recorded submitted marks read-only. Request correction uses the existing correction request mutation and retains Pending until independent approval. Attendance corrections in Leave & Absent lists scoped pending requests and exposes approve/reject only when the server returns canReview. Decisions send the review reason and correction revision through the existing mutation.

The take-attendance client reads `/students/attendance/context` for scoped academic options, active teacher assignments, school date and Add-authorized lock capability. `/students/attendance/workspace` supplies paged active students for broad filters; `/students/attendance/students` supplies the full dated class roster and revisions once one class/division is selected. Lock/Unlock enforce the same assigned-class scope as marking, with the existing database-administrator scope exception. These Attendance-owned reads do not require a Student Records grant.

The class-register request explicitly sends `IncludeCumulativeSummary: false` because this screen consumes daily facts rather than annual metric fields.
Reports and profile summaries retain their owning reads; [backend contracts](../../../Shikshamitra-BE/docs/modules/student/api.md#student-attendance-api-families) define the compatible cumulative default and unchanged authorization.

Attendance Reports defaults to generated history at `/student/attendance/reports`. `view=picker` opens the report picker and restores the saved report type, scope, dates, and format. Legacy `view=register` and scoped register links open Student Attendance Register. The report configuration resolves the selected year's complete authorized hierarchy and offers searchable checkbox selections for Board, Medium, Class, and Division; `All` means no additional narrowing. Legacy single selections are converted to the matching multi-select criteria.
Linked reports use the complete hierarchy for the selected year and the signed-in user's academic scope.
It maps `belowTarget=1` to the Below Target attendance status in the enhanced report criteria. Reset filters restores the default period and clears the scope and report filters within the authorized hierarchy.
An explicitly linked year stays local to the report.
If the linked class or division is unavailable, the report waits for a valid selection.

The Class Teacher dashboard links to Attendance Reports with `assignedOnly=1`. That preset sends `assignedClassesOnly=true` and keeps the link's placement and date range local to the report. An all-assigned-classes link keeps every authorized assigned class in scope, including assignments across boards or mediums. The server intersects the checkbox selections with the current teacher assignments.

All six enhanced reports use the paged `POST /api/students/attendance/reports/preview` read and share the export's server-projected columns and totals. The nested `criteria` object retains academic and gender selections plus attendance and recording statuses where applicable. Daily reports submit one date, monthly reports submit the calendar month's first and last dates, and Student Strength Trend submits inclusive custom dates. Saved legacy register previews continue to use the existing paged register read. The generated-history client queues and polls `/api/students/attendance/reports/exports` for the signed-in owner, with a filter for each report type. It keeps the accepted job visible during the transition to history. PDF opens through the session-authenticated inline file route and Excel is fetched as a protected download.

The shared bell uses `src/redux/communication/notification-self-api.ts` to load guardian attendance and leave details by signed-in owner and inbox item ID when a recipient expands the record action.
The detail cache is released when the record closes, and the action revalidates the record when it reopens.
The Admissions and Onboarding actions use the inbox event key and a validated record route. The destination then loads through its owning Admissions or Onboarding client.

Broad paging, search and sorting run on the server. Full-class display paging/search is local to its loaded register; Save/Submit always retain the complete eligible roster. Date and academic selection plus `search`, `sort`, `page` and `pageSize` are URL-backed. Existing mark requests use `submit: false/true`; locking is a separate request. Mutations invalidate the affected register, workspace and reporting caches. Loading/error context disables marking and preserves unsaved work.

The leave screen subscribes to one active `/students/attendance/leaves` page and one `/students/attendance/leaves/status-counts` result, rather than three extra rich pages for tab totals.
Both use the selected academic scope, search and column criteria; counters exclude only the status criterion and do not send paging/sorting.
The count subscription shares the existing leave cache tag and the list's mount/reconnect refresh policy, so accepted changes refresh both and failed changes retain current data.
Changed scopes use `currentData`, withholding another scope's counters; missing prerequisites skip both queries and zero totals remain visible.

The legacy Student photo/document upload screens use the complete scalar `/app/standard/lookup` for class/division options instead of the default ten-row Standard page.
The lookup keeps the existing Academic scope and ordering without adding a year filter or grant; see the [backend read contract](../../../Shikshamitra-BE/docs/modules/academic/references/ui-read-performance.md).
Both screens retain server-paged division students and their existing upload permissions. Dependent student reads wait for a selected division, and `currentData` prevents previous-division pupils from appearing during a new request.
The selected class/division must still belong to the current lookup result; hierarchy/scope cache refreshes that remove either selection hide cached pupils and skip dependent reads without adding a year filter.

## Academic filter requests

Offering Class uses the shared `CustomSelect` with a count/all summary and Select All checklist; multi-class table chips summarize the same criterion without changing its URL-backed class IDs or server request.

Offering table criteria exclude compulsory Board/Medium context; removing optional criteria preserves those query parameters. Form builder checks reuse the existing System-field catalogue query only for linked fields, share the RTK Query cache, and keep unavailable checks distinct from a valid form. No backend validation or publish endpoint changes are introduced.

Class and Division form choices use Institute Setup records through `admission-forms-api.ts` and `admission-master-data-runtime-field.tsx`. The supported academic descriptors are `EducationBoards`, `EducationMediums`, `Standards`, `StandardsByMedium`, `StandardsByMediumStage`, and `DivisionsByStandard`. Requests include the owning academic year and parent ID; `parentField` changes clear dependent selections, including only the affected repeatable row. API failures use the standard error toast and disable the affected field. Academic cache tags refresh choices after Institute Setup changes. Known older template Class/Division codes resolve live choices without rewriting their frozen definitions; saved historical labels remain displayable as disabled values. Public Inquiry receives resolved academic choices from its token-authorized context and does not call the authenticated options API. Its additive `optionsSourceJson` preserves source/parent codes while `optionsJson` remains an offering-bounded array; `public-academic-field.tsx` uses these supplied values through shared searchable selects and scrolling, with parent validation and descendant resets. Missing metadata and legacy single-Class arrays retain the existing renderer.

`src/hooks/use-student-academic-scope.ts` reads the logged-in staff hierarchy through `userScopeApi`, merges it with Academic board data and prunes the selected year's descendants with `getScopedAcademicData`. Local `board`/`medium` query parameters select among authorized options; invalid selections and failed scope reads expose no hierarchy. Attendance, legacy management, certificates, ID cards and profile selectors consume this hook. The global Student header continues to show the year only. `src/layouts/components/global-academic-search/student-academic-years.ts` excludes unassigned year nodes returned for the scope editor, retaining explicit year-wide scope and authorized board ancestry. Student entry selects an authorized year when the current calendar year is outside scope; other module selectors keep their existing behavior.

`getUserScopeHierarchy` has a typed contract and the shared `UserScope` cache tag. Successful HR bulk scope assignment invalidates dependent API tags, including cached Student reads. Staff hierarchy queries refresh on mount, focus and reconnect; cached hierarchy from a different user is not rendered. Session loading resets API caches when identity or tenant changes. Backend scope checks remain authoritative for every request.

`src/utils/student-academic-filter-query.ts` preserves scalar `standardId`/`divisionId` requests for a single selection and serializes multiple selections as repeated `standardIds`/`divisionIds` query keys. Admissions queues, Offering lists and Student Enrollment apply collections server-side before counting and paging. Board and Medium stay scalar; requests wait for their selection and an academic year. Assessments filters its authorized scopes by the same selected Board, Medium and classes before requesting a roster.

## Admission Cycle client

Admission Periods uses the dedicated `/cycles/periods` listing and keeps separate Start date, End date, Offerings and Applications columns. Numbering preview uses the current academic year from the application header.
All data-column header filters use the existing shared table; Actions remains unfilterable.
`admission-cycle-column-filters.ts` serializes text/date/count criteria into the cycle list's
`columnFilters` parameter and restores readable chips. The Status header shares the
existing scalar state with the Lifecycle selector. `use-admission-cycle-filters.ts` persists column
criteria in the URL's `filters` parameter; changes reset paging, while paging preserves criteria.
The page-level Clear filters removes search, domain selectors and column criteria together;
clearing the table's search/criteria clears its active criteria. The server applies
criteria across the authorized result set before counting and paging; no loaded-page filtering
or common-component change is introduced. See the [backend contract](../../../Shikshamitra-BE/docs/modules/student/api.md#admission-cycle-endpoints).

Offering Edit opens its drawer before the existing lazy detail GET finishes. Detail loading/error/Retry belongs to that drawer, not to list loading; retry requests the same Offering ID. A request token discards late responses after close or a newer selection. Editing uses the latest returned detail and concurrency stamp. The endpoint, write payload and action permissions are retained; setup editing additionally follows the backend lifecycle lock. Academic-option failures expose Retry through the existing query refetches.

The two-step edit UI reuses the same readiness and update operations. Continue validates academic identity and configuration together before Preview. Offering code, Campus and admission-window inputs are no longer rendered in Edit. The stored code is still validated and submitted unchanged, but is also omitted from Edit Preview; existing Campus assignments are preserved. The edit-only two-column configuration layout changes no field handlers or API requests. Create, edit and bulk surfaces omit the Admission window dropdown and custom-date inputs. Preview and write payloads always send `useCycleDates: true`, `openDate: null` and `closeDate: null`, so the backend resolves the selected cycle's current dates instead of a copied snapshot. Editing and saving a legacy custom-date Offering changes it to cycle-date inheritance; no bulk migration, code regeneration, campus clearing or extra lookup endpoint is introduced. Generic backend create/update date-override compatibility remains available for other consumers.

Offering writes retain the existing RTK Query client. The backend resolves the Application form from the selected workflow; new UI writes omit a separate Application form choice. Admission type determines the new offering's entry route: General sends Inquiry-first, special types send Direct registration. There is no separate Starts with control. Direct writes omit Inquiry form/intake references and assignment profile references. Bulk input no longer needs a shared school-level ID: each selected class supplies its own academic path at the backend. Edit retains saved track/entry metadata unless the type is changed; used routing cannot be changed.

Offering detail additionally supplies `inquiryCount`, historical `hasConfigurationUsage` and authoritative `canEditConfiguration`. The edit drawer's access model consumes these with active status/application count and fails closed when an older server omits metadata. Workflow/form values remain in the existing update payload while controls are locked; the backend independently enforces unchanged references. Locked selectors do not fetch selectable definitions. The existing Deactivate confirmation reloads the latest detail/concurrency stamp. No new endpoint, polling, dependency or permission is added.

Offering list, detail and availability reads provide the existing Admission Cycle tag as well as the Offering tag. Cycle mutations therefore refresh subscribed dates and availability through the standard RTK Query invalidation mechanism; no polling, extra endpoint or Offering write is added. Configured-class identity reads retain their existing independent cache tags. Admission room-capacity endpoints/hooks and classCapacity DTO fields are retired; Offering, Inquiry and Direct Registration no longer request capacity data.

The Applications special-registration drawer uses the existing paginated cycle and offering reads, scoped to the current academic year and explicitly selected cycle/type. General and inquiry-only offerings are excluded; historical Management/Staff Inquiry-or-direct offerings remain eligible. The drawer requires a valid lowercase parent email and mobile, then automatically checks the existing family-match endpoint for the selected offering. A changed contact or offering clears the previous family choice. Submission requires a completed check for the current contact, with Retry available on lookup failure. Staff still confirm the saved parent or record a reason for keeping the family separate. When a parent is confirmed by a matching saved mobile and their saved email is blank, the entered email is retained for this application. If the email matches another family, staff must provide the selected parent's email before using that fallback. The drawer captures only the selected Father/Mother as the main contact. The existing backend contract continues to support other clients and saved contact data.

The offering lookup sends `forSpecialRegistration=true` so eligible entry modes are filtered before server counts and paging. RTE retains its Direct-only request; Management/Staff include retained Both routing. Refresh choices remounts the cycle/offering selectors and requests fresh data while preserving entered applicant/guardian details and selection. The drawer reuses `FormSectionCard` and `Scrollbar`, with a fixed header/footer, cycle prerequisite guidance, contextual empty results and recoverable lookup errors.
Deploy the backend query contract before the frontend lookup change; an older host cannot provide the eligibility-before-paging guarantee.
Validation focuses the first invalid field; failed registration/family requests use Student toast feedback without discarding the draft.

## Public Inquiry photo capture

Public Inquiry photo fields offer a live camera preview, the device camera picker, and gallery selection. The live preview requires a secure browser context. It prefers a rear-facing camera and retries with any camera when the browser reports a camera selection or startup failure. Permission denial, camera availability, and page restrictions produce actionable feedback. Photos from all three sources go through the existing JPG/PNG validation and framing before updating the form.

## Confirmed parent and sibling clients

Public Inquiry uses `public-inquiry-schema.ts` to omit school-sibling controls before rendering, validation, draft retention and submission. Single-parent child and unrelated configured questions remain. Omitted-field conditions retain the existing rule evaluator's empty/false semantics. The public transport keeps an optional request ID stable for an unchanged retry; unavailable browser UUID support falls back to the backend's legacy retry handling. No authenticated StudentSiblings options request is mounted by this public form.

Public and verified-parent submissions consume the accepted response's `inquiryNumber` through `public-inquiry-submission.ts`. A successful legacy empty response still displays the receipt. The reference is held in component state. **Submit Another Inquiry** clears the complete form, selects no offering, and fetches the public link context again; browser refresh also starts a new form. The duplicate-student error preserves the current answers and directs parents to contact the school without requesting protected inquiry details.

The existing Application Form response adds optional `autoFilledFieldCodes` and `familyPrefill` metadata. `use-application-detail.ts` renders the backend's configured values directly and includes writable projected answers in the normal Save/Save & Next PATCH. Optional request `autoFilledFieldCodes` identifies only untouched projections; edited or cleared answers remain ordinary authored values. Same-record refresh preserves unsaved edits and saved clears, and application switches discard another record's retained query data. Missing metadata retains changed-only saves. The runtime shows a compact Sibling confirmed label without a copy button, review dialog or extra family read.

Registration relationship projections use the same value/hint contract without adding a family-source label or another request. Existing answers and frozen definitions remain server-owned. Step navigation and final correction checks publish `Checking form…` through `FormBusyRegion` before validation, lock the owning workspace and prevent repeated actions. The runtime reuses a cached Yup schema for edited-field validation with sibling values; Next and Submit retain their section/full-form checks. No frontend role inference or default answer is injected.

`admission-parent-family-types.ts` shares Father/Mother contact and selected-parent request types between Inquiry and Direct Registration.
`inquiry-management/inquiry-family-confirmation.tsx` adds staff confirmation for an already-saved pending inquiry. It uses the existing duplicate-check mutation only on explicit open/reload, then posts the selected family, source applicant, explicit Father/Mother relationship and target stamp through `confirmAdmissionInquiryFamily`. Success consumes the returned inquiry and optional `siblingFamilyConfirmed` flag. Target detail/timeline and list tags refresh; source detail is not refetched. Read or mutation failures preserve the selection and invalidate nothing. Dirty/busy, stale target and no-permission states cannot submit; the contextual dialog does not submit the underlying Inquiry form.
Inquiry duplicate checks add `parentContacts`; Direct Registration family checks add `guardianEmail` alongside the retained mobile field.
Match responses expose saved parent candidates identified by `sourceApplicantId` and nullable relationship, plus email/mobile match flags.
Staff Inquiry create/edit send `existingFamilyId`, `existingParentApplicantId` (a source-child witness) and `familyLinkOnly: true` after Confirm siblings. Create retains its own entered `parentRelationship`; family confirmation omits that field. Successful family linking invalidates cached details for that family so an already-open source inquiry receives the linked status; unrelated families are not refetched. Family-only linking does not autofill saved-parent contacts or establish account proof. Other legacy callers retain their explicit saved-parent contract.
Matching keys include the current academic/admission identity and contact inputs so late responses cannot confirm an edited family.

The Inquiries table uses the list response's `hasPossibleSiblingMatch` and `hasLinkedSiblings` flags. The student name cell opens the shared family review and reads `GET /student/enrollment/admissions/inquiries/{id}/sibling-matches` only on open or retry. The response contains the fresh inquiry and scoped parent/child matches. **Add as sibling** sends the existing family-only confirmation and invalidates the list and destination family detail caches so both rows refresh.

The existing credentials workspace adds `parentSibling`; `student-parent-sibling-state.ts` derives activation readiness from that same case-bound query without another lookup.
Quick Setup and the legacy activation callback pass optional `siblingParentSelection` with the relationship, expected email and expected user ID.
The server's selected relationship is restored and cannot be replaced by a draft choice after reviewed activation intent is saved.
`retryStudentOnboardingParentSetup` posts the existing case stamp to `/student/onboarding/{id}/credentials/retry-parent-setup`, updates the workspace cache and invalidates the existing case tags.
`linkStudentOnboardingParent` posts the current workspace stamp and reviewed parent identity to `/student/onboarding/{id}/credentials/link-parent` for an already-enrolled child, then refreshes the same workspace/case caches without invoking activation, academic or fee commands.
The backend remains authoritative for matching, permissions, identity reuse, concurrency and original-setup recovery; see [Student API](../../../Shikshamitra-BE/docs/modules/student/api.md) and [product rules](../../../Shikshamitra-BE/docs/modules/student/product.md).

`src/redux/student/admissions/admission-cycles-api.ts` owns the Admission Cycle RTK Query contract.
It provides server-paged list/detail reads, impact/history reads, Draft create/edit, readiness validation, publish, close, reopen, archive, unused-Draft delete, clone, window revision, and schedule commands.
Every mutation invalidates `studentAdmissionsCrmType.admissionCycle`; impact/history reads are loaded only when their dialogs open.
The backend owns lifecycle, dependency, permission, institution-timezone, and concurrency enforcement.

## Client map

### Attendance dashboard division drill-down

`attendance/dashboard/index.tsx` requests division students through `getStudentsByDivision` in 25-row server pages using the returned total count. Page changes clear the selected history and use the current query result. Failed roster reads show retry feedback; an empty result is shown only after a successful read.

### Student Records school exit

`school-exit-drawer.tsx` reuses `StudentAssignmentDrawer`, shared sections/help, Formik validation, blocking save state and the existing transition API. `getSchoolExitSummary` reads `/students/records/transitions/school-exit-summary` with student, academic year, outcome and effective-date context. Amounts remain owner-calculated and permission-gated. The drawer previews and submits via the existing transitions endpoints; decisions refresh the transition before exposing current-stage approval. `outstandingReason` is sent separately for approved pending fees/books. Successful commands invalidate existing Records/Finance tags through the owning API; no alternate base client or financial writes are introduced.

### Student Birthday roster

The Birthday screen uses the shared RTK Query client for the Records Birthday options and roster. Options use the global academic year and the dependent academic filter pattern. Rows wait for valid options and use the data for the current query. Birthday occurrences and date preset bounds are supplied by the server as calendar dates.

### Student Records list and profile

| Client                                                    | Frontend responsibility                                                                                                                                                                                                                                                                            |
| --------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/redux/student/records/student-records-api.ts`        | Directory rows and academic options share the global year; scalar academic filters, population, search, sort, offset and page size reach the server                                                                                                                                                |
| `src/redux/student/index.ts`                              | `getStudentById` reads the protected profile with Student ID and optional selected academic year; `student-profile-types.ts` validates its canonical identity                                                                                                                                      |
| `src/redux/student/records/student-record-details-api.ts` | Reads `/students/records/{studentId}/details` with selected-year context; structured-section availability, masks, frozen Registration sources and typed original/current values drive the profile. History and custom request review omit the year filter to resolve all readable retained sources |
| `src/redux/student/records/student-record-changes-api.ts` | Existing snapshots, change requests, decisions and application contracts support the additive `custom-details` section; `RecordChange` supplies reason, actors and protected before/proposed payloads                                                                                              |

The Directory skips both row and option queries while the global year is missing and never uses the legacy division-only list query for this workspace.
Rows additionally wait for valid Board/Medium options. Single class/division selections use the compatible scalar query fields; multiple choices use existing repeated `standardIds`/`divisionIds` parameters. Invalid saved IDs fail closed.
`use-student-directory-export.ts` reuses the same directory endpoint and canonical input for all matching 100-row pages, then the common Excel/PDF formatter. It excludes selection/actions, handles cancellation, and rejects incomplete or changed-count/duplicate results; the API has no snapshot token for same-count concurrent edits.
`student-directory-documents.tsx` validates the selected cohort/year and opens the shared `components/certificate-generation-drawer.tsx` for certificates, or the retained I-card builder through `initialStudents` and `academicYearId`. The I-card request also carries the captured `academicScope` and `lockAcademicScope`; the builder copies these into its initial context so bulk printing has a populated read-only Board/Medium/Class/Division. Row printing remains editable. Source-year and exact document permissions remain authoritative. `StudentAssignmentDrawer` provides the certificate form's scroll/footer shell and the I-card builder's bounded workspace layout.

`student-certificate-workspace.tsx` owns explicit student/year URL context for history. `certificate-student-roster.tsx` reuses the Student List options, dependent Board/Medium/Class/Division controls and paginated directory reads with `includeActiveStudentList: true`. Its URL retains academic scope, table search, pagination, sorting and supported column filters. Matching `currentData` supplies roster rows. Generate and History use the row's identity and exact certificate permissions. `components/certificate-history-table.tsx` loads saved metadata across all types and reads the selected snapshot for View. The shared document tag refreshes history after issuance and actions.

`use-certificate-generation.ts` owns debounced preview, per-student preflight, stable request keys, issuance recovery and PDF download retry. With the branding switch off, preview, preflight and issue send `omitSchoolBranding: true`. That preview bypasses the bounded image cache. For branded previews, changed asset IDs refresh `includeBranding` image bytes before displaying the new preview. Preflight and issuance use metadata only. `getRecordCertificate` requests branding for saved View. `certificate-document-preview.tsx` renders the white document using the returned snapshot and branding.

`student-certificate-design-api.ts` owns the Certificate Settings catalogue, starter designs, draft preview, version history and publishing commands. Issuing staff load usable template options after choosing a type. The current standard design uses the legacy request. A named template supplies `templateRevisionId` to preview, preflight and issue. Selected and saved custom designs display the server PDF through the shared PDF viewer. Custom preflight verifies preview freshness and supplies an `expectedPreviewFingerprint` to issuance. An unconfirmed write is recovered with its original request key and fingerprint before rechecking students whose requests have yet to be submitted.
Profile details mount only for Overview, Details and History; documents and related services keep their own reads.
History queries run only for Overview/History with exact Changes View access.
Reads use matching `currentData` and suppress failed results, keeping first-load and refetch states local to their owning table or panel.

`student-division-change-dialog.tsx` loads the contextual division options from `student-record-changes-api.ts` when the dialog opens. The options must match the selected academic year. The client sends the selected division, reason, snapshot and a stable key for an unchanged retry. Pending submissions refresh change history. Applied changes also refresh Student Profile, placement snapshots, directory, roll-number data and the Onboarding case list and details.

The profile consumes the returned frozen Registration definition rather than fetching the latest school form.
`StudentRecordDetails` keeps immutable original answers separate from current values and returns field codes, source IDs, differences and allowed editing capability.
Inquiry answers are not fetched into this profile.
Custom fields are not projected into Student List columns, search or exports.
Structured/custom masks and edit capability remain backend policy decisions; the frontend shows a restricted state and does not infer privacy from a field's label.

Details uses the additive safe `formSources` projection, preserving the existing custom-request sources for other consumers. `student-registration-form-panel.tsx` reads `/students/records/{studentId}/details/form-snapshot` only when editing starts and PUTs typed source values, `clientKey`, reason and `expectedSnapshot` to `/details/form`. A successful immediate save refreshes profile and history without leaving Details. Generic Changes workflows remain separate. The original form version and source schema stay frozen during editing; protected or policy-masked fields remain read-only. The profile's Back button shares the editor's navigation guard, and the editing academic context remains frozen if the global year changes.

Documents combines ordinary requirements and retained admission evidence in one `CustomizableTable`. Profile-specific adapters in `student-profile-information-api.ts` use the existing `/app/student-document` JSON contracts for required status, content and uploads; Base64 conversion uses shared file utilities. Downloads return only completion metadata to Redux, while private previews are evicted when closed. Existing Student List Add and registration-stage eligibility govern ordinary uploads; active/former records cannot upload through that owner. Retained evidence uses its separate Records-scoped download and existing read-only version/review details.
The legacy upload client in `src/redux/student/registration/registration-api.ts` now uses the same canonical required-status and upload contracts instead of the missing Registration document routes.
Its existing callers still supply `FormData`; the adapter reuses `studentDocumentUploadPayload` to send the selected file's name, MIME type, size and Base64 bytes as processed-file JSON.
Required-status reads and upload responses retain raw and `data`-wrapped response compatibility, and server validation or permission errors remain failures.
Successful uploads invalidate only that Student's `Student-Document` collection, shared with the profile, plus the existing `Student` tag for roster summaries; failed uploads and unreadable files do not invalidate caches.
The document owner still permits ordinary uploads only during registration; enrolled, inactive and former students returned by the division lookup do not gain upload capability from this adapter.
Onboarding, Directory, Student Profile, House Management and Attendance use the shared photo avatar with the existing authenticated `GET /students/records/{studentId}/photo`. Student List View and server record scope and masking govern the image. Visible rows fetch on demand; missing or unavailable images fall back to initials. The query cache releases the private image when its last subscriber closes.

Profile uses the protected `hasPhoto` flag for its avatar request and Upload/Replace action. Profile and the retained Upload Student Photo screen use the same Records photo dialog, which requests image bytes only when the `photo` section snapshot includes a `photoUrl`. The dialog stages the framed PNG as multipart `file`, then submits the existing Records change with the draft ID, reason, snapshot and retry key. Profile, photo and History cache tags refresh affected readers. Admissions continues to pass its framed PNG as the configured form answer.

Records resolves dynamic choices through `/students/records/{studentId}/details/options`, bound to the recorded submission and field code. It does not require Admissions Form View access. Master choices follow the source-year hierarchy; sibling search retains the shared paginated selector. Read-only review requests selected labels only, splitting large before/after sets into batches of at most 20 IDs. Missing or restricted choices show safe labels rather than GUIDs. The source definition, snapshot and untouched typed values stay frozen for an open correction draft; transient refresh failures preserve that draft while access denial blocks submission.
Successful direct form saves and existing create/approve/apply operations invalidate the affected profile/details, snapshot, Directory and change-history tags according to their endpoint contracts. History is a paged audit timeline with an in-profile before/after drawer; it does not render an enrollment table or redirect to Changes.
Deployment, data freezing, approval policy, concurrency, tenant scope and custom-value persistence are owned by the [backend Student contracts](../../../Shikshamitra-BE/docs/modules/student/api.md) and [Records product rules](../../../Shikshamitra-BE/docs/modules/student/product.md#permanent-student-records-behavior).

### Admissions clients

`admission-inquiry-field-bindings.ts` resolves configured identity ownership and minimum Inquiry publication issues for the existing builder, staff runtime and public form. It adds no lookup request. Question labels remain presentation; stable bindings and safe historical codes identify Student and primary-contact values. The Inquiry palette includes optional `Inquiry.ParentRelationship`, `Inquiry.Source`, `Inquiry.SourceDetail` and `Inquiry.PreferredLanguageCode` questions. `duplicate-check` matches optionally include `existingInquiryAdmissionCycleId`; the review UI uses it with the entered name/DOB to prioritize a possible current-cycle duplicate without inferring a sibling relationship. Missing cycle metadata retains legacy family review. Public question metadata includes its binding information; the backend remains authoritative for identity and public-link attribution.

New Inquiry keeps the academic-year `capture-catalogue` subscription for period/academic choices. `use-admission-inquiry-class-offerings.ts` force-refreshes that same Inquiry-authorized endpoint for each complete period/board/medium/class selection and Retry. Class scope and a per-check identity isolate the RTK cache, including rapid A → B → A transitions; only `academicYearId` is sent to the existing server endpoint. No Offering-settings permission or additional endpoint is added. The hook filters the fresh catalogue, ignores previous-selection completions, follows later tag refreshes, and separates failed checks from successful empty results. The selected offering's existing `capture-context` remains authoritative for form, policy and save availability.

Unavailable Offering rows also accept the additive `unavailableReason` display field. The existing Offering helper shows the server's archived-form name and recovery text, retaining inactive/direct-only precedence and legacy status fallbacks when the field is absent. The shared Problem Details mapping explains `Admissions.Offering.Inactive` in handoff errors, including older generic server payloads. These messages add no requests, settings permissions or eligibility decisions; capture remains disabled and rejected handoffs retain their Inquiry without navigating.

| Client                          | Responsibilities                                                                                                                                                                                                                             | Main screens                                                |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| `admission-cycles-api.ts`       | Admission cycle list and lifecycle commands                                                                                                                                                                                                  | Cycles and cycle selectors                                  |
| `admission-offerings-api.ts`    | Offering list, detail, CRUD, explicit state commands, clone, readiness, availability, and bulk preview or commit                                                                                                                             | Offerings, inquiry selection, Applicant 360                 |
| `admission-workflows-api.ts`    | Workflow CRUD, server-searchable published-option paging, graph save, metadata, saved validation, non-mutating draft validation preview, lifecycle, versions, and usage                                                                                                                   | Workflow list, builder, and Offering setup                  |
| `admission-forms-api.ts`        | Form definitions, server-searchable published-option paging, detail reads for school-form reuse, sections, fields, lifecycle, validation, and preview                                                                                        | Form builder, template library, preview, and Offering setup |
| `admission-inquiries-api.ts`    | Server-paged/sorted owner and operational queues, URL-backed filters, detail update with concurrency, timeline, filtered CSV export, duplicate resolution, scoped single/bulk assignment, and inquiry-linked Communication campaign creation | Inquiry CRM, management drawer, and inquiry dialog          |
| `admission-applicants-api.ts`   | Applicant 360 identity/family context, application and stage progress with stage timestamps, bounded recent activity, and notes                                                                                                              | Applicant 360                                               |
| `admission-applications-api.ts` | Start application, list, frozen workflow, form values, draft save, submit, stage advance, and transition history                                                                                                                             | Application list and detail                                 |

Successful staff draft saves reuse the returned form and refresh the affected application details, history, stage readiness and lists.
Other cached drafts are invalidated so sibling prefills pick up newly saved parent answers.
Continue Admission uses the loaded application stamp when both records agree on the current stage, with a fresh read when the records are out of sync.
The server still checks the expected stage and concurrency stamp on the transition.

### Admission form list

`admission-forms.tsx` keeps Inquiry/Registration in one list with a Form type column and a separate filter row above `CustomizableTable`: All types, Inquiry or Registration.
`form-list/form-list-query.ts` maps its shared `purpose` criterion to the existing scalar list parameter; All types omits that parameter.
`form-list/form-column-filters.ts` serializes Form name, Version and Sections criteria into `columnFilters`; Status retains its scalar parameter.
The server filters before count/paging, and search/filter changes reset the page without clearing unrelated criteria.
Legacy `view` parameters do not restrict the form type; preview return restores search, type and other criteria, page and page size.
The list uses `currentData` to avoid rows from another query scope, retains safe rows while
refreshing or after a refresh failure, and prevents a failed first request from showing a
successful empty state. Existing utilities, row actions, permissions and form-builder commands
remain in their current components. See the [backend form contract](../../../Shikshamitra-BE/docs/modules/student/api.md#application-form-runtime).

`src/redux/student/admissions/admission-forms-api.ts` carries nullable `coreFieldPolicyVersion` on form reads and writes.
The builder resolves system-field locks from `coreFieldPolicyVersion` and canonical bindings in `form-dialog/inquiry-default-fields.ts`.

`admission-publication-api.ts` reads a fresh form or workflow publication impact when staff open Review Changes. Only the reviewed draft stamp and impact token are submitted on Save and apply. Successful commands invalidate the relevant version family and offerings. Form changes also refresh mounted Student Details snapshots.
Blank/template creation, school-form reuse and new-purpose/inheritance transitions preserve unrelated questions; historical definitions are not upgraded on read.
The Offering list/detail projection carries the selected Registration form's policy version so direct entry can require the new parent email without another Forms read or permission.

`src/screens/student/admissions/form-dialog/academic-class-selector.ts` adds or reuses the linked `EducationBoards` → `EducationMediums` → `StandardsByMedium` controls through the existing options client and `parentField` dependencies.
Option metadata includes Board and Medium IDs/labels for restoring and filtering saved Class IDs; display labels are not option identity.
Existing `Standards` questions retain their compatible runtime path, while effective Inquiry controls remain source-owned in Registration.
The saved-form preview reads the exact approved source through `GET forms/{id}/inheritance-preview?inquiryFormDefinitionId=...` with Forms View; it does not call the draft composition mutation.
Source-name discovery follows the existing Forms View capability (the backend View Usage alias), pages through scoped metadata, and never expands the saved approval set.
`src/screens/student/admissions/inquiry-context-presentation.ts` merges source context into its original sections for display only; frozen context answers stay outside editable Registration values and validation.
See the [backend form contract](../../../Shikshamitra-BE/docs/modules/student/api.md#application-form-runtime) for enforcement and historical-data boundaries.

### Admissions list consistency

The remaining Admissions list screens use the same compact header, flex-height table workspace,
desktop sticky status/actions and standard Student request-error feedback as Admission Periods and Forms.
Safe current-query rows remain visible during refresh failures; failed first reads do not become
successful empty results. Existing permissions, row actions and workflow commands remain unchanged.

On narrow screens, status cells scroll with the data while row actions remain pinned. Assessments
and Offerings use natural mobile scrolling when context controls and criteria would otherwise hide
the table rows or pagination.

`admission-queue-column-filters.ts`, `admission-offering-column-filters.ts`,
`workflow-list/workflow-column-filters.ts` and `assessments/assessment-column-filters.ts` own
their screen's criteria. Supported header filters reach the server before result count/paging.
Inquiry Class filters the class name across the authorized population rather than offering options
from one loaded page. Pipeline Status, Offering academic/status selectors and Stage Status/Version
use the same state as their corresponding header controls. Application/Stage timestamp criteria
carry the selected local day's start/end timezone offsets so filtering matches displayed dates.

Combined identity/contact/progress/follow-up/Workflow summaries stay read-only where their filter
meaning is ambiguous; global search and existing working sorts remain available. Assessment next
actions remain governed workflow controls. Public Inquiry Links receives the full list and retains
the shared client filter behavior. Its period/form labels retain the existing first-100 published
lookup options and fallback wording for unavailable historical options.

### Student Attendance settings

`src/redux/student/take-attendance/take-attendace-api.ts` normalizes roster responses by preferring canonical `grNumber` over legacy `grNo`. Existing register display and search consume the normalized value; numeric-only historical identifiers remain supported.

`src/redux/student/attendance-type/attendance-type-api.ts` loads paged leave types and owns create, update, and delete requests. The settings screen uses this client for its searchable table and form. The former policy draft/preview/publish and individual-schedule operations remain retired.

`src/redux/student/student-leave/student-leave-api.ts` sends the Leave Requests table's URL-backed `tableFilters` with search, status, sort, and paging. Date filters include local calendar-day UTC bounds; the server filters and counts the full scoped result before paging.

The add-request student picker uses `getStudentsByDivision` from `src/redux/student/index.ts` with the selected division, server search text and ten-row pages. It uses the server's filtered total to load subsequent pages and the shared picker error/retry state.

Leave Requests shows approved-date conflicts next to the date fields on submit and inside the approval dialog. Edit, both decision dialogs, and View in all status tabs use the saved file metadata to show the supporting document. Preview and download fetch the file on demand through the scoped endpoint. Replacement and removal take effect when staff submit the edit.

### Student Onboarding

`src/redux/student/onboarding/student-onboarding-api.ts` owns the durable post-admission worklist, detail, capacity, readiness, placement, identifiers, activation, accounts, documents and settings clients.
The client unwraps the shared `Result<T>` response and invalidates case/list/analytics or related operational tags after commands.
The list sends `enteredToday` and task filters to the server before pagination, including Fees and Credentials.
Placement, student/owner text operators, Roll comparisons/ranges and whitelisted table sorting are also server-side before counting and paging.
Setup Status uses the repeated `statuses` filter and the `SetupStatus` sort so grouped lifecycle labels remain consistent across pages. The cancelled worklist uses `status=5`.
Setup Status waits for the scoped Board and Medium options, then reads all classes and divisions by omitting `standardId` and `divisionId` unless staff selects a specific value. Unassigned cases are included in this broad worklist. The other tabs retain their class and division prerequisites.
`use-student-setup-assignment.ts` uses the existing lazy case/series reads without preferring cached values, then the independent placement/GR/Roll mutations.
`student-setup-assignment-model.ts` refreshes and finishes each case before the next, commits the exact server Roll preview, and surfaces per-row results without automatic failure retries.
Division task filters use `includeUnassignedDivisions` to combine one named division with its unassigned class rows. The Division, GR Number and Roll Number worklists use `unassignedDivisionOnly` when showing unplaced students. The inline Division editor uses the selected class's scoped division options, including empty divisions. The bulk destination drawer reads current capacity once, and the placement command enforces capacity on every save.
Assignment responses update the visible row immediately, including a Roll cleared by a placement change; new list data supersedes temporary responses without replacing unsaved drafts.
Activation also invalidates the Student Records directory tag so the newly activated student becomes discoverable without stale cached rows.

`src/redux/student/records/student-record-documents-api.ts` owns I-Card templates, history, and the existing Student List document calls. Student List printing uses the returned `templateSnapshot` for the design and sheet orientation and preserves the user's cards-per-page choice. Issue retains a stable idempotency key for retries. `student-records-api.ts` serializes multi-select Board, Medium, Class and Division IDs as repeated directory query parameters.

`student-icard-workspace.tsx` routes `view=issued` to the existing document-history owner with `fixedKind="ids"`. `use-issued-card-history.ts` reuses Directory options/scope and calls `getRecordIssuedIds` (`GET /students/records/ids/history`) with the current academic year, Board/Medium, optional Class/Division, search, whitelisted sorting and server paging. It waits for valid scoped options and existing View access, consumes only `currentData`, and resets descendants/paging on context changes. The table shows current student/GR/placement metadata and card number/date/status; it does not load frozen card/template JSON. `Export page` explicitly exports loaded rows. Legacy per-student history and certificate-history reads remain skipped in this view; Download/Reprint/Void reuse the existing ID endpoints and invalidation. No new permission is introduced.

Configurable Classic Identity templates add `schemaVersion`, `layoutJson`, `printSettingsJson` and `backSideEnabled` to the existing template type. `student-icard-design.ts` adapts these fields to the shared `src/components/identity-card-designer` models; per-element bindings remain limited to the Student field catalogue. The designer, configured-card preview and physical sheet preview live in `records/components/student-icard-*` and `student-configured-card-preview.tsx`. Structurally readable invalid drafts remain editable while validation blocks saving. Legacy templates retain their original renderer until the user enters the configurable designer. PDF failures retain the backend's actionable identity-card configuration detail. See the [backend Student I-Card contract](../../../Shikshamitra-BE/docs/modules/student/api.md#student-records-api-families) for validation and issued-snapshot behavior.

`student-record-documents-api.ts` lazily reads `/students/records/ids/photos/{studentId}` through the existing Records Result adapter.
The photo query uses `keepUnusedDataFor: 0`. Student List loads an accessible student's photo on demand for editing. Assignment loads the currently displayed student's photo when the template uses it.
`use-card-photo-edits.ts` holds record-keyed photo drafts in component memory, prunes deselected students, and clears drafts when the academic/filter context changes.
Export and issue requests carry optional `photoEdits` separately from the reusable template, preserving each read's `recordId` and `sourceHash`.
Template save requests do not receive personal photo drafts, and saving a template does not mark those drafts as saved.
The shared photo editor loads its Transformers.js worker and the pinned MODNet model only after an explicit Remove background action; processing uses local pixels and public model/runtime downloads.

`student-icard-templates.tsx` and `student-icard-template-editor.tsx` own the design-only settings workflow. Saves send the existing design concurrency stamp and omit `selection`, preserving legacy selections, including those outside the editor's scope. Student List bulk printing keeps its captured students and oldest-template compatibility path. See the [Student I-Card contract](../../../Shikshamitra-BE/docs/modules/student/api.md#student-records-api-families).

Card commands recheck the committed opener context after asynchronous saves and responses. A changed or closed context suppresses follow-up preview/export/issue work and stale preview updates. An accepted save still updates the local design and concurrency stamp; this client guard does not cancel or roll back a request already submitted to the server.

The main `/student/student-i-card` route mounts the I-Card Assignment roster, with issued-card history at `?view=issued`. `student-icard-assignment-api.ts` reads the selected class rule and pages the class roster on the server. The roster accepts a division, searches by student name, GR number or exact enrollment roll number, and filters by name, GR number, roll number and card status. Academic scope, search, column filters and paging use the URL. The table export pages through the same server criteria and adds the class template name. Photo requests reuse the permission-checked I-Card photo endpoint and start when the relevant avatar or preview is visible. A class or division change clears the selection. A refreshed class rule or template version keeps the selection and clears the previous preview and issue confirmation. Card commands use the current class rule and template stamps. Issue refreshes roster card status and history. When a card command returns a conflict, the roster reloads and requires a fresh selection.

`student-directory-query.ts` serializes column criteria as indexed model-binding keys (`columnFilters[0].column`, `.operator`, `.value` or `.min`/`.max`) for Student List and I-Card Assignment. Each screen owns its criteria in the URL and passes them through the same RTK Query request as scope, search and paging. Shared table filters and chips reflect that URL state. Changing or removing a criterion resets the page. The shared empty-state clear callback updates search and column criteria atomically.

The active Student List opts into `pendingDetailsCount` on its existing directory query. The **Details Pending** Status criterion sends `status` / `equals` / `detailsPending` through the same server column filter used by the list and export. Exports omit the per-row count. Published form updates and saved Registration details invalidate the directory cache.

`student-onboarding-types.ts` mirrors the backend numeric lifecycle enums and DTOs. Do not reuse the generic Student Records lookup as the onboarding source of truth: admission finalization returns `onboardingCaseId`, while the onboarding case owns preparation until activation creates the operational enrollment.

`persisted-onboarding-settings-provider.tsx` loads and saves versioned configuration through `/api/student/onboarding/settings/configurations`, preserving school/year scope and concurrency stamps. Load or schema failures block editing with Retry; they do not silently substitute defaults. Portal Access saves only the two account-requirement flags while retaining saved delivery preferences and archived profile metadata. The backend derives pending-case requirements from admission evidence and resolves published academic numbering rules independently of archived readiness profiles. Successful settings writes invalidate settings, case list/detail and analytics subscriptions.

Numbering rule Delete uses the matching eligibility fields returned with the current settings record. It submits the record's scope and concurrency stamp to `/api/student/onboarding/settings/gr-number-rules/{ruleId}` or `/api/student/onboarding/settings/roll-number-rules/{ruleId}`. A successful response replaces that scope's configuration and invalidates numbering lookups. A conflict refreshes settings before the action can be retried.

The provider keeps a route-specific shared breadcrumb/header visible during initial load, a year change, request failure or invalid saved configuration, while keeping editable child settings unmounted.
The GR and Roll controls use the selected Division's filter-options lock flags and refetch those options after a successful mutation. Unlock requires the server-derived `canUnlockIdentifiers` capability. Actions are disabled while the lock state is unavailable.
The backend computes this capability from Onboarding Add/Update (the Repair alias); the command separately checks the selected division scope. The frontend does not infer action access from role names.

The case client owns GET/POST portal-account links and credential-email status/request operations.
`src/screens/student/onboarding/student-setup/student-onboarding-model.ts` projects backend locks, fee confirmation, credentials pending and requirement-review flags, and splits the legacy combined identifier check into independent GR/Roll tasks.
It excludes the system-owned final-readiness aggregate from staff task counts and uses the explicit `admissionConfirmed` server flag for an Offering case's Admission confirmed check, while preserving legacy imported-case identity projection.
It merges the case response's effective `requiredServiceHandoffs` into that same checklist, so failed, pending or cancelled required services cannot leave staff counts at 100%. Acknowledged required services remain in the completed count; optional service work is excluded. Nullable `requiredCredentialDeliveryConfirmed` adds required activation-timed delivery to the checklist without treating optional email or completion-timed requests as blockers. Older servers retain the explicit enrolled-case student/parent account requirements as a fallback. Operational handoff applicability and completion remain backend-owned; this projection does not add a first-payment gate or change Finance.

| Client operation                                                                      | Screen wiring                                                                                                                            | Concurrency and cache behavior                                                                                    |
| ------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Available Offering GET at `/student/onboarding/settings/offerings?academicYearId=...` | Compatibility client only; no current settings editor uses it                                                                            | Retained read contract; automatic onboarding requires no Offering-to-rule selection                               |
| Separate case GR and Roll POSTs                                                       | Inline Student Enrollment assignment hook and retained `src/screens/student/onboarding/student-setup/student-onboarding-operation-dialog.tsx` | Each task sends only its identifier inputs and current case stamp; assignment invalidates worklist/detail         |
| Identifier-lock POST                                                                  | `src/screens/student/onboarding/student-setup/student-identifier-lock-controls.tsx`                                                      | Selected academic year, division and identifier type; refreshes case/list state                                   |
| Fee-structure GET, candidate GET and confirmation PUT                                 | `src/screens/student/onboarding/student-setup/student-onboarding-fees.tsx`                                                               | Confirmation sends the case stamp and optional head IDs. Success refreshes the case and the application's collection and joining-date reads before preview resumes. |
| Workflow-document GET, upload, original recording and review                          | `src/screens/student/onboarding/student-setup/student-onboarding-workflow-documents.tsx`                                                 | Reuses Admission checklist/actions and application evidence stamps; refreshes documents and readiness             |
| Offering-requirement review POST                                                      | Compatibility client only; no current case drawer action                                                                                 | Retained refresh contract; pending cases adopt automatic requirements on normal scoped reads and readiness checks |

The case's `hasDocumentRequirementsSnapshot` flag distinguishes a frozen empty Offering checklist from a legacy case without a snapshot.
An empty frozen checklist shows no required documents; only a legacy no-snapshot case falls back to the school-wide Student document panel when the workflow response is empty.
The current UI exposes no document-override or waiver action.
Endpoint contracts and domain enforcement remain owned by the [backend Student API](../../../Shikshamitra-BE/docs/modules/student/api.md).

## Endpoint ownership

Applicant 360 reads the application's own Offering through the existing `admission-offerings-api.ts` detail query only with the canonical Offerings View grant.
The header uses the application's Class name with the authorized Offering's Board/Medium names; it never infers them from the current list filters.
Without that grant the extra query is skipped and cached Offering labels are hidden; the application header and existing actions remain usable.

Assessment sessions and offering/stage choices use `src/redux/student/admissions/admission-assessment-sessions-api.ts`.
The reusable catalogue uses `src/redux/student/admissions/admission-assessment-slots-api.ts` and its own cache tag. Dated assignment preview and confirmation use `src/redux/student/admissions/admission-assessment-slot-assignments-api.ts`. Confirmation refreshes the assessment roster, application and applicant caches.
The single applicant workspace uses `src/redux/student/admissions/admission-assessment-roster-api.ts` with optional Offering/stage, academic context and session filters; search, sorting, counts and paging are server-owned.
The additive `displayStatus` and `displayAttendance` fields supply the merged row Status/Attendance; broad `status` remains the progress-tab group. `assessment-roster-status.ts` owns labels/colors and an evidence-based older-host fallback. Exact `status` column filters are separate from the `assessmentProgress` tab chip, and saved `result` URL filters migrate to Status. Criteria reach the roster before counts/paging; the same formatted cells drive the explicit current-page export. Assessment commands and Continue authorization remain unchanged.
`src/redux/student/admissions/admission-assessment-planning-api.ts` owns the shared-session reads and coordinated planning commands.

| Planning client operation                                                                       | Frontend use                                                                                                                                                     |
| ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET `/student/enrollment/admissions/assessments/sessions/workbench` and `/sessions/{id}`        | Paged session management, compact session choices and recovery of an off-page selected session                                                                   |
| GET `/student/enrollment/admissions/assessments/session-resources`                              | Admissions-scoped Institute room/building/floor/capacity and initial staff options for the task drawer                                                           |
| GET `/student/enrollment/admissions/assessments/interviewers?search=...`                        | Debounced remote staff search through `PaginatedSearchSelect`; selection is not limited to the initial staff page                                                |
| GET `/student/enrollment/admissions/assessments/sessions/{id}/slots`                            | Available individual-interview slot choices                                                                                                                      |
| POST `/student/enrollment/admissions/assessments/sessions/preview`                              | Session settings, optional existing-session identity/version and paged eligible applicants; response includes global proposals, warnings and preview fingerprint |
| POST `/student/enrollment/admissions/assessments/sessions/confirm`                              | Explicit selected bookings, fingerprint and stable idempotency key for coordinated session/reservation/booking confirmation                                      |
| PUT `/student/enrollment/admissions/assessments/sessions/{id}` and POST `/sessions/{id}/cancel` | Shared session editing and reasoned cancellation using the current session version                                                                               |

The screen retains the confirmation idempotency key for an unchanged serialized payload across retries; changing the input or selection creates a new key.
Preview proposals are independent of candidate-table pages and are bounded to 200 bookings per confirmation; remaining applicants can be booked later into the same session.
Interview proposals retain server-suggested applicant-compatible times; a newly selected applicant without a proposal sends no explicit slot, allowing server allocation at confirmation.
Session/workbench/resource reads provide the existing exam tag; coordinated writes invalidate exam, application and applicant reads.
Session resources also provide the Institute Setup Rooms and Buildings tags, so room/building mutations refresh subscribed drawer choices and invalidate unused choices before the drawer reopens, including Pipeline Add Slot.
Preview has no write invalidation, and endpoint responses are normalized through the shared assessment envelope adapter.
Bulk attendance/results reuse the existing assessment reads and mutations; bulk Continue reuses fresh application/workflow/assessment reads and the guarded workflow-advance mutation.
Pipeline's inline booking drawer reuses the existing session/slot reads and booking mutation. Create & Book uses the shared preview/confirmation endpoints with the current application number as a preview search, then matches both application and stage IDs and confirms exactly one student with fresh concurrency evidence. The original confirmation body and idempotency key are retained after uncertain failures; definitive business rejection requires a fresh preview. No new endpoint or migration belongs to this frontend change.
These bulk commands are sequential per applicant, retain failed rows for explicit retry and do not imply an atomic multi-applicant result/advance transaction.
The main workspace read subscriptions are paused while a bulk sheet is open and resume on close, avoiding full-roster refetches after each row mutation. A lost attendance/result response is reconciled only against unchanged sent values and notes on the same persisted attempt. Continue retains and replays the exact sent command and idempotency key so the backend can resolve a committed transition before current-stage checks.
The [backend Student API](../../../Shikshamitra-BE/docs/modules/student/api.md) owns room reservations, multi-Offering authorization, eligibility, slot conflicts and transaction rules.
Applicant bookings, attendance, results, cancellation, retakes, and waivers use `src/redux/student/admissions/admission-assessments-api.ts`.
The shared response types are in `src/redux/student/admissions/admission-assessment-types.ts`.
Assessment stage configuration uses `src/redux/student/admissions/admission-assessment-policy.ts`, preserving unrelated stage configuration and defaulting Assessment to managed result collection without independent review.
Document stage configuration uses `admission-document-policy.ts`, `admission-document-policy-validation.ts`, and `admission-condition-rule.ts`. The editor preserves unrelated settings and rejects unsupported policy versions. `admission-document-settings-api.ts` loads optional student document categories and class options using workflow-view access.
Document requirements retain selected class IDs in `standardIds`; omitted/null means All classes, while an empty selection is invalid.
Document settings collect uploads at the active verification stage. **Check original in Student Enrollment** adds a separate check to the onboarding case. Documents View and Add retain their existing permission identifiers for evidence access and actions.

Eligibility, Review, and Offer are retired Admission Stage types. New drafts cannot select them, publication rejects them, application workspaces do not mount their working panels, and their direct admission operations reject unsupported stages. Existing enum numbers and stored audit records remain intact. Inquiry qualification, Student Records reviews, division placement, and Finance ownership are separate contracts.

The application decision client owns Approve, Reject, Waitlist and Finalize. Actions require the active Admission decision stage and current server state; Waitlist remains pending. Offer mutations and the Application Reviews route are removed. Backend permissions, scope, evidence, concurrency and finalization rules remain authoritative.

Focused applicant identity and notes dialogs reuse `admission-applicants-api.ts`. Reads require exact Applicants View access and are lazy until their dialog opens; identity edits additionally require Applicants Add and remain locked for enrolled/finalized applications. Notes use the existing create/update mutations, with View-only access retaining a read-only history. Successful identity repair refreshes finalization readiness. Header counsellor assignment is retired. These presentation changes introduce no endpoint or permission identifier.
Note creation inserts the server-confirmed note into the matching Applicant 360 cache.
The Notes & Follow-Ups drawer shows the note during the existing background refresh and keeps the Add Note action disabled until the refresh finishes.

Historical Inquiry stage configuration uses `admission-inquiry-policy.ts`; Inquiry is no longer selectable in new Admission Stage workflows, while disabled or missing settings preserve the Basic inquiry process.
The retained legacy inquiry-settings client is not used for active counsellor setup.
`admission-inquiry-management-api.ts` reads the safe management summary and records structured contacts, follow-ups, qualification with closure codes, and reopen actions. The compact Inquiry Follow-up dialog uses one atomic `follow-up-notes` command with both management and inquiry concurrency stamps to save the note, business status, and replacement reminder; Not interested clears open reminders. Its history cards use the returned note snapshots. Edit uses the original configured form and form activity history independently.
Successful management commands invalidate the inquiry tag so the list and open drawer reload authoritative state.
Runtime counsellor search/assignment hooks are not called by active workspaces. Inquiry and application tables omit ownership columns; legacy ownership filters are ignored.
The same client sends `workQueue` for Overdue, Awaiting first contact, Awaiting qualification, and Open follow-ups. The backend filters these queues before paging and returns the row's cycle, offering, management readiness, deadlines, and next follow-up in the list response.
Inquiries uses the server-paged inquiry list with `isTransferred: false`.
Pipeline uses `src/redux/student/admissions/admission-pipeline-api.ts` for pre-decision application progress and full scoped filter options, with URL-owned search, filters, sort and pagination.
The compact worklist reads optional `stageProgress`, `overdueFollowUpCount` and `nextFollowUpPurpose` from that same paged response; it does not request each applicant's workflow. Older responses retain the stage name and generic follow-up guidance without invented progress/counts. Every progress segment exposes its stage name through the shared custom tooltip on hover or keyboard focus. Each row has one equal-width workspace link without an arrow or overflow menu; narrow screens label it Open to leave room for student identity, while desktop retains the stage-specific label.
`src/screens/student/admissions/pipeline/admission-pipeline-more-filters.tsx` receives those existing options and applies one operational filter patch; it adds no reads or endpoints.
Board, Medium and Class remain visible; Current step and Status use the existing `stage` and `status` keys. Legacy queue/counsellor values do not narrow the worklist. Bulk counsellor tools are not mounted.

Started special registrations also appear in Pipeline, with nullable `inquiryId` and **No inquiry follow-ups** for direct cases.
The compact identity cell shows the applicant name; Application and Inquiry references remain available as optional columns, and Continue remains available when the source Inquiry is absent.
Decision entry transfers ownership to Applications permanently, including later corrections; no Inquiry or follow-up access is invented for a direct case.
Applications uses `admission-applications-api.ts` with `decisionWorkspaceOnly=true`, academic scope, server search/sorting and `skipCount`/`maxResultCount`; the returned `totalCount` drives pagination.
Its identity column uses the real application number; no separate applicant number is invented.
The list reads `standardName`, `contactPhone`, `contactEmail`, `decisionEnteredAt` and `hasReachedDecision`; the shared generic list remains available to application-history consumers without decision-only filtering.
Both application and inquiry tags refresh the Pipeline projection after mutations; returning from detail refetches the worklist.
The full-page application workspace reuses these clients. Its route owns the application identity and safe return context; stage selection is local presentation state. Selected Form policy reads use the selected stage, while future Documents/Assessment/Fee preparation uses returned server capabilities. Historical evidence remains read-only. List queries are skipped during legacy-link recovery and the worklist refreshes when the user returns.
`admission-applications-api.ts` adds `endAdmissionApplicationJourney`: POST `/student/enrollment/admissions/applications/{id}/end-journey` with required reason and concurrency stamp. The UI combines existing Applications Add access with server `canEndJourney`. Successful closure refreshes applications/Pipeline, applicant/inquiry history, offering capacity, follow-ups and assessment session occupancy; failed closure preserves cache and entered reason. The [backend Student API](../../../Shikshamitra-BE/docs/modules/student/api.md) owns lifecycle/cleanup rules.
The identity editor lazily reuses applicant 360 reads/profile updates with exact Applicants View/Add access and finalized-record locks. Finalization repair returns to the same dialog and readiness preview. Header counsellor assignment keeps its existing mutation/concurrency contract. The vertical journey stepper selects a workspace; actual continuation still uses the current-stage runtime command.
Student table export controls use **Export**; the existing loaded-row export scope is unchanged.
Inquiry status remains projected to Pending, Interested, or Not interested without removing legacy status/history.
The Update client saves optional status/reason, academic context, and original raw form values with concurrency.
Application follow-ups use `src/redux/student/admissions/admission-application-follow-ups-api.ts` and the shared inquiry follow-up panel, with backend capabilities controlling writes.
The Inquiry list reuses `createAdmissionInquiryCommunication`.
The compose dialog permits WhatsApp, SMS, and Email, supplies language-aware acknowledgement/follow-up/application templates, requires a subject for Email, hides immediate delivery without `Communication.Campaigns.Send`, and is visible only when the user has both Inquiry Manage and `Communication.Campaigns.Add`.
Inquiry creation does not invoke the communication contract or create/send acknowledgement campaigns. The hidden sendAcknowledgement form state and Communication permission/mutation dependency are removed from capture. Explicit staff communication actions retain their existing contract; the backend remains authoritative for approval, providers, consent, delivery tracking, retries, and usage.

Managed Form stages use `admission-form-stage-api.ts` for the scoped stage summary and authorized correction requests. Correction sends the application concurrency stamp and invalidates stage-specific and application tags so blockers, attempts, form state and workflow controls refresh together. The legacy verification contracts remain compatible, but settings and application screens no longer expose separate section verification. Stage save normalization clears those retired flags; the backend also ignores them in effective legacy runtime policy. `admission-form-stage-policy.ts` preserves unrelated stage configuration. Form selection uses the published-form list without a verification-only form-detail request.

Payment uses the existing admission-fee-selection-api.ts and shared FeeSelectionPanel. Candidate reads enforce Offering class/year/Board/Medium scope; saved snapshots retain structure version and optional heads. The existing concurrency-guarded save mutation invalidates selection/application and Finance collection state; workflow advance remains separate. The paymentCompletion response reports operational canComplete/canDeferCollection/status/blocker capabilities only. The removed paymentRule/allowCollectionLater settings are not authored or consumed; draft normalization removes retired JSON while preserving extensions. Finance owns balances, preparation and payments. Explicit zero-payable preparation closes without a collection dialog only when Finance returns isSettled.

Eligibility, Review, and Offer are retired Admission Stage types. New drafts cannot select them, publication rejects them, application workspaces do not mount their working panels, and their direct admission operations reject unsupported stages. Existing enum numbers and stored audit records remain intact. Inquiry qualification, Student Records reviews, division placement, and Finance ownership are separate contracts.

Legacy managed Seat stages use `admission-seat-policy.ts`, `admission-seat-types.ts`, and `admission-seat-api.ts`. They remain supported for immutable published versions and applications already pinned to them, but Seat is not selectable in new workflow drafts. New capacity and waitlist setup requires a separate persisted Admission Offering contract and must not be represented by UI-only fields. Legacy commands continue to send pool and allocation concurrency stamps plus an idempotency key, and they invalidate the application tag so existing journeys remain operational.

The clients use the Student Enrollment Admissions endpoint family under `/student/enrollment/admissions`.
Request and response contracts are owned by `../../../Shikshamitra-BE/src/ShikshaMitra.Application.Contracts/Students/Enrollments/Admissions/**`.
Product rules and persistence are owned by `../../../Shikshamitra-BE/src/ShikshaMitra.Application/Students/StudentEnrollments/Admissions/**`.

## Cache behavior

Approval and finalization retain the existing decision/finalize endpoints. Approval opens checks while `useApplicationDetail.advance` refreshes the application/workflow and completes only the expected current decision stage with the latest stamp. The finalization-success callback uses the returned Onboarding case ID instead of searching by student name or application number. Loading and failed preparation cannot submit finalization, and authoritative workflow completion clears a stale local preparation error.

Document review reuses `useDocumentActionForm` and its pinned evidence/concurrency snapshot. Direct approval submits the existing accepted decision without a reason; rejection trims and validates its required reason through the existing action dialog. Table upload and nested review actions recheck current UI permission and busy state before submission, while failed commands retain the draft and invalidate the checklist as before. No endpoint, permission or backend policy is added.

The managed document checklist uses `admission-document-verification-api.ts` and `admission-document-types.ts`. Uploads send `FormData` through the global authenticated API, while acceptance and replacement decisions use typed mutations. Table actions retain the existing server capability, policy and canonical permission checks for review, original collection and waivers. All document commands invalidate the application tag, including rejected stale writes, so the current checklist and concurrency stamp refresh. The application-level stamp is captured when the action dialog opens.

`admission-document-download-api.ts` loads previews through the existing authenticated evidence download endpoint; preview requires document View and the selected upload's `canDownload` flag. Its receiver delivers bytes directly to `use-document-preview.ts`, leaving only a completion flag in RTK Query state. Object URLs are local to the preview, requests are cancelled on close, and URLs are revoked on retry/unmount. Only supported raster-image MIME types and PDF are embedded; other content uses a download fallback. A newer denied upload never falls back to an older downloadable copy. No backend endpoint or permission is added.

`admission-document-download-api.ts` downloads authorized attachments through the global API, keeps file bytes outside the Redux cache, and revokes temporary browser URLs after initiating the download. `student-admission-evidence-api.ts` reads retained evidence for the student Documents tab; its downloads use the student-scoped endpoint. No public storage URL is exposed by these clients.

The existing `getStudentById` query in `src/redux/student/index.ts` reads `/students/records/{studentId}/profile` through the global API. `student-profile-types.ts` unwraps the response and validates the canonical Student GUID. The profile data boundary mounts tabs only when the returned identity matches the requested student; failed reads show an alert and Retry. Document and admission-evidence queries therefore receive the resolved Student ID. The protected endpoint and direct-record scope rules are owned by the [backend student module](../../../Shikshamitra-BE/docs/modules/student/README.md).

Admissions mutations invalidate the relevant `studentAdmissionsCrmType` tag so lists and detail screens reload configuration or runtime state after a successful change.

`admission-workflows-api.ts` exposes `reopenAdmissionWorkflow`, posting the latest `concurrencyStamp` as a query parameter to `/student/enrollment/admissions/workflows/{id}/reopen` and normalizing the returned workflow.

The workflow builder posts the current unsaved graph to `/student/enrollment/admissions/workflows/{id}/validate-preview` after stage or route edits.
The preview is debounced, ignores stale responses, and does not save the draft or change lifecycle status; Publish continues to use saved workflow validation.
The owning confirmation refreshes workflow detail before the mutation and asks for a renewed confirmation when the stamp changed.
The mutation invalidates workflow and Offering cache tags, refreshing workflow detail, lists, sibling version histories, workflow selectors and linked Offering readiness. It does not activate an Offering. The [backend Student API contract](../../../Shikshamitra-BE/docs/modules/student/api.md) owns lifecycle eligibility and restored status.

The setup drawer shares one `/student/enrollment/admissions/intake-profiles/counsellors?counsellorOnly=true` read between pool and fallback choices; other lookup consumers retain the default unfiltered request.
`admission-intake-profiles-api.ts` reads `/student/enrollment/admissions/public-inquiry-links/options?admissionCycleId=...` for compatible setup/form pairs, including null-profile options for manual assignment. The link DTO accepts a nullable assignment profile; an empty optional setup sends null and leaves captured inquiries Unassigned. That query uses Offering, Form, and Cycle cache tags and refreshes when the creation drawer opens or its period changes. The drawer uses `currentData` to avoid submitting cached choices from a previous period. A setup lookup failure does not prevent a compatible manual link from being created.

Public Inquiry Links shows **Copy Link** in the row and details for active, unexpired links when the user has Offerings View and Add. The client retrieves a token on demand, builds the public URL using the current web origin, and clears its copy response after use. The list and details use metadata only. For older links without a recoverable token, **Regenerate Link** asks for confirmation before replacing the old address.
Rename Link submits the trimmed name and current concurrency stamp through the intake API. The returned link refreshes the table without issuing a new token. The create and rename forms show the duplicate-name response inline and retain the draft.
Creation immediately displays the new row, resets table search, filters, sorting and pagination, and merges the refreshed list without duplicating the record or passing its token into table data.
Copy reports clipboard success or a retryable failure through the shared toast; leaving or reloading the page removes copy access, and revocation clears the retained token.
No raw token is written to browser storage or recovered from the list endpoint.

Bulk preview is read-like and does not invalidate the offering cache; successful bulk commit does.

Bulk offering feedback maps the server's named validation codes to their existing controls. Registration-form checks belong to Published workflow because the workflow owns that form; duplicate/hierarchy checks belong to Class. Shared messages are deduplicated, class-specific checks retain readable class names, and unknown codes remain visible in Preview. This presentation does not replace `canCommit`/`canSaveInactive` or turn activation-only checks into creation blockers. The manual-assignment menu uses a display-only value so its label stays visible; the payload still sends both intake profile IDs as null. Missing optional workflow selection is also serialized as null, not an empty GUID. No new endpoint or permission change is introduced.

Bulk create uses `useLazyGetAdmissionCyclesQuery` for its required Admission cycle selector. The existing list endpoint receives the current `academicYearId`, `status: 1` (Published), `windowStatus: 1` (Open), search and 25-item pagination. The selected cycle is frontend form context only; preview and commit send its ID as `admissionCycleId` through the existing bulk endpoint. Missing, closed, unpublished or wrong-year selections are rejected locally before either command. The Offering list's cycle-filter fallback remains separate and unchanged.
Application form-value saves invalidate the application tag so the concurrency stamp and saved values remain current.
Inquiry creation invalidates inquiry and applicant tags because it creates the CRM record and its linked applicant context together.

## Client rule

Use the existing Admissions RTK Query client for a new screen or mutation instead of adding a direct fetch helper.

## Onboarding credentials and requirement evidence

Credential-email request mutations invalidate case detail and handoff tags.
The Credentials pending state uses the backend `credentialsPending` flag, including missing required account links and enabled email recipients whose delivery request is not Sent.
No credential/password is returned to the staff interface.

Pending cases inherit admission requirements and the school's saved account choices automatically, without named readiness rules or Offering-rule links.
Activated and terminal cases retain their pinned requirements and existing automatic/manual provisioning and release timing.

## Student dashboard client

| Source                                                                              | Responsibility                                                                        |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `src/redux/student/dashboard/student-module-dashboard-api.ts`                       | Context, section, scope options and class-strength GETs; raw or `{data}` response adaptation |
| `src/redux/student/dashboard/student-module-dashboard-types.ts`                     | Modes, links, metrics, stage counts, class-strength pages and query inputs |
| `src/screens/student/dashboard/hooks/use-student-dashboard.ts`                      | Session/grant initialization, permission guard, year and refresh                      |
| `src/screens/student/dashboard/hooks/use-student-dashboard-sections.ts`             | One subscription per permitted section, shared by metrics, priorities and graphs      |
| `src/screens/student/dashboard/dashboard-insights.ts` and `dashboard-graph-data.ts` | Permission-filtered presentation of existing scoped totals; no independent data fetch |

Context reads `/api/students/dashboard/context` and sections read `/api/students/dashboard/sections/{section}?academicYearId={guid}`, with section `records`, `admissions` or `attendance`.
Direct entry keeps the academic picker and Student setup checks active while deferring school branding and the navigation list for the first render.
Admin and Principal request the filter hierarchy and permitted summaries together after context resolves.
Selected filters must match the current hierarchy before summaries run.
When eligible, the Tasks subscription starts before section and activity subscriptions so the queue can start while those summaries load.
An unfiltered view stays usable if the filter request fails.
Today requests `summaryOnly=true` for Records and Admissions and `includeConversion=false` for Activity.
Analytics uses dedicated class and attendance endpoints, the full Admissions section and the conversion cohort.
Today and Tasks share the server's default school date for the task summary.
Cache arguments include subject, tenant and granted permission names, year and hierarchy scope. Identity keys partition cache entries. `currentData` clears previous identity, year and scope results, errors withhold data, and unused tab-data entries are retained in memory for 60 seconds. Access context and activity preview rows expire when unused. Live tab reads reuse results fetched within five seconds, revalidate older cached results in the background, and poll every 25 seconds while focused. The `Student/MODULE-DASHBOARD` tag supports manual GET refresh. Section-specific `MODULE-DASHBOARD-records`, `MODULE-DASHBOARD-admissions` and `MODULE-DASHBOARD-attendance` tags connect relevant successful owning mutations.

The Admin workspace under `src/screens/student/dashboard/admin-workspace/` uses Today, Analytics and Tasks tabs. Shared breadcrumbs, Directory filter fields, `CustomTabs`, form section cards, charts, `CustomDateRangePicker` and embedded `CustomizableTable` views follow the project design system. The native App Router history integration preserves academic scope, tab, module, dates and selected task category. `student-admin-dashboard-api.ts` provides typed activity, attendance analytics, task summary and paged detail reads. Current-data keys include identity and academic scope. The active Admin tab polls at 25 seconds with focus/reconnect refresh; relevant successful owning mutations invalidate section tags. The same cache policy applies to the other Phase 2 Student Dashboard roles. Drawers and task records use server search and paging, with canonical owning list links. Class-wise strength combines all pages of the existing endpoint. Birthdays reuse the existing roster client and its own date range, with an identity/school-day cache key.

Global route startup and session verification use the application SplashScreen.
Inside the authenticated Student workspace, the dashboard skeleton covers route loading, access confirmation and validation of explicit filters.
After that, each permitted section loads and retries independently.
The Principal uses the same Today, Analytics and Tasks workspace components with its own four summary cards, oversight actions and server-authorized task categories. The role is resolved by the existing context and the shared Phase 2 backend checks it independently. Principal attendance uses submitted student totals and register counts from the same dated read. Its `status=all` register destination uses that date and academic scope. `getPrincipalAttendanceInsights` reads the dated low-attendance and repeated-absence lists and their counts; the Today preview and Tasks view share the same result and Analytics forwards the selected range. `getPrincipalEnrollmentGrowth` reads verified effective-date starts and available historical active headcounts. Both are identity- and scope-keyed, skip unauthorized reads, and poll at 25 seconds with the other active Principal widgets. Birthday dates reuse the existing roster picker.

The Student Dashboard opens the workspace determined by the signed-in account's server-resolved role. The Take Attendance route opens the register list for `dashboard=pending-registers` and loads the marking workspace when staff open an individual register.

The Class Teacher workspace has Today, Analytics and Tasks tabs. `GET /api/students/dashboard/teacher` supplies assigned class options, live student totals, the dated register table and daily attendance. `GET /api/students/dashboard/teacher/trend` returns attendance and register coverage, class summaries, and the school's below-target report records for the selected date range. `GET /api/students/dashboard/teacher/follow-ups` returns repeated absences for the selected scope and follow-up period. Both insight reads enforce the current assignment and report permissions. The active workspace refreshes at 25 seconds, and query keys include the signed-in identity and selected division. Tasks share the scoped dashboard results and open owning records using their returned links. The Birthdays card reuses the owning roster with `assignedOnly=true` and forwards its selected range and division. Leave totals drill into class-specific lists. With no active assignment the dedicated workspace shows its empty state.

The HOD workspace has Today, Analytics and Tasks tabs using `GET /api/students/dashboard/hod` for the HR reporting team's authorized academic assignments. Subject, Class and Division selections narrow the returned rows, and the attendance date selects the register snapshot. Analytics sends its selected bounded `from` and `to` dates for historical register coverage; syllabus completion and evaluation backlog remain current snapshots. Classes and pending registers each count a division once. Reporting teachers count distinct active reportees with assignments in the selected scope, even when a teacher has multiple subjects or divisions. Evaluation totals sum pending student evaluations, and behind-schedule totals count chapter records per class/subject assignment. The active tab polls every 25 seconds. The workspace shares its filtered data for cards, charts and read-only details, and dated register actions preserve the academic scope and use only server-authorized register links.

For common staff without an explicit hierarchy, Tasks can start alongside the staff summary.
Activity for the current day uses the school date from the summary or Tasks when attendance is visible.
If the summary fails, independently authorized Activity and Tasks stay available.
An explicit hierarchy still requires confirmation from the current school and year.

The common staff workspace opens for server-confirmed common staff with Today, Analytics and Tasks tabs. Board, Medium, Class, Division, module and tab selections are URL-backed. Its own `/staff`, `/staff/filters`, `/staff/activity`, `/staff/analytics/attendance` and `/staff/tasks` reads are identity-partitioned and poll the active tab. The current attendance date applies to the assigned register snapshot; Analytics uses a date range for historical activity, attendance and leave. The quick preview drawers, task lists and owning register and leave routes preserve scope, exact destination access and date or status where relevant. Current records, stage and setup counts remain snapshots. Only permitted workspace cards and actions appear.

Student and Transport Tasks use the shared dashboard task layout with separate queue and selected-record cards. Desktop tables fill the available height and own data scrolling; narrow screens stack the cards. The shared ERP table toolbar exposes search, column management, export and fullscreen. Server-paged queues export the loaded page, while complete client-side lists export their matching records; partial assignment details explicitly identify the visible records. The task header retains existing module, priority and academic filters. Table-level filters remain disabled.

The `dashboard=open-inquiries`, `pipeline`, `birthdays`, `directory` and `class-strength` presets preserve the displayed year and scope when the owning page opens. The final preset selects the active-enrollment population. The Attendance section and its owning register queue use the same optional `date` (`YYYY-MM-DD`). The queue client reads `/api/students/dashboard/attendance-registers` with server pagination and optional `status=missing` for the Not started row.

See [backend dashboard API](../../../Shikshamitra-BE/docs/modules/student/api.md#student-dashboard-live-reads). Existing Reporting preview APIs remain available to their existing consumers.

The shared non-Admin view uses section responses for its deferred graphs. Admin Analytics displays configured workflow stage counts and average ages, and Today presents recorded student attendance and register submission coverage. Failed or skipped reads contribute no graph or priority values.

The legacy intake setup Restore hook is no longer mounted; its server mutation is retired. The lifecycle contract is owned by [backend Student APIs](../../../Shikshamitra-BE/docs/modules/student/api.md).

## Student Profile Academic

`student-profile-academic-api.ts` reads `/students/records/{studentId}/academic/{section}` using the selected profile academic year. Homework and exam lists use server paging. Task and exam details load only after a staff member opens a row. The client checks the returned student and year before showing data and resets page, filters, and open details when that context changes.

Only the selected Academic section subscribes to data. Exact Academic View grants and full profile access gate subscriptions. The [backend Student API](../../../Shikshamitra-BE/docs/modules/student/api.md#student-profile-academic-reads) owns enrollment scope, publication and result access rules.

## Student Profile Finance

The Finance tab reads the existing Finance fee-details query using the Student Profile student and academic year. The three views share its result and show data only for the current query key. Full Student Records access and `Finance.Fees.FeeCollections.View` gate the read. `Finance.Fees.StructureAssign.View` independently gates the saved structure name and revision. `Finance.Fees.InvoiceReceipt.View` gates saved receipt preview and download. The [Finance API](../../../Shikshamitra-BE/docs/modules/finance/api.md#staff-collection-pending-balances) owns fee and charge balances.

## Student Profile Transport

The Transport tab subscribes to `GET /transport/student-profile/{studentId}?academicYearId=...` through `student-transport-profile-api.ts` only while selected and authorized. It checks the current student and year against the returned projection. `Students.Records.StudentList.View`, `Transport.ApplicationManagement.View`, and full unmasked Records access gate the panel. `Transport.ApplicationManagement.Add` gates eligible request and assignment actions. Transport attendance and Finance values have independent server access checks.

The scoped profile query shares Transport cache tags for requests, assignments, routes, seating, vehicles, attendance and pricing. New requests, request review, route transfers and stop or service changes reuse the existing Transport drawers with the profile student selected. Closing a workflow refreshes the projection. The history dialog displays only the selected student's returned history. Finance remains the owner of fee details and monetary outcomes.

Discontinue Transport uses `POST /transport/student-profile/{studentId}/discontinue/preview` and the protected `POST /transport/student-profile/{studentId}/discontinue` confirmation through `student-transport-profile-api.ts`. Both send the selected assignment, year, inclusive last service date, reason and request ID; confirmation adds the server preview token. The dialog displays server-calculated cancellation and retained installment totals. It requires the Transport write grant plus `Finance.Fees.StructureAssign.View` and `.StopOptionalService`. Successful confirmation refreshes Transport and affected Finance assignment, fee details and collection caches. The profile reads the server discontinuation marker to show **End scheduled** and the last service date and withholds conflicting change actions. Finance review details remain gated by Finance access.

## Portal account owner profiles

Credentials uses one `getStudentOnboardingCredentials` workspace query at `/student/onboarding/{id}/credentials` for current legal recipients, saved email, permission/readiness feedback, delivery status and case concurrency stamp.
It does not fall back to manually entered email or the case-detail owner projection.
`sendStudentOnboardingCredentials` posts only `{accountType,relationship,expectedEmail,concurrencyStamp}` to the same route; the backend owns account preparation and durable delivery intent.
Successful responses update the workspace cache immediately and invalidate the existing case detail, list, handoff and analytics tags.
Failed or unknown writes are not silently retried, and refresh disables Send until current data is available.
No client ownership-verification flag, password or token is sent or returned.
The backend recipient contract and provenance checks are described in [Student APIs](../../../Shikshamitra-BE/docs/modules/student/api.md#onboarding-credential-delivery).

The retained `GuardianProfileEmailDialog` reuses Records family snapshot/change APIs for historical guardian corrections and legacy repair.
The new Student/Father/Mother Add/Update email path uses `StudentCredentialProfileEmailDialog` and the scoped Onboarding email command, including owner verification for linked accounts.
Neither path reports a pending review or pending email verification as a completed saved-login change.

The legacy provisioning, credential-email and Configure-gated case-only parent-email correction clients remain compatible for their existing consumers.
The simplified Credentials panel does not invoke a policy correction or change automatic-email preferences.
Explicit manual sends use the backend's audited manual-intent contract even when automatic email is Off.

Assessments progress uses the additive roster `status` query and `statusCounts` response, independently of legacy action queues. Roster items and session scopes include the actual `className`; Classes in session setup map to exact authorized Offering/stage pairs. Numeric marks remain available to entry/history consumers.

## Roll-number batch client

`src/redux/student/onboarding/student-roll-number-batches-api.ts` owns context, preview, immutable paged review, submit, decision and apply calls through the backend roll-number controller.
Student Enrollment Auto preview sends academic scope, `assign-missing` and the eligible current-page `caseIds`, never client-computed roll numbers. The response must echo the exact targets and approval capability before any quick command can proceed. Legacy full-division callers omit `caseIds` and keep their existing behavior.
The assignment controller keeps a context-bound page snapshot during/after GR and Roll Auto so pending-list invalidation cannot remove saved rows or introduce backfilled targets. GR uses confirmed case responses. Roll updates retained numbers only from an Applied batch response; if the command returns only its first 25 rows, the workspace reads the complete bounded batch once through the existing GET endpoint. No optimistic number generation, suppressed invalidation, per-student refresh fan-out or new backend contract is introduced.
The response includes the published ordering, reason requirement, approval stages and policy version. Ordinary Auto submits directly; required reason/approval opens the compact shared policy dialog. Approval review/application is limited to batches fully contained in the visible page. Unlock visibility uses the server capability requiring database-admin scope and the existing action permission; role-name checks are not performed in the UI.
Commands retain the server stamp and stable batch key; failed commands are not automatically retried or reported as successful.
Applied batches refresh Onboarding cases/counts, Records Directory, placement snapshots, profiles and Changes history through Student-owned tags.
Approval-only responses refresh batch status without claiming rolls changed.
No Finance client or command is changed.

## App-login email editor

The App Login card keeps one credentials workspace query and sends checked Student and one selected
Parent / guardian through separate existing mutations, in that order. Each next command uses the
previous response's concurrency stamp. A rejected write triggers a current workspace read before
another recipient is attempted; a proved Queued/Submitted result suppresses retry of that recipient.
Unknown writes are never replayed automatically. Each row retains its own outcome and failed-only
retry while the owning page/drawer receives one continuous busy signal.

`linkStudentOnboardingParent` accepts `confirmExistingParentAccess` plus the exact server candidate
identity, including Guardian. `requiresOnboardingConfirmation` identifies a late link after enrollment
and does not fabricate Admission family proof or a new activation requirement. A reused linked
adult receives sign-in help only when `canSendExistingParentHelp` permits the explicit
`sendExistingParentHelp` command; no new password is requested. Student/Father/Mother/Guardian
email changes use the existing editor, expected saved email, edit token, and owner verification.

`student-onboarding-api.ts` owns `updateStudentCredentialsEmail` through the existing shared API and case tags.
The editor's conditional Cancel change action uses the same mutation with `cancelPendingChange: true`; it cancels pending verification without sending credentials or modifying the current login.
Its returned workspace replaces only the matching cached credentials workspace; normal Student case invalidation refreshes other affected reads after successful saves.
Failed writes retain the old saved workspace and the editor draft; no implicit retry, credential send or account creation follows an email save.
Recipient metadata controls Add/Update availability and shared-parent confirmation; `emailEditToken`, selected owner and expected saved address remain bound to the reviewed edit session.
`confirmStudentPortalEmail` sends the owner token only after an explicit click and includes the link's school ID in the normal `__tenant` header.
See [backend email contracts](../../../Shikshamitra-BE/docs/modules/student/api.md#onboarding-app-login-email-edits) for authority, token expiry and transaction rules.

## Actual handling history

`admission-applicants-api.ts` reads `/student/enrollment/admissions/activities/applicant/{id}` through the existing authenticated service and inquiry/applicant/application cache tags. History mounts lazily in the selected History view. Activity/timeline DTOs include `actorName`, workflow/Onboarding steps include `completedByName`, and Onboarding events include `actorName`. The shared timeline keeps all returned events accessible with Show all; no owner is substituted for an actor. The public-link drawer no longer queries intake setups and always sends a null legacy assignment-profile reference.

## Inquiry inheritance clients

`admission-forms-api.ts` owns paged `GET forms/{id}/inheritance/sources` (`skipCount` / `maxResultCount`, 25 per request) and read-only `POST forms/inheritance/preview`. Source usage summaries require the existing Form usage grant; preview requires Form management. The builder accumulates authorized pages and offers **Load more Inquiry versions**. Its single source picker merges exact saved, retained and paged published versions by ID; without View permission it shows only saved IDs without cached catalogue metadata. Preview carries the current Registration draft and selected exact Inquiry version without saving either. Successful preview responses retain the matching base-section IDs so pending previews cannot restore deleted base sections. Existing form create/update/version/publish operations retain the versioned inheritance policy.

`form-dialog/hooks/use-form-inheritance.tsx` debounces draft compatibility previews, ignores stale responses and keeps effective sections separate from base Formik sections. Legacy forms do not request inheritance data. `admission-applications-api.ts` receives the frozen effective definition and safe Inquiry context; runtime fields use server provenance instead of inferring labels from field codes. Common API/UI components are reused unchanged.

The Inquiry source picker mounts its remote search only after the inheritance controller initializes. New Registration forms therefore load published Inquiry choices without requiring search text; initialization displays a disabled loading field rather than an empty list or a temporary permission warning. Saved-source permissions, search, pagination and retry remain governed by the existing picker.

Inquiry-first composition retains the matching Registration field ID while placing its effective inherited control in the source section. The builder reconciles by retained ID, canonical identity and source-specific confirmed mappings so hidden base duplicates are not restored during a pending preview. Originally authored empty Registration sections remain available for adding questions; sections emptied only by duplicate suppression are omitted. Field settings show effective requiredness without allowing source definition or placement edits. New standard starter questions use canonical Student bindings; saved form bindings are not rewritten on read.

Effective inherited sections carry optional fieldsPerRow from the source Inquiry. Builder, live preview, Review and Application runtime honor that section value with the form grid as fallback. Combined layoutType comes from server composition; supported languages are merged in derived previews. Current Registration fields, grid edits and newly added steps stay local while compatibility refreshes. Add step switches a single-page draft using one Formik values update. No common UI components or create/update payload contracts changed.

Builder selection keeps inherited source version, section code and field code as a fallback when unsaved inheritance recomposition returns new derived IDs. Existing section/field IDs remain the primary selection. A fallback never transfers a selection to a different Inquiry version, and authored base IDs and source definitions are not rewritten.

Drag and keyboard reorder use the effective Registration canvas. The draft saves mixed section and question order for the selected Inquiry version. Moving a Registration question into a reused section retains its authored field for other sources. Deleting a section with saved fields hidden by the Inquiry layout asks staff to choose an eligible existing Registration section, including one in another step. The builder moves the fields and removes the section in one draft update. When there is no eligible destination, the section stays in place and the dialog asks staff to add a destination.

The draft preview returns `emptyInquirySections` for Inquiry sections emptied by question moves. Build form keeps them as drop targets through preview refreshes. Removing an empty target records its source code under `removedEmptySectionCodes` for the selected Inquiry version in the Registration draft. When every saved field in an empty-looking Registration section is already displayed elsewhere, staff can remove just the card for that Inquiry version. `removedEmptyRegistrationSectionCodes` records this choice while keeping the saved fields for direct registration and other sources. Review and applicant forms use the composed definition without these removed empty cards.

## Parent Registration clients

`admission-parent-registration-api.ts` injects staff status and send/email/correction/revoke/takeover/retry/apply commands into the shared Admissions RTK API. The email command sends `recipientRelationship`, `email`, `expectedEmail`, reviewed `concurrencyStamp` and `idempotencyKey`, saves the real eligible contact without sending, and invalidates owning application/form reads. Recipient `canChangeEmail`/`emailChangeBlockedReason` and context `emailDeliveryBlockedReason` keep contact editing and delivery readiness separate. Server capabilities and current View/Add authority gate controls; failed requests keep the dialog draft and do not block ordinary staff Registration saves. Mutations retain the reviewed stamp and retry key and refresh owning application state without changing the current workspace.

`ParentRegistrationPanel` renders the link actions in the application header for the current Registration stage. A separate group contains Print and Refresh. Print uses the form's current step and remains available when parent registration status is unavailable. Copy link uses `/parent-registration/copy-link` to copy the current writable link or issue a manual link for a saved contact when no live link exists. The clipboard receives the private URL directly and mutation state records only the copy result. Email sent appears in the application header after the persisted provider status is `Sent`. The right-side Email History drawer reads `/parent-registration/email-history` while open and shows link/recipient snapshots and Communication attempts. In `ApplicationDocumentsPanel` the panel renders only the stage-specific Request parent documents action, gated by `canRequestDocumentCorrections`, document authority and current-stage requirement choices. Its correction command sends empty `fieldCodes` and only selected `stageInstanceId`/`requirementCode` pairs. Both placements use the same status query. Admin detail changes continue through the existing draft/audited correction editor.

`src/screens/public/admission-registration/parent-registration-transport.ts` is the anonymous capability transport. It uses `credentials: omit`, no-store requests and `X-Admission-Registration-Token`; it never attaches the staff session, stores the token in Redux or calls staff options/download APIs. Public responses are raw contexts. Snapshot conflicts preserve entered answers until an explicit reload. Private previews/downloads use capability-authorized blobs and revoke temporary object URLs.

The shared Registration presentation accepts resolved safe options and explicit parent capabilities without mounting its staff lookup adapter. Frozen sections, steps, repeated entries, visibility/required rules, translations, address copying and photo validation remain shared behavior. Public Form, Documents and Review progression separates parent hand-in from staff submission. Parent document lists come only from the server context. Backend ownership is documented in [Parent Registration APIs](../../../Shikshamitra-BE/docs/modules/student/api.md#parent-registration-link-apis).

### Admissions family email client

The document verification panel uses `admission-family-notifications-api.ts` to load server capabilities, saved recipient names and the linked campaign status and preview. A transient read failure gives staff a Retry action in the owning panel. Preparation sends the reviewed application stamp and retains the same request key for an uncertain response. Preparing a retry also sends the reviewed failed campaign ID. Review actions use the shared Communication request-approval, approval and publish endpoints and refresh the Admissions context after each command.

## Student Records report clients

`src/screens/student/reports/` sends Compliance, active-student summaries and student lists through `src/redux/student/records/student-record-reports-api.ts` and the existing Records preview/job/list/cancel/download endpoints.
The original Records picker retains its four report types. Both histories recognize the additional catalog report types.
All 21 legacy catalog entries use the Records preview and export job flow.
`common-report` provides the report picker. The scoped Records form and paged preview drawer share the same saved filters and queue command. The selected PDF or Excel format is sent with the queued job. The preview and the matching-row check use the same data query for both formats.
Generated Reports filters the current user's jobs by report type and matches search against the display title, file name prefix or lifecycle status. The API applies filters and the selected column sort before paging. The history uses the saved filters for **View report** and restores both filters and format for **Generate again**. **Open PDF** uses an authenticated, private inline file route and **Download Excel** uses the existing Records download. The Records API authorizes both file actions.
The Compliance form captures the displayed academic year and sends enhanced `listFilters` academic arrays and report-specific status, availability and issue filters. UDISE+ Student Status also saves optional inclusive `lastUdiseExportFrom` and `lastUdiseExportTo` dates inside the criteria. GSEB Compliance uses the authoritative board type returned on directory board options. Dependent selections are cleared when they fall outside the selected parent scope. The preview and export use the same server-provided ordered columns, status labels, masks and filtered summary totals.
Read access requires Reports View, Student List View and Identity Compliance View; missing access is explained before submission, and Reports Add separately controls export generation.
The backend owns report columns, masks, status selection and authority checks in [Student report contracts](../../../Shikshamitra-BE/docs/modules/student/api.md#compliance-report-projections).

The seven Summaries reports send `DivisionStrength`, `GenderStrength`, `GenderSummary`, `AgeSummary`, `AgeStudentList`, `AdmissionCategoryList` or `StudentDataVerification` with enhanced `listFilters` academic arrays and report-specific filters. `AgeSummary` and `AgeStudentList` capture `ageAsOf` as a calendar date and preserve it for regeneration. The report readers provide ordered columns, filtered totals and any grand total for the same preview, PDF and Excel scope. Reports View and Student List View gate preview, Admission Applications View also gates admission-type reports, and Reports Add gates queueing. See [Student Records summary report contracts](../../../Shikshamitra-BE/docs/modules/student/api.md#student-records-summary-reports).

The individual lists send `DivisionStudentList`, `GrNumberStudentList`, `AgeStudentList` or `LeftStudentList` with the same academic selectors. The age list requires `ageAsOf`. The left list accepts optional inclusive `exitFrom` and `exitTo` dates and also requires Transitions View. Dates are saved as calendar dates and appear in the saved request scope. See [Student Records list report contracts](../../../Shikshamitra-BE/docs/modules/student/api.md#student-records-list-reports).

`StudentContactList` uses the active-student academic selectors and exports the masked primary phone where visible. **Student Birthdays** (`BirthdayWishList`) uses the Birthday options endpoint so available placements follow Birthday access. Its required `birthdayFrom` and `birthdayTo` and frozen `ageAsOf` are calendar dates and stay in saved request scope. Both Student Birthdays and **Student Exits** (`LeftStudentList`) send enhanced `listFilters` scope arrays; Student Exits also accepts `exitTypes`. Preview, PDF and Excel share the server's columns and filtered totals. Religion, caste category, blood group and mother tongue distributions send `listFilters.demographicValues` and `listFilters.showClassDivisionBreakdown` alongside academic selections. The same report readers calculate counts, percentages, totals and the selected breakdown across all pages. See [the additional Records report contracts](../../../Shikshamitra-BE/docs/modules/student/api.md#contact-birthday-and-demographic-reports).

Address Labels and Student Information default to PDF. Student Information uses the scoped student picker and sends `studentId`. New Student Admissions sends the inclusive `admissionFrom` and `admissionTo` dates. Admission Categorywise List can send `admissionTrack`. The eight Student Lists reports use `listFilters` for common multi-selection scope and report-specific criteria; dependent choices are retained when still available. The preview serializes nested array query keys, and queueing saves the same object. Both history and regeneration preserve saved criteria. The preview shows server summaries and backend-owned columns, including the Address Labels printable and missing totals. The history reads server-provided format and file identity. See [the report contracts](../../../Shikshamitra-BE/docs/modules/student/api.md#operational-student-records-reports).


Sensitive identifier fields on the Student profile display server-provided masks. Parent Aadhaar, PAN and bank account inputs retain a matching mask until a replacement is entered. Account input blur preserves the mask; edits submit the new identifier through the existing section contract.
