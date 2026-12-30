import type { GrantedPermission } from 'src/utils/permissions';
import type {
  FinanceDashboardActivity,
  FinanceDashboardAgingBucket,
} from 'src/redux/finance/financeDashboardApi';

import { fNumber, fPercent } from 'src/utils/format-number';
import { hasGrantedPermission } from 'src/utils/permissions';
import { Box, Stack, Alert, Typography } from '@mui/material';
import { FormSectionCard } from 'src/components/form-section-card';
import { DashboardCard } from 'src/components/dashboard-card/dashboard-card';
import { financePaths, financePermissions } from 'src/constants/finance-menu';

import { collectionsViewPermission } from '../FinanceAdminDashboard/finance-dashboard-links';
import {
  dashboardNumberSx,
  formatDashboardMoney,
} from '../FinanceAdminDashboard/finance-dashboard-format';
import {
  incomeViewPermission,
  expenseViewPermission,
} from '../FinanceAdminDashboard/finance-dashboard-routing';

const { fees, accounts } = financePermissions;

export type Metric = {
  title: string;
  amount: number | null | undefined;
  icon: string;
  href?: string;
  helper?: string;
  info?: string;
  count?: boolean;
  percent?: boolean;
};

export function MetricGrid({
  metrics,
  columns,
  showDetailIcons = true,
}: {
  metrics: Metric[];
  columns?: 3 | 4;
  showDetailIcons?: boolean;
}) {
  return (
    <Box
      sx={{
        display: 'grid',
        gap: 1.5,
        gridTemplateColumns: columns
          ? {
              xs: 'minmax(0,1fr)',
              sm: 'repeat(2,minmax(0,1fr))',
              lg: `repeat(${columns},minmax(0,1fr))`,
            }
          : 'repeat(auto-fit, minmax(min(100%, 216px), 1fr))',
        overflowWrap: 'anywhere',
        ...dashboardNumberSx,
      }}
    >
      {metrics.map(({ title, amount, icon, href, helper, count, info, percent }) => (
        <DashboardCard
          key={title}
          title={title}
          icon={icon}
          value={
            amount == null
              ? '—'
              : percent
                ? fPercent(amount)
                : count
                  ? fNumber(amount)
                  : formatDashboardMoney(amount)
          }
          density="overview"
          color="text.secondary"
          bgColor="background.neutral"
          description={amount == null ? (helper ?? 'Total unavailable') : helper}
          titleInfo={info}
          showDetailIcons={showDetailIcons}
          href={href}
        />
      ))}
    </Box>
  );
}

export function OverdueAging({ buckets }: { buckets?: FinanceDashboardAgingBucket[] }) {
  return (
    <FormSectionCard
      title="Overdue Fee Aging"
      aria-label="Overdue fee aging"
      icon="mdi:calendar-clock-outline"
    >
      {buckets?.length ? (
        <MetricGrid
          metrics={buckets.map(({ minimumDaysOverdue, maximumDaysOverdue, outstanding }) => ({
            title:
              maximumDaysOverdue == null
                ? `${minimumDaysOverdue}+ days`
                : `${minimumDaysOverdue}–${maximumDaysOverdue} days`,
            amount: outstanding,
            icon: 'mdi:calendar-clock-outline',
          }))}
        />
      ) : (
        <Typography variant="body2" color="text.secondary">
          Overdue aging is unavailable.
        </Typography>
      )}
    </FormSectionCard>
  );
}

export function ActivityCards({
  activity,
  permissions,
  accountsFirst,
}: {
  activity: FinanceDashboardActivity;
  permissions: GrantedPermission[] | undefined;
  accountsFirst: boolean;
}) {
  const can = (name: string) => hasGrantedPermission(permissions, name);
  const canCollect = can(collectionsViewPermission);
  const canReadIncome = can(incomeViewPermission);
  const canReadExpenses = can(expenseViewPermission);
  const feeMetrics: Metric[] = [];
  if (canCollect)
    feeMetrics.push({
      title: 'Confirmed Fee Collections',
      amount: activity.confirmedFees,
      icon: 'mdi:receipt-text-outline',
      href: can(`${fees.invoicesAndReceipts}.View`)
        ? financePaths.fees.invoicesAndReceipts
        : financePaths.fees.collections,
    });
  if (can(fees.refundActions.view))
    feeMetrics.push({
      title: 'Refunds Paid',
      amount: activity.paidRefunds,
      icon: 'mdi:cash-refund',
      href: `${financePaths.feeRefund}?status=completed`,
    });
  const ledgerMetrics: Metric[] = [];
  if (canReadIncome)
    ledgerMetrics.push({
      title: 'Confirmed Accounts Income',
      amount: activity.confirmedIncome,
      icon: 'mdi:cash-plus',
      href: financePaths.incomeTracking,
    });
  if (canReadExpenses)
    ledgerMetrics.push({
      title: 'Confirmed Expenses',
      amount: activity.confirmedExpenses,
      icon: 'mdi:hand-coin-outline',
      href: financePaths.expenseTracking,
    });
  if (canReadIncome && canReadExpenses)
    ledgerMetrics.push({
      title: 'Accounts-Only Net Movement',
      amount: activity.netMovement,
      icon: 'mdi:chart-box-outline',
      href: can(accounts.root) ? financePaths.accounts.incomeAndExpense : undefined,
      helper: activity.netMovement != null ? 'Confirmed Accounts income less expenses' : undefined,
    });

  const groups = [
    { label: 'Fee activity', metrics: feeMetrics },
    {
      label: activity.yearWideAccounts
        ? 'Accounts activity for the whole school'
        : 'Accounts activity within your academic access',
      metrics: ledgerMetrics,
    },
  ];
  if (accountsFirst) groups.reverse();
  return (
    <Stack spacing={1}>
      {canCollect && activity.collectionsUnavailable && (
        <Alert severity="info">{activity.collectionsUnavailable}</Alert>
      )}
      {groups
        .filter(({ metrics }) => metrics.length)
        .map(({ label, metrics }) => (
          <Box component="section" aria-label={label} key={label}>
            <MetricGrid metrics={metrics} />
          </Box>
        ))}
    </Stack>
  );
}
