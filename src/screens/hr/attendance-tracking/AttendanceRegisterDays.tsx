import type { IColumn } from 'src/components/customizabaleTable/types';

import dayjs from 'dayjs';
import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import CustomTooltip from 'src/components/custom-tooltip';
import { Box, Stack, Button, Checkbox } from '@mui/material';
import { durationHours } from 'src/screens/hr/utils/table-values';
import CustomizableTable from 'src/screens/hr/components/hr-table';
import { isRegisterMissingPunch } from 'src/screens/hr/attendance-tracking/status-mapper';

import {
  labelize,
  statusMeta,
  toTimeValue,
  getDayLockLabel,
  normalizeStatus,
  getDayIdentifier,
  formatRegisterDuration,
  type AttendanceRegisterRow,
  type GroupedAttendanceRegisterRow,
} from './attendance-register-model';

const REGISTER_DAY_TABLE_MIN_WIDTH = 1120;
// The mobile footer wraps onto a separate line. Keep the first editable day above it.
const REGISTER_DAY_TABLE_HEIGHT = { xs: 420, sm: 340, md: 380, lg: 420, xl: 460 };

const timingMessages: Partial<Record<string, string>> = {
  approvedFullDayLeave: 'Approved full-day leave',
  noScheduledWork: 'No scheduled work',
  legacyHalfDayUnresolved: 'Approved half-day has no recorded hours',
  shiftLeaveConflict: 'Current shift differs from approved leave hours',
  shiftUnavailable: 'No usable shift for this date',
  calendarUnavailable: 'Work calendar unavailable',
  attendancePolicyUnavailable: 'Attendance policy unavailable',
  attendanceTimeZoneConflict: 'Saved punch and leave time zones differ',
  attendanceTimeZoneUnavailable: 'Required time zone unavailable',
  punchInvalid: 'Invalid punch evidence',
  scheduledClockUnavailable: 'Scheduled hours are ambiguous in the saved time zone',
  statusOnlyTimingUnavailable: 'Status-only attendance',
  canonicalPunchEvidenceUnavailable: 'School-local punch evidence unavailable',
  punchMissing: 'No punches recorded',
  punchIncomplete: 'One punch is missing',
};

type Props = {
  group: GroupedAttendanceRegisterRow;
  canEditRows: boolean;
  selectedIdSet: ReadonlySet<string>;
  toggleDaySelection: (id: string, checked: boolean) => void;
  openEdit: (row: AttendanceRegisterRow) => void;
};

export function AttendanceRegisterDays({
  group,
  canEditRows,
  selectedIdSet,
  toggleDaySelection,
  openEdit,
}: Props) {
  const dayColumns: IColumn[] = [
    {
      id: 'select',
      label: '',
      width: 44,
      minWidth: 44,
      align: 'left',
      isSort: false,
      isFilter: false,
      render: (_value, row) => (
        <Checkbox
          size="small"
          disabled={!canEditRows || !row.canEdit}
          checked={selectedIdSet.has(getDayIdentifier(row as AttendanceRegisterRow))}
          onChange={(event) => {
            toggleDaySelection(
              getDayIdentifier(row as AttendanceRegisterRow),
              event.target.checked
            );
          }}
        />
      ),
    },
    {
      id: 'attendanceDate',
      label: 'Date',
      width: 120,
      minWidth: 120,
      align: 'left',
      sticky: true,
      stickyOnMobile: false,
      filterType: 'date',
      isSort: true,
      isFilter: true,
      render: (value) => dayjs(value).format('DD MMM YYYY'),
    },
    {
      id: 'status',
      label: 'Status',
      filterType: 'enum',
      enumOptions: ['NotMarked', 'Present', 'HalfDay', 'Absent'].map((value) => ({
        value,
        label: statusMeta(value).label,
      })),
      filterValue: (value) =>
        normalizeStatus(typeof value === 'number' ? value : String(value ?? '')),
      sortValue: (value) =>
        statusMeta(typeof value === 'number' ? value : String(value ?? '')).label,
      width: 130,
      minWidth: 130,
      sticky: true,
      stickyPosition: 'right' as const,
      stickyOnMobile: false,
      align: 'left',
      isSort: true,
      isFilter: true,
      render: (value, row) => {
        const meta = statusMeta(value);
        const missingPunch = isRegisterMissingPunch(row as AttendanceRegisterRow);
        return (
          <Stack direction="column" spacing={0.75} alignItems="center">
            <Label color={meta.color}>{meta.label}</Label>
            {row.isHoliday && (
              <Label color={row.workedOnHoliday ? 'info' : 'default'}>
                {row.workedOnHoliday ? 'Worked on holiday' : 'Holiday'}
              </Label>
            )}
            {missingPunch && <Label color="warning">Missing punch</Label>}
          </Stack>
        );
      },
    },
    {
      id: 'inTime',
      label: 'In',
      width: 85,
      minWidth: 85,
      align: 'left',
      filterType: 'string',
      isSort: true,
      isFilter: true,
      render: (value, row) => (row as AttendanceRegisterRow).timing?.schoolLocalTimeIn ?? (toTimeValue(value) || '-'),
    },
    {
      id: 'outTime',
      label: 'Out',
      width: 90,
      minWidth: 90,
      align: 'left',
      filterType: 'string',
      isSort: true,
      isFilter: true,
      render: (value, row) => (row as AttendanceRegisterRow).timing?.schoolLocalTimeOut ?? (toTimeValue(value) || '-'),
    },
    {
      id: 'hoursWorked',
      label: 'Hours',
      width: 100,
      minWidth: 100,
      align: 'left',
      filterType: 'number',
      filterValue: (value) => durationHours(value),
      sortValue: (value) => durationHours(value),
      isSort: true,
      isFilter: true,
      render: (value, item) => {
        const { timing } = item as AttendanceRegisterRow;
        if (timing?.elapsedPunchSeconds == null) return value || '-';
        return (
          <CustomTooltip title={timing.coveredScheduledSeconds == null
            ? 'Elapsed between punches'
            : `Scheduled time covered ${formatRegisterDuration(timing.coveredScheduledSeconds)}`}>
            <span>{formatRegisterDuration(timing.elapsedPunchSeconds)}</span>
          </CustomTooltip>
        );
      },
    },
    ...(group.days.some((day) => day.timing) ? ([
      {
        id: 'expectedWork',
        label: 'Expected work',
        align: 'left',
        minWidth: 150,
        render: (_value, item) => {
          const { timing } = item as AttendanceRegisterRow;
          if (!timing) return '-';
          const scheduled = timing.scheduledStart && timing.scheduledEnd
            ? `Scheduled ${timing.scheduledStart} to ${timing.scheduledEnd}`
            : '';
          const expected = timing.expectedStart && timing.expectedEnd
            ? `${timing.expectedStart} to ${timing.expectedEnd}`
            : '-';
          return (
            <Stack spacing={0.25}>
              <CustomTooltip title={scheduled}><span>{expected}</span></CustomTooltip>
              {timing.approvedLeaveStart && timing.approvedLeaveEnd && (
                <Box component="span" sx={{ typography: 'caption', color: 'text.secondary' }}>
                  Leave {timing.approvedLeaveStart} to {timing.approvedLeaveEnd}
                </Box>
              )}
            </Stack>
          );
        },
      },
      {
        id: 'missedTime',
        label: 'Missed time',
        align: 'left',
        minWidth: 146,
        sortValue: (_value, item) => (item as AttendanceRegisterRow).timing?.countedMissedSeconds ?? null,
        isSort: true,
        render: (_value, item) => {
          const {timing} = (item as AttendanceRegisterRow);
          if (!timing) return '-';
          const details = [
            timingMessages[timing.reason],
            timing.countedLateSeconds == null ? null : `Late ${formatRegisterDuration(timing.countedLateSeconds)}`,
            timing.countedEarlySeconds == null || timing.earlyExitState === 'disabled'
              ? null
              : `Early exit ${formatRegisterDuration(timing.countedEarlySeconds)}`,
            timing.earlyExitState === 'disabled' ? 'Early exit counting is disabled' : null,
          ].filter(Boolean).join(' · ');
          return (
            <Stack spacing={0.5} alignItems="flex-start">
              <CustomTooltip title={details}>
                <Box component="span">{formatRegisterDuration(timing.countedMissedSeconds)}</Box>
              </CustomTooltip>
              {timing.attendanceCoverageReviewRequired && <Label color="warning">Review coverage</Label>}
            </Stack>
          );
        },
      },
    ] satisfies IColumn[]) : []),
    {
      id: 'source',
      label: 'Source',
      width: 130,
      minWidth: 130,
      align: 'left',
      filterType: 'string',
      isSort: true,
      isFilter: true,
      render: (value, row) => {
        const dayRow = row as AttendanceRegisterRow;
        return (
          <CustomTooltip title={`Mode: ${labelize(dayRow.captureMode)}`} arrow>
            <span>
              <Label color={dayRow.source === 'integration' ? 'info' : 'default'}>
                {labelize(value as string)}
              </Label>
            </span>
          </CustomTooltip>
        );
      },
    },
    {
      id: 'remarks',
      label: 'Remarks',
      width: 150,
      minWidth: 150,
      align: 'left',
      filterType: 'string',
      isSort: true,
      isFilter: true,
      render: (value) => value || '-',
    },
    {
      id: 'lockInfo',
      label: 'Lock',
      width: 110,
      minWidth: 110,
      align: 'left',
      isSort: true,
      isFilter: true,
      filterType: 'enum',
      enumOptions: ['Holiday', 'Not marked', 'Editable', 'Locked'].map((value) => ({
        label: value,
        value,
      })),
      filterValue: (_value, row) => getDayLockLabel(row as AttendanceRegisterRow),
      sortValue: (_value, row) => getDayLockLabel(row as AttendanceRegisterRow),
      exportValue: (_value, row) => getDayLockLabel(row as AttendanceRegisterRow),
      render: (_value, row) => {
        const dayRow = row as AttendanceRegisterRow;
        const state = getDayLockLabel(dayRow);
        return state === 'Holiday' ? (
          <CustomTooltip title={dayRow.holidayReason || dayRow.lockReason || 'Holiday'} arrow>
            <span>
              <Label color="default">Holiday</Label>
            </span>
          </CustomTooltip>
        ) : state === 'Not marked' ? (
          <CustomTooltip
            title={
              dayRow.canEdit
                ? 'Attendance has not been marked. Use Adjust to fill it.'
                : 'Attendance has not been marked for this day.'
            }
            arrow
          >
            <span>
              <Label color="default">Not marked</Label>
            </span>
          </CustomTooltip>
        ) : state === 'Editable' ? (
          <Label color="success">Editable</Label>
        ) : (
          <CustomTooltip title={dayRow.lockReason || 'Locked'} arrow>
            <span>
              <Label color="error">Locked</Label>
            </span>
          </CustomTooltip>
        );
      },
    },
    {
      excludeFromExport: true,
      id: 'actions',
      sticky: true,
      stickyPosition: 'right',
      label: 'Actions',
      width: 120,
      minWidth: 120,
      align: 'left',
      isSort: false,
      isFilter: false,
      render: (_value, row) => {
        const dayRow = row as AttendanceRegisterRow;
        return (
          <CustomTooltip
            title={
              dayRow.canEdit
                ? 'Adjust this day'
                : normalizeStatus(dayRow.status) === 'NotMarked' || !dayRow.isMarked
                  ? 'Attendance has not been marked for this day.'
                  : dayRow.lockReason || 'Locked'
            }
            arrow
          >
            <span>
              <Button
                size="small"
                variant="outlined"
                disabled={!canEditRows || !dayRow.canEdit}
                startIcon={<Iconify icon="solar:pen-bold" width={16} />}
                onClick={() => openEdit(dayRow)}
              >
                Adjust
              </Button>
            </span>
          </CustomTooltip>
        );
      },
    },
  ];

  return (
    <Box
      sx={{
        height: REGISTER_DAY_TABLE_HEIGHT,
        minHeight: REGISTER_DAY_TABLE_HEIGHT,
        ml: 0,
        position: 'sticky',
        // Allow for the expanded cell padding and the shared table detail margins.
        left: 12,
        width: 'calc(100cqi - 24px)',
        maxWidth: '100%',
        bgcolor: 'background.paper',
        overflow: 'hidden',
      }}
    >
      <CustomizableTable
        showColumns
        showExport
        showFullScreen
        exportScope="all"
        tableId={`hr-attendance-register-days-${group.employeeId || group.employeeCode}`}
        tableTitle={`Attendance days for ${group.employeeName || group.employeeCode}`}
        columns={dayColumns}
        data={group.days || []}
        rowProps={(row) => ({
          sx: row.isHoliday
            ? {
                bgcolor: 'action.hover',
                color: 'text.secondary',
                '& td': { bgcolor: 'action.hover' },
              }
            : undefined,
        })}
        isLoading={false}
        isSearch={false}
        isFilter={false}
        tableContainerProps={{
          sx: {
            height: REGISTER_DAY_TABLE_HEIGHT,
            maxHeight: REGISTER_DAY_TABLE_HEIGHT,
            overflowY: 'visible',
            overflowX: 'auto',
            '& .simplebar-content-wrapper': {
              overflowX: 'auto !important',
              overflowY: 'visible !important',
            },
            '& .simplebar-content': {
              minWidth: '100%',
            },
            '& .MuiTable-root': {
              minWidth: REGISTER_DAY_TABLE_MIN_WIDTH,
              width: '100%',
              tableLayout: 'auto',
              borderSpacing: 0,
            },
            '& .MuiTableCell-root': {
              whiteSpace: 'nowrap',
              textAlign: 'left',
            },
          },
        }}
        wrapperProps={{
          sx: {
            pt: 0,
            height: '100%',
          },
        }}
        noDataText="No daily attendance found for this staff member."
      />
    </Box>
  );
}
