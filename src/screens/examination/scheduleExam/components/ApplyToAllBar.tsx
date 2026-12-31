import type { Dayjs } from 'dayjs';

import { memo, useState } from 'react';
import { varAlpha } from 'src/theme/styles';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { TimePicker, renderTimeViewClock } from '@mui/x-date-pickers';
import { Box, Stack, Button, Divider, Tooltip, TextField, Typography } from '@mui/material';

// ---------------------------------------------------------------------------
// ApplyToAllBar
// ---------------------------------------------------------------------------
export interface ApplyToAllValues {
  startTime?: Dayjs | null;
  endTime?: Dayjs | null;
  totalMarks?: string;
  passingMarks?: string;
}

interface ApplyToAllBarProps {
  onApply: (values: ApplyToAllValues) => void;
}

export const ApplyToAllBar = memo(({ onApply }: ApplyToAllBarProps) => {
  const [bulkStartTime, setBulkStartTime] = useState<Dayjs | null>(null);
  const [bulkEndTime, setBulkEndTime] = useState<Dayjs | null>(null);
  const [bulkTotalMarks, setBulkTotalMarks] = useState('');
  const [bulkPassingMarks, setBulkPassingMarks] = useState('');

  const hasAnyValue = !!(bulkStartTime || bulkEndTime || bulkTotalMarks || bulkPassingMarks);

  const handleApply = () => {
    const updates: ApplyToAllValues = {};
    if (bulkStartTime !== null) updates.startTime = bulkStartTime;
    if (bulkEndTime !== null) updates.endTime = bulkEndTime;
    if (bulkTotalMarks !== '') updates.totalMarks = bulkTotalMarks;
    if (bulkPassingMarks !== '') updates.passingMarks = bulkPassingMarks;
    if (!Object.keys(updates).length) return;
    onApply(updates);
    setBulkStartTime(null);
    setBulkEndTime(null);
    setBulkTotalMarks('');
    setBulkPassingMarks('');
  };

  return (
    <Stack
      direction="row"
      alignItems="center"
      flexWrap="wrap"
      gap={1}
      sx={{
        px: 2,
        py: 1.25,
        borderRadius: 1.5,
        border: '1px dashed',
        borderColor: 'divider',
        bgcolor: (theme) => varAlpha(theme.vars.palette.grey['500Channel'], 0.04),
      }}
    >
      <Typography
        variant="caption"
        fontWeight={700}
        color="text.secondary"
        sx={{ whiteSpace: 'nowrap', letterSpacing: '0.01em', pr: 0.5, flexShrink: 0 }}
      >
        Apply to all
      </Typography>
      <Divider orientation="vertical" flexItem sx={{ height: 28, my: 'auto' }} />
      <TimePicker
        value={bulkStartTime}
        label="Start time"
        format="hh:mm a"
        onChange={setBulkStartTime}
        viewRenderers={{ hours: renderTimeViewClock, minutes: renderTimeViewClock }}
        slotProps={{ textField: { size: 'small', sx: { width: 150 } } }}
      />
      <TimePicker
        value={bulkEndTime}
        label="End time"
        format="hh:mm a"
        onChange={setBulkEndTime}
        viewRenderers={{ hours: renderTimeViewClock, minutes: renderTimeViewClock }}
        slotProps={{ textField: { size: 'small', sx: { width: 150 } } }}
      />
      <Divider orientation="vertical" flexItem sx={{ height: 28, my: 'auto' }} />
      <TextField
        value={bulkTotalMarks}
        label="Total marks"
        type="number"
        size="small"
        sx={{ width: 120 }}
        inputProps={{ min: 0 }}
        onKeyDown={(e) => ['e', 'E', '+', '-', '.'].includes(e.key) && e.preventDefault()}
        onChange={(e) => setBulkTotalMarks(e.target.value)}
      />
      <TextField
        value={bulkPassingMarks}
        label="Passing marks"
        type="number"
        size="small"
        sx={{ width: 130 }}
        inputProps={{ min: 0 }}
        onKeyDown={(e) => ['e', 'E', '+', '-', '.'].includes(e.key) && e.preventDefault()}
        onChange={(e) => setBulkPassingMarks(e.target.value)}
      />
      <Box sx={{ ml: 'auto', flexShrink: 0 }}>
        <Tooltip title="Apply filled values to all subjects" arrow>
          <span>
            <Button
              size="small"
              variant="contained"
              color="inherit"
              type="button"
              disabled={!hasAnyValue}
              onClick={handleApply}
              startIcon={<Iconify icon={GlobalIcons.assigned} />}
            >
              Apply
            </Button>
          </span>
        </Tooltip>
      </Box>
    </Stack>
  );
});

ApplyToAllBar.displayName = 'ApplyToAllBar';
