'use client';

import type { GrantedPermission } from 'src/utils/permissions';
import type {
  FinanceDashboardScope,
  FinanceDashboardBalances,
} from 'src/redux/finance/financeDashboardApi';

import { Box } from '@mui/material';
import { financePaths, financePermissions } from 'src/constants/finance-menu';
import { DashboardCard } from 'src/components/dashboard-card/dashboard-card';

import { dashboardNumberSx, formatDashboardMoney } from '../finance-dashboard-format';
import { permittedFinanceLink, collectionsViewPermission } from '../finance-dashboard-links';
import { financeRoleCollectionsHref } from '../../FinanceRoleDashboard/finance-role-dashboard-model';

export default function FinanceFeePosition({
  balances,
  scope,
  permissions,
}: {
  balances: FinanceDashboardBalances;
  scope: FinanceDashboardScope;
  permissions: GrantedPermission[] | undefined;
}) {
  const canDrillDown = !scope.boardId || !!scope.mediumId;
  const outstandingHref = canDrillDown
    ? permittedFinanceLink(
        permissions,
        collectionsViewPermission,
        financeRoleCollectionsHref('outstanding', scope)
      )
    : undefined;
  const overdueHref = canDrillDown
    ? permittedFinanceLink(
        permissions,
        collectionsViewPermission,
        financeRoleCollectionsHref('overdue', scope)
      )
    : undefined;
  const cardAppearance = {
    density: 'overview',
    color: 'text.secondary',
    bgColor: 'background.neutral',
    showDetailIcons: false,
  } as const;

  return (
    <Box
      component="section"
      aria-label="Fee balances"
      sx={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 216px), 1fr))',
        gap: 1.5,
        overflowWrap: 'anywhere',
        ...dashboardNumberSx,
      }}
    >
      <DashboardCard
        {...cardAppearance}
        title="Assigned Fee Demand"
        value={balances.details ? formatDashboardMoney(balances.details.assigned) : '—'}
        icon="mdi:clipboard-text-outline"
        titleInfo="Net annual fee obligations after applicable credits in the selected academic scope."
        href={outstandingHref}
      />
      <DashboardCard
        {...cardAppearance}
        title="Confirmed Collections"
        value={balances.details ? formatDashboardMoney(balances.details.collected) : '—'}
        icon="mdi:cash-multiple"
        titleInfo="Fee principal applied to assigned obligations within the selected academic-year scope."
        href={permittedFinanceLink(
          permissions,
          `${financePermissions.fees.invoicesAndReceipts}.View`,
          financePaths.fees.invoicesAndReceipts
        )}
      />
      <DashboardCard
        {...cardAppearance}
        title="Total Outstanding Fees"
        value={formatDashboardMoney(balances.outstanding)}
        icon="mdi:clipboard-text-outline"
        titleInfo="Unpaid fee obligations in the selected academic year and fee scope."
        href={outstandingHref}
      />
      <DashboardCard
        {...cardAppearance}
        title="Overdue Fees"
        value={formatDashboardMoney(balances.overdue)}
        icon="mdi:calendar-alert"
        titleInfo="Outstanding fees whose due date has passed."
        href={overdueHref}
      />
    </Box>
  );
}
