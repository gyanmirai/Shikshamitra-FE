---
module: hr
domain: demo
content_type: How-to
status: active
updated_on: 2026-12-18
owner: frontend-team
audience: humans-and-agents
---

# Demo the HR module end to end

Use a disposable school with synthetic staff, a scoped operator and a dedicated payroll month.
Keep real identity, bank, salary and contact data out of the demonstration.
Use previews unless the owner has approved the specific writes.
Never send invitations, issue payslips or lock a live month during a demo.

Follow one staff member through the [workflows](../workflows.md).
Check [route visibility](../routes.md) first and skip any action outside the operator's permissions.

## Full demo checklist

| Step | Demo area | Route |
|---|---|---|
| 1 | HR dashboard | `/hr/dashboard` |
| 2 | Policy setup | `/hr/calendars`, `/hr/attendance`, `/hr/leave-policies`, `/hr/payrollPolicies`, `/hr/assignments` |
| 3 | Staff document settings | `/hr/setting` |
| 4 | Staff onboarding | `/hr/employee/onboarding` |
| 5 | Staff Directory and profile | `/hr/employee` |
| 6 | I-card | `/hr/i-card` |
| 7 | Attendance dashboard | `/hr/attendance-dashboard` |
| 8 | Device attendance | `/hr/biometric-attendance` |
| 9 | Attendance register | `/hr/attendance-tracking` |
| 10 | Manual attendance | `/hr/manual-attendance` |
| 11 | Leave center | `/hr/leave-center` |
| 12 | Payroll settings | `/hr/payroll/setting/earning-component`, `/hr/payroll/setting/deduction-component`, `/hr/payroll/setting/pf` |
| 13 | Salary structure | `/hr/payroll/structure` |
| 14 | Payroll overview and run | `/hr/payroll`, `/hr/payroll/run-payroll` |
| 15 | Payslips | `/hr/payroll/payslip-generation` |
| 16 | Performance management | `/hr/professional-management/overview`, `/hr/professional-management/reviews`, `/hr/professional-management/cycles`, `/hr/professional-management/outcomes`, `/hr/professional-management/reports` |
| 17 | HR reports | `/hr/reports` |
| 18 | Notifications | `/hr/hr-notification` |

## What to show

| Stage | Demonstration | Confirm before continuing |
| --- | --- | --- |
| Setup | Review calendars, schedules, leave and payroll rules | The selected school, year and effective dates match |
| Onboarding | Review a synthetic application and its missing documents | The staff record appears only after authorized finalization |
| Profile | Inspect reporting, shift, documents and card preview | Only authorized fields and actions appear |
| Attendance | Compare the dashboard, device import and manual register | Resolve unmapped staff and leave locked dates unchanged |
| Leave | Review a request against its balance and policy | Approved dates agree with attendance |
| Payroll | Preview salary, statutory deductions and monthly adjustments | Resolve missing inputs before review and check totals against attendance |
| Payslips | Inspect an existing issued sample | Recipient and month match the selected staff member |
| Performance | Show a review cycle and scoped results | Draft evidence stays private |
| Reports | Filter by the same month and staff | Totals agree with the source and exports respect scope |

For optional or partial screens, consult the [route map](../routes.md).
If setup is incomplete, open the prerequisite in a separate tab, then return and refresh without losing the draft.
For a failed payroll response, check the saved state before retrying.
Finish by showing the dashboard for the same school and period.
