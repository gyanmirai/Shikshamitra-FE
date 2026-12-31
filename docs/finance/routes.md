---
module: finance
domain: routes
content_type: Reference
status: canonical
updated_on: 2026-11-17
owner: frontend-team
audience: humans-and-agents
---

# Find Finance frontend routes

Bank account activity remains on the existing bank-settings route; it introduces
no second account page. `bankActivity` identifies the open account, while
`bankActivityQuery`, `bankCreditQuery`, `bankDebitQuery` and `bankActivityTab`
(`credit` or `debit`) preserve its drawer view. Older four-panel links fall back
to Credit; the old deposit-query state is cleared when the drawer saves its view.
`bankListPage`, `bankListPageSize`, `bankListSearch` and `bankListFilters` restore
the parent table. Existing Income/Expenses/Cash Management routes accept
`academicYearId`, `bankAccountId`, `action=add|deposit` and a restricted local
`returnTo` for contextual entry; source links use `search` or `cashId`.

TL;DR: Finance routes are owned by `src/constants/finance-menu.ts` and `src/app/(auth-route)/finance/**`.
Use the menu source to decide whether a route is active navigation.

Active Fee Structure editor, typed client and browser checks: [workspace implementation](./references/fee-structure-workspace.md).

## Dashboard presentation

The exact Finance Dashboard grant protects the menu and route. Admin and IT Administrator
sessions open the Finance Dashboard workspace with Overview, Analytics and Period Checklist tabs.
The global academic year and local Board, Medium, Class and Division filters define fee scope.
Overview displays current fee balance cards, period activity, quick actions, year-wide review work
and fee assignment coverage. Analytics displays scoped fee balances, aging, confirmed receipt
activity, payment methods, account movement and request counts. Chart data opens in the shared
read-only dialog, and the class balance table remains available. The Period Checklist filters
confirmed activity and currently actionable requests created within the selected dates by module.
Account activity and reviewer queues follow the caller's authorized academic-year scope.

Cards and review rows open the owning submodule when the user has its exact view grant.
The module filter is available on Period Checklist. The reviewer links use the existing
year-wide review register; the selected period restricts the dashboard request counts.
Approval work uses the existing reviewer filter. Needs Attention scrolls within the work list.
Payout and completed refund links open the corresponding Refunds status. The analytics class table starts
with the largest overdue balances and supports search, sorting and permitted export. Class
links open Collections with the board, medium, class, and an overdue or outstanding balance
filter. The assignment link opens the unassigned-students filter in Structure Assignment.
The role dashboard at the same route opens for Principal, Finance Officer, Cashier, Accountant,
Teacher and equivalent configured role names. Role determines the first section. Exact Finance
view and action grants determine which sections and links render. The backend enforces the
user's academic scope. Unsupported roles see an availability message.

The global Academic Year selector in the application header sets the year for all dashboard views,
as it does for Collections. Role dashboards save fee scope and activity dates against that year in
the URL and restore them within the signed-in browser session. The activity date picker and its
presets share one control bar. Where available, the fee scope bar contains a combined Board and
medium dropdown followed by Class and Division filters drawn from authorized fee payer options.
Reset filters clears that fee scope and keeps the activity dates. Refresh reloads the active
dashboard queries in the selected context.
The academic filters apply to fee balances and fee activity. Accounts totals and approval queues
use the caller's applicable academic scope for the year. Class and board/medium columns stay in
view when scrolling the class balance table
horizontally. On narrow screens, only the class is pinned. The class export requires Finance
Reports access.

Finance Officer fee position shows the overdue share of outstanding principal and the current
aging totals for 1–30, 31–60, 61–90, and 91+ days within the selected fee scope. The Overdue
Fees card opens the existing scoped Collections view when that scope is supported there.
Accounts-Only Net Movement shows confirmed Accounts income less confirmed Accounts expenses.

See the [Finance Dashboard API](../../../Shikshamitra-BE/docs/modules/finance/api.md#finance-dashboard).

## Active menu routes

Use this table for visible Finance navigation. Adjustments is available under Fees;
its menu and route require `Finance.Fees.Adjustment.View`.

| Menu label           | Route                                       | Source                          |
| -------------------- | ------------------------------------------- | ------------------------------- |
| Dashboard            | `/finance/dashboard`                        | `src/constants/finance-menu.ts` |
| Audit Trail          | `/finance/audit-trail`                      | `src/constants/finance-menu.ts` |
| Collections          | `/finance/fee-collection`                   | `src/constants/finance-menu.ts` |
| Charges              | `/finance/charge-management`                | `src/constants/finance-menu.ts` |
| Waivers              | `/finance/waiver-management`                | `src/constants/finance-menu.ts` |
| Refunds              | `/finance/fee-refund`                       | `src/constants/finance-menu.ts` |
| Receipts             | `/finance/invoice-receipt`                  | `src/constants/finance-menu.ts` |
| Concessions          | `/finance/concession`                       | `src/constants/finance-menu.ts` |
| Adjustments          | `/finance/adjustments`                      | `src/constants/finance-menu.ts` |
| Structure Assignment | `/finance/fee-structure-assign`             | `src/constants/finance-menu.ts` |
| Fee Category         | `/finance/settings/fee-category`            | `src/constants/finance-menu.ts` |
| Fee Head             | `/finance/settings/fee-head`                | `src/constants/finance-menu.ts` |
| Payment Terms        | `/finance/settings/payment-term`            | `src/constants/finance-menu.ts` |
| Fee Structure        | `/finance/settings/create-fee-structure`    | `src/constants/finance-menu.ts` |
| Concession Type      | `/finance/settings/concession-type`         | `src/constants/finance-menu.ts` |
| Charge Category      | `/finance/settings/chargeCategory`          | `src/constants/finance-menu.ts` |
| Reconciliation       | `/finance/reconciliation`                   | `src/constants/finance-menu.ts` |
| Legacy combined page | `/finance/income-and-expense` | Redirects to an authorized Income or Expenses workspace |
| Old Accounts Activity | `/finance/accounts/activity` | Redirects through the authorized workspace selector |
| Cash Management | `/finance/accounts/cash-management` | `Finance.Accounts.CashManagement.View`; one submenu with approval and deposit actions |
| Income               | `/finance/income-tracking`                  | `src/constants/finance-menu.ts` |
| Expenses             | `/finance/expenseTracking`                  | `src/constants/finance-menu.ts` |
| Income Category      | `/finance/settings/incomeCategories`        | `src/constants/finance-menu.ts` |
| Expense Category     | `/finance/settings/expenseCategories`       | `src/constants/finance-menu.ts` |
| Bank Accounts        | `/finance/settings/bank-account-management` | `src/constants/finance-menu.ts` |
| Reports              | `/finance/reports`                          | `src/constants/finance-menu.ts` |
| Notifications        | `/finance/finance-notification`             | `src/constants/finance-menu.ts` |

The Waivers row reflects the current source only.
The approved target removes that menu item and `/finance/waiver-management` route without adding a replacement; waiver application moves into Fee Collection as documented in [Fee Collection waiver end to end](../../../Shikshamitra-BE/docs/modules/finance/references/fee-collection-waiver-end-to-end.md).

## Finance reports

`/finance/reports` opens the requester's export history. **Report** opens the same report picker used by Curriculum Reports. Pick **Fees Reports** or **Accounts Reports**, then search for and select a report to show its filters. Accounts Reports contains payment verification and clearing ageing, cheque clearance, and bank deposit receipt detail. **Preview** loads matching rows and **Queue export** generates a PDF or Excel file using the previewed filters. History refreshes until the file is ready to download. The report options endpoint controls which reports and academic filters appear. See the [Finance report API contract](../../../Shikshamitra-BE/docs/modules/finance/api.md#reports-and-audit-api-families).

**Group by** is separate from the filters and shows the choices available for the selected report. Preview shows the confirmed settings. Changing a filter or grouping clears the preview and requires a new preview before queuing the export.

In reports with academic filters, select a specific Board to enable Medium and a specific Class to enable Division. Selecting **All** clears and disables the dependent filter. Reports with a date filter use the shared date range picker. Leave the range blank to preview without a date filter, or enter two valid dates in `DD/MM/YYYY` format with the end date on or after the start date.

## Nested charge routes

Charge Management has nested pages under the active menu route.

| Surface | Route | Source | Current status |
|---|---|---|---|
| Charge workspace | `/finance/charge-management` | `src/app/(auth-route)/finance/charge-management/page.tsx` | Active menu destination |
| Charge requests (legacy) | `/finance/charge-management/chargesRequest` | `src/app/(auth-route)/finance/charge-management/chargesRequest/page.tsx` | Redirects to `/finance/charge-management` for bookmark compatibility |
| Charge list (legacy) | `/finance/charge-management/chargesList` | `src/app/(auth-route)/finance/charge-management/chargesList/page.tsx` | Redirects to `/finance/charge-management`; the legacy screen is not user-accessible |

The supported current and target route flow is documented in [Charge Management frontend flow](./references/charge-management-frontend-flow.md).

## Known inactive or partial surfaces

These routes or path constants exist but should not be treated as active menu navigation without checking source and product status.

| Surface                 | Status                                                                           |
| ----------------------- | -------------------------------------------------------------------------------- |
| Receipt Book menu child | Commented in `finance-menu.ts`, although a page folder exists                    |
| Budgeting path          | `financePaths.budgeting` exists, but active navigation needs source confirmation |
| Draft Postings           | Removed from Accounts menu; the direct route explains that no posting API exists |
| Posting Automation       | Removed from Accounts Settings; the direct route has no fake Save action         |

Accounts Settings does not contain a Payment Modes item. Fee Collections owns the current payment-method choices. The proposed Accounts implementation is tracked in [Accounts frontend/backend delivery](../../../Shikshamitra-BE/docs/modules/finance/references/accounts-frontend-backend-delivery.md).

## Student fee assignment

The active assignment drawer, typed client, permissions, retries and verification fixture are documented in [Student fee assignment](./references/student-fee-assignment.md).

## Income, expense, and bank routing

The implemented selectors, retired Account Heads route, lookup permissions, cache updates, and rollout checks are documented in [Income, expense, and bank routing](./references/income-expense-routing.md).

Separate registers use exact IncomeTracking.View and ExpenseTracking.View grants in navigation, route and screen guards.
See [Income and Expenses workspaces](./references/income-expense-workspaces.md).

## Finance setup guide

`/finance/setup` is a protected full-screen guide, linked from Finance > Setup guide.
`src/app/finance/setup/page.tsx` uses the same authentication boundary as the Academic guide.
The screen additionally requires Finance module visibility and any exact setup or operational View grant from `financeSetupViewPermissions`.
The guide starts directly at Accounts Setup and uses the existing globally selected academic year; it does not create academic years.
Stage and setting navigation uses `stage`, `setting` and `guideYear` query parameters.
A position belonging to another guide year is ignored in favour of that year's saved position.
