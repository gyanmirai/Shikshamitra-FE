import type { HrPolicyImpactPreview } from 'src/redux/hr/hr-policy-api';

import dayjs from 'dayjs';
import { hrPaths } from 'src/constants/hr-menus';
import { Box, Stack, Button, Typography } from '@mui/material';

type PeriodProps = {
  title: string;
  description: string;
  periods: HrPolicyImpactPreview['affectedPayrollMonths'];
  canOpen: boolean;
  attendancePeriod?: boolean;
};

export function PolicyImpactPeriods({
  title,
  description,
  periods,
  canOpen,
  attendancePeriod = false,
}: PeriodProps) {
  return (
    <Box>
      <Typography variant="subtitle2">{title}</Typography>
      <Typography variant="caption" color="text.secondary">
        {description}
      </Typography>
      {periods?.length ? (
        periods.map((period) => {
          const month = `${period.year}-${String(period.month).padStart(2, '0')}`;
          const href = attendancePeriod
            ? `${hrPaths.attendance.attendanceTracking}?startDate=${month}-01&endDate=${dayjs(`${month}-01`).endOf('month').format('YYYY-MM-DD')}`
            : `${hrPaths.payroll.runPayroll}?month=${month}`;
          return (
            <Stack key={`${period.year}-${period.month}-${period.status}`} spacing={0.5}>
              <Typography variant="body2">
                {period.label || month} &mdash; {period.status || 'Status unavailable'} (
                {period.count} records)
              </Typography>
              {canOpen ? (
                <Button
                  component="a"
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  size="small"
                  sx={{ alignSelf: 'flex-start' }}
                >
                  Open {attendancePeriod ? 'attendance register' : 'payroll'} for{' '}
                  {period.label || month} (new tab)
                </Button>
              ) : null}
            </Stack>
          );
        })
      ) : (
        <Typography variant="body2">None reported by this preview.</Typography>
      )}
    </Box>
  );
}
