import { DatePicker } from '@mui/x-date-pickers';
import { Box, Paper } from '@mui/material';

import type { AttendanceReportPeriod } from '../attendance-report-model';
import type { useAttendanceReportRange } from '../use-attendance-report-range';

export function AttendanceReportFilters({
  range,
  period = 'register',
}: {
  range: ReturnType<typeof useAttendanceReportRange>;
  period?: AttendanceReportPeriod;
}) {
  if (period === 'daily' || period === 'month') {
    return (
      <Paper variant="outlined" sx={{ p: 1 }}>
        <Box sx={{ width: '100%', maxWidth: 245 }}>
          <DatePicker
            label={period === 'month' ? 'Month' : 'Attendance date'}
            views={period === 'month' ? ['year', 'month'] : undefined}
            openTo={period === 'month' ? 'month' : undefined}
            format={period === 'month' ? 'MMMM YYYY' : 'DD-MM-YYYY'}
            slotProps={{ textField: { size: 'small', fullWidth: true } }}
            value={range.fromValue}
            onChange={range.changeFrom}
          />
        </Box>
      </Paper>
    );
  }

  return (
    <Paper variant="outlined" sx={{ p: 1 }}>
      <Box
        sx={{
          display: 'grid',
          alignItems: 'center',
          gap: 1,
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))',
        }}
      >
        <DatePicker
          label="From"
          format="DD-MM-YYYY"
          slotProps={{ textField: { size: 'small', fullWidth: true } }}
          value={range.fromValue}
          onChange={range.changeFrom}
        />
        <DatePicker
          label="To"
          format="DD-MM-YYYY"
          slotProps={{ textField: { size: 'small', fullWidth: true } }}
          value={range.toValue}
          onChange={range.changeTo}
        />
      </Box>
    </Paper>
  );
}
