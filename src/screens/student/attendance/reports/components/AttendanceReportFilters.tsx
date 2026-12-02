import { DatePicker } from '@mui/x-date-pickers';
import { Box, Paper, Checkbox, FormControlLabel } from '@mui/material';

import type { useAttendanceReportRange } from '../use-attendance-report-range';

export function AttendanceReportFilters({
  range,
  belowTargetOnly,
  onBelowTargetChange,
}: {
  range: ReturnType<typeof useAttendanceReportRange>;
  belowTargetOnly: boolean;
  onBelowTargetChange: (enabled: boolean) => void;
}) {
  return (
    <Paper variant="outlined" sx={{ p: 1 }}>
      <Box sx={{
        display: 'grid',
        alignItems: 'center',
        gap: 1,
        gridTemplateColumns: {
          xs: 'minmax(0, 1fr)',
          sm: 'repeat(2, minmax(0, 1fr))',
          lg: 'repeat(2, minmax(0, 1fr)) auto',
        },
      }}>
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
        <FormControlLabel
          control={<Checkbox size="small" checked={belowTargetOnly} onChange={(_, checked) => onBelowTargetChange(checked)} />}
          label="Below school target only"
          sx={{ m: 0 }}
        />
      </Box>
    </Paper>
  );
}
