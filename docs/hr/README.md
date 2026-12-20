---
module: hr
domain: overview
content_type: Landing
status: canonical
updated_on: 2026-12-18
owner: frontend-team
audience: humans-and-agents
---

# Understand HR frontend integration

TL;DR: Start with the route and permission, then trace the screen to its RTK Query client.
[Backend HR](https://github.com/gyanmirai/Shikshamitra-BE/blob/main/docs/modules/hr/README.md) owns product rules, authorization and API contracts.

## Read order

| Task | Guide | Source of truth |
|---|---|---|
| Check menus and guards | [Routes](./routes.md) | `src/constants/hr-menus.ts`, `src/app/(auth-route)/hr/` |
| Trace requests and cache updates | [Clients](./clients.md) | `src/redux/hr/`, `src/redux/runPayroll/runPayrollApi.ts` |
| Follow a user flow | [Workflows](./workflows.md) | `src/screens/hr/` |
| Choose regression checks | [Testing](./testing.md) | Colocated tests and `e2e/hr/` |

## Source of truth

Policy pages select a focus in `policies/HRPolicyWorkspace`.
Payroll earnings and deductions share `payroll/setting/payroll-component-screen` and `payroll-component-fields`.
HR owns [employee shift assignments](workflows.md#work-shift-workflows).

## For agents

Follow the [table checklist](./references/hr-table-coverage.md) and attendance register for Minimals tables.
Use the [demo guide](./references/end-to-end-demo-guide.md) for walkthroughs.

## Validation

Run from the repository root.
The quality check flags unused locals and repeated blocks of 30 substantive production lines.

```bash
node --max-old-space-size=12288 scripts/hr/check-quality.mjs
npm run docs:hr:check
npm run docs:check
git diff --check
```
