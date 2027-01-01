---
module: academic
domain: validation
content_type: Troubleshooting
status: canonical
updated_on: 2026-11-20
owner: frontend-team
audience: humans-and-agents
---

# Validate Academic guided setup

TL;DR: verify guide persistence and authorization separately from the existing settings forms, then smoke-test the completed flow in the Codex in-app browser.
Do not report a check as passed unless it ran against the current implementation.

## Student Diary checks

Run `npm run ts` for the workspace, category manager, and RTK Query client. In an authorized school session, verify server-paged roster search, student history paging, Save draft versus Post remark, hidden draft visibility in family/student feeds, posting an existing draft to all linked family/student accounts, timeline/status rendering, and category archive. Verify role permissions plus class/subject scope, school-wide principal/administrator scope, and that no subject selector, guardian selector, employee-access screen, or next-step field appears. Parent acknowledgement/reply and student read-only behavior are mobile flows; verify them in the mobile app against the migrated API. These checks are not a substitute for stage acceptance with the intended staff and linked-family accounts.

## Local checks

Locked elective corrections: run focused Vitest tests under `assignElectiveSubject/hooks/useLockedElectiveCorrection.test.tsx` and `components/electiveAssignmentColumns.test.tsx`. They cover capability-gated actions, no confirmation before preview, exact reviewed payloads, and stale-review recovery without losing drafts. Browser acceptance covers subject/preference edits, review warnings, confirmation, cancellation, busy locks, keyboard focus, mobile layout, and both themes. [Backend tests](../../../Shikshamitra-BE/docs/modules/academic/testing.md#elective-late-admissions) cover persistence, authority, impacts and immutable records separately.

Timetable conflict formatting is covered by `src/components/timetable/timetableValidationIssues.test.ts`: teacher and room conflicts include the competing year/board/medium, while legacy responses retain the existing fallback. Run it with `AssignTeacherDialog.reassignment.test.tsx` to protect the production teacher dialog's allocated options and error flow. Browser acceptance should distinguish the currently selected academic context from the context named in the conflict; changing the displayed board or medium must not bypass a teacher's published booking.

Run from the frontend repository root:

```powershell
npm run ts
npm test -- src/screens/academic/setup
npm run docs:check
git diff --check
```

On Windows, the repository's focused Vitest bootstrap is available when required:

```powershell
node --require ./src/test/patch-vite-windows-net-use.cjs ./node_modules/vitest/vitest.mjs run src/screens/academic/setup --pool=threads
```

Run ESLint with `--max-warnings=0` against changed guide, embedding, route, client, and manager files.
Run the existing tests for any owning form, validator, mapper, or API client changed by the implementation.

## Focused evidence

For Insights, run the response/API tests and the screen's model, context and visualization tests:

```powershell
npx vitest run src/redux/academicAPI/academicInsightsResponse.test.ts src/redux/academicAPI/academicInsightsApi.test.ts src/screens/academic/insights
npx vitest run src/screens/academic/dashboard-design
npx vitest run src/screens/academic/dashboard-balanced
```

These cover strict response parsing, exact scope parameters, cache separation by identity/context/child, mutation refresh, permission filtering, role ordering, context switching and accessible chart alternatives.
The context-hook tests also verify requests start while dashboard code is pending, fresh return visits avoid another request, and a return after one minute retains the snapshot while revalidating.
Run `npx playwright test --config e2e/academic/academic-insights.config.mjs academic-dashboard-loading.spec.ts` for delayed initial loading, reduced motion, desktop/light and phone/dark layouts, retained cards during refresh, and same-scope cached navigation.
Both code-loading and data-loading placeholders use `AcademicInsightsSkeleton`: four metric cards followed by mapping, progress, timetable and list previews, with one busy status and no interactive placeholder controls.
Overview tests verify semantic metric definitions, role-supplied priority and genuine zero values without exposing links or substituting sample counts. Progress-headline tests verify the server aggregate instead of the preview average and omit an unavailable aggregate.
Separate dashboard tests cover exact administrator image order, unchanged priorities for other roles, authoritative mapped totals, null/zero timetable counts, compact lesson summaries, numeric donut legends, source dates/values, read-only templates and five audit rows.
Dashboard browser cases assert the three staff tabs, chart-free Overview and Checklist, Analytics charts, dependent class and division filters, global context reset, preserved tab/filter state, role-aware workflow permissions, linked students and responsive layouts in both themes. Personal dashboard presentation tests remain applicable.
`src/components/chart/chart-sizing.test.tsx` covers forwarding pixel frame heights to the chart renderer, including conflicting options and adaptive CSS heights.
Browser chart checks compare every rendered SVG against its visible frame and verify that donut labels expose real counts and percentages.
Scatter presentation tests cover padded data domains, genuine zero values and escaped names with both coordinates in the tooltip.
Browser acceptance must also exercise real dashboard rendering in both themes at desktop and phone widths, permitted workflow links, empty/error retry, linked children and absence of the top module-name strip.
Use synthetic fixtures for browser evidence; they are not production fallbacks.
For a focused synthetic Balanced dashboard preview, start `node node_modules/vite/bin/vite.js --config e2e/fixtures/academic-dashboard-balanced/vite.config.mts` and run `node e2e/fixtures/academic-dashboard-balanced/check.mjs`. This mounts the real dashboard entry and verifies the class/division choices, scoped tabs, chart placement, workflow arrows, card help and responsive layout against synthetic API responses.

| Surface | Test ownership |
| --- | --- |
| Catalogue, permitted positions, and review model | `src/screens/academic/setup/academic-setup-model.test.ts` |
| Dashboard section shape validation, real zeros, and malformed-response errors | `src/redux/academicAPI/academicDashboardApi.response.test.ts` |
| Non-finite health scores and unavailable versus valid zero presentation | `src/screens/academic/components/command-center/AcademicHealthScoreCard.test.tsx` |
| Tenant-separated client caches, explicit visit writes, and stale-save cache retention | `src/redux/academic-setup/api.test.ts` |
| Automatic visit race, unmount cancellation, resume URLs, and failed deferrals | `src/screens/academic/setup/academic-setup-persistence.test.tsx` |
| Real form state blocking and form retention during status refresh/failure | `src/screens/academic/setup/AcademicSetupWorkspace.test.tsx` |
| Normal-route entry and exact menu/route permission checks | `src/screens/academic/setup/AcademicSetupEntry.test.tsx` and `src/utils/academic-navigation-access.test.ts` |
| Retained create actions, standalone header, dirty/busy reports, and selected class scope | `src/screens/academic/setup/embedding/academic-setup-embedding.test.tsx` |
| Lecture Slots query preservation on open and close | `src/screens/academic/setup/embedding/lecture-slot-action-location.test.ts` |
| Embedded Lecture Slots browser Back, discard, and busy-close behavior | `src/screens/academic/setup/embedding/useLectureSlotsNavigation.test.tsx` |
| Existing subject form validation and dirty-close behavior | `src/screens/academic/curriculum-management/setting/subjectCreation/subjectForm.test.tsx` |
| Real reusable rubric draft and publish behavior | `src/screens/academic/homework-assignment-management/setting/rubricConfig/rubricConfigForm.test.tsx` and `useRubricTemplateSave.test.tsx` in that folder |

Academic E2E inventory lives in `docs/testing/module-inventory.json` and `tests/catalog/academic.yaml`.
Update the catalogue before adding or changing Academic automation.
Use `npm run test:e2e:academic:smoke -- --list` to verify focused discovery, then run the relevant scenarios and `npm run test:e2e:all-reports` when E2E coverage changes.
Classify failures using `docs/testing/BUG_CLASSIFICATION_POLICY.md` without weakening assertions or treating baseline failures as guide regressions.

## Browser acceptance

- A school with no recorded configuration visit opens the guide for an authorized user; another user in that school does not receive a repeated automatic opening after the visit is recorded.
- Leaving setup for the Academic dashboard renders valid empty metrics without `NaN`; malformed section responses expose unavailable/retry and recover when valid data returns.
- Manual reopening works and restores saved guide position/deferred choices.
- All nine included managers expose their existing permitted actions and real fields; inactive Calendar and LMS settings are excluded.
- Form validation failures preserve values and prevent misleading configuration completion.
- Inline dirty/busy forms block guide navigation, while modal forms retain their existing close guard.
- Lecture Slots actions retain guide stage/setting query parameters; closing returns to the same setting.
- Timetable review states the current class scope and refreshes after real configuration changes.
- Loading, permission errors, concurrency failures, and retries keep the guide shell stable.
- Switching peer tabs in all four settings stages retains heading, tab, footer, and main-scroll positions during a delayed save and after navigation.
- At 390 by 844, 768 by 1024, and 1440 by 900 pixels, keyboard focus, footer access, tables, dialogs, and document overflow behave correctly in light and dark themes.

Run automated checks before the final Codex in-app browser confirmation.
Keep source checks, automated results, browser evidence, and any unverified environments separate in delivery notes.

Division room sync: run the `useDivisionRoomDefaults*.test.tsx`, `roomAssignmentDefaults.test.ts`
and `AssignRoomDialog.defaults.test.tsx` tests under `src/components/timetable`.
The synthetic browser regression runs with
`npx playwright test --config e2e/academic/timetable-room-sync.config.ts`.
It uses the production division form, RTK Query clients and timetable board to check
`B101` to `B2222`, drag-and-drop, reopening the builder and preservation of saved lecture overrides.
Its local API does not establish deployed staging acceptance.

## Report recovery checks

Run `npm test -- src/screens/academic/components/reports/AcademicReportRecoveryScreen.test.tsx src/app/api/academic-reports` for explicit generation, duplicate click protection, owner-keyed requests, and the authenticated attachment and recovery responses. In the browser, open an expired notice, confirm the queued status, and download the replacement after it is ready.

## Shared notification bell checks

Run `npm test -- src/redux/hr/notification-history-api.test.ts src/components/notification-inbox` for owner isolation, cache reuse, commands and refresh after a settings change with both counters stalled.
Run the [HR navigation fixture](../../e2e/hr/hr-navigation-performance.guest.spec.ts) with the Chromium guest project to verify the button, inbox and dashboard independently while their requests are held.

## Personal notification preference checks

Run the focused `notification-preferences.test.tsx` Vitest file for linked-student writes, draft retention and conflict recovery. The Rules browser fixture saves and reloads the channel and quiet-hour choices from the notification bell and checks the dialog at phone, tablet and desktop widths.

## Browser notification checks

The rule client tests cover academic scope and paging parameters, owner-isolated cache keys, stale rule saves, and commands blocked after an account change. Run `npm test -- src/redux/academic-notifications/api.test.ts src/redux/service.auth-session.test.ts`.

Run `npm test -- notification-rule-drawer.test.tsx` to verify the **Daily digest time** field and saved cutoff for submission and chapter progress digests, along with validation and saving of the explicit milestone percentage. The same tests check the weekly summary’s default weekday and the saved school-local weekday and cutoff.

Run `npm test -- src/screens/academic/AcademicNotification src/components/notification-inbox` for the workspace and inbox, including safe links, separate read and acknowledgement, and account switching. Run `npx playwright test --config e2e/academic/academic-notification-rules.config.mjs` for scoped Rules, template publication, Delivery History and the personal inbox at a phone viewport with the synthetic school. The retry cases verify the selected attempt ID, queued status, retained failure evidence and conflict recovery. Approval cases open an assigned request from the queue, review samples, confirm approval or rejection, and verify that a changed request loses its Approve action.

The same Playwright config checks school-wide starter draft creation for the selected event, retry after a failed request, repeat setup, and preservation of saved template wording at phone and desktop widths.
The rule-to-template scenario also verifies coverage for the current recipients, channels and fallback language. It checks both choices in the unsaved-changes confirmation and verifies that the Templates workspace opens for the same event and scope.
The channel setup scenario distinguishes configured, pending and unavailable setup status before saving, and verifies that staff can save a disabled rule while setup is pending.
The workspace scenario checks that Rules, Templates, and Delivery History remain usable at phone width without a passive warning when the catalogue reports paused processing.

The unavailable-event case checks the source explanation in the Rules table and configuration drawer. It verifies the disabled Enabled switch and readable drawer content at phone, tablet and desktop widths.

The WhatsApp approval case publishes a revision, links it to a synthetic provider, submits for approval and refreshes its status. It checks phone, tablet and desktop layouts and queues a sample test after approval. The approval panel unit cases cover a view-only staff account and a changed provider binding.

Run `npm test -- src/components/academic-notification-action` for reviewed sends, repeated confirmation clicks, changed reviews, and interrupted confirmation retries. The focused Playwright config also verifies that a reminder from the Homework evaluation table supplies exactly the selected student, shows a pause notice when confirmation reports paused processing, and opens the queued operation. This scenario uses a synthetic source and sends only to the fixture API.

The reviewed-send checks exercise a queue pause that starts or ends between preview and confirmation. The dialog shows the latest pause status and retains the queued operation link.

`e2e/academic/academic-notifications.spec.ts` checks the saved template preview, the test-send confirmation, the linked operation's queued and delivered states, and the sample in the personal inbox at the three standard viewport sizes. It uses the same focused Playwright config and the synthetic delivery fixture.

Run `npm test -- src/components/academic-notification-action src/screens/academic/student-academic-360` to check Student Academic 360 recipient defaults, explicit relationship selection, published template selection and review invalidation when the audience changes. Browser acceptance should open each action from a saved student drawer and verify the child identity, meeting request wording, channel exclusions and return to the student after closing the composer.

The main-contact checks cover the single-student Records link, the unsaved-review guard and guidance without Records permissions. The homework browser fixture verifies that a missing primary guardian produces no confirmation or Records link for the scoped send-only account.

Run `npm test -- LessonDiaryDetailsDrawer.presentation.test.tsx` to verify that a submitted diary opens the shared preview with the exact selected teacher or reviewer and a draft hides both actions.

```powershell
npm test -- src/hooks/notifications src/redux/auth/load-session.test.tsx src/redux/auth/load-session-recovery.test.tsx
npx eslint --no-config-lookup --global self --global URL --global MessageChannel --global setTimeout --global clearTimeout --rule "no-undef:error" --rule "no-unused-vars:error" public/notification-sw.js --max-warnings 0
npx playwright test --config e2e/academic/academic-notification-push.config.mjs
```

The synthetic school fixture verifies opt-in and opt-out in the authenticated desktop browser.
It verifies that the same-origin notification launch URL opens the drawer at a mobile viewport.
The signed-out launch fixture verifies that the inbox opens after school sign-in and clears the launch flag. The service-worker test covers the dashboard fallback while a public admission form is open and while an open dashboard is still loading its inbox.
It also verifies iPad Home Screen guidance, retries after temporary status failures, and explicit opt-in after a subscription expires.
The session-expiry fixture rejects enrollment with HTTP 401 and checks that local device enrollment is removed before the user returns to sign-in.
The student message stays inside the authenticated application.
Physical Android delivery and iPhone Home Screen permission and delivery need a configured test school and real devices.

## Operational read regressions

Homework calendar regression: `e2e/academic/homework-calendar.spec.ts` runs with `node node_modules/@playwright/test/cli.js test --config e2e/academic/homework-calendar.config.mjs`. It checks the 29 October publish / 30 October midnight due payload, publishing from India/UTC/Los Angeles browsers at desktop/tablet/phone widths, one-toast calendar rejection with retained input, and division-vacation picker rules. The isolated API uses synthetic data; backend application tests verify real validation separately. Unit coverage includes `src/utils/learning-task-date-time.test.ts`, the homework serialization test, shared picker tests and query-hook error ownership tests.

Elective late admissions: run the state, column and save-payload tests under `src/screens/academic/curriculum-management/assignElectiveSubject`. The isolated browser regression runs with `node node_modules/@playwright/test/cli.js test --config e2e/academic/elective-late-admission.config.mjs` and covers desktop, tablet and dark phone layouts; admission after locking, discard, keyboard assignment, saving only editable students, final locking and reload. Its synthetic API does not establish deployed acceptance; backend enforcement is tested separately in the [backend testing guide](../../../Shikshamitra-BE/docs/modules/academic/testing.md).

The [backend read reference](../../../Shikshamitra-BE/docs/modules/academic/references/ui-read-performance.md) maps service/provider coverage and its limits.
Frontend regression sources cover query ownership and UI behavior:

| Concern | Test source |
| --- | --- |
| Workspace page arguments, global options and complete filtered export | `src/screens/academic/course-management/lessonPlan/hooks/use-lesson-plan-workspace.test.tsx`, `src/screens/academic/course-management/lessonPlan/hooks/use-lesson-workspace-export.test.ts` |
| Lesson Logs save, duplicate handling, eligibility, access and date changes | `src/screens/academic/course-management/lessonPlan/components/LessonLogsTab.test.tsx`, `src/screens/academic/course-management/lessonPlan/lessonPlanTabQueries.test.ts` |
| Lesson Log Heatmap status and reason labels, stacked assignments, retry, and administrator and reporting manager access | `src/screens/academic/course-management/lessonPlan/components/LessonLogHeatmapTab.test.tsx`, `src/redux/auth/auth-permission-overrides.test.ts` |
| Rubric server paging, on-demand detail and evaluation refresh | `src/screens/academic/homework-assignment-management/setting/rubricConfig/hooks/useRubricTemplateList.integration.test.tsx`, `src/screens/academic/homework-assignment-management/setting/rubricConfig/hooks/useRubricTemplateDetails.integration.test.tsx`, `src/screens/academic/homework-assignment-management/marksAndFeedback/useRubricEvaluationQueries.integration.test.tsx`, `src/screens/academic/homework-assignment-management/marksAndFeedback/rubricSaveRefresh.integration.test.tsx` |
| Room page controls, tab/query ownership and summary reads | `src/screens/academic/timetable-schedule-management/roomAvailability/room-paging.integration.test.tsx`, `src/screens/academic/timetable-schedule-management/roomAvailability/room-query-ownership.test.tsx` |
| Native file responses, polling cancellation and preview reopening | `src/redux/academicAPI/AcademicReportApi.download.test.ts`, `src/screens/academic/components/reports/useAcademicReportDownload.test.tsx`, `src/screens/academic/components/reports/report-preview-lifecycle.test.tsx` |
| Curriculum history saved filters, backend key casing, failed/malformed detail reads, loading and late-response protection, existing PDF reuse | `src/screens/academic/curriculum-management/reports/curriculum-report-history.test.tsx` |
| Student detail paging, query serialization and cache reuse | `src/screens/academic/student-academic-360/components/StudentAcademic360Drawer.test.tsx`, `src/redux/academicAPI/StudentAcademic360Api/studentAcademic360Api.test.ts` |
| Grouped elective readiness and cached published seating | `src/screens/examination/scheduleExam/components/use-elective-readiness.test.tsx`, `src/screens/examination/seatingPlan/guided/published/use-published-seating-data.cache.test.tsx` |

Run these focused groups from `Shikshamitra-FE`:

```powershell
node --require ./src/test/patch-vite-windows-net-use.cjs ./node_modules/vitest/vitest.mjs run src/screens/academic/course-management/lessonPlan/components/LessonLogsTab.test.tsx src/screens/academic/course-management/lessonPlan/lessonPlanTabQueries.test.ts --pool=threads
node --require ./src/test/patch-vite-windows-net-use.cjs ./node_modules/vitest/vitest.mjs run src/screens/academic/course-management/lessonPlan/hooks/use-lesson-plan-workspace.test.tsx src/screens/academic/course-management/lessonPlan/hooks/use-lesson-workspace-export.test.ts src/screens/academic/timetable-schedule-management/roomAvailability/room-paging.integration.test.tsx src/screens/academic/timetable-schedule-management/roomAvailability/room-query-ownership.test.tsx --pool=threads
node --require ./src/test/patch-vite-windows-net-use.cjs ./node_modules/vitest/vitest.mjs run src/redux/academicAPI/AcademicReportApi.download.test.ts src/screens/academic/components/reports src/redux/academicAPI/StudentAcademic360Api/studentAcademic360Api.test.ts src/screens/academic/student-academic-360/components/StudentAcademic360Drawer.test.tsx --pool=threads
```

For final browser acceptance, check filtering/sorting and later pages, badge counts, older audit/student records, all-filtered table exports and report preview close/reopen.
Navigate away during export polling and confirm a late response does not download a file or reopen UI.
Check one authorized and one denied context without changing permission grants.
Record the actual commands and browser results separately; these test maps do not establish a passing run.
