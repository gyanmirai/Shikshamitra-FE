'use client';

import type { PayrollCycle } from 'src/redux/hr/hrOperationalDashboardApi';

import { Stack, Typography } from '@mui/material';

import { Figure } from './figure';
import { formatCount } from './format';
import { SegmentBar, SegmentLegend } from './segment-bar';
import { issuedPayslips, payrollSegments, describePayrollCycle } from './payroll-view';

export function PayrollProgress({ cycle }: { cycle: PayrollCycle }) {
  const summary = <Typography variant="body2">{describePayrollCycle(cycle)}</Typography>;
  if (cycle.staffCount === 0) return summary;
  const segments = payrollSegments(cycle);
  return (
    <Stack spacing={2}>
      <Figure value={`${formatCount(issuedPayslips(cycle))} of ${formatCount(cycle.staffCount)}`}>
        payslips issued
      </Figure>
      <SegmentBar label="Payroll progress" segments={segments} />
      <SegmentLegend segments={segments} columns={2} />
      <Stack sx={{ bgcolor: 'action.hover', px: 1.5, py: 1.25, borderRadius: 1 }}>{summary}</Stack>
    </Stack>
  );
}
