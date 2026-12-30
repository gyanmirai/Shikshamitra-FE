import type { GrantedPermission } from 'src/utils/permissions';
import type {
  FinanceDashboardWork,
  FinanceDashboardActivity,
} from 'src/redux/finance/financeDashboardApi';

import { Scrollbar } from 'src/components/scrollbar';
import { Label } from 'src/components/label';
import { EmptyContent } from 'src/components/empty-content';
import { hasGrantedPermission } from 'src/utils/permissions';
import { List, Stack, Alert, Typography } from '@mui/material';
import { FormSectionCard } from 'src/components/form-section-card';
import { financePaths, financePermissions } from 'src/constants/finance-menu';
import { DashboardWorkRow } from 'src/screens/mainDashboard/dashboard-work-row';

import { formatDashboardMoney } from '../finance-dashboard-format';
import { collectionsViewPermission } from '../finance-dashboard-links';
import { structureAssignmentViewPermission } from '../finance-dashboard-routing';
import { getFinanceRoleWork } from '../../FinanceRoleDashboard/finance-role-dashboard-model';

const { fees } = financePermissions;
const reviewModules = {
  chargeReview: 'charges',
  concessionReview: 'concession',
  adjustmentReview: 'adjustments',
  refundReview: 'refunds',
  refundPayment: 'refunds',
  refundFailed: 'refunds',
} as const;

export const checklistModules = [
  { value: 'all', label: 'All modules' },
  { value: 'collection', label: 'Fee collection', permission: collectionsViewPermission },
  {
    value: 'receipts',
    label: 'Invoices & receipts',
    permission: `${fees.invoicesAndReceipts}.View`,
  },
  { value: 'concession', label: 'Concession', permission: fees.concessionActions.view },
  { value: 'refunds', label: 'Fee refund', permission: fees.refundActions.view },
  { value: 'charges', label: 'Charge management', permission: fees.chargeActions.view },
  { value: 'adjustments', label: 'Adjustments', permission: fees.adjustmentActions.view },
  {
    value: 'assignment',
    label: 'Fee structure assignment',
    permission: structureAssignmentViewPermission,
  },
  { value: 'audit', label: 'Audit trail', permission: financePermissions.auditTrail },
] as const;

export function financeChecklistOptions(permissions: GrantedPermission[] | undefined) {
  return checklistModules.filter(
    (option) => !('permission' in option) || hasGrantedPermission(permissions, option.permission)
  );
}

export function FinancePeriodChecklist({
  activity,
  work,
  module,
  permissions,
  periodLabel,
  auditCount,
  assignmentActivityCount,
}: {
  activity?: FinanceDashboardActivity;
  work?: FinanceDashboardWork[];
  module: string;
  permissions: GrantedPermission[] | undefined;
  periodLabel: string;
  auditCount?: number;
  assignmentActivityCount?: number;
}) {
  const can = (permission: string) => hasGrantedPermission(permissions, permission);
  const activities = [
    {
      id: 'collection',
      title: 'Review confirmed fee collections',
      amount: activity?.confirmedFees,
      href: financePaths.fees.collections,
      icon: 'mdi:cash-multiple',
      permission: collectionsViewPermission,
    },
    {
      id: 'receipts',
      title: 'Review confirmed receipts',
      count: activity?.receiptCount,
      href: financePaths.fees.invoicesAndReceipts,
      icon: 'mdi:receipt-text-outline',
      permission: `${fees.invoicesAndReceipts}.View`,
    },
    {
      id: 'refunds',
      title: 'Review paid refunds',
      amount: activity?.paidRefunds,
      href: `${financePaths.feeRefund}?status=completed`,
      icon: 'mdi:cash-refund',
      permission: fees.refundActions.view,
    },
    {
      id: 'collection',
      title: 'Payments awaiting verification',
      count: activity?.pendingVerificationCount,
      amount: activity?.pendingVerificationAmount,
      href: can(`${fees.invoicesAndReceipts}.View`)
        ? financePaths.fees.invoicesAndReceipts
        : financePaths.fees.collections,
      icon: 'mdi:calendar-clock-outline',
      permission: collectionsViewPermission,
    },
    {
      id: 'assignment',
      title: 'Fee structure assignment activity',
      count: assignmentActivityCount,
      href: financePaths.fees.structureAssign,
      icon: 'mdi:account-cog-outline',
      permission: structureAssignmentViewPermission,
    },
    {
      id: 'audit',
      title: 'Review finance audit activity',
      count: auditCount,
      href: financePaths.auditTrail,
      icon: 'mdi:clipboard-text-clock-outline',
      permission: financePermissions.auditTrail,
    },
  ].filter(
    (row) =>
      can(row.permission) &&
      (module === 'all' || module === row.id) &&
      (row.count ?? row.amount ?? 0) > 0
  );
  const reviews = getFinanceRoleWork(work ?? [], permissions).filter(
    (row) => module === 'all' || reviewModules[row.kind] === module
  );
  const collectionRows = activities.filter((row) => row.id !== 'assignment' && row.id !== 'audit');
  const setupRows = activities.filter((row) => row.id === 'assignment' || row.id === 'audit');
  const openCount =
    reviews.reduce((count, row) => count + row.count, 0) +
    (collectionRows.find((row) => row.title === 'Payments awaiting verification')?.count ?? 0);
  const renderActivity = (row: (typeof activities)[number]) => (
    <DashboardWorkRow
      key={row.title}
      icon={row.icon}
      widget={{
        id: row.title,
        title: row.title,
        count: row.count ?? undefined,
        value:
          row.count == null && row.amount != null ? formatDashboardMoney(row.amount) : undefined,
        subtitle:
          row.count != null && row.amount != null
            ? formatDashboardMoney(row.amount)
            : row.id === 'audit' || row.id === 'assignment'
              ? 'Authorized year scope and activity period'
              : 'Selected fee scope and activity period',
        drilldownUrl: row.href,
      }}
    />
  );

  return (
    <FormSectionCard
      title="Period Checklist"
      icon="mdi:clipboard-list-outline"
      descriptionTooltip="Activity is based on the selected dates. Review requests were created during the period and still require action. Review queues use your authorized academic-year scope. Open a row to continue in its finance submodule."
      description={periodLabel}
      action={<Label color={openCount ? 'warning' : 'default'}>{openCount} open records</Label>}
    >
      {activity?.collectionsUnavailable &&
        (module === 'all' || module === 'collection' || module === 'receipts') && (
          <Alert severity="info">{activity.collectionsUnavailable}</Alert>
        )}
      {activities.length === 0 && reviews.length === 0 ? (
        <EmptyContent
          title="No matching finance activity"
          description="Choose another module or activity period."
          sx={{ py: 4 }}
        />
      ) : (
        <Scrollbar ariaLabel="Period checklist activity" sx={{ maxHeight: 540 }}>
          <Stack spacing={2}>
            {collectionRows.length > 0 && (
              <Stack spacing={0.5}>
                <Typography variant="subtitle2">Collection Review</Typography>
                <List disablePadding>{collectionRows.map(renderActivity)}</List>
              </Stack>
            )}
            {reviews.length > 0 && (
              <Stack spacing={0.5}>
                <Typography variant="subtitle2">Requests & Approvals</Typography>
                <Typography variant="caption" color="text.secondary">
                  Created in the selected period · authorized academic-year scope
                </Typography>
                <List disablePadding>
                  {reviews.map((row) => (
                    <DashboardWorkRow
                      key={row.kind}
                      icon="mdi:clipboard-alert-outline"
                      widget={{
                        id: row.kind,
                        title: row.title,
                        count: row.count,
                        subtitle: row.amount == null ? undefined : formatDashboardMoney(row.amount),
                        drilldownUrl: row.href,
                      }}
                    />
                  ))}
                </List>
              </Stack>
            )}
            {setupRows.length > 0 && (
              <Stack spacing={0.5}>
                <Typography variant="subtitle2">Setup & Activity</Typography>
                <List disablePadding>{setupRows.map(renderActivity)}</List>
              </Stack>
            )}
          </Stack>
        </Scrollbar>
      )}
    </FormSectionCard>
  );
}
