import type { Dayjs } from 'dayjs';
import type { DateRange } from 'src/components/custom-date-range-picker';

import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Box, Stack, Button } from '@mui/material';
import { CustomDateRangePicker } from 'src/components/custom-date-range-picker';

import FinanceListFilterRow from './FinanceListFilterRow';

export default function FinanceActivityDateControls({
  range,
  yearStart,
  yearEnd,
  presetEnd,
  onChange,
}: {
  range: DateRange;
  yearStart: Dayjs;
  yearEnd: Dayjs;
  presetEnd: Dayjs;
  onChange: (range: DateRange) => void;
}) {
  const clampStart = (date: Dayjs) => (date.isBefore(yearStart, 'day') ? yearStart : date);
  const presets = [
    { label: 'Last 7 days', start: clampStart(presetEnd.subtract(6, 'day')) },
    { label: 'This month', start: clampStart(presetEnd.startOf('month')) },
    { label: 'Academic year to date', start: yearStart },
  ];
  const activePreset = presets.find(
    ({ start }) => range[0]?.isSame(start, 'day') && range[1]?.isSame(presetEnd, 'day')
  );

  return (
    <FinanceListFilterRow
      aria-label="Activity date controls"
      sx={{ mb: 0, boxShadow: 'none', border: 1, borderColor: 'divider' }}
    >
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        alignItems={{ xs: 'stretch', sm: 'center' }}
        justifyContent="space-between"
        spacing={1}
        useFlexGap
        flexWrap="wrap"
        sx={{ width: 1, minWidth: 0 }}
      >
        <Box sx={{ flex: { sm: '1 1 280px' }, maxWidth: { md: 320 }, minWidth: 0 }}>
          <CustomDateRangePicker
            value={range}
            onChange={onChange}
            label="Activity date range"
            title="Select activity date range"
            dateFormat="DD MMM YYYY"
            minDate={yearStart}
            maxDate={yearEnd}
            calendarIconPosition="start"
            showShortcuts={false}
            allowManualInput
          />
        </Box>
        <Stack
          role="group"
          aria-label="Activity date presets"
          direction="row"
          spacing={1}
          useFlexGap
          flexWrap="wrap"
          sx={{ minWidth: 0 }}
        >
          {presets.map((preset) => (
            <Button
              key={preset.label}
              type="button"
              color="inherit"
              size="small"
              variant={preset === activePreset ? 'soft' : 'outlined'}
              aria-pressed={preset === activePreset}
              startIcon={<Iconify icon={GlobalIcons.calendar} width={18} aria-hidden />}
              onClick={() => onChange([preset.start, presetEnd])}
            >
              {preset.label}
            </Button>
          ))}
        </Stack>
      </Stack>
    </FinanceListFilterRow>
  );
}
