import { DatePicker } from '@mui/x-date-pickers';
import { Grid } from '@mui/material';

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
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 6 }}>
          <DatePicker
            label={period === 'month' ? 'Month' : 'Attendance date'}
            views={period === 'month' ? ['year', 'month'] : undefined}
            openTo={period === 'month' ? 'month' : undefined}
            format={period === 'month' ? 'MMMM YYYY' : 'DD-MM-YYYY'}
            slotProps={{ textField: { size: 'small', fullWidth: true } }}
            value={range.fromValue}
            onChange={range.changeFrom}
          />
        </Grid>
      </Grid>
    );
  }

  return (
    <Grid container spacing={2}>
      <Grid size={{ xs: 12, sm: 6 }}>
        <DatePicker
          label="From"
          format="DD-MM-YYYY"
          slotProps={{ textField: { size: 'small', fullWidth: true } }}
          value={range.fromValue}
          onChange={range.changeFrom}
        />
      </Grid>
      <Grid size={{ xs: 12, sm: 6 }}>
        <DatePicker
          label="To"
          format="DD-MM-YYYY"
          slotProps={{ textField: { size: 'small', fullWidth: true } }}
          value={range.toValue}
          onChange={range.changeTo}
        />
      </Grid>
    </Grid>
  );
}
