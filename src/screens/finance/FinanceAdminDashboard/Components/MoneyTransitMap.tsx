'use client';

import type { GrantedPermission } from 'src/utils/permissions';
import type { FinanceDashboardActivity } from 'src/redux/finance/financeDashboardApi';

import dayjs from 'dayjs';
import { useTheme } from '@mui/material/styles';
import { Chart, useChart } from 'src/components/chart';
import { FormSectionCard } from 'src/components/form-section-card';
import { PaymentMethodLabels } from 'src/enums/finance-payment-method';
import { DashboardCard } from 'src/components/dashboard-card/dashboard-card';
import { financePaths, financePermissions } from 'src/constants/finance-menu';
import { Box, Grid, Stack, Alert, Typography, LinearProgress } from '@mui/material';

import { dashboardNumberSx, formatDashboardMoney } from '../finance-dashboard-format';
import { permittedFinanceLink, collectionsViewPermission } from '../finance-dashboard-links';

export function FinanceActivityMetrics({
  activity,
  permissions,
}: {
  activity: FinanceDashboardActivity;
  permissions: GrantedPermission[] | undefined;
}) {
  const { confirmedFees, confirmedIncome, confirmedExpenses, netMovement, collectionsUnavailable } =
    activity;
  const { fees, accounts } = financePermissions;
  const metrics = [
    {
      label: 'Confirmed Fee Collections',
      value: confirmedFees,
      icon: 'mdi:receipt-text-outline',
      href:
        permittedFinanceLink(
          permissions,
          `${fees.invoicesAndReceipts}.View`,
          financePaths.fees.invoicesAndReceipts
        ) ??
        permittedFinanceLink(permissions, collectionsViewPermission, financePaths.fees.collections),
    },
    {
      label: 'Confirmed Accounts Income',
      value: confirmedIncome,
      icon: 'mdi:cash-plus',
      href: permittedFinanceLink(
        permissions,
        `${accounts.income}.View`,
        financePaths.incomeTracking
      ),
    },
    {
      label: 'Confirmed Expenses',
      value: confirmedExpenses,
      icon: 'mdi:hand-coin-outline',
      href: permittedFinanceLink(
        permissions,
        `${accounts.expense}.View`,
        financePaths.expenseTracking
      ),
    },
    {
      label: 'Refunds Paid',
      value: activity.paidRefunds,
      icon: 'mdi:cash-refund',
      href: permittedFinanceLink(
        permissions,
        fees.refundActions.view,
        `${financePaths.feeRefund}?status=completed`
      ),
    },
    {
      label: 'Accounts Net Movement',
      value: netMovement,
      icon: 'mdi:chart-box-outline',
      helper: 'Confirmed Accounts income less expenses',
      href: permittedFinanceLink(
        permissions,
        accounts.root,
        financePaths.accounts.incomeAndExpense
      ),
    },
  ];

  return (
    <Stack component="section" aria-label="Activity totals" spacing={1}>
      {collectionsUnavailable && <Alert severity="info">{collectionsUnavailable}</Alert>}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 216px), 1fr))',
          gap: 1.5,
          overflowWrap: 'anywhere',
          ...dashboardNumberSx,
        }}
      >
        {metrics.map(({ label, value, icon, href, helper }) => (
          <DashboardCard
            key={label}
            title={label}
            value={value == null ? '—' : formatDashboardMoney(value)}
            icon={icon}
            href={href}
            density="overview"
            color="text.secondary"
            bgColor="background.neutral"
            description={value == null ? 'Total unavailable' : helper}
          />
        ))}
      </Box>
    </Stack>
  );
}

export function FinanceCollectionCharts({
  activity,
  from,
  to,
}: {
  activity: FinanceDashboardActivity;
  from: string;
  to: string;
}) {
  const theme = useTheme();
  const { confirmedFees, collectionsUnavailable } = activity;
  const showCollections = confirmedFees != null || !!collectionsUnavailable;
  const methods = (activity.paymentMethods ?? []).slice().sort((a, b) => b.amount - a.amount);
  const methodTotal = methods.reduce((total, method) => total + method.amount, 0);
  const { days } = activity;
  const amounts = new Map(days.map(({ date, amount }) => [date, amount]));
  const start = dayjs(from);
  const dates = Array.from({ length: dayjs(to).diff(start, 'day') + 1 }, (_, index) =>
    start.add(index, 'day').format('YYYY-MM-DD')
  );
  const chartOptions = useChart({
    colors: [theme.palette.primary.main],
    chart: { toolbar: { show: false }, zoom: { enabled: false } },
    dataLabels: { enabled: false },
    xaxis: {
      categories: dates.map((date) => dayjs(date).format('DD MMM')),
      tickAmount: dates.length > 6 ? 6 : undefined,
    },
    yaxis: {
      title: { text: 'Collected fees (INR)' },
      labels: { formatter: formatDashboardMoney },
    },
    tooltip: { y: { formatter: formatDashboardMoney } },
    legend: { show: false },
  });

  if (!showCollections) return null;

  return (
    <Grid
      component="section"
      aria-label="Collections and payment methods"
      container
      spacing={1.5}
      alignItems="stretch"
    >
      <Grid size={{ xs: 12, md: 7 }} sx={{ minWidth: 0 }}>
        <FormSectionCard
          title="Daily Collections"
          icon="mdi:chart-bar"
          descriptionTooltip="Confirmed fee amounts grouped by receipt date."
          sx={{ height: 1, minWidth: 0 }}
        >
          {days.length > 0 && confirmedFees != null && !collectionsUnavailable ? (
            <Chart
              type="bar"
              height={210}
              options={chartOptions}
              series={[
                { name: 'Confirmed fees', data: dates.map((date) => amounts.get(date) ?? 0) },
              ]}
            />
          ) : (
            <Typography variant="body2" color="text.secondary">
              {collectionsUnavailable
                ? 'Daily fee totals are unavailable for these dates.'
                : 'No collections for these dates.'}
            </Typography>
          )}
        </FormSectionCard>
      </Grid>
      <Grid size={{ xs: 12, md: 5 }} sx={{ minWidth: 0 }}>
        <FormSectionCard
          title="Payment Methods"
          icon="mdi:credit-card-outline"
          descriptionTooltip="Payments linked to confirmed fee receipts in the selected period. Amounts include charges paid in the same transaction."
          sx={{ height: 1, minWidth: 0 }}
        >
          {methods.length > 0 ? (
            <Stack component="ul" spacing={1.5} sx={{ listStyle: 'none', p: 0, m: 0 }}>
              {methods.map(({ method, amount }) => (
                <Box component="li" key={method}>
                  <Stack direction="row" justifyContent="space-between" spacing={1}>
                    <Typography variant="body2">{PaymentMethodLabels[method]}</Typography>
                    <Typography
                      variant="body2"
                      fontWeight={600}
                      sx={{ ...dashboardNumberSx, flexShrink: 0 }}
                    >
                      {formatDashboardMoney(amount)}
                    </Typography>
                  </Stack>
                  <LinearProgress
                    variant="determinate"
                    value={methodTotal > 0 ? (amount / methodTotal) * 100 : 0}
                    aria-label={`${PaymentMethodLabels[method]} share of payments`}
                    sx={{ mt: 0.5 }}
                  />
                </Box>
              ))}
            </Stack>
          ) : (
            <Typography variant="body2" color="text.secondary">
              No payment methods recorded for these dates.
            </Typography>
          )}
        </FormSectionCard>
      </Grid>
    </Grid>
  );
}
