'use client';

import type { GrantedPermission } from 'src/utils/permissions';
import type { FinanceDashboardBalances } from 'src/redux/finance/financeDashboardApi';

import { Box } from '@mui/material';
import { fNumber } from 'src/utils/format-number';
import { DashboardCard } from 'src/components/dashboard-card/dashboard-card';

import { dashboardNumberSx, formatDashboardMoney } from '../finance-dashboard-format';
import {
  permittedFinanceLink,
  financeCollectionsHref,
  collectionsViewPermission,
} from '../finance-dashboard-links';

export default function FinanceFeePosition({
  balances,
  upcoming,
  upcomingLoading,
  permissions,
}: {
  balances: FinanceDashboardBalances;
  upcoming: number | null;
  upcomingLoading: boolean;
  permissions: GrantedPermission[] | undefined;
}) {
  const outstandingHref = permittedFinanceLink(
    permissions,
    collectionsViewPermission,
    financeCollectionsHref('outstanding')
  );
  const overdueHref = permittedFinanceLink(
    permissions,
    collectionsViewPermission,
    financeCollectionsHref('overdue')
  );
  const cardAppearance = {
    density: 'overview',
    color: 'text.secondary',
    bgColor: 'background.neutral',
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
        title="Total Outstanding Fees"
        value={formatDashboardMoney(balances.outstanding)}
        icon="mdi:clipboard-text-outline"
        href={outstandingHref}
      />
      <DashboardCard
        {...cardAppearance}
        title="Overdue Fees"
        value={formatDashboardMoney(balances.overdue)}
        icon="mdi:calendar-alert"
        href={overdueHref}
      />
      <DashboardCard
        {...cardAppearance}
        title="Students with Overdue Fees"
        value={fNumber(balances.studentsWithOverdueFees)}
        icon="mdi:account-clock-outline"
        href={overdueHref}
      />
      <DashboardCard
        {...cardAppearance}
        title="Fees Due in the Next 30 Days"
        value={upcoming === null ? '—' : formatDashboardMoney(upcoming)}
        icon="mdi:calendar-arrow-right"
        description={
          upcomingLoading ? 'Loading due fees' : upcoming === null ? 'Total unavailable' : undefined
        }
        href={outstandingHref}
      />
    </Box>
  );
}
