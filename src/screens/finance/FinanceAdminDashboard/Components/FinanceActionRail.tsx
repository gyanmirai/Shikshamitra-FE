'use client';

import type { FinanceDashboardWork } from 'src/redux/finance/financeDashboardApi';

import Link from 'next/link';
import { fNumber } from 'src/utils/format-number';
import { Box, Stack, Typography } from '@mui/material';
import { financePaths } from 'src/constants/finance-menu';
import { FormSectionCard } from 'src/components/form-section-card';
import { reviewWorklistHref } from 'src/screens/finance/hooks/useFinanceReviewFilter';

import { financeDashboardCardSx } from './finance-dashboard-card-styles';
import { dashboardNumberSx, formatDashboardMoney } from '../finance-dashboard-format';

const workLabels = {
  refundFailed: { title: 'Refund payouts failed', href: financePaths.feeRefund, urgent: true },
  refundPayment: { title: 'Refunds awaiting payment', href: financePaths.feeRefund },
  chargeReview: { title: 'Charges awaiting your review', href: reviewWorklistHref(financePaths.charges) },
  concessionReview: { title: 'Concessions awaiting your review', href: reviewWorklistHref(financePaths.concession) },
  refundReview: { title: 'Refunds awaiting your review', href: reviewWorklistHref(financePaths.feeRefund) },
  adjustmentReview: { title: 'Adjustments awaiting your review', href: reviewWorklistHref(financePaths.fees.adjustments) },
};

export function FinanceAttentionQueue({ work }: { work: FinanceDashboardWork[] }) {
  const items = work
    .filter((entry) => entry.count > 0)
    .sort((a, b) => Number(b.kind === 'refundFailed') - Number(a.kind === 'refundFailed'));

  return (
    <FormSectionCard
      title="Needs Attention"
      descriptionTooltip="Your review queue covers the selected academic year. Payout totals follow the selected period."
      sx={{ ...financeDashboardCardSx, height: 'auto' }}
    >
      {items.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          No requests or payouts need your attention.
        </Typography>
      ) : (
        <Stack
          component="ul"
          sx={{
            listStyle: 'none',
            m: 0,
            p: 0,
            '& > li + li': { borderTop: '1px solid', borderColor: 'divider' },
          }}
        >
          {items.map((item) => {
            const entry = workLabels[item.kind];
            return (
              <Box component="li" key={item.kind}>
                <Box
                  component={Link}
                  href={entry.href}
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: 'minmax(0, 1fr) auto',
                    alignItems: 'center',
                    gap: 1,
                    px: 0.5,
                    py: 1,
                    borderRadius: 0.75,
                    color: 'inherit',
                    textDecoration: 'none',
                    '&:hover': { bgcolor: 'action.hover' },
                    '&:focus-visible': {
                      outline: '2px solid',
                      outlineColor: 'primary.main',
                      outlineOffset: -2,
                    },
                  }}
                >
                  <Typography
                    variant="body2"
                    fontWeight={600}
                    color={'urgent' in entry ? 'error.main' : 'text.primary'}
                  >
                    {entry.title}
                  </Typography>
                  <Box sx={{ textAlign: 'end', ...dashboardNumberSx }}>
                    <Typography variant="body2" fontWeight={600}>
                      {fNumber(item.count)}
                    </Typography>
                    {item.amount !== null && (
                      <Typography variant="caption" color="text.secondary">
                        {formatDashboardMoney(item.amount)}
                      </Typography>
                    )}
                  </Box>
                </Box>
              </Box>
            );
          })}
        </Stack>
      )}
    </FormSectionCard>
  );
}
