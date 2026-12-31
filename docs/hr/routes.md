---
module: hr
domain: routes
content_type: Reference
status: canonical
updated_on: 2026-12-27
owner: frontend-team
audience: humans-and-agents
---

# Find HR routes and permissions

TL;DR: use this page to map HR menu entries, App Router pages, and frontend permission gates.
Verify `src/constants/hr-menus.ts` before treating a page as active navigation.

## Route map

School CPD opens at `/hr/professional-management/school-cpd` for the exact CPD setup, record, review or worksheet actions, subject to the server's current workspace capabilities.
Current requests use `school-cpd-api.ts`, `teacher-performance-pilot-api.ts`, `appraisals-api.ts` and `appraisal-insights-api.ts`.
The retired appraisal workspace retains formatting types in `professional-management-contracts.ts` without registering legacy endpoints.
The account menu exposes `/dashboard/my-attendance`, `/dashboard/my-payslips` and `/dashboard/my-training` using their personal capability responses.
My Leave continues through `/dashboard/my-leave`.

The route map is frontend integration truth, not backend product truth:

| Area                      | Routes                                                                                                  | Frontend permission                                                        |
| ------------------------- | ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Dashboard                 | `/hr/dashboard`                                                                                         | `HR.Dashboard.View`                                                             |
| Staff Directory           | `/hr/employee`                                                                                          | `HR.Employee.EmployeeList`                                                 |
| Staff Onboarding | `/hr/employee/onboarding` | HR and Staff visibility plus `HR.Employee.EmployeeOnboarding.View`. Invitations use Add, status and link changes use Edit, and deletion uses Delete. Directory access is independent. |
| Staff finalization | `/hr/employee/onboarding/{applicationId}/finalize` | Inherits the Staff Onboarding guard and requires `HR.Employee.EmployeeOnboarding.Finalize`. Salary and statutory write permissions remain independent. |
| Public staff application | `/employee-application#token=...` | The invitation authorizes the public form. Keep the fragment private. |
| I-card                    | `/hr/i-card`                                                                                            | `HR.Employee.ICard.View`                                                   |
| Events and holidays | `/hr/events-holidays` redirects to `/calendar/view` | Calendar and Calendar View visibility apply at the destination. The calendar API enforces `HR.Calendar.View`. |
| Staff holidays | `/hr/holiday` redirects to `/hr/calendars` | The bookmark uses the same `HR.Policies.Calendars` guard as Work Calendars. |
| Document settings         | `/hr/setting`                                                                                           | `HR.Employee.Setting.DocumentTypes`                                        |
| Payroll overview          | `/hr/payroll`                                                                                           | `HR.PayrollManagement.Overview`                                            |
| Payroll dashboard | `/hr/payroll/dashboard` | In addition to payroll module visibility, both `HR.Dashboard.View` and `HR.PayrollManagement.Dashboard.View` are required. Renders the Payroll Overview screen. |
| Run payroll | `/hr/payroll/run-payroll` | `HR.PayrollManagement.RunPayroll.View` for the register or `.ReviewSection` for the assigned section inbox only. Submission, lock, audit and adjustment actions have separate grants. |
| Payslip & statement settings | `/hr/payroll/setting/payslip-statement-settings` | Payroll Settings visibility plus `HR.PayrollManagement.GenerateSalarySlip.View`; editing uses `.Add` and server HR-wide scope. |
| Monthly Payslips          | `/hr/payroll/payslip-generation`      | `HR.PayrollManagement.GenerateSalarySlip.View` |
| Salary payments | `/hr/payroll/payslip-generation?view=payments` | `HR.PayrollManagement.GenerateSalarySlip.View` is required throughout. Recording and reporting issues require its `.Add` action. Bank sheets also need `HR.PayrollManagement.PayrollStructure.Add` and `HR.Employee.EmployeeList.Edit`. Resolution requires `Finance.Accounts.Reconciliation.View`, `Finance.Accounts.Reconciliation.Add` and server-confirmed eligibility. |
| Employee Statements       | `/hr/payroll/employee-statements`     | `HR.PayrollManagement.GenerateSalarySlip.View` and `HR.Reports.View` |
| School Payroll Register   | `/hr/payroll/school-payroll-register` | `HR.PayrollManagement.GenerateSalarySlip.View` and `HR.Reports.View` |
| Staff salaries      | `/hr/payroll/structure/{employeeId}/edit`                                            | `HR.PayrollManagement.PayrollStructure` plus Compensation View or Manage   |
| Payroll settings          | `/hr/payroll/setting`, `/hr/payroll/setting/*`                                                                                 | `HR.PayrollManagement.Settings.*`                                          |
| Approval Workflow | `/hr/payroll/setting/approval-workflow` | Run Payroll `.View` and `.ManageWorkflow`; the server checks school-wide scope. |
| Salary templates          | `/hr/payroll/setting/salary-templates`, `/hr/payroll/setting/salary-templates/new`, `/hr/payroll/setting/salary-templates/{templateId}` | `HR.PayrollManagement.Settings.SalaryTemplates.*`                          |
| Professional tax          | `/hr/payroll/setting/professional-tax`                                                                  | `HR.PayrollManagement.Settings.ProfessionalTax.*`                          |
| Statutory schemes         | `/hr/payroll/setting/statutory-schemes`                                                                 | `HR.PayrollManagement.Settings.StatutorySchemes.*`                         |
| Attendance dashboard      | `/hr/attendance-dashboard`                                                                              | `HR.AttendanceAndLeave.Dashboard.View`                                     |
| Device attendance         | `/hr/biometric-attendance`                                                                              | `HR.AttendanceAndLeave.BiometricAttendance`                                |
| Device import bookmark | `/hr/biometric-integration` redirects to `/hr/biometric-attendance` | Same Device Integration permissions |
| Attendance register       | `/hr/attendance-tracking`                                                                               | `HR.AttendanceAndLeave.AttendanceTracking`                                 |
| Mark attendance           | `/hr/manual-attendance`                                                                                 | `HR.AttendanceAndLeave.MarkAttendance`                                     |
| Shift management          | `/hr/attendance-setting/shiftManagement`                                                                | `HR.AttendanceAndLeave.Setting.ShiftManagement`                            |
| Leave center and requests | `/hr/leave-center`, `/hr/apply-leave`, `/hr/leave-approvals`, `/hr/leave-balance`                       | `HR.LeaveManagement.LeaveCenter`                                           |
| Leave policies            | `/hr/leave-policies`                                                                                    | `HR.LeaveManagement.Setting.LeavePolicy`                                   |
| Policies & Rules overview | `/hr/policies` | Existing HR and Policies & Rules group grants. Each destination and review section also checks its owning access. |
| Policies                  | `/hr/calendars`, `/hr/payrollPolicies`, `/hr/attendance`, `/hr/assignments`    | `HR.Policies.*`                                                            |
| Staff Appraisals | `/hr/professional-management/appraisals` | Any exact `HR.PerformanceManagement.Appraisal` action (Manage, Self, Review or Resolve) |
| Staff development | `/hr/professional-management/my-work`, `/hr/professional-management/cpd-verification`, `/hr/professional-management/pilot-setup` | Exact `HR.PerformanceManagement.Pilot.*` actions per destination |
| Reports                   | `/hr/reports`                                                                                           | `HR.Reports`                                                               |
| Notifications             | `/hr/hr-notification`                                                                                   | `HR.Notification`                                                          |

## Breadcrumb hierarchy

HR uses inline `CustomBreadcrumbs` without the redundant `HR/Staff` prefix. The final item is
current-page text. Ancestors use route constants or existing guarded return callbacks for
unsaved forms; never expose record IDs, raw route segments, or duplicate destinations.

| Page family | Breadcrumb pattern |
| --- | --- |
| HR dashboard, Staff Directory, onboarding list, Policies & Rules overview | Current page |
| Work Calendars, Attendance Policies, Payroll Policies, Leave Policies, Policy Assignments | Policies & Rules → Current page |
| Staff profile / add / update | Staff Directory → Current page |
| Staff I-Card list / Document Types | Current page; Staff Directory is a sibling |
| I-card template editor | Staff I-Card → Create Staff I-Card / Update Staff I-Card (existing Back callback) |
| Onboarding application | Staff Onboarding → Candidate application |
| Payroll | Payroll Management (`/hr/payroll`) → Current page |
| Run Payroll register and section inbox | Payroll Management returns to the selected month when the user has Payroll Overview access. Otherwise the header shows only Run Payroll. |
| Salary template editor | Payroll Management → Salary Templates → Create / View / Edit |
| Salary editor | Payroll Management → Staff Salaries (staff query retained) → Set Up Salary |
| Attendance | Attendance Management (`/hr/attendance-dashboard`) → Current page |
| Leave detail / balance / approvals | Leave Center (`/hr/leave-center`) → Current page |
| Report templates and designer | Reports → Report templates → Create / Edit template |
| Report generation / result | Reports → Choose template (for options) → Current page |
| Staff Appraisals | Performance Management → Staff Appraisals |
| Staff development | Performance Management → My Work, CPD Verification, or Development Setup |

The former appraisal workspace routes redirect to Performance Management.
The landing screen resolves the available destination from the current exact actions.
Staff with only School CPD setup or record access land on School CPD.

Payroll Settings and Policies & Rules each have a task landing page.
Self-service Dashboard / My Leave breadcrumbs keep their existing non-HR behavior.
Staff Directory uses exact active-path matching so onboarding does not select both entries.
Staff Onboarding appears before Staff Directory; routes, grants, and shortcuts are unchanged.
HR route-loading fallbacks show progress only; the owning screen supplies the single header.

## Partial routes

These routes require source verification before product claims:

| Route                     | Status                                                             |
| ------------------------- | ------------------------------------------------------------------ |
| `/hr/attendance-notification` | Redirects to the guarded Attendance tab at `/hr/hr-notification?tab=attendanceLeave` for school-wide email rules and delivery history. |
| `/hr/payroll/setting/tds` | Inactive setup destination with no staff lookup or writes. The register link requires both payslip and report View. |
| `/hr/training`            | Redirect to School CPD                                             |
| `/hr/performance`         | Redirect to Performance Management                                 |
| `/hr/events-holidays/request` | Redirect to Calendar View |

## Permission rule

Frontend permission names are gates for navigation and actions.
Backend permission constants remain canonical for security.
Compare with `../../../Shikshamitra-BE/docs/modules/hr/references/permissions.md` before changing permission names.

## Staff terminology and policy navigation

HR labels use Staff, including Staff Directory, Staff Onboarding, Staff Profile, and Staff Code.
Technical routes, API fields, and permission keys keep their employee identifiers.
Policies & Rules starts with Overview, followed by Work Calendars, Attendance Policies, Leave Policies, Payroll Policies, and Policy Assignments.
The Overview shortcut is `Alt+H+Y+0`.
Existing routes and shortcuts remain available for direct access.
The standalone `/hr/effective-preview` page is removed and returns the standard not-found response without a redirect.
Holiday Impact is not a visible workspace tab; holiday services and backend permissions remain available.

## Reporting views

Reporting has two nested destinations: Reports and Templates.

| Destination | Route |
| --- | --- |
| Reports, the default landing page | `/hr/reports` |
| Template management | `/hr/reports/templates` |
| Generate, step 1: choose a published template | `/hr/reports/generate` |
| Generate, step 2: reporting options | `/hr/reports/generate/[templateId]` |
| Captured result | `/hr/reports/runs/[runId]` |
| Create or customize a template | `/hr/reports/templates/new`, with optional `copyFrom` |
| Edit an owned or managed template | `/hr/reports/templates/[templateId]/edit` |

The former tab/mode query URLs are replaced without redirects.
Template category, library, search, page, and pageSize stay in the URL.
Report history uses URL-backed page and pageSize.
Generation carries chooser filters into the options URL and restores them on Back.
A built-in definition opens the designer only through Customize a copy.
Personal design requires Build; school management requires ManageTemplates; preview additionally requires Build.

## HR table coverage

Audit primary pages and reachable employee drawers against [the table checklist](./references/hr-table-coverage.md).
Keep reporting library, designer, generation and fixed result routes separate.

## ESIC policy settings

`hrPaths.payroll.settings.esiPolicies` opens `/hr/payroll/setting/statutory-schemes?view=policies` in the existing Statutory Schemes area.
ESIC Setup and ESIC Policies are URL-backed tabs gated by exact Statutory Schemes View permission.
Policy writes additionally require Edit, Activate, ConfigureCalculation and school-wide scope.
Template and salary editors use the selection catalogue through their own permissions without exposing policy management.

Finalize actions in Staff Onboarding list/detail navigate to the application-specific subpage. Its thin App Router entry lives in `src/app/(auth-route)/hr/(Employee)/employee/onboarding/[applicationId]/finalize/page.tsx`; the owning reader is `src/screens/hr/employee-onboarding/finalize-page.tsx`, and `FinalizeWorkflow` in the existing screen file owns the single form implementation. There is no additional sidebar destination. Return links accept only the same-origin Staff Onboarding path and known list/detail query fields; they never carry staff, statutory or salary draft values. The selected academic year stays in the existing global scope store; page navigation does not change it.

## Employee Work Shifts

The existing /hr/attendance-setting/shiftManagement route is labelled Work Shifts.
Employee profiles expose a Work Schedule section for current, upcoming and historical assignments.
Catalogue actions use HR shift grants, while schedule actions use employee View/Edit grants.
