import type { GrantedPermission } from 'src/utils/permissions';
import type {
  FinanceDashboardWork,
  FinanceDashboardScope,
  FinanceDashboardActivity,
  FinanceDashboardBalances,
} from 'src/redux/finance/financeDashboardApi';

import Link from 'next/link';
import { Box, Grid, Stack, Alert, Button, Typography, List } from '@mui/material';
import { Iconify } from 'src/components/iconify';
import { fNumber, fPercent } from 'src/utils/format-number';
import { Label } from 'src/components/label';
import { hasGrantedPermission } from 'src/utils/permissions';
import { FormSectionCard } from 'src/components/form-section-card';
import { financePaths, financePermissions } from 'src/constants/finance-menu';
import { DashboardWorkRow } from 'src/screens/mainDashboard/dashboard-work-row';
import type { Metric } from '../../FinanceRoleDashboard/FinanceRoleMetrics';
import type { FinanceAnalyticsSection } from '../finance-phase2-model';

import FinanceFeePosition from './FinanceFeePosition';
import { MetricGrid } from '../../FinanceRoleDashboard/FinanceRoleMetrics';
import {
  getFinanceRoleWork,
  financeRoleCollectionsHref,
} from '../../FinanceRoleDashboard/finance-role-dashboard-model';
import { permittedFinanceLink, collectionsViewPermission } from '../finance-dashboard-links';
import {
  incomeViewPermission,
  expenseViewPermission,
  structureAssignmentViewPermission,
} from '../finance-dashboard-routing';
import { academicFinanceGroups, percentOf } from '../finance-phase2-model';
import { formatDashboardMoney } from '../finance-dashboard-format';

const { fees } = financePermissions;

export type FinanceSetupSummary = {
  eligible: number | null;
  assigned: number | null;
  missing: number | null;
  structures: number | null;
  reports: number | null;
};

const amountText = (amount: number | null) => (amount == null ? '—' : formatDashboardMoney(amount));

export function FinanceOverview({
  balances,
  activity,
  work,
  periodWork,
  scope,
  permissions,
  setup,
  periodLabel,
  onAnalytics,
  onChecklist,
  onAcademicGroup,
}: {
  balances?: FinanceDashboardBalances | null;
  activity?: FinanceDashboardActivity;
  work?: FinanceDashboardWork[];
  periodWork?: FinanceDashboardWork[];
  scope: FinanceDashboardScope;
  permissions: GrantedPermission[] | undefined;
  setup: FinanceSetupSummary;
  periodLabel: string;
  onAnalytics: (section?: FinanceAnalyticsSection) => void;
  onChecklist: () => void;
  onAcademicGroup: (scope: FinanceDashboardScope) => void;
}) {
  const can = (permission: string) => hasGrantedPermission(permissions, permission);
  const detail = balances?.details;
  const groups = academicFinanceGroups(balances, scope);
  const assignmentHref = can(structureAssignmentViewPermission)
    ? financePaths.fees.structureAssign
    : undefined;
  const receiptHref = permittedFinanceLink(
    permissions,
    `${fees.invoicesAndReceipts}.View`,
    financePaths.fees.invoicesAndReceipts
  );
  const collectionsHref = permittedFinanceLink(
    permissions,
    collectionsViewPermission,
    financePaths.fees.collections
  );
  const structureHref = permittedFinanceLink(
    permissions,
    fees.settings.feeStructureActions.view,
    financePaths.fees.settings.feeStructure
  );
  const reportsHref = permittedFinanceLink(
    permissions,
    financePermissions.reports,
    financePaths.reports
  );
  const refundHref = permittedFinanceLink(
    permissions,
    fees.refundActions.view,
    financePaths.feeRefund
  );
  const awaitingPayout = work?.find((row) => row.kind === 'refundPayment');
  const actions = [
    { label: 'Fee collection', icon: 'mdi:cash-register', href: collectionsHref },
    { label: 'Invoices & receipts', icon: 'mdi:receipt-text-outline', href: receiptHref },
    { label: 'Fee structure assignment', icon: 'mdi:account-cog-outline', href: assignmentHref },
    { label: 'Finance reports', icon: 'mdi:chart-box-outline', href: reportsHref },
  ].filter((action) => action.href);
  const portfolioMetrics: Metric[] = [
    ...(can(collectionsViewPermission)
      ? [
          {
            title: 'Collection Efficiency',
            amount: percentOf(detail?.collected, detail?.assigned),
            percent: true,
            icon: 'mdi:chart-box-outline',
            href: collectionsHref,
            info: 'Applied fee principal divided by net assigned annual demand.',
          },
          {
            title: 'Students with Overdue',
            amount: balances?.studentsWithOverdueFees,
            count: true,
            icon: 'mdi:account-clock-outline',
            href: financeRoleCollectionsHref('overdue', scope),
            info: 'Distinct students with overdue fee balances.',
          },
        ]
      : []),
    ...(assignmentHref
      ? [
          {
            title: 'Structures Assigned',
            amount: setup.assigned,
            count: true,
            icon: 'mdi:clipboard-check-outline',
            href: assignmentHref,
            info: 'Eligible students with fee assignments in this academic scope.',
          },
          {
            title: 'Structure Coverage',
            amount: percentOf(setup.assigned, setup.eligible),
            percent: true,
            icon: 'mdi:account-group-outline',
            href: assignmentHref,
            helper:
              setup.missing == null ? undefined : `${fNumber(setup.missing)} missing assignments`,
            info: 'Assigned students as a percentage of eligible students.',
          },
        ]
      : []),
  ];
  const accounts: Metric[] = [
    ...(can(incomeViewPermission)
      ? [
          {
            title: 'Accounts Income',
            amount: activity?.confirmedIncome,
            icon: 'mdi:cash-plus',
            href: financePaths.incomeTracking,
            info: 'Confirmed income during the selected activity period.',
          },
        ]
      : []),
    ...(can(expenseViewPermission)
      ? [
          {
            title: 'Accounts Expenses',
            amount: activity?.confirmedExpenses,
            icon: 'mdi:cash-minus',
            href: financePaths.expenseTracking,
            info: 'Confirmed expenses during the selected activity period.',
          },
        ]
      : []),
    ...(can(incomeViewPermission) && can(expenseViewPermission)
      ? [
          {
            title: 'Accounts Net Movement',
            amount: activity?.netMovement,
            icon: 'mdi:chart-box-outline',
            href: permittedFinanceLink(
              permissions,
              financePermissions.accounts.root,
              financePaths.accounts.incomeAndExpense
            ),
            info: 'Confirmed income less confirmed expenses for the activity period.',
          },
        ]
      : []),
  ];
  const payments: Metric[] = can(collectionsViewPermission)
    ? [
        {
          title: 'Confirmed Collections',
          amount: activity?.confirmedFees,
          icon: 'mdi:cash-multiple',
          href: collectionsHref,
          info: 'Confirmed fee receipts within the selected period and academic scope.',
        },
        {
          title: 'Confirmed Receipts',
          amount: activity?.receiptCount,
          count: true,
          icon: 'mdi:receipt-text-outline',
          href: receiptHref,
          info: 'Number of confirmed receipt records.',
        },
        {
          title: 'Pending Verification',
          amount: activity?.pendingVerificationAmount,
          icon: 'mdi:calendar-clock-outline',
          href: receiptHref,
          helper:
            activity?.pendingVerificationCount == null
              ? undefined
              : `${fNumber(activity.pendingVerificationCount)} receipts awaiting verification`,
          info: 'Amount on provisional fee receipts awaiting verification in the selected period.',
        },
        {
          title: 'Payment Methods',
          amount: activity?.paymentMethods?.length,
          count: true,
          icon: 'mdi:credit-card-outline',
          href: receiptHref,
          info: 'Distinct confirmed payment methods during the selected period.',
        },
      ]
    : [];
  const corrections: Metric[] = [
    ...(can(fees.concessionActions.view)
      ? [
          {
            title: 'Concessions Applied',
            amount: detail?.concessionsApplied,
            icon: 'mdi:percent-outline',
            href: financePaths.fees.concessions,
            info: 'Current concession credits applied to fee obligations during the academic year.',
          },
        ]
      : []),
    ...(can(collectionsViewPermission)
      ? [
          {
            title: 'Waivers Applied',
            amount: detail?.waiversApplied,
            icon: 'mdi:clipboard-check-outline',
            href: collectionsHref,
            info: 'Recorded collection waivers in the academic-year fee scope.',
          },
        ]
      : []),
    ...(can(fees.chargeActions.view)
      ? [
          {
            title: 'Charges Posted',
            amount: detail?.chargesPosted,
            icon: 'mdi:receipt-text-outline',
            href: financePaths.fees.charges,
            info: 'Approved charges for students within the academic-year fee scope.',
          },
        ]
      : []),
    ...(can(fees.adjustmentActions.view)
      ? [
          {
            title: 'Adjustments Approved',
            amount: detail?.adjustmentsApplied,
            icon: 'mdi:clipboard-edit-outline',
            href: financePaths.fees.adjustments,
            info: 'Applied adjustment credits on fee obligations in the academic year.',
          },
        ]
      : []),
    ...(refundHref
      ? [
          {
            title: 'Refunds Paid',
            amount: activity?.paidRefunds,
            icon: 'mdi:cash-refund',
            href: `${refundHref}?status=completed`,
            info: 'Refund settlements paid within the selected activity period.',
          },
          {
            title: 'Refunds Awaiting Payout',
            amount: awaitingPayout?.amount,
            icon: 'mdi:cash-clock',
            href: `${refundHref}?status=approved`,
            info: 'Academic-year approved refunds awaiting payment in your authorized scope.',
          },
        ]
      : []),
  ];
  const setupMetrics: Metric[] = [
    ...(assignmentHref
      ? [
          {
            title: 'Students Assigned',
            amount: setup.assigned,
            count: true,
            icon: 'mdi:account-school-outline',
            href: assignmentHref,
            helper:
              setup.eligible == null
                ? undefined
                : `Of ${fNumber(setup.eligible)} eligible students`,
            info: 'Eligible fee assignment records currently assigned in the selected scope.',
          },
          {
            title: 'Missing Assignments',
            amount: setup.missing,
            count: true,
            icon: 'mdi:clipboard-alert-outline',
            href: `${assignmentHref}?status=unassigned`,
            info: 'Students requiring fee structure assignment.',
          },
        ]
      : []),
    ...(structureHref
      ? [
          {
            title: 'Fee Structures',
            amount: setup.structures,
            count: true,
            icon: 'mdi:receipt-text-outline',
            href: structureHref,
            info: 'Authorized fee structure configurations in the selected academic year; inspect attached policies within each structure.',
          },
        ]
      : []),
    ...(reportsHref
      ? [
          {
            title: 'Finance Reports',
            amount: setup.reports,
            count: true,
            icon: 'mdi:chart-box-outline',
            href: reportsHref,
            info: 'Report types available to your account.',
          },
        ]
      : []),
  ];
  const reviews = getFinanceRoleWork(periodWork ?? [], permissions);
  const reviewCount = reviews.reduce((total, row) => total + row.count, 0);
  const reviewAreas =
    reviews.filter((row) => row.count > 0).length +
    ((activity?.pendingVerificationCount ?? 0) > 0 ? 1 : 0);
  const openCount = reviewCount + (activity?.pendingVerificationCount ?? 0);

  return (
    <Stack spacing={1.5}>
      {balances && (
        <Stack spacing={1}>
          <Typography variant="subtitle1">Fee Position</Typography>
          <FinanceFeePosition balances={balances} scope={scope} permissions={permissions} />
        </Stack>
      )}
      {portfolioMetrics.length > 0 && (
        <MetricGrid metrics={portfolioMetrics} showDetailIcons={false} />
      )}
      {accounts.length > 0 && (
        <Stack spacing={1}>
          <Typography variant="subtitle1">Accounts Activity</Typography>
          <MetricGrid metrics={accounts} showDetailIcons={false} />
        </Stack>
      )}
      {activity?.collectionsUnavailable && can(collectionsViewPermission) && (
        <Alert severity="info">{activity.collectionsUnavailable}</Alert>
      )}
      <Grid container spacing={1.5} alignItems="stretch">
        {actions.length > 0 && (
          <Grid size={{ xs: 12, md: 6 }}>
            <FormSectionCard
              title="Quick Actions"
              icon="mdi:flash-outline"
              descriptionTooltip="Open an authorized finance submodule."
              sx={{ height: 1 }}
            >
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 105px), 1fr))',
                  gap: 1,
                }}
              >
                {actions.map((action) => (
                  <Button
                    key={action.label}
                    component={Link}
                    href={action.href!}
                    prefetch={false}
                    variant="outlined"
                    color="inherit"
                    sx={{ flexDirection: 'column', gap: 1, minHeight: 86, textAlign: 'center' }}
                  >
                    <Iconify icon={action.icon} width={24} aria-hidden />
                    {action.label}
                  </Button>
                ))}
              </Box>
            </FormSectionCard>
          </Grid>
        )}
        <Grid size={{ xs: 12, md: actions.length ? 6 : 12 }}>
          <FormSectionCard
            title="Period Checklist"
            icon="mdi:clipboard-list-outline"
            descriptionTooltip="Currently actionable requests created and provisional receipts recorded in the selected activity period."
            description={periodLabel}
            sx={{ height: 1 }}
            action={
              <Button
                size="small"
                color="inherit"
                onClick={onChecklist}
                endIcon={<Iconify icon="mdi:arrow-right" width={18} aria-hidden />}
              >
                View checklist
              </Button>
            }
          >
            <Stack
              direction="row"
              alignItems="center"
              justifyContent="space-between"
              flexWrap="wrap"
              sx={{ bgcolor: 'background.neutral', p: 1.5, borderRadius: 1 }}
            >
              <Typography variant="h6">{fNumber(reviewAreas)} work areas</Typography>
              <Label color={openCount ? 'warning' : 'default'}>
                {fNumber(openCount)} open records
              </Label>
            </Stack>
            <List disablePadding>
              {reviews.slice(0, 3).map((row) => (
                <DashboardWorkRow
                  key={row.kind}
                  icon="mdi:clipboard-alert-outline"
                  widget={{
                    id: row.kind,
                    title: row.title,
                    count: row.count,
                    drilldownUrl: row.href,
                  }}
                />
              ))}
              {(activity?.pendingVerificationCount ?? 0) > 0 && receiptHref && (
                <DashboardWorkRow
                  icon="mdi:calendar-clock-outline"
                  widget={{
                    id: 'verify',
                    title: 'Payments awaiting verification',
                    count: activity?.pendingVerificationCount ?? undefined,
                    drilldownUrl: receiptHref,
                  }}
                />
              )}
            </List>
          </FormSectionCard>
        </Grid>
        {balances && (
          <Grid size={12}>
            <FormSectionCard
              title="Academic Fee Overview"
              icon="mdi:account-group-outline"
              descriptionTooltip="Compare net assigned demand, applied fee principal and current unpaid balances in each academic group."
              action={
                <Button size="small" color="inherit" onClick={() => onAnalytics('fees')}>
                  View analytics
                </Button>
              }
            >
              <Grid container spacing={1}>
                {groups.slice(0, 6).map((group) => (
                  <Grid key={group.id} size={{ xs: 12, sm: 6, lg: 4 }}>
                    <FormSectionCard
                      title={group.name}
                      icon="mdi:account-school-outline"
                      descriptionTooltip="Authorized fee obligations grouped by board, medium or class."
                      sx={{ height: 1 }}
                      action={
                        <Label color="info">
                          {percentOf(group.collected, group.assigned) == null
                            ? '—'
                            : fPercent(percentOf(group.collected, group.assigned)!)}{' '}
                          recovered
                        </Label>
                      }
                    >
                      <Box
                        sx={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(2,minmax(0,1fr))',
                          gap: 1.5,
                        }}
                      >
                        {(
                          [
                            ['Assigned', group.assigned],
                            ['Collected', group.collected],
                            ['Outstanding', group.outstanding],
                            ['Overdue', group.overdue],
                          ] as const
                        ).map(([label, value]) => (
                          <Box key={label}>
                            <Typography variant="caption" color="text.secondary">
                              {label}
                            </Typography>
                            <Typography
                              variant="subtitle2"
                              color={
                                label === 'Overdue' && (value ?? 0) > 0
                                  ? 'error.main'
                                  : 'text.primary'
                              }
                            >
                              {amountText(value)}
                            </Typography>
                          </Box>
                        ))}
                      </Box>
                      <Stack direction="row" justifyContent="space-between" alignItems="center">
                        <Typography variant="caption" color="text.secondary">
                          {fNumber(group.placements)} class placements
                        </Typography>
                        <Button
                          onClick={() => onAcademicGroup(group.scope)}
                          color="inherit"
                          size="small"
                          endIcon={<Iconify icon="mdi:arrow-right" width={16} />}
                        >
                          Inspect details
                        </Button>
                      </Stack>
                    </FormSectionCard>
                  </Grid>
                ))}
              </Grid>
              {groups.length > 6 && (
                <Stack direction="row" justifyContent="space-between" alignItems="center">
                  <Typography variant="caption" color="text.secondary">
                    Showing 6 of {groups.length} groups
                  </Typography>
                  <Button size="small" color="inherit" onClick={() => onAnalytics('fees')}>
                    View all academic groups
                  </Button>
                </Stack>
              )}
            </FormSectionCard>
          </Grid>
        )}
        {payments.length > 0 && (
          <Grid size={12}>
            <FormSectionCard
              title="Payments & Receipts"
              icon="mdi:receipt-text-outline"
              descriptionTooltip="Payment activity for the selected period and academic scope."
              action={
                <Button size="small" color="inherit" onClick={() => onAnalytics('fees')}>
                  Payment analytics
                </Button>
              }
            >
              <MetricGrid metrics={payments} showDetailIcons={false} />
            </FormSectionCard>
          </Grid>
        )}
        {corrections.length > 0 && (
          <Grid size={12}>
            <FormSectionCard
              title="Fee Corrections & Refunds"
              icon="mdi:cash-refund"
              descriptionTooltip="Recorded academic-year correction amounts, pending payout balances and paid refund activity in the selected period."
              action={
                <Button size="small" color="inherit" onClick={() => onAnalytics('accounts')}>
                  Correction details
                </Button>
              }
            >
              <MetricGrid columns={3} metrics={corrections} showDetailIcons={false} />
            </FormSectionCard>
          </Grid>
        )}
        {setupMetrics.length > 0 && (
          <Grid size={12}>
            <FormSectionCard
              title="Fee Setup & Reporting"
              icon="mdi:account-cog-outline"
              descriptionTooltip="Current fee structure assignment, configured structures and available reports."
              action={
                <Button size="small" color="inherit" onClick={() => onAnalytics('setup')}>
                  Fee setup
                </Button>
              }
            >
              <MetricGrid metrics={setupMetrics} showDetailIcons={false} />
            </FormSectionCard>
          </Grid>
        )}
      </Grid>
    </Stack>
  );
}
