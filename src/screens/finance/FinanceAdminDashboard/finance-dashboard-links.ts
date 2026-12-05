import type { PermissionName, GrantedPermission } from 'src/utils/permissions';
import type { FinanceDashboardClass } from 'src/redux/finance/financeDashboardApi';

import { hasGrantedPermission } from 'src/utils/permissions';
import { financePaths, financePermissions } from 'src/constants/finance-menu';

export function permittedFinanceLink(
  permissions: GrantedPermission[] | undefined,
  permission: PermissionName,
  href: string
) {
  return hasGrantedPermission(permissions, permission) ? href : undefined;
}

export const collectionsViewPermission = `${financePermissions.fees.collections}.View`;

export function financeCollectionsHref(
  balance: 'outstanding' | 'overdue',
  group?: Pick<FinanceDashboardClass, 'boardId' | 'mediumId' | 'classId'>
) {
  const query = new URLSearchParams({ balance });
  if (group?.boardId && group.mediumId && group.classId) {
    query.set('boardId', group.boardId);
    query.set('mediumId', group.mediumId);
    query.set('classId', group.classId);
  }
  return `${financePaths.fees.collections}?${query}`;
}
