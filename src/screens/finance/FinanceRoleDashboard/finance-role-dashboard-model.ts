import type { GrantedPermission } from 'src/utils/permissions';
import type {
  FinanceDashboardWork,
  FinanceDashboardClass,
  FinanceDashboardScope,
} from 'src/redux/finance/financeDashboardApi';

import { hasGrantedPermission } from 'src/utils/permissions';
import { financePaths, financePermissions } from 'src/constants/finance-menu';
import { reviewWorklistHref } from 'src/screens/finance/hooks/useFinanceReviewFilter';

import { refundReviewPermissions } from '../FinanceAdminDashboard/finance-dashboard-routing';

const { fees } = financePermissions;
const workItems = {
  chargeReview: {
    title: 'Charges awaiting your review',
    view: fees.chargeActions.view,
    actions: [fees.chargeActions.approve, fees.chargeActions.reject],
    href: reviewWorklistHref(financePaths.fees.charges),
  },
  concessionReview: {
    title: 'Concessions awaiting your review',
    view: fees.concessionActions.view,
    actions: [fees.concessionActions.approve, fees.concessionActions.reject],
    href: reviewWorklistHref(financePaths.fees.concessions),
  },
  adjustmentReview: {
    title: 'Adjustments awaiting your review',
    view: fees.adjustmentActions.view,
    actions: [fees.adjustmentActions.approve, fees.adjustmentActions.reject],
    href: reviewWorklistHref(financePaths.fees.adjustments),
  },
  refundReview: {
    title: 'Refunds awaiting your review',
    view: fees.refundActions.view,
    actions: refundReviewPermissions,
    href: reviewWorklistHref(financePaths.feeRefund),
  },
  refundPayment: {
    title: 'Refunds awaiting payment',
    view: fees.refundActions.view,
    actions: [fees.refundActions.process],
    href: `${financePaths.feeRefund}?status=approved`,
  },
};

export function getFinanceRoleWork(
  work: FinanceDashboardWork[],
  permissions: GrantedPermission[] | undefined
) {
  return work.flatMap((item) => {
    if (item.kind === 'refundFailed') return [];
    const config = workItems[item.kind];
    if (
      !config ||
      item.count === 0 ||
      !hasGrantedPermission(permissions, config.view) ||
      !hasGrantedPermission(permissions, config.actions)
    )
      return [];
    return [{ ...item, title: config.title, href: config.href }];
  });
}

export function financeRoleCollectionsHref(
  balance: 'outstanding' | 'overdue',
  scope: FinanceDashboardScope = {}
) {
  const query = new URLSearchParams({ balance });
  if (scope.boardId && scope.mediumId) {
    query.set('boardId', scope.boardId);
    query.set('mediumId', scope.mediumId);
    if (scope.classId) query.set('classId', scope.classId);
    if (scope.divisionId) query.set('divisionId', scope.divisionId);
  }
  return `${financePaths.fees.collections}?${query}`;
}

export function scopeFromClass(row: FinanceDashboardClass): FinanceDashboardScope {
  return {
    boardId: row.boardId ?? undefined,
    mediumId: row.mediumId ?? undefined,
    classId: row.classId ?? undefined,
  };
}
