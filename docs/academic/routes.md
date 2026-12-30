---
module: academic
domain: navigation
content_type: Reference
status: canonical
updated_on: 2026-11-20
owner: frontend-team
audience: humans-and-agents
---

# Find Academic setup and configuration routes

TL;DR: `/academic/setup` is the guided configuration workspace; the nine existing sidebar settings remain independent destinations.
Use `academicPaths` and `academicPermissions` from `src/constants/academic-menu.ts` instead of duplicating route or permission strings.

## Guide and shell

`/academic/dashboard` mounts `src/screens/academic/academic-image-dashboard.tsx`, which loads the Balanced staff dashboard under `src/screens/academic/dashboard-balanced/` or the verified personal dashboard under `src/screens/academic/dashboard-design/`.
Staff navigate between Overview, Analytics and Checklist using the optional `tab` query parameter. The optional `standardId` and `divisionId` filters are validated against server-returned authorized choices. Division is available only after a class is selected. The dashboard reuses the existing permission-filtered section catalogue.
The dashboard requires `ShikshaMitra.Module.Academics` and `Academics.Dashboard.View`.
Its section catalogue reuses existing route constants and checks each destination's exact View grant and module-navigation visibility.
Role ordering does not grant access.
Verified personal dashboards omit staff workflow links.
No additional routes or top module-name strip are introduced.

Ordinary Academic pages use the protected application layout, dashboard shell, and module navigation.
The Academic layout in `src/app/(auth-route)/academic/layout.tsx` checks the initialized permission state and Academic route access before rendering module content.
The standalone guide route in `src/app/academic/setup/page.tsx` uses `AuthRouteLayout` and the shared setup workspace, matching the Initial Setup flow outside the dashboard shell.
The first-visit gate is school-wide; manual reopening remains available after the initial visit.

## Included settings

| Catalogue key | Existing route | Owning manager under `src/screens/` |
| --- | --- | --- |
| `subjects` | `/academic/curriculumSetting/subjectCreation` | `academic/curriculum-management/setting/subjectCreation/index.tsx` |
| `elective-groups` | `/academic/curriculumSetting/electiveGroupCreation` | `academic/curriculum-management/setting/electiveSubjectSetting/index.tsx` |
| `weekly-lectures` | `/academic/timetableSettings/weeklyLectures` | `academic/timetable-schedule-management/settings/components/weeklyLectures/weeklyLectures.tsx` |
| `lecture-slots` | `/academic/timetableSettings/lectureSlots` | `academic/timetable-schedule-management/settings/components/lectureSlots/lectureSlots.tsx` |
| `homework-types` | `/academic/homeworkSettings/homeworkTypes` | `academic/homework-assignment-management/setting/homeworkType/index.tsx` |
| `assignment-types` | `/academic/homeworkSettings/assignmentTypes` | `academic/homework-assignment-management/setting/assignmentType/index.tsx` |
| `rubrics` | `/academic/homeworkSettings/rubricConfig` | `academic/homework-assignment-management/setting/rubricConfig/index.tsx` |
| `grading-scales` | `/academic/examinationSetting/gradeScaling` | `examination/settings/gradeScaleManagement/gradeScaling.tsx` |
| `exam-types` | `/academic/examinationSetting/examTypes` | `examination/settings/examAssessmentTypeSetting.tsx/examTypeSetting/examTypeSetting.tsx` |

## Daily timetable

`/academic/newTimetable` opens the weekly timetable by default. `?view=class` and `?view=teacher` open the corresponding Daily Timetable views. The views share the school date (`date=YYYY-MM-DD`) and optional class (`standardId`) query parameters under the existing Timetable Management permission guard.

## Permission and query behavior

The guide filters available settings using their existing navigation and action grants.
Each manager retains its View/Add/Delete checks; embedding does not grant another capability.
The backend remains responsible for authorization on every request.

Guide stage and setting selection use URL query parameters so reload and browser navigation restore the visible destination.
Lecture Slots preserves those parameters when opening `action=add`, `edit`, `view`, or `assign`.
Closing a Lecture Slots form removes its action/record context while retaining the guide position and unrelated query parameters.

## Excluded and inactive surfaces

Calendar Settings and the five LMS settings are outside this guide because their navigation entries are inactive.
Existing Calendar operations, operational Academic pages, and their own route guards retain their current ownership.

The deferred LMS, quiz, activity dashboard, activity management, gradebook and performance-tracking routes return the application's not-found response even when opened by direct URL. Their screen code is preserved for future implementation, and the operational Academics navigation remains available.

`/academic/report-exports/[jobId]` is a contextual report recovery route. It opens from a download link when the authenticated report service reports an expired, unavailable or pending file. The report API checks the signed-in requester before returning status or recovery controls.

## Academic notifications

## Student Diary

`/academic/student-diary` is the staff-only Student Diary workspace under Curriculum. The page lists students in the caller's backend-authorized scope; row actions open the remark history or create a remark. `/academic/curriculumSetting/remarkCategories` manages categories. Staff access comes from role permissions and assigned class or subject scope; principals and school administrators have school-wide scope. Parents and students use the mobile app; there is no staff mobile route.

## Academic notifications

`/academic/notification` opens the Rules workspace under **Academics → Notifications**. It requires `Academics.Notification.View`, and the Configure action requires `Academics.Notification.Add`. The category filter accepts older links using `tab=curriculumManagement`, `tab=timetable`, `tab=homeworkAssignment`, or `tab=examination`.

`/academic/notification?view=templates` opens Templates on the same route. The event and template list scope are stored as `templateEvent` and `templateScope`. The View permission allows inspection and sample preview. Draft creation, editing, publishing, restoration, and test send require Add. Deleting a draft requires `Academics.Notification.Delete`. Actions also require write access to the template's medium or the whole school.

Delivery History uses `/academic/notification?view=history`. An operation link supplies `operation`. A record link supplies `eventKey`, `sourceType`, and `sourceId`. History requires View and server-verified access to the Academic record. Cancelling pending work requires Add and access to the operation.

Homework and Assignment rows in **Evaluation & Feedback** at `/academic/gradingAndFeedback` can show **Send reminder** for an unsubmitted student. The action needs `Academics.Notification.View`, `Academics.Notification.Send`, and a supported source integration. The source API still checks access to the task and the selected student.

The dashboard notification bell opens the signed-in user's inbox on school routes. It uses the same drawer for a browser-push launch.
Do not add inactive LMS placeholder forms to setup or label them as saved configuration.
