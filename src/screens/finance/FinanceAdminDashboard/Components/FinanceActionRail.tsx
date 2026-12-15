'use client';

import type { PermissionName, GrantedPermission } from 'src/utils/permissions';
import type { DashboardWidget } from 'src/screens/mainDashboard/dashboard-types';
import type { FinanceDashboardWork } from 'src/redux/finance/financeDashboardApi';

import { List, Typography } from '@mui/material';
import { fNumber } from 'src/utils/format-number';
import { Scrollbar } from 'src/components/scrollbar';
import { hasGrantedPermission } from 'src/utils/permissions';
import { FormSectionCard } from 'src/components/form-section-card';
import { financePaths, financePermissions } from 'src/constants/finance-menu';
import { DashboardWorkRow } from 'src/screens/mainDashboard/dashboard-work-row';
import { reviewWorklistHref } from 'src/screens/finance/hooks/useFinanceReviewFilter';

import { formatDashboardMoney } from '../finance-dashboard-format';

const { fees } = financePermissions;
const workIcons: Record<FinanceDashboardWork['kind'] | 'structureAssignment', string> = {
  refundFailed: 'mdi:alert-circle-outline',
  concessionReview: 'mdi:percent-outline',
  adjustmentReview: 'mdi:clipboard-edit-outline',
  refundReview: 'mdi:cash-refund',
  chargeReview: 'mdi:receipt-text-outline',
  refundPayment: 'mdi:cash-clock',
  structureAssignment: 'mdi:clipboard-check-outline',
};

export type FinanceAttentionRow = DashboardWidget & { id: keyof typeof workIcons };

export function FinanceAttentionRows({ rows }: { rows: FinanceAttentionRow[] }) {
  return (
    <Scrollbar
      ariaLabel="Needs attention list"
      autoHide={false}
      sx={{
        maxHeight: 240,
        '& .simplebar-content-wrapper:focus-visible': {
          outline: '2px solid',
          outlineColor: 'primary.main',
          outlineOffset: -2,
        },
      }}
    >
      <List disablePadding sx={{ borderTop: 1, borderColor: 'divider', pr: 1.5 }}>
        {rows.map((row) => (
          <DashboardWorkRow key={row.id} widget={row} icon={workIcons[row.id]} />
        ))}
      </List>
    </Scrollbar>
  );
}

const workLinks: Record<
  FinanceDashboardWork['kind'],
  {
    title: string;
    module: string;
    href: string;
    view: string;
    review?: PermissionName;
  }
> = {
  refundFailed: {
    title: 'Refund payouts failed',
    module: 'Refunds',
    href: `${financePaths.feeRefund}?status=failed`,
    view: fees.refundActions.view,
  },
  concessionReview: {
    title: 'Concessions awaiting your review',
    module: 'Concessions',
    href: reviewWorklistHref(financePaths.fees.concessions),
    view: fees.concessionActions.view,
    review: [fees.concessionActions.approve, fees.concessionActions.reject],
  },
  adjustmentReview: {
    title: 'Adjustments awaiting your review',
    module: 'Adjustments',
    href: reviewWorklistHref(financePaths.fees.adjustments),
    view: fees.adjustmentActions.view,
    review: [fees.adjustmentActions.approve, fees.adjustmentActions.reject],
  },
  refundReview: {
    title: 'Refunds awaiting your review',
    module: 'Refunds',
    href: reviewWorklistHref(financePaths.feeRefund),
    view: fees.refundActions.view,
    review: [fees.refundActions.approve, fees.refundActions.reject],
  },
  chargeReview: {
    title: 'Charges awaiting your review',
    module: 'Charges',
    href: reviewWorklistHref(financePaths.fees.charges),
    view: fees.chargeActions.view,
    review: [fees.chargeActions.approve, fees.chargeActions.reject],
  },
  refundPayment: {
    title: 'Refunds awaiting payment',
    module: 'Refunds',
    href: `${financePaths.feeRefund}?status=approved`,
    view: fees.refundActions.view,
  },
};

export function FinanceAttentionQueue({
  work,
  permissions,
  unassignedCount = null,
}: {
  work: FinanceDashboardWork[];
  permissions: GrantedPermission[] | undefined;
  unassignedCount?: number | null;
}) {
  const can = (permission: PermissionName) => hasGrantedPermission(permissions, permission);
  const items = Object.entries(workLinks).flatMap(([kind, link]) => {
    const data = work.find((item) => item.kind === kind);
    if (!data || !can(link.view) || (link.review && !can(link.review))) return [];
    if (kind === 'refundFailed' && data.count === 0) return [];
    return [{ ...link, ...data }];
  });
  const reviewCount = items.reduce((sum, item) => sum + (item.review ? item.count : 0), 0);
  const rows: FinanceAttentionRow[] = items.map((item) => ({
    id: item.kind,
    title: item.title,
    count: item.count,
    subtitle: item.amount == null ? undefined : formatDashboardMoney(item.amount),
    drilldownUrl: item.href,
    actionLabel: `Open ${item.module}`,
  }));
  if (can(`${fees.structureAssign}.View`)) {
    rows.push({
      id: 'structureAssignment',
      title: 'Students missing a fee structure',
      value: unassignedCount ?? '—',
      drilldownUrl: `${financePaths.fees.structureAssign}?status=unassigned`,
      actionLabel: 'Open Structure Assignment',
    });
  }

  return (
    <FormSectionCard
      title="Needs Attention"
      aria-label="Needs Attention"
      icon="mdi:clipboard-alert-outline"
      description={
        items.some((item) => item.review)
          ? `${fNumber(reviewCount)} requests awaiting your review`
          : undefined
      }
      descriptionTooltip="Review and payout queues cover the selected academic year. A dash means the dashboard has no total for that field."
      contentSpacing={1}
      sx={{ flexShrink: 0 }}
    >
      {rows.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          No requests or payouts need your attention.
        </Typography>
      ) : (
        <FinanceAttentionRows rows={rows} />
      )}
    </FormSectionCard>
  );
}
