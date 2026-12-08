import { DatePicker } from '@mui/x-date-pickers';
import { Box, Paper, Checkbox, FormControlLabel } from '@mui/material';

import type { AttendanceReportPeriod } from '../attendance-report-model';
import type { useAttendanceReportRange } from '../use-attendance-report-range';

export function AttendanceReportFilters({
  range,
  belowTargetOnly,
  onBelowTargetChange,
  period = 'register',
}: {
  range: ReturnType<typeof useAttendanceReportRange>;
  belowTargetOnly: boolean;
  onBelowTargetChange: (enabled: boolean) => void;
  period?: AttendanceReportPeriod;
}) {
  if (period === 'daily' || period === 'month') {
    return (
      <Paper variant="outlined" sx={{ p: 1 }}>
        <Box sx={{ width: { xs: '100%', sm: 245 } }}>
          <DatePicker
            label={period === 'month' ? 'Month' : 'Attendance date'}
            views={period === 'month' ? ['year', 'month'] : undefined}
            openTo={period === 'month' ? 'month' : undefined}
            format={period === 'month' ? 'MMMM YYYY' : 'DD/MM/YYYY'}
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
          gridTemplateColumns: {
            xs: 'minmax(0, 1fr)',
            sm: 'repeat(2, minmax(0, 1fr))',
            lg: period === 'register' ? 'repeat(2, minmax(0, 1fr)) auto' : undefined,
          },
        }}
      >
        <DatePicker
          label="From"
          format="DD/MM/YYYY"
          slotProps={{ textField: { size: 'small', fullWidth: true } }}
          value={range.fromValue}
          onChange={range.changeFrom}
        />
        <DatePicker
          label="To"
          format="DD/MM/YYYY"
          slotProps={{ textField: { size: 'small', fullWidth: true } }}
          value={range.toValue}
          onChange={range.changeTo}
        />
        {period === 'register' && (
          <FormControlLabel
            control={
              <Checkbox
                size="small"
                checked={belowTargetOnly}
                onChange={(_, checked) => onBelowTargetChange(checked)}
              />
            }
            label="Below school target only"
            sx={{ m: 0 }}
          />
        )}
      </Box>
    </Paper>
  );
}
