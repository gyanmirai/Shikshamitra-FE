import { it, expect } from 'vitest';
import { financePermissions } from 'src/constants/finance-menu';

import { financeDashboardSections, resolveFinanceDashboardView } from './finance-dashboard-routing';
import { availableFinanceAnalyticsSections } from './finance-phase2-model';

const role = (name: string) => ({ profile: { role: name } });
const grants = (...names: string[]) => names.map((name) => ({ name, isGranted: true }));
const { fees, accounts } = financePermissions;
const collection = `${fees.collections}.View`;
const income = `${accounts.income}.View`;

it('groups finance analytics into three authorized sections', () => {
  const fullAccess = grants(collection, income, financePermissions.reports);
  expect(availableFinanceAnalyticsSections(fullAccess).map((section) => section.id)).toEqual([
    'fees', 'accounts', 'setup',
  ]);
  expect(availableFinanceAnalyticsSections(grants(income)).map((section) => section.id)).toEqual(['accounts']);
  expect(availableFinanceAnalyticsSections(grants(financePermissions.reports)).map((section) => section.id)).toEqual(['setup']);
  expect(availableFinanceAnalyticsSections([])).toEqual([]);
});

it('uses role preferences for order and falls back to the granted sections', () => {
  const permissions = grants(
    collection,
    income,
    fees.concessionActions.view,
    fees.concessionActions.approve
  );
  expect(
    financeDashboardSections(resolveFinanceDashboardView(role('Principal')), permissions)
  ).toEqual(['fees', 'attention', 'activity', 'classes', 'charts']);
  expect(
    financeDashboardSections(resolveFinanceDashboardView(role('Finance Officer')), permissions)[0]
  ).toBe('attention');
  expect(
    financeDashboardSections(resolveFinanceDashboardView(role('Cashier')), permissions)[0]
  ).toBe('activity');
  expect(
    financeDashboardSections(resolveFinanceDashboardView(role('Accountant')), permissions)[0]
  ).toBe('activity');
  expect(
    financeDashboardSections(resolveFinanceDashboardView(role('Class Teacher')), permissions)[0]
  ).toBe('classes');
  expect(
    financeDashboardSections(resolveFinanceDashboardView(role('Custom role')), grants(collection))
  ).toEqual(['fees', 'activity', 'classes', 'charts']);
});

it('does not infer finance or approval access from role names or a view grant alone', () => {
  expect(financeDashboardSections('admin', [])).toEqual([]);
  expect(financeDashboardSections('principal', grants(fees.concessionActions.view))).toEqual([]);
  expect(financeDashboardSections('teacher', grants(income))).toEqual(['activity']);
  expect(financeDashboardSections('admin', [{ name: collection, isGranted: false }])).toEqual([]);
});

it('shows the refund queue only for actions supported by the active worklist', () => {
  expect(financeDashboardSections('staff', grants(fees.refundActions.view))).toEqual(['activity']);
  expect(
    financeDashboardSections('staff', grants(fees.refundActions.view, fees.refundActions.startReview))
  ).toEqual(['activity']);
  expect(
    financeDashboardSections('staff', grants(fees.refundActions.view, fees.refundActions.retryProcessing))
  ).toEqual(['activity']);
  expect(
    financeDashboardSections('staff', grants(fees.refundActions.view, fees.refundActions.approve))
  ).toEqual(['attention', 'activity']);
  expect(
    financeDashboardSections('staff', grants(fees.refundActions.view, fees.refundActions.process))
  ).toEqual(['attention', 'activity']);
});
