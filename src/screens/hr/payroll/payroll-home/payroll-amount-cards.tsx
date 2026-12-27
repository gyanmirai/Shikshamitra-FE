'use client';

import type { PayrollOverview } from 'src/redux/hr/hrOperationalDashboardApi';

import { Box, Stack, Typography } from '@mui/material';
import { formatPayrollCurrency } from 'src/utils/payroll-currency';
import {
  Figure,
  plural,
  SegmentBar,
  formatMonth,
  DashboardSection,
} from 'src/screens/hr/components/dashboard';

function AmountRow({ label, value }: { label: string; value: number }) {
  return (
    <Stack direction="row" gap={2} justifyContent="space-between">
      <Typography component="dt" variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Typography component="dd" variant="subtitle2" sx={{ m: 0 }}>
        {formatPayrollCurrency(value)}
      </Typography>
    </Stack>
  );
}

export function PayrollAmountsCard({
  amounts,
}: {
  amounts: NonNullable<PayrollOverview['amounts']>;
}) {
  const { workingNetPay, issuedNetPay, paidNetPay, underReviewNetPay } = amounts;
  const left = Math.max(0, Math.round((issuedNetPay - paidNetPay - underReviewNetPay) * 100) / 100);
  const issued = issuedNetPay > 0;
  const lead = issued ? issuedNetPay : (workingNetPay ?? undefined);
  return (
    <DashboardSection title="Net Pay" description="Amount payable to staff after deductions">
      {lead === undefined ? (
        <Typography variant="body2" color="text.secondary">
          No payslips are issued for this month.
        </Typography>
      ) : (
        <Stack spacing={2}>
          <Figure value={formatPayrollCurrency(lead)}>
            {issued ? 'on issued payslips' : 'calculated, not issued'}
          </Figure>
          {issued && (
            <SegmentBar
              label="Issued net pay by payment status"
              format={formatPayrollCurrency}
              segments={[
                { key: 'paid', label: 'Paid', value: paidNetPay, tone: 'done4' },
                {
                  key: 'underReview',
                  label: 'Under review',
                  value: underReviewNetPay,
                  tone: 'negative',
                },
                { key: 'left', label: 'Left to pay', value: left, tone: 'pending' },
              ]}
            />
          )}
          {issued && (
            <Stack component="dl" spacing={1} sx={{ m: 0 }}>
              <AmountRow label="Paid" value={paidNetPay} />
              {underReviewNetPay > 0 && (
                <AmountRow label="Under review" value={underReviewNetPay} />
              )}
              <AmountRow label="Left to pay" value={left} />
              {workingNetPay != null && (
                <AmountRow label="Latest calculation, all staff" value={workingNetPay} />
              )}
            </Stack>
          )}
        </Stack>
      )}
    </DashboardSection>
  );
}

export function PayrollTrendCard({ trend }: { trend: NonNullable<PayrollOverview['trend']> }) {
  const max = Math.max(...trend.map((row) => row.netPay), 0);
  return (
    <DashboardSection title="Net Pay by Month" description="Issued payslips, last six months">
      {max === 0 ? (
        <Typography variant="body2" color="text.secondary">
          No payslips were issued in this period.
        </Typography>
      ) : (
        <Stack component="ul" spacing={1.5} sx={{ p: 0, m: 0, listStyle: 'none' }}>
          {trend.map((row, index) => (
            <Box component="li" key={row.month}>
              <Stack direction="row" gap={1} justifyContent="space-between" sx={{ mb: 0.5 }}>
                <Typography variant="body2">{formatMonth(row.month)}</Typography>
                <Typography variant="body2" sx={{ textAlign: 'right' }}>
                  {row.staffCount > 0 ? (
                    <>
                      <Box component="span" sx={{ typography: 'subtitle2' }}>
                        {formatPayrollCurrency(row.netPay)}
                      </Box>{' '}
                      <Box component="span" sx={{ color: 'text.secondary' }}>
                        for {plural(row.staffCount, 'staff member')}
                      </Box>
                    </>
                  ) : (
                    <Box component="span" sx={{ color: 'text.secondary' }}>
                      None issued
                    </Box>
                  )}
                </Typography>
              </Stack>
              <Box
                aria-hidden="true"
                sx={{ height: 8, borderRadius: 0.5, bgcolor: 'action.hover' }}
              >
                <Box
                  sx={{
                    height: 1,
                    borderRadius: 0.5,
                    width: `${(row.netPay / max) * 100}%`,
                    bgcolor: index === trend.length - 1 ? 'primary.main' : 'grey.500',
                  }}
                />
              </Box>
            </Box>
          ))}
        </Stack>
      )}
    </DashboardSection>
  );
}
