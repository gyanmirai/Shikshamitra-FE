import type { ReactNode } from 'react';
import type { Theme } from '@mui/material/styles';
import type { IData, IColumn } from 'src/components/customizabaleTable/types';

import { useMemo } from 'react';
import { varAlpha } from 'src/theme/styles';
import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import CustomTooltip from 'src/components/custom-tooltip';
import { Box, Stack, TextField, Typography } from '@mui/material';
import {
  needsHolidayWorkReason,
  canEditManualAttendanceRow,
  MANUAL_ATTENDANCE_UI_STATUS as STATUS,
} from 'src/screens/hr/attendance/manual-attendance/status-mapper';

import { AttendanceTimeCell } from './attendance-time-cell';
import { HrSubstitutionAction } from './substitution/HrSubstitutionAction';
import { AttendanceStatusHeader, AttendanceStatusButtons } from './attendance-status-controls';

import type { ManualAttendanceDay } from './use-manual-attendance-day';

type DayRow = ManualAttendanceDay['employeeData'][number];

function attendanceCell<T>(render: (value: T, row: DayRow) => ReactNode) {
  return (value: T, row: IData) => (isDayRow(row) ? render(value, row) : null);
}

function isDayRow(row: IData): row is DayRow {
  return (
    typeof row.id === 'string' &&
    typeof row.status === 'string' &&
    typeof row.employeeId === 'string'
  );
}

export function useManualAttendanceColumns({
  employeeData,
  date,
  isLocked,
  isHoliday,
  isFutureDate,
  isOutsideAcademicYear,
  canMutateCurrentDay,
  dayReady,
  isDirty,
  isUpdating,
  substitution: {
    allowed: allowSubstitution,
    opening: openingSubstitution,
    open: openSubstitution,
  },
  statusReadOnly,
  showTimeColumns,
  timeIssuesByStaff,
  editingCell,
  setEditingCell,
  updateRow,
  isBulkStatusDisabled,
  setAllStatus,
  setRowStatus,
}: ManualAttendanceDay) {
  const columns: IColumn[] = useMemo(
    () => [
      {
        id: 'fullName',
        label: 'Name',
        minWidth: '12vw',
        align: 'left',
        sticky: true,
        render: attendanceCell((value: string, row) => (
            <Box display="flex" alignItems="center" gap={1}>
              {value} ({row.employeeCode})
            </Box>
          )),
      },
      {
        id: 'attendanceDate',
        label: 'Date',
        align: 'left',
        filterType: 'date',
        minWidth: '8vw',
        render: () => date?.format('DD-MM-YYYY'),
      },
      ...(showTimeColumns
        ? (['timeIn', 'timeOut'] as const).map((field) => ({
            id: field,
            label: field === 'timeIn' ? 'In-Time' : 'Out-Time',
            align: 'left' as const,
            minWidth: '140px',
            isSort: false,
            isFilter: false,
            render: attendanceCell((value: string, row) => (
              <AttendanceTimeCell
                value={value}
                row={row}
                field={field}
                editingCell={editingCell}
                setEditingCell={setEditingCell}
                canMutateCurrentDay={canMutateCurrentDay}
                statusReadOnly={statusReadOnly}
                updateRow={updateRow}
              />
            )),
          }))
        : []),

      {
        id: 'remarks',
        label: 'Remarks',
        align: 'left',
        minWidth: '15vw',
        cellSx: {
          '& > *': {
            justifyContent: 'flex-start',
            textAlign: 'left',
          },
        },
        render: attendanceCell((val: string, row) =>
          row.isHoliday && row.status !== STATUS.OnLeave ? (
            row.status === STATUS.Pending ? (
              <Typography variant="body2" color="text.secondary">
                {row.holidayReason || 'Holiday'}. Mark only if they worked.
              </Typography>
            ) : (
              <TextField
                size="small"
                fullWidth
                required
                label="Holiday work reason"
                disabled={statusReadOnly || !canEditManualAttendanceRow(row)}
                value={row.holidayWorkReason}
                error={needsHolidayWorkReason(row)}
                onChange={(event) => updateRow(row.id, { holidayWorkReason: event.target.value })}
                slotProps={{ htmlInput: { maxLength: 256 } }}
              />
            )
          ) : row.status === STATUS.Absent || row.hasSavedAttendance ? (
            <TextField
              size="small"
              fullWidth
              disabled={statusReadOnly || !canEditManualAttendanceRow(row)}
              value={val || ''}
              onChange={(e) => updateRow(row.id, { remarks: e.target.value })}
              label="Add remarks"
              multiline
              rows={2}
              sx={{ width: '100%' }}
            />
          ) : (
            <Box
              sx={{
                width: '100%',
                height: '56px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'flex-start',
                color: 'text.disabled',
                fontStyle: 'italic',
                fontSize: '0.875rem',
              }}
            >
              {row.status === STATUS.Present
                ? 'No remarks needed'
                : row.status === STATUS.OnLeave
                  ? row.approvedLeaveLabel || 'On Leave'
                  : 'Mark attendance first'}
            </Box>
          )
        ),
      },
      {
        id: 'errors',
        label: 'Errors',
        align: 'left',
        minWidth: '3vw',
        render: attendanceCell((value: string[] | undefined, row) => {
          const timeIssue = timeIssuesByStaff.get(row.id);
          const savedErrors = value?.length ? (
            <CustomTooltip title={value.join(', ')}>
              <Iconify icon="material-symbols:error-outline" color="error.main" />
            </CustomTooltip>
          ) : null;
          if (!timeIssue) return savedErrors ?? '-';

          let message = 'Enter both attendance times.';
          if (timeIssue.missingAttendanceStatus)
            message = 'Choose an attendance status before saving punches.';
          else if (timeIssue.missingShiftTime) message = 'No work shift for this date.';
          else if (timeIssue.invalidShiftTime) message = 'Check the assigned shift hours.';

          return (
            <Stack spacing={0.5}>
              <Typography variant="caption" color="error.main">
                {message}
              </Typography>
              {savedErrors}
            </Stack>
          );
        }),
      },
      {
        id: 'warnings',
        label: 'Warnings',
        align: 'left',
        minWidth: '3vw',
        render(value: string[]) {
          return value?.length > 0 ? (
            <CustomTooltip title={value.join(', ')}>
              <Iconify icon="material-symbols:warning-outline" color="warning.main" />
            </CustomTooltip>
          ) : (
            '-'
          );
        },
      },
      ...(statusReadOnly
        ? [
            {
              id: 'status' as const,
              label: 'Status',
              sticky: true,
              minWidth: '110px',
              align: 'left' as const,
              isSort: false,
              isFilter: false,
              render: attendanceCell((value: string, row) => {
                if (row.isHoliday && value !== STATUS.OnLeave) {
                  const worked = Boolean(row.savedHolidayWorkReason);
                  return (
                    <CustomTooltip
                      title={row.savedHolidayWorkReason || row.holidayReason || 'Holiday'}
                      arrow
                    >
                      <span>
                        <Label color={worked ? 'info' : 'default'}>
                          {worked ? 'Worked on holiday' : 'Holiday'}
                        </Label>
                      </span>
                    </CustomTooltip>
                  );
                }
                const colorMap: Record<
                  string,
                  'primary' | 'error' | 'warning' | 'info' | 'default'
                > = {
                  Present: 'primary',
                  Absent: 'error',
                  Pending: 'warning',
                  HalfDay: 'info',
                };
                return <Label color={colorMap[value] ?? 'default'}>{value || '—'}</Label>;
              }),
            },
          ]
        : [
            {
              id: 'status',
              sticky: true,
              stickyPosition: 'right' as const,
              label: (
                <AttendanceStatusHeader
                  rows={employeeData}
                  onMark={setAllStatus}
                  isDisabled={isBulkStatusDisabled}
                />
              ),
              align: 'left' as const,
              minWidth: '230px',
              headerAlign: 'left' as const,
              isSort: false,
              isFilter: false,
              render: attendanceCell((value: string, row) => (
                <AttendanceStatusButtons row={row} value={value} onMark={setRowStatus} />
              )),
            },
          ]),
      ...(allowSubstitution
        ? [
            {
              id: 'substitution',
              label: 'Substitution',
              sticky: true,
              minWidth: 190,
              isSort: false,
              isFilter: false,
              excludeFromExport: true,
              render: attendanceCell((_: unknown, row) => (
                <HrSubstitutionAction
                  employee={row}
                  dirty={isDirty}
                  disabled={
                    !dayReady ||
                    isUpdating ||
                    openingSubstitution ||
                    isHoliday ||
                    isFutureDate ||
                    isOutsideAcademicYear ||
                    (isLocked && isDirty)
                  }
                  onArrange={openSubstitution}
                />
              )),
            },
          ]
        : []),
    ],
    [
      employeeData,
      setEditingCell,
      setAllStatus,
      setRowStatus,
      date,
      isLocked,
      isHoliday,
      isFutureDate,
      isOutsideAcademicYear,
      statusReadOnly,
      showTimeColumns,
      timeIssuesByStaff,
      editingCell,
      updateRow,
      isBulkStatusDisabled,
      canMutateCurrentDay,
      dayReady,
      isDirty,
      isUpdating,
      allowSubstitution,
      openingSubstitution,
      openSubstitution,
    ]
  );
  return columns;
}
export const rowProps = (row: DayRow) => ({
  sx: {
    background: (theme: Theme) =>
      row.isHoliday
        ? theme.vars.palette.action.hover
        : row.status === STATUS.Present
          ? varAlpha(theme.vars.palette.success.mainChannel, 0.1)
          : row.status === STATUS.HalfDay
            ? varAlpha(theme.vars.palette.info.mainChannel, 0.1)
            : row.status === STATUS.OnLeave
              ? varAlpha(theme.vars.palette.info.mainChannel, 0.14)
              : row.status === STATUS.Absent
                ? varAlpha(theme.vars.palette.error.mainChannel, 0.1)
                : varAlpha(theme.vars.palette.warning.mainChannel, 0.06),
    transition: 'background-color 0.2s',
    height: '40px',
    '& td': { py: 0.5 },
  },
});
