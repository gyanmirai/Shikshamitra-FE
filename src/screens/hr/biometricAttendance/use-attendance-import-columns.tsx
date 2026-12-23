import type { IData, IColumn } from 'src/components/customizabaleTable/types';

import dayjs from 'dayjs';
import { varAlpha } from 'src/theme/styles';
import { Label } from 'src/components/label';
import { useMemo, useCallback } from 'react';
import { Iconify } from 'src/components/iconify';
import CustomTooltip from 'src/components/custom-tooltip';
import { TimePicker, renderTimeViewClock } from '@mui/x-date-pickers';
import { Box, Stack, TextField, IconButton, Typography } from '@mui/material';

import {
  importPunchClock,
  IMPORT_ROW_STATUS,
  type ImportRowStatusType,
  EditableAttendanceImportRow,
} from './attendance-import-row-save-utils';

import type { useAttendanceImportRowDraft } from './use-attendance-import-row-draft';

const segmentBtnBase = {
  border: 0,
  padding: 0,
  font: 'inherit',
  '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 2 },
  flex: 1,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  borderRadius: '4px',
  transition: 'all 0.2s',
};

const PREVIEW_COLUMNS: IColumn[] = [
  {
    id: 'employeeName',
    label: 'Staff Name',
    minWidth: '12vw',
    align: 'left',
    sticky: true,
    render(value, row) {
      return (
        <Box display="flex" alignItems="center" gap={1}>
          {value} ({row.employeeCode})
        </Box>
      );
    },
  },
  {
    id: 'attendanceDate',
    filterType: 'date',
    label: 'Date',
    minWidth: '8vw',
    align: 'left',
  },
  { id: 'timeIn', label: 'In Time', minWidth: '7vw', align: 'left', render: (v) => v || '—' },
  { id: 'timeOut', label: 'Out Time', minWidth: '7vw', align: 'left', render: (v) => v || '—' },
  {
    id: 'errors',
    label: 'Errors',
    minWidth: '10vw',
    align: 'left',
    render: (value: string[]) =>
      value?.length > 0 ? (
        <CustomTooltip title={value.join(' • ')}>
          <Stack direction="row" spacing={0.5} alignItems="center">
            <Iconify icon="material-symbols:error-outline" color="error.main" width={16} />
            <Typography variant="caption" color="error.main">
              {value.length} error{value.length > 1 ? 's' : ''}
            </Typography>
          </Stack>
        </CustomTooltip>
      ) : (
        <Typography variant="caption" color="success.main">
          —
        </Typography>
      ),
  },
  {
    id: 'warnings',
    label: 'Warnings',
    minWidth: '10vw',
    align: 'left',
    render: (value: string[]) =>
      value?.length > 0 ? (
        <CustomTooltip title={value.join(' • ')}>
          <Stack direction="row" spacing={0.5} alignItems="center">
            <Iconify icon="material-symbols:warning-outline" color="warning.main" width={16} />
            <Typography variant="caption" color="warning.main">
              {value.length} warning{value.length > 1 ? 's' : ''}
            </Typography>
          </Stack>
        </CustomTooltip>
      ) : (
        <Typography variant="caption" color="text.disabled">
          —
        </Typography>
      ),
  },
  {
    id: 'status',
    label: 'Status',
    minWidth: '6vw',
    sticky: true,
    stickyPosition: 'right' as const,
    align: 'left',
    render: (value: string) => {
      const colorMap: Record<string, 'primary' | 'error' | 'warning' | 'info' | 'default'> = {
        Present: 'primary',
        Absent: 'error',
        Pending: 'warning',
        HalfDay: 'info',
      };
      return <Label color={colorMap[value] || 'default'}>{value || '—'}</Label>;
    },
  },
];

const statusButtons = [
  { name: 'Present', title: 'Present', color: 'success', icon: 'eva:checkmark-fill' },
  { name: 'HalfDay', title: 'Half Day', color: 'info', icon: 'mdi:fraction-one-half' },
  { name: 'Pending', title: 'Pending', color: 'warning', icon: 'eva:minus-fill' },
  { name: 'Absent', title: 'Absent', color: 'error', icon: 'eva:close-fill' },
] as const;
export function useAttendanceImportColumns(
  draft: ReturnType<typeof useAttendanceImportRowDraft>,
  isReadOnly: boolean
) {
  const { editingCell, setEditingCell, updateRow, commitTimeEdit } = draft;
  const attendanceColumn = useMemo(
    () => ({
      id: 'attendanceStatus',
      label: 'Attendance',
      filterType: 'enum' as const,
      enumOptions: [
        { value: 'Present', label: 'Present' },
        { value: 'Absent', label: 'Absent' },
        { value: 'HalfDay', label: 'Half day' },
        { value: 'Pending', label: 'Pending' },
      ],
      sticky: true,
      minWidth: '180px',
      align: 'left' as const,
      isSort: false,
      isFilter: false,
      render: (value: ImportRowStatusType, data: IData) => {
        const row = data as EditableAttendanceImportRow;
        const isRowEditable =
          !isReadOnly && !draft.isSaving && !!row.employeeId && row.canEditAttendance !== false;
        return (
          <Box
            sx={{
              display: 'flex',
              width: '172px',
              height: '30px',
              bgcolor: (t) => t.vars.palette.background.neutral,
              borderRadius: '6px',
              p: 0.25,
              gap: 0.25,
            }}
          >
            {statusButtons.map(({ name, title, color, icon }) => {
              const status = IMPORT_ROW_STATUS[name];
              const selected = value === status;
              return (
                <CustomTooltip key={name} title={title} arrow placement="top">
                  <Box
                    component="button"
                    type="button"
                    disabled={!isRowEditable}
                    aria-label={`Mark ${name} for ${row.employeeName || row.employeeCode || row.id}`}
                    aria-pressed={selected}
                    onClick={() => {
                      if (isRowEditable) updateRow(row.id, { attendanceStatus: status });
                    }}
                    sx={{
                      ...segmentBtnBase,
                      cursor: isRowEditable ? 'pointer' : 'not-allowed',
                      opacity: isRowEditable ? 1 : 0.45,
                      bgcolor: selected ? (theme) => theme.vars.palette[color].main : 'transparent',
                      color: (theme) =>
                        selected
                          ? theme.vars.palette[color].contrastText
                          : theme.vars.palette.text.secondary,
                      '&:hover': {
                        bgcolor: (theme) =>
                          selected
                            ? theme.vars.palette[color].dark
                            : varAlpha(theme.vars.palette[color].mainChannel, 0.08),
                      },
                    }}
                  >
                    <Iconify icon={icon} width={16} />
                  </Box>
                </CustomTooltip>
              );
            })}{' '}
          </Box>
        );
      },
    }),
    [draft.isSaving, isReadOnly, updateRow]
  );

  const makeTimeColumn = useCallback(
    (field: 'timeIn' | 'timeOut', label: string) => ({
      id: field,
      label,
      minWidth: '140px',
      align: 'left' as const,
      isSort: false,
      isFilter: false,
      render: (value: string, data: IData) => {
        const row = data as EditableAttendanceImportRow;
        const isEditing =
          !row.isStatusOnly && editingCell?.rowId === row.id && editingCell?.field === field;
        const isRowEditable =
          !row.isStatusOnly &&
          !isReadOnly &&
          !draft.isSaving &&
          !!row.employeeId &&
          row.canEditAttendance !== false;

        if (isEditing) {
          return (
            <Stack direction="row" spacing={0.5} alignItems="center">
              <TimePicker
                disabled={draft.isSaving}
                value={editingCell.value}
                onChange={(newVal) =>
                  setEditingCell((prev) => prev && { ...prev, value: newVal, changed: true })
                }
                format={row.requiresExplicitPunchEdit ? 'HH:mm:ss' : 'HH:mm'}
                views={
                  row.requiresExplicitPunchEdit
                    ? ['hours', 'minutes', 'seconds']
                    : ['hours', 'minutes']
                }
                ampm={false}
                slotProps={{
                  textField: {
                    size: 'small',
                    autoFocus: true,
                    sx: { width: '120px', '& input': { fontSize: '0.8rem', p: '4px 6px' } },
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
                  disabled={draft.isSaving}
                  aria-label={`Save ${label}`}
                  color="primary"
                  onClick={() => {
                    commitTimeEdit(editingCell);
                  }}
                  sx={{ p: 0.4 }}
                >
                  <Iconify icon="eva:checkmark-fill" width={16} />
                </IconButton>
              </CustomTooltip>
              <CustomTooltip title="Cancel" arrow placement="top">
                <IconButton
                  size="small"
                  disabled={draft.isSaving}
                  aria-label={`Cancel ${label} edit`}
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
              '&:focus-within .edit-btn': { opacity: 1 },
            }}
          >
            <Typography variant="body2">{importPunchClock(value || '') || '-'}</Typography>
            {isRowEditable && (
              <CustomTooltip title={`Edit ${label}`} arrow placement="top">
                <IconButton
                  className="edit-btn"
                  disabled={Boolean(editingCell)}
                  size="small"
                  aria-label={`Edit ${label}`}
                  onClick={() =>
                    setEditingCell({
                      rowId: row.id,
                      field,
                      value: value ? dayjs(`1970-01-01T${importPunchClock(value)}`) : null,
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
      },
    }),
    [commitTimeEdit, draft.isSaving, editingCell, isReadOnly, setEditingCell]
  );

  const editableTimeColumns = useMemo(
    () => [makeTimeColumn('timeIn', 'In Time'), makeTimeColumn('timeOut', 'Out Time')],
    [makeTimeColumn]
  );

  const PREVIEW_COLUMNS_WITH_EDIT = useMemo(
    () =>
      PREVIEW_COLUMNS.map((col) => {
        if (col.id === 'timeIn') return editableTimeColumns[0];
        if (col.id === 'timeOut') return editableTimeColumns[1];
        return col;
      }),
    [editableTimeColumns]
  );

  const previewColumns = useMemo(
    () =>
      isReadOnly
        ? PREVIEW_COLUMNS_WITH_EDIT
        : [
            ...PREVIEW_COLUMNS_WITH_EDIT,
            {
              id: 'remarks',
              label: 'Remarks',
              minWidth: 180,
              excludeFromExport: true,
              isSort: false,
              isFilter: false,
              render: (
                value: string,
                row: { id: string; employeeCode?: string; canEditAttendance?: boolean }
              ) => (
                <TextField
                  size="small"
                  fullWidth
                  aria-label={`Remarks for ${row.employeeCode || row.id}`}
                  value={value ?? ''}
                  disabled={draft.isSaving || row.canEditAttendance === false}
                  onChange={(event) => updateRow(row.id, { remarks: event.target.value })}
                />
              ),
            },
            attendanceColumn,
          ],
    [attendanceColumn, draft.isSaving, isReadOnly, PREVIEW_COLUMNS_WITH_EDIT, updateRow]
  );

  return previewColumns;
}
