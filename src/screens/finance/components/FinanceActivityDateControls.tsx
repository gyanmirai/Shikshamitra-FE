import type { Dayjs } from 'dayjs';
import type { DateRange } from 'src/components/custom-date-range-picker';

import { useState } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Box, Stack, Button } from '@mui/material';
import CustomSelect from 'src/components/custom-select';
import { CustomDateRangePicker } from 'src/components/custom-date-range-picker';

import FinanceListFilterRow from './FinanceListFilterRow';

export default function FinanceActivityDateControls({
  range,
  yearStart,
  yearEnd,
  presetEnd,
  onChange,
  compact = false,
  presetDayLabel = 'Today',
}: {
  range: DateRange;
  yearStart: Dayjs;
  yearEnd: Dayjs;
  presetEnd: Dayjs;
  onChange: (range: DateRange) => void;
  compact?: boolean;
  presetDayLabel?: string;
}) {
  const [showCustomRange, setShowCustomRange] = useState(false);
  const clampStart = (date: Dayjs) => (date.isBefore(yearStart, 'day') ? yearStart : date);
  const presets = [
    ...(compact ? [{ label: presetDayLabel, start: presetEnd }] : []),
    { label: 'Last 7 days', start: clampStart(presetEnd.subtract(6, 'day')) },
    { label: 'This month', start: clampStart(presetEnd.startOf('month')) },
    { label: 'Academic year to date', start: yearStart },
  ];
  const activePreset = presets.find(
    ({ start }) => range[0]?.isSame(start, 'day') && range[1]?.isSame(presetEnd, 'day')
  );

  if (compact) {
    return (
      <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
        <Box sx={{ width: { xs: 1, sm: 184 } }}>
          <CustomSelect
            name="activityPeriod"
            label="Activity period"
            options={[
              ...presets.map(({ label }) => ({ value: label, label })),
              { value: 'custom', label: 'Custom range' },
            ]}
            value={showCustomRange ? 'custom' : (activePreset?.label ?? 'custom')}
            onChange={(value) => {
              const preset = presets.find(({ label }) => label === value);
              setShowCustomRange(!preset);
              if (preset) onChange([preset.start, presetEnd]);
            }}
            isSearch
            fullWidth
            size="small"
          />
        </Box>
        {(showCustomRange || !activePreset) && (
          <Box sx={{ minWidth: 0, width: { xs: 1, sm: 260 } }}>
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
        )}
      </Stack>
    );
  }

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
