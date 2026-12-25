import type { Dayjs } from 'dayjs';

import dayjs from 'dayjs';
import React from 'react';
import { Iconify } from 'src/components/iconify';
import CustomTooltip from 'src/components/custom-tooltip';
import { Stack, Typography, IconButton } from '@mui/material';
import { TimePicker, renderTimeViewClock } from '@mui/x-date-pickers';
import {
  toAttendanceTableTimeValue,
  canEditManualAttendanceRow,
} from 'src/screens/hr/attendance/manual-attendance/status-mapper';

import { type AttendanceStatusRow } from './attendance-status-controls';

export type EditingCell = {
  rowId: string;
  field: 'timeIn' | 'timeOut';
  value: Dayjs | null;
  changed?: boolean;
} | null;

export function AttendanceTimeCell({
  value,
  row,
  field,
  editingCell,
  setEditingCell,
  canMutateCurrentDay,
  statusReadOnly,
  updateRow,
}: {
  value: string;
  row: AttendanceStatusRow;
  field: 'timeIn' | 'timeOut';
  editingCell: EditingCell;
  setEditingCell: React.Dispatch<React.SetStateAction<EditingCell>>;
  canMutateCurrentDay: boolean;
  statusReadOnly: boolean;
  updateRow: (id: string, patch: Partial<Record<'timeIn' | 'timeOut', string>>) => void;
}) {
  const canEdit =
    !statusReadOnly &&
    canMutateCurrentDay &&
    !row.manualCorrectionBlocked &&
    canEditManualAttendanceRow(row);
  if (row.captureMode === 'manual_status') {
    return <Typography variant="body2">-</Typography>;
  }

  const displayTime = row.requiresExplicitPunchEdit ? value : toAttendanceTableTimeValue(value);
  const isEditing = editingCell?.rowId === row.id && editingCell?.field === field;
  if (isEditing) {
    return (
      <Stack direction="row" spacing={0.5} alignItems="center">
        <TimePicker
          value={editingCell.value}
          disabled={!canMutateCurrentDay}
          onChange={(newVal) =>
            setEditingCell((prev) => prev && { ...prev, value: newVal, changed: true })
          }
          format={row.requiresExplicitPunchEdit ? 'HH:mm:ss' : 'HH:mm'}
          views={
            row.requiresExplicitPunchEdit ? ['hours', 'minutes', 'seconds'] : ['hours', 'minutes']
          }
          ampm={false}
          slotProps={{
            textField: {
              size: 'small',
              autoFocus: true,
              inputProps: {
                'data-testid': `manual-attendance-${row.id}-${field}-input`,
              },
              sx: {
                width: '120px',
                '& input': { fontSize: '0.8rem', p: '4px 6px' },
              },
            },
          }}
          viewRenderers={{
            hours: renderTimeViewClock,
            minutes: renderTimeViewClock,
            seconds: renderTimeViewClock,
          }}
        />
        <CustomTooltip title="Save" arrow placement="top">
          <IconButton
            size="small"
            color="primary"
            aria-label={`Save ${field === 'timeIn' ? 'In-Time' : 'Out-Time'} for ${
              row.employeeCode || row.fullName || row.id
            }`}
            data-testid={`manual-attendance-${row.id}-${field}-save`}
            disabled={!canMutateCurrentDay}
            onClick={() => {
              if (!canMutateCurrentDay) return;
              if (!row.requiresExplicitPunchEdit || editingCell.changed) {
                if (editingCell.value && !editingCell.value.isValid()) return;
                const formatted =
                  editingCell.value?.format(row.requiresExplicitPunchEdit ? 'HH:mm:ss' : 'HH:mm') ??
                  '';
                updateRow(row.id, { [field]: formatted });
              }
              setEditingCell(null);
            }}
            sx={{ p: 0.4 }}
          >
            <Iconify icon="eva:checkmark-fill" width={16} />
          </IconButton>
        </CustomTooltip>
        <CustomTooltip title="Cancel" arrow placement="top">
          <IconButton
            size="small"
            aria-label={`Cancel ${
              field === 'timeIn' ? 'In-Time' : 'Out-Time'
            } edit for ${row.employeeCode || row.fullName || row.id}`}
            data-testid={`manual-attendance-${row.id}-${field}-cancel`}
            onClick={() => setEditingCell(null)}
            sx={{ p: 0.4 }}
          >
            <Iconify icon="eva:close-fill" width={16} />
          </IconButton>
        </CustomTooltip>
      </Stack>
    );
  }
  return (
    <Stack
      direction="row"
      spacing={0.5}
      alignItems="center"
      sx={{
        '& .edit-btn': { opacity: 0, transition: 'opacity 0.15s' },
        '&:hover .edit-btn': { opacity: 1 },
      }}
    >
      <Typography variant="body2">{displayTime || '\u2014'}</Typography>
      {canEdit && (
        <CustomTooltip
          title={`Edit ${field === 'timeIn' ? 'In-Time' : 'Out-Time'}`}
          arrow
          placement="top"
        >
          <IconButton
            className="edit-btn"
            size="small"
            aria-label={`Edit ${field === 'timeIn' ? 'In-Time' : 'Out-Time'} for ${
              row.employeeCode || row.fullName || row.id
            }`}
            data-testid={`manual-attendance-${row.id}-${field}-edit`}
            onClick={() =>
              setEditingCell({
                rowId: row.id,
                field,
                value: displayTime ? dayjs(`1970-01-01T${displayTime}`) : null,
              })
            }
            sx={{ p: 0.3 }}
          >
            <Iconify icon="eva:edit-2-outline" width={14} />
          </IconButton>
        </CustomTooltip>
      )}
    </Stack>
  );
}
