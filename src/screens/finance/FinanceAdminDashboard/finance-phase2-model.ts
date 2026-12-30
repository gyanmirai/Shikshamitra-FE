import type {
  FinanceDashboardFeeGroup,
  FinanceDashboardScope,
  FinanceDashboardBalances,
} from 'src/redux/finance/financeDashboardApi';
import type { GrantedPermission } from 'src/utils/permissions';

import { hasGrantedPermission } from 'src/utils/permissions';
import { financePermissions } from 'src/constants/finance-menu';

import { collectionsViewPermission } from './finance-dashboard-links';
import {
  incomeViewPermission,
  expenseViewPermission,
  structureAssignmentViewPermission,
} from './finance-dashboard-routing';

export const financeAnalyticsSections = [
  { id: 'fees', title: 'Fees & Payments', icon: 'mdi:cash-multiple' },
  { id: 'accounts', title: 'Accounts & Corrections', icon: 'mdi:finance' },
  { id: 'setup', title: 'Setup & Reports', icon: 'mdi:clipboard-text-clock-outline' },
] as const;

export type FinanceAnalyticsSection = (typeof financeAnalyticsSections)[number]['id'];

export function availableFinanceAnalyticsSections(permissions: GrantedPermission[] | undefined) {
  const can = (permission: string) => hasGrantedPermission(permissions, permission);
  const { fees } = financePermissions;
  return financeAnalyticsSections.filter(({ id }) => {
    if (id === 'fees') return can(collectionsViewPermission);
    if (id === 'accounts') {
      return [
        incomeViewPermission,
        expenseViewPermission,
        collectionsViewPermission,
        fees.concessionActions.view,
        fees.chargeActions.view,
        fees.adjustmentActions.view,
        fees.refundActions.view,
      ].some(can);
    }
    return [
      structureAssignmentViewPermission,
      fees.settings.feeStructureActions.view,
      financePermissions.reports,
      financePermissions.auditTrail,
    ].some(can);
  });
}

export type AcademicFinanceGroup = {
  id: string;
  name: string;
  assigned: number | null;
  collected: number | null;
  outstanding: number;
  overdue: number;
  placements: number;
  scope: FinanceDashboardScope;
};

export const percentOf = (part?: number | null, total?: number | null) =>
  part == null || total == null || total <= 0 ? null : (part / total) * 100;

export function academicFinanceGroups(
  balances: FinanceDashboardBalances | null | undefined,
  scope: FinanceDashboardScope
): AcademicFinanceGroup[] {
  if (!balances) return [];
  const detailed = balances.details?.classes;
  const rows: (Omit<FinanceDashboardFeeGroup, 'assigned' | 'collected'> & {
    assigned: number | null;
    collected: number | null;
  })[] =
    detailed ??
    balances.classes.map((row) => ({
      ...row,
      name: row.className,
      assigned: null,
      collected: null,
    }));
  const groups = new Map<string, AcademicFinanceGroup>();
  rows.forEach((row) => {
    const dimension = !scope.boardId ? 'board' : !scope.mediumId ? 'medium' : 'class';
    const id =
      (dimension === 'board' ? row.boardId : dimension === 'medium' ? row.mediumId : row.classId) ??
      'unassigned';
    const labels = row.boardMedium?.split(' / ') ?? [];
    const name =
      dimension === 'board'
        ? (labels[0] ?? 'Unassigned board')
        : dimension === 'medium'
          ? (labels[1] ?? 'Unassigned medium')
          : row.name;
    const existing = groups.get(id);
    const nextScope =
      dimension === 'board'
        ? { boardId: row.boardId ?? undefined }
        : dimension === 'medium'
          ? { boardId: row.boardId ?? undefined, mediumId: row.mediumId ?? undefined }
          : {
              boardId: row.boardId ?? undefined,
              mediumId: row.mediumId ?? undefined,
              classId: row.classId ?? undefined,
              divisionId: scope.divisionId,
            };
    if (existing) {
      existing.assigned =
        existing.assigned == null || row.assigned == null ? null : existing.assigned + row.assigned;
      existing.collected =
        existing.collected == null || row.collected == null
          ? null
          : existing.collected + row.collected;
      existing.outstanding += row.outstanding;
      existing.overdue += row.overdue;
      existing.placements += 1;
    } else
      groups.set(id, {
        id,
        name,
        assigned: row.assigned,
        collected: row.collected,
        outstanding: row.outstanding,
        overdue: row.overdue,
        placements: 1,
        scope: nextScope,
      });
  });
  return [...groups.values()].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { numeric: true })
  );
}
