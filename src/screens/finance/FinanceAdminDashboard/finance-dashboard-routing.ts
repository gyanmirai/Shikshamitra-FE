import type { PermissionName, GrantedPermission } from 'src/utils/permissions';

import { hasGrantedPermission } from 'src/utils/permissions';
import { financePermissions } from 'src/constants/finance-menu';
import {
  getSessionRoles,
  normalizeDashboardRole,
} from 'src/screens/mainDashboard/dashboard-template-resolver';

import { collectionsViewPermission } from './finance-dashboard-links';

export type FinanceDashboardView =
  'admin' | 'principal' | 'finance' | 'cashier' | 'accountant' | 'teacher' | 'staff';
type DashboardSection = 'attention' | 'fees' | 'activity' | 'classes' | 'charts';

const roleViews: [FinanceDashboardView, string[]][] = [
  ['admin', ['admin', 'it administrator']],
  ['principal', ['principal', 'vice principal', 'director']],
  [
    'finance',
    ['finance officer', 'finance admin', 'finance administrator', 'administrative manager'],
  ],
  ['accountant', ['accountant']],
  ['cashier', ['cashier', 'fee clerk', 'clerk', 'office assistant']],
  ['teacher', ['teacher', 'class teacher', 'subject teacher']],
];

const sectionOrder: Record<FinanceDashboardView, DashboardSection[]> = {
  admin: ['attention', 'fees', 'activity', 'classes', 'charts'],
  principal: ['fees', 'attention', 'activity', 'classes', 'charts'],
  finance: ['attention', 'fees', 'activity', 'classes', 'charts'],
  cashier: ['activity', 'attention', 'fees', 'classes', 'charts'],
  accountant: ['activity', 'attention', 'fees', 'classes', 'charts'],
  teacher: ['classes', 'fees', 'attention', 'activity', 'charts'],
  staff: ['fees', 'attention', 'activity', 'classes', 'charts'],
};

const { fees, accounts } = financePermissions;
export const incomeViewPermission = `${accounts.income}.View`;
export const expenseViewPermission = `${accounts.expense}.View`;
export const structureAssignmentViewPermission = `${fees.structureAssign}.View`;

export const refundReviewPermissions = [fees.refundActions.approve, fees.refundActions.reject];

export function resolveFinanceDashboardView(session: unknown): FinanceDashboardView {
  const roles = getSessionRoles(session).map(normalizeDashboardRole);
  return roleViews.find(([, names]) => names.some((name) => roles.includes(name)))?.[0] ?? 'staff';
}

export function financeDashboardSections(
  view: FinanceDashboardView,
  permissions: GrantedPermission[] | undefined
) {
  const can = (permission: PermissionName) => hasGrantedPermission(permissions, permission);
  const canViewCollections = can(collectionsViewPermission);
  const canViewRefunds = can(fees.refundActions.view);
  const visible: Record<DashboardSection, boolean> = {
    fees: canViewCollections,
    classes: canViewCollections,
    charts: canViewCollections,
    activity:
      canViewCollections || canViewRefunds || can([incomeViewPermission, expenseViewPermission]),
    attention:
      can(structureAssignmentViewPermission) ||
      (can(fees.chargeActions.view) &&
        can([fees.chargeActions.approve, fees.chargeActions.reject])) ||
      (can(fees.concessionActions.view) &&
        can([fees.concessionActions.approve, fees.concessionActions.reject])) ||
      (can(fees.adjustmentActions.view) &&
        can([fees.adjustmentActions.approve, fees.adjustmentActions.reject])) ||
      (canViewRefunds && can([...refundReviewPermissions, fees.refundActions.process])),
  };

  // The route and API enforce authorization. Session roles only choose the display order.
  return sectionOrder[view].filter((section) => visible[section]);
}
