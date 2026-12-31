---
module: student
domain: routes
content_type: Reference
status: canonical
updated_on: 2026-11-16
owner: frontend-team
audience: humans-and-agents
---

# Find Student Admissions routes

## Student setup guide

`/student/setup` is an authenticated full-screen route outside the dashboard shell, using `src/app/student/setup/page.tsx` and `src/screens/student/setup/`. Student → Setup guide requires the Student module grant and at least one included setting's exact View grant. The included settings retain their existing route/action permissions; no additional grant is introduced.

The Student layout's `StudentSetupEntry` uses backend school-wide visit state for first entry. Included settings remain directly accessible and record their exact visit. The guide can be reopened manually after that visit. `stage`, `setting` and `guideYear` preserve guide navigation; safe return locations are limited to permitted existing Student destinations. Workflow builder and form preview retain an allowlisted guide return context.

The guide uses the existing Academic Year, Board and Medium selector so its configuration checks can follow each authorized medium. Other Student routes keep their year-only selector. Numbering checks additionally require a class selection.

Assessment Slots is included in Admission Setup after Public Inquiry Links. The guide reuses the existing `/student/admissions/settings/assessment-slots` screen and the `Students.Admissions.Assessments.View` grant. Its guide position is `stage=admissions&setting=assessment-slots`.

TL;DR: use this page to map the implemented Admissions and Onboarding routes to their screens and visible Student menu entries.

## Student dashboard

`/student/dashboard` uses `src/screens/student/dashboard/index.tsx`. The server-confirmed Admin workspace uses the same route and dashboard View permission. Its links carry the selected year and academic hierarchy into the existing Inquiry, Pipeline, Setup, Attendance, Record Changes, Birthday and Directory routes. See the [Admin workflow](workflows.md#admin-operations-workspace) for the exact destinations.

## House Management

Student Records → House Management is registered after Student List in `src/constants/student-menu.ts`. Its operational route is `/student/records/houses`, sourced from `studentPaths.records.houseManagement`. Student Records → Settings → Create House opens the medium-wide catalogue at `/student/records/settings/create-house`, also available from the Student Setup guide. Both routes require `Students.Records.HouseManagement.View`. Configuration and operational mutations use the existing `Add` or `Delete` grants and server-side academic scope checks. The existing Student and Student Records visibility flags apply.

The shared screen is `src/screens/student/house-management/index.tsx`. House Management opens to **Assign House** (`tab=assign`). **Assign Leaders** uses `tab=divisions` and also accepts legacy `tab=students` links. Explicit `tab=houses` links and the former `/student/studentRecords/setting` route lead to Create House. The operational workspace uses `board`, `medium`, `class`, `division`, `search`, `sort`, zero-based `page` and `pageSize` to track the view, with optional `house` and `assignment=unassigned` filters. `houseName` is a display label only. Academic year comes from the shared Student academic scope. Profile links require the separate Student List View grant.

## Public app-login email verification

`/account/confirm-portal-email` is an owner-token entry, not a staff navigation item.
`src/constants/student-portal.ts` records the route; its App Router entry is under `src/app/(public-route)/account/confirm-portal-email/`, outside the signed-in guest-page redirect.
`src/screens/login/confirm-portal-email-screen.tsx` reuses AuthLayout/AuthCard and does not mutate on mount or display token values.
The page is excluded from indexing and uses no-referrer metadata.
The owner must click Confirm email change before the API validates the protected request.

## Student notifications

The **Student → Notification** workspace at `/student/attendance/notification` covers Attendance, Admissions, and Onboarding. The **Rules**, **Templates**, and **Delivery History** views share the route. The workspace requires `Students.Notification.AttendanceManagement.View`. The server checks access to the source record for delivery history.

| Web inbox action | Destination |
| ---------------- | ----------- |
| Review Registration | `/student/admissions/applications/<application-id>` opens the exact application in the admissions workspace. |
| Open Student Enrollment | `/student/onboarding/setup?case=<case-id>` opens the exact case. |
| Review Login Delivery | `/student/onboarding/setup?case=<case-id>&view=credentials` opens the exact case with App Login expanded. |

## Attendance settings route

| Area                  | Route                         | Screen                                             | Frontend permission                                                             |
| --------------------- | ----------------------------- | -------------------------------------------------- | ------------------------------------------------------------------------------- |
| Attendance → Settings | `/student/attendance/setting` | `src/screens/student/attendance/setting/index.tsx` | `Students.Attendance.Setting.LeaveType.View`; Add and Delete govern row actions |

The settings page contains only student leave types. Former `task`, `view`, and policy scope query parameters do not select configuration panels.

## Admissions route map

| Area                                         | Route                                               | Screen                                                                     | Frontend permission                                                        |
| -------------------------------------------- | --------------------------------------------------- | -------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Admissions → Settings → Admission Periods    | `/student/admissions/settings/cycles`               | `src/screens/student/admissions/admission-cycles.tsx`                      | `Students.Admissions.View`; commands use only `Add` or `Delete`            |
| Admissions → Settings → Admission Form       | `/student/admissions/settings/forms`                | `src/screens/student/admissions/admission-forms.tsx`                       | `Students.Admissions.Forms`; Inquiry and Registration forms only           |
| Admissions → Settings → Admission Stage      | `/student/admissions/settings/workflows`            | `src/screens/student/admissions/admission-workflows.tsx`                   | `Students.Admissions.Workflows`                                            |
| Workflow definition builder                  | `/student/admissions/settings/workflows/[id]`       | `src/screens/student/admissions/admission-workflow-builder.tsx`            | granular Workflow View, Edit, Validate, and Publish permissions            |
| Form preview                                 | `/student/admissions/settings/forms/[id]/preview`   | `src/screens/student/admissions/admission-form-preview.tsx`                | inherited from Forms                                                       |
| Admissions → Settings → Public Inquiry Links | `/student/admissions/settings/public-inquiry-links` | `src/screens/student/admissions/admission-public-inquiry-links-screen.tsx` | `Students.Admissions.Offerings.View`                                       |
| Admissions → Settings → Assessment Slots | `/student/admissions/settings/assessment-slots` | `src/screens/student/admissions/assessments/assessment-slots-screen.tsx` | `Students.Admissions.Assessments.View`, with Assessments Add for changes |
| Admissions → Settings → Admission Offering   | `/student/admissions/settings/offerings`            | `src/screens/student/admissions/admission-offerings.tsx`                   | `View`; additive commands use `Add`, destructive commands use `Delete`     |
| Admissions → Inquiries                       | `/student/admissions/inquiries`                     | `src/screens/student/admissions/admission-inquiries.tsx`                   | `Students.Admissions.Inquiries`                                            |
| Admissions → Pipeline                        | `/student/admissions/pipeline`                      | `src/screens/student/admissions/admission-inquiry-pipeline.tsx`            | `Students.Admissions.Applications.View`                                    |
| Legacy applicant bookmark                    | `/student/admissions/applicants/[id]`               | `src/screens/student/admissions/admission-applicant-360.tsx`               | `Students.Admissions.Applicants.View`; application access remains separate |
| Admissions → Assessments                     | `/student/admissions/assessments`                   | `src/screens/student/admissions/admission-assessments.tsx`                 | `Students.Admissions.Assessments.View`                                     |
| Admissions → Applications                    | `/student/admissions/applications`                  | `src/screens/student/admissions/admission-applications.tsx`                | `Students.Admissions.Applications`                                         |
| Admissions → Reports                         | `/student/admissions/reports`                       | `src/screens/student/admissions/reports/index.tsx`                        | `Students.Admissions.Reports.View`. Queueing requires Reports Add.          |
| Admissions → Applicant 360                   | `/student/admissions/pipeline/applications/[id]`    | `src/screens/student/admissions/admission-application-detail.tsx`          | `Students.Admissions.Applications.View`                                    |
| Admissions → Decision Applicant 360          | `/student/admissions/applications/[id]`             | `src/screens/student/admissions/admission-application-detail.tsx`          | `Students.Admissions.Applications.View`                                    |

## Onboarding route map

| Area                        | Route                                            | Screen                                                                | Frontend permission                            |
| --------------------------- | ------------------------------------------------ | --------------------------------------------------------------------- | ---------------------------------------------- |
| Onboarding → Student Enrollment  | `/student/onboarding/setup`                      | `src/screens/student/onboarding/student-setup/index.tsx`              | `Students.Onboarding.View`; commands use `Add` |
| Student Enrollment → Readiness   | `/student/onboarding/setup?view=readiness`       | Student Enrollment task view                                               | `Students.Onboarding.View`                     |
| Student Enrollment → GR Number   | `/student/onboarding/setup?view=gr-number`       | Student Enrollment task view                                               | `Students.Onboarding.View`                     |
| Student Enrollment → Roll Number | `/student/onboarding/setup?view=roll-number`     | Student Enrollment task view                                               | `Students.Onboarding.View`                     |
| Student Enrollment → Division    | `/student/onboarding/setup?view=division`        | Student Enrollment task view                                               | `Students.Onboarding.View`                     |
| Student Enrollment → Fees        | `/student/onboarding/setup?view=fees`            | Student Enrollment task view                                               | `Students.Onboarding.View`                     |
| Student Enrollment → Credentials | `/student/onboarding/setup?view=credentials`     | Student Enrollment task view                                               | `Students.Onboarding.View`                     |
| Onboarding → Settings       | `/student/onboarding/settings`                   | `src/screens/student/onboarding/setting/onboarding-settings-page.tsx` | `Students.Onboarding.Add`                      |
| Settings → GR Number        | `/student/onboarding/settings?tab=gr-number`     | Embedded GR number settings                                           | `Students.Onboarding.Add`                      |
| Settings → Roll Number      | `/student/onboarding/settings?tab=roll-number`   | Embedded Roll number settings                                         | `Students.Onboarding.Add`                      |

Student Enrollment reads the durable onboarding worklist, with `view` selecting a tab and `case` opening that case's task drawer.
Readiness's `today=true` filter selects cases that entered Onboarding today; a pending-task link keeps academic filters, opens the destination tab and case, and removes readiness-only filters.
An off-page focused case is fetched with the current academic scope; an already loaded row is reused.
Placement, separate GR/Roll preparation, identifier locks, fee-structure confirmation, documents, readiness refresh, activation and supported handoff rechecks use live commands.
Cancellation additionally requires `Students.Onboarding.Delete`; identifier unlock uses the existing Repair capability and server authorization.
Onboarding → Settings persists numbering configuration through `/api/student/onboarding/settings/configurations`; the selected header year opens its override or inherited school settings.
Legacy readiness-access, accounts-access, operational-policies and rules routes redirect to Portal Access; numbering-placement and gr-number redirect to GR Number, and roll-number redirects to Roll Number.
The sidebar has one Onboarding → Settings destination; division selection remains a Student Enrollment task.
Fees stays inside Onboarding and exposes structure selection/confirmation only; Credentials exposes account and email actions.
Backend services remain authoritative for state changes and permissions.

## Student Records route map

Student Records links to the following workspaces. Record actions and Student Enrollment also link to their established Records workflow URLs.

| Submodule        | Route                     | Screen                                                                                       | Permission                              |
| ---------------- | ------------------------- | -------------------------------------------------------------------------------------------- | --------------------------------------- |
| Student List     | `/student/profile`        | `src/screens/student/studentProfile/index.tsx`                                               | `Students.Records.StudentList.View`     |
| Birthday         | `/student/records/birthdays` | `src/screens/student/records/student-birthdays.tsx` | `Students.Records.Birthdays.View` |
| House Management | `/student/records/houses` | `src/screens/student/house-management/index.tsx`                                             | `Students.Records.HouseManagement.View` |
| I-Card Assignment | `/student/student-i-card` | `src/screens/student/records/student-icard-workspace.tsx`                                   | `Students.Records.StudentICard.View`    |
| Settings → I-Card Templates | `/student/records/settings/i-card-templates` | `src/screens/student/records/student-icard-templates.tsx` | `Students.Records.StudentICard.View` |
| Settings → Create House | `/student/records/settings/create-house` | `src/screens/student/house-management/index.tsx` in catalogue mode | `Students.Records.HouseManagement.View` |
| Certificates     | `/student/certificates`   | `src/screens/student/records/student-certificate-workspace.tsx` | `Students.Records.Certificates.View`    |
| Certificate Settings | `/student/records/settings/certificate-settings` | `src/screens/student/records/certificate-settings/` | `Students.Records.CertificateTemplates.View` |
| Reports          | `/student/reports`        | `src/screens/student/reports/index.tsx`                                                      | `Students.Records.Reports.View`         |

App Access opens within Student Profile Overview. Onboarding links to `/student/profile?student={id}&view=overview#student-app-access-{relationship}` for the selected Student, Father or Mother. The profile route uses Student List View and the card uses App Access View.

The Student Records **Settings** group shows each permitted destination independently. Create House opens the existing catalogue, including permitted create, edit and empty-house delete actions. The Settings root redirects to the first permitted current destination. Setup Guide uses these same three settings and their owning permissions. Retired policy settings routes have been removed.

I-Card and Certificates use the persisted document APIs rather than the sample rows in the earlier screens. Server permissions and school Records policy still control issuance and record changes.

I-Card Assignment shows the selected class roster on the page. Board, Medium, Class, Division, roster search and paging are URL-backed. The issued-card history is available at `/student/student-i-card?view=issued`. Its filters use current Student placement in the global academic year. **View templates** goes to the catalogue in Student Records Settings. **Create I-Card** in history opens I-Card Assignment.

Certificates opens the roster with the first available class and its first available division unless the URL specifies a selection or a cleared filter. Export includes all matching pages and the visible data columns. Explicit `student` and `year` query parameters restore a scoped selected student; `type` filters that student's all-type history. Student List row/bulk actions and the selected-student page action share `components/certificate-generation-drawer.tsx`, retaining the source students/year without another academic-selection form. A global-year change clears the usable context.
**I-Card Templates** lists reusable designs with permission-gated View, Edit and Delete actions. Create and Edit open the Template and Designer steps for layout, fields and branding. Saving a design preserves existing assignments. Student selection and card commands belong to their operational workflows.

### Student List and profile navigation

`/student/profile` without `student` renders `src/screens/student/records/student-directory.tsx` through the Student Profile entry.
The retained `/student/records/directory` route mounts the same workspace; it is not a second menu item or list implementation.
The visible academic row contains Board, Medium, Class and Division only; Active/Former selection lives inside the shared Filters popover.
Board and Medium each hold one authorized choice without All; `class` and `division` retain comma-separated ID selections for checkbox multi-selects. A single ID remains compatible with existing links. Row/name navigation opens the profile without a View icon; `view=details&edit=details` requests the permission-gated existing editor, and `view=attendance` opens the existing attendance view.
The global header academic year scopes both records and filter options; a legacy `year` query does not override it.
The heading is Student List and its description uses the shared information tooltip rather than visible helper text.

| Destination             | URL state                                                                                  | Behavior                                                                 |
| ----------------------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------ |
| Student List            | `population`, `board`, `medium`, `class`, `division`, `search`, `sort`, `page`, `pageSize` | Server query and table controls restore their list context               |
| Student Profile         | `student=<id>`                                                                             | Protected identity read precedes Overview-first profile rendering        |
| Primary profile views   | `view=overview`, `details`, `documents`, `attendance`, `academic`, `finance`, `transportation`, `history` | Real tab links retain the Student and list context                       |
| Legacy admission view   | `view=admission`                                                                           | Resolves to Details; there is no separate Admission & Onboarding tab     |
| Legacy detail bookmarks | `view=details&section=<section>`, `tab=general` and existing structured-section values     | Resolve to the retained Registration form in Details                     |
| School exit             | Contextual drawer on `/student/profile`; review pending requests in the same drawer | Uses exact Transitions View/Add and server stage capabilities |

Student-name and View actions are native profile links, so modifier-click and opening another tab work.
Back to Student List clears profile tabs, editing state, and request links while keeping the list filters.
Other existing service views remain accessible through the profile's Related menu.
The permission-gated Transport tab accepts `view=transportation` and the `view=transport` alias. It uses the selected student and the global academic year.
Division changes are available from **Onboarding → Student Enrollment → Division** for eligible students. Record requests and decisions can be opened from the student's **History** tab. **Details Pending** opens the student's **Details** with `pendingDetails=1` and retains the list filters.
The former `/student/records/changes` page returns 404. Student Profile actions use the existing Records requests and permissions.
The list's authorized historical-entry action and Finance-owned fee-structure assignment remain available with their existing guards.

## Menu ownership

The Assessment workspace is available at `/student/admissions/assessments`, owned by `src/screens/student/admissions/admission-assessments.tsx` and guarded by `Students.Admissions.Assessments.View`.
It appears directly under Admissions as Assessments.
The corresponding App Router entry is `src/app/(auth-route)/student/admissions/assessments/page.tsx`.
It opens the student roster directly. Slot templates are owned by Assessment Slots under Admissions Settings. Dated slot and applicant assessment actions use existing assessment permissions and Offering scope.

The former `/student/admissions/reviews` App Router entry and Application Reviews permission-editor exposure are removed. Review working panels do not mount in Application detail. Backend permission identifiers remain unchanged; retired admission operations reject unsupported types.

The Admissions menu and route constants are defined in `src/constants/student-menu.ts`.
The Admissions menu exposes Inquiries, Pipeline, Assessments, Applications, Reports, and Settings. Settings follows the school setup order: Admission Periods, Admission Form, Admission Stage, Admission Offering, Public Inquiry Links, and Assessment Slots. There are no numbered labels, and the Admissions root redirects to Inquiries.
Pipeline keeps its existing name and Applications View access.
It lists active inquiry-linked cases and started special registrations before Admission Decision with server paging and scoped stage/status filters.
Board, Medium and Class remain visible; the adjacent Filters button opens Cases, Counsellor, Current step and Status without changing the route or server-filter contract.
Page-scoped selection and Assign / change counsellor additionally require exact `Students.Admissions.Applications.Add` access; no bulk stage, status, fee or finalization action is added.
Applications requests decision-workspace cases and archived Withdrawn cases and uses the same View authority; its list and detail routes are guarded.
The shared Applicant 360 opens in a wide right drawer over Pipeline at `/student/admissions/pipeline?...&application=<id>` or over Applications at `/student/admissions/applications?...&application=<id>`. Both worklists stay mounted with their scoped search, filters, sort and page.
The server's `hasReachedDecision` flag drives canonical navigation; Withdrawn cases also route to Applications history without changing decision-entry evidence. After either handoff, Pipeline-only return filters are removed and Back returns to Applications.
Assessment return context and same-phase list filters remain intact, and canonical navigation waits for settled queries, matching stage data and no busy/unsaved editor.
Application reference and applicant-name links share that URL-backed drawer destination, including modifier-click/new-tab behavior. Pipeline-origin `/pipeline/applications/[id]` bookmarks forward to the drawer while preserving compatible list filters. Assessment-origin standalone returns remain intact. Other legacy `/applications/[id]` and `/applicants/[id]` bookmarks recover into the authoritative phase without losing safe compatible list context. Multiple applicant applications still require explicit selection; no-application cases recover through Inquiries. `editIdentity=1` retains the existing identity editor.
Applicant 360 uses icon-only Notes & Follow-ups, Application History, Admission journey and Close actions with shared custom tooltips. The drawer also has an in-place full-width Focus mode toggle. The shared vertical journey stepper and existing review/current-step/authorized override/skip commands open in the journey popover; there is no permanent journey sidebar, counsellor control or More menu. The horizontal form stepper and adjacent compact End journey/Continue admission actions remain. Future stages can be prepared through server-authorized actions; navigation never advances the workflow. Completed evidence stays read-only. Identity editing requires exact Applicants View/Add access and remains locked after finalization.

The Admission Cycle screen uses exactly three assignable permissions.
`View` enables the list, details, impact, and history; `Add` enables create, draft edit, publish, reopen, window revision, and scheduling; `Delete` enables close, archive, and unused-Draft deletion.

The Offering screen checks `Create`, `Edit`, `Activate`, `Deactivate`, `Delete`, and `BulkCreate` permissions for visible controls.
The Workflow screens check granular `View`, `Create`, `Edit`, `Delete`, `Validate`, `Publish`, `Archive`, and `ViewUsage` permissions.
These checks improve UX; matching backend authorization remains mandatory.

`src/utils/permissions.ts` requires the exact action grant in every environment. Admissions menus and screens do not bypass permissions during local development. Academic UserScope independently limits the data available to staff.

## Route rule

Eligibility operations are retired from the Admission application workspace.
Eligibility and Offer working panels are retired from the supported application journey. Inquiry qualification and Student Records reviews retain their existing navigation and permissions.

Admission decision is embedded in Application detail. Approve, Waitlist and Reject follow the active-stage gate; Approved plus a completed journey enables Finalize. Payment uses Finance fee-structure confirmation, not admission money collection.

Managed document verification is embedded in the Applicant 360 page; it has no separate navigation item. Existing Documents action permissions gate checklist reads/commands. Pending stages allow preparation through returned capabilities; completed evidence loads lazily when selected and stays read-only.

Retained admission evidence appears in the existing `/student/profile` **Documents** tab through `src/screens/student/studentProfile/document.tsx`. Viewing requires `Students.Records.StudentList.View` and `Students.Admissions.Documents.View`; downloading also requires `Students.Admissions.Documents.Download`. Student-scoped backend authorization remains mandatory.

The existing `/student/profile?student={id}` entry resolves the protected record profile through `student-profile-data-boundary.tsx` before rendering `student-profile-view.tsx`. Loading, failure with Retry, and invalid identity responses are handled before tabs mount. This adds no navigation route; the Documents tab uses the canonical Student GUID returned by the profile read.

Open Academic under the same profile route with `view=academic`. The nested `academicSection` value selects `timetable`, `subject-performance`, `learning-tasks`, or `exams`. Subject Performance links to a subject-filtered Examination panel in the same enrollment context. Switching students or leaving Academic clears its tab and drilldown parameters.

Do not describe an Admissions page as visible navigation unless its route and permission are present in `src/constants/student-menu.ts`.
The Applicant 360 and application detail pages are deep-linked detail surfaces and should be reached from the corresponding Applicant or Application list.

The legacy `/student/admissions/settings/intake-assignment` route redirects to Public Inquiry Links. Intake setup editors, assignment controls and Onboarding Case owner are no longer mounted by active routes.

The legacy `/student/student-sibling` route redirects to Student List with its destination permission guard. The old policy setting route is retired.

## Public parent Registration

`/admission-registration` is a public owner-link page outside the staff authentication shell, not a sidebar destination. `src/constants/public-admissions.ts` owns the route and `src/app/(public-route)/admission-registration/page.tsx` mounts `src/screens/public/admission-registration/`. The private token arrives in `#token=...`, stays in the owning client state, and is sent only in the dedicated capability header. The server's unavailable-link response covers revoked, invalid, and expired links. These states are shown without redirecting through staff sign-in.

Editable links show the Before You Start acknowledgment first. At phone widths, a single progress bar counts visible form steps, Documents when configured, and Review. Published step groups stay together, while continuous forms show one visible section at a time. Review links to editable sections and returns to Review after a successful save. Required uploads must be present before continuing to Review, and uploaded files may still be awaiting school review. Wider screens keep the horizontal registration stepper.

Staff link controls stay inside the existing application Registration workspace and Application Record, keeping correction review reachable after the journey advances. The pipeline row action still opens the existing workspace; no second application or form builder is introduced. Document acceptance/rejection remains in Document Verification.
