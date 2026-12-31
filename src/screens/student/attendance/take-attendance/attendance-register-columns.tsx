import type { IColumn } from 'src/components/customizabaleTable/types';
import type {
  AttendanceStudent,
  AttendancePolicySummary,
} from 'src/redux/student/take-attendance/attendance-types';

import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import CustomTooltip from 'src/components/custom-tooltip';
import { AttendanceStatus } from 'src/enums/student-attendace-status';
import { Box, Stack, TextField, ButtonBase, Typography } from '@mui/material';

import StudentPhotoAvatar from '../../components/student-photo-avatar';
import {
  changeAttendanceMark,
  canEditAttendanceRow,
  attendanceStudentName,
  getAttendanceMarkRestriction,
} from './attendance-draft';

import type { AttendanceCounts, AttendanceMarkChoice } from './attendance-draft';

const marks = [
  { value: 'full', label: 'Present', icon: 'mdi:check', color: 'success' },
  { value: 'half', label: 'Half-day', icon: 'mdi:fraction-one-half', color: 'info' },
  { value: 'pending', label: 'Pending', icon: 'mdi:minus', color: 'warning' },
  { value: 'absent', label: 'Absent', icon: 'mdi:close', color: 'error' },
] as const;

const segmentGridSx = {
  display: 'grid',
  gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
  width: 1,
  maxWidth: 230,
  p: 0.25,
  gap: 0.25,
  bgcolor: 'background.neutral',
  borderRadius: 0.75,
} as const;

const segmentButtonSx = {
  width: 1,
  height: { xs: 44, sm: 30 },
  borderRadius: 0.5,
  '&.Mui-focusVisible': {
    outline: '2px solid',
    outlineColor: 'text.primary',
    outlineOffset: 2,
  },
} as const;

function AttendanceColumnHeader({
  counts,
  canBulkMark,
  selectedBulkMark,
  allowHalfDay,
  submitted,
  onBulkMark,
}: {
  counts: AttendanceCounts;
  canBulkMark: boolean;
  selectedBulkMark?: AttendanceMarkChoice;
  allowHalfDay?: boolean;
  submitted: boolean;
  onBulkMark: (mark: AttendanceMarkChoice) => void;
}) {
  const totals = {
    full: counts.present,
    half: counts.halfDay,
    pending: counts.unmarked,
    absent: counts.absent,
  };
  return (
    <Stack
      role="group"
      aria-label="Attendance"
      direction="row"
      alignItems="center"
      sx={{ width: 1 }}
    >
      <Box
        role="group"
        aria-label="Class attendance counts"
        aria-live="polite"
        aria-atomic
        sx={{ flex: 1, minWidth: 0 }}
      >
        <Box
          role="group"
          aria-label="Bulk attendance actions"
          sx={{ ...segmentGridSx, mx: 'auto' }}
        >
          {marks.map((mark) => {
            const label = `Mark all eligible students as ${mark.label}`;
            const countLabel = `${mark.label}: ${totals[mark.value]}`;
            const restriction = getAttendanceMarkRestriction(mark.value, allowHalfDay, submitted);
            const selected = selectedBulkMark === mark.value && !restriction;
            return (
              <CustomTooltip
                key={mark.value}
                title={restriction || `${label} · ${countLabel}`}
                arrow
                placement="top"
                disableInteractive
              >
                <span>
                  <ButtonBase
                    type="button"
                    aria-label={label}
                    aria-pressed={selected}
                    disabled={!canBulkMark || Boolean(restriction)}
                    onClick={() => onBulkMark(mark.value)}
                    sx={{
                      ...segmentButtonSx,
                      gap: 0.375,
                      px: 0.5,
                      bgcolor: selected ? `${mark.color}.main` : 'transparent',
                      color: selected ? `${mark.color}.contrastText` : 'text.secondary',
                      '&:hover': { bgcolor: selected ? `${mark.color}.dark` : 'action.hover' },
                      '&.Mui-disabled': { cursor: 'default', '& svg': { opacity: 0.48 } },
                    }}
                  >
                    <Iconify icon={mark.icon} width={16} />
                    <Typography
                      component="span"
                      variant="caption"
                      fontWeight="fontWeightSemiBold"
                      aria-label={countLabel}
                      sx={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {totals[mark.value]}
                    </Typography>
                  </ButtonBase>
                </span>
              </CustomTooltip>
            );
          })}
        </Box>
      </Box>
    </Stack>
  );
}

export const attendanceStatusLabel = (row: AttendanceStudent) =>
  !row.isExpected && row.status === AttendanceStatus.Pending
    ? 'Not applicable'
    : row.status === AttendanceStatus.Pending
      ? 'Pending'
      : row.status === AttendanceStatus.Absent
        ? 'Absent'
        : row.halfDay
          ? 'Half-day'
          : 'Present';

type Options = {
  counts: AttendanceCounts;
  editable: boolean;
  canBulkMark: boolean;
  selectedBulkMark?: AttendanceMarkChoice;
  broad: boolean;
  registerNotExpectedReason?: string;
  submitted: boolean;
  policy?: AttendancePolicySummary;
  onChange: (studentId: string, change: (row: AttendanceStudent) => AttendanceStudent) => void;
  onBulkMark: (mark: AttendanceMarkChoice) => void;
};

export const buildAttendanceColumns = ({
  counts,
  editable,
  canBulkMark,
  selectedBulkMark,
  broad,
  registerNotExpectedReason,
  submitted,
  policy,
  onChange,
  onBulkMark,
}: Options): IColumn[] => [
  {
    id: 'name',
    label: 'Student',
    exportValue: (_value, item) => attendanceStudentName(item as AttendanceStudent),
    minWidth: 200,
    filterType: 'string',
    isFilter: false,
    render: (_value, item) => {
      const row = item as AttendanceStudent;
      return (
        <Stack direction="row" spacing={1} alignItems="center">
          <StudentPhotoAvatar
            studentId={row.studentId}
            alt={attendanceStudentName(row)}
            lazy
            sx={{
              width: 32,
              height: 32,
              flexShrink: 0,
              display: { xs: 'none', sm: 'flex' },
              bgcolor: 'background.neutral',
              color: 'text.secondary',
              fontSize: 12,
            }}
          >
            {[row.firstName, row.lastName]
              .filter(Boolean)
              .map((name) => name?.charAt(0))
              .join('')
              .slice(0, 2) || '—'}
          </StudentPhotoAvatar>
          <Typography
            variant="body2"
            fontWeight="fontWeightSemiBold"
            sx={{ overflowWrap: 'anywhere' }}
          >
            {attendanceStudentName(row)}
          </Typography>
        </Stack>
      );
    },
  },
  {
    id: 'grNumber',
    label: 'GR number',
    minWidth: 120,
    filterType: 'string',
    isFilter: false,
    render: (value, row) => value || row.grNo || '—',
  },
  { id: 'classDivision', label: 'Class / Division', minWidth: 150, isFilter: false, isSort: false },
  {
    id: 'rollNo',
    label: 'Roll number',
    width: 100,
    filterType: 'number',
    isFilter: false,
    isSort: !broad,
    render: (value) => value ?? '—',
  },
  {
    id: 'remarks',
    label: 'Details',
    minWidth: 220,
    isFilter: false,
    isSort: false,
    render: (_value, item) => {
      const row = item as AttendanceStudent;
      const readonly = !editable || !canEditAttendanceRow(row);
      const showReason =
        !row.isExpected &&
        (registerNotExpectedReason === undefined ||
          (row.notExpectedReason && row.notExpectedReason !== registerNotExpectedReason));
      return (
        <Stack spacing={0.5}>
          {showReason && (
            <Typography variant="caption" color="text.secondary">
              {row.notExpectedReason || 'Attendance is not applicable on this date.'}
            </Typography>
          )}
          {row.status === AttendanceStatus.Absent && row.isExpected ? (
            <TextField
              size="small"
              fullWidth
              multiline
              maxRows={3}
              value={row.remarks || ''}
              placeholder="Remarks (optional)"
              disabled={Boolean(readonly)}
              slotProps={{
                htmlInput: {
                  'aria-label': `Remarks: ${attendanceStudentName(row)}`,
                  maxLength: 500,
                },
              }}
              onClick={(event) => event.stopPropagation()}
              onChange={(event) =>
                onChange(row.studentId, (previous) => ({
                  ...previous,
                  remarks: event.target.value,
                }))
              }
            />
          ) : row.remarks ? (
            <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
              {row.remarks}
            </Typography>
          ) : null}
          {row.guardianAbsenceReason && (
            <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
              <strong>Parent reason:</strong> {row.guardianAbsenceReason}
            </Typography>
          )}
          <Stack direction="row" spacing={0.5} flexWrap="wrap">
            {row.approvedLeaveId && <Label color="info">Approved leave</Label>}
            {row.late && <Label color="warning">Late</Label>}
            {row.needsCreditCorrection && <Label color="warning">Leave correction needed</Label>}
            {row.requiresCorrectionApproval && <Label color="default">Approval required</Label>}
          </Stack>
          {row.scheduleLabel && (
            <Typography variant="caption" color="text.secondary">
              {row.scheduleLabel}
            </Typography>
          )}
        </Stack>
      );
    },
  },
  {
    id: 'statusLabel',
    label: broad ? (
      'Attendance'
    ) : (
      <AttendanceColumnHeader
        counts={counts}
        canBulkMark={canBulkMark}
        selectedBulkMark={selectedBulkMark}
        allowHalfDay={policy?.allowHalfDay}
        submitted={submitted}
        onBulkMark={onBulkMark}
      />
    ),
    visibilityLabel: 'Attendance',
    exportValue: (_value, item) => attendanceStatusLabel(item as AttendanceStudent),
    width: 264,
    minWidth: broad ? 216 : 264,
    align: 'center',
    cellSx: { px: { xs: 0.5, sm: 2 } },
    headerSx: { px: { xs: 0.5, sm: 2 } },
    sticky: true,
    stickyPosition: 'right',
    stickyOnMobile: false,
    isFilter: false,
    isSort: false,
    render: (_value, item) => {
      const row = item as AttendanceStudent;
      if (broad)
        return (
          <Stack spacing={0.5} alignItems="center">
            <Label
              color={
                !row.isExpected
                  ? 'default'
                  : row.status === AttendanceStatus.Pending
                    ? 'warning'
                    : row.status === AttendanceStatus.Absent
                      ? 'error'
                      : row.halfDay
                        ? 'info'
                        : 'success'
              }
            >
              {attendanceStatusLabel(row)}
            </Label>
            {!row.isExpected && row.status !== AttendanceStatus.Pending && (
              <Typography variant="caption" color="text.secondary">
                Not applicable
              </Typography>
            )}
          </Stack>
        );
      const rowBlocked = !editable || !canEditAttendanceRow(row);
      return (
        <Stack spacing={0.5} alignItems="center">
          <Box
            role="group"
            aria-label={`Attendance: ${attendanceStudentName(row)}`}
            sx={segmentGridSx}
          >
            {marks.map((mark) => {
              const selected =
                row.isExpected &&
                (mark.value === 'full'
                  ? row.status === AttendanceStatus.Present && !row.halfDay
                  : mark.value === 'half'
                    ? row.status === AttendanceStatus.Present && row.halfDay
                    : mark.value === 'absent'
                      ? row.status === AttendanceStatus.Absent
                      : row.status === AttendanceStatus.Pending);
              const restriction = getAttendanceMarkRestriction(
                mark.value,
                policy?.allowHalfDay,
                submitted
              );
              return (
                <CustomTooltip
                  key={mark.value}
                  title={restriction || mark.label}
                  arrow
                  placement="top"
                >
                  <span>
                    <ButtonBase
                      type="button"
                      aria-label={`${mark.label}: ${attendanceStudentName(row)}`}
                      aria-pressed={selected}
                      disabled={rowBlocked || Boolean(restriction)}
                      onClick={() =>
                        onChange(row.studentId, (previous) =>
                          changeAttendanceMark(previous, mark.value)
                        )
                      }
                      sx={{
                        ...segmentButtonSx,
                        bgcolor: selected ? `${mark.color}.main` : 'transparent',
                        color: selected ? `${mark.color}.contrastText` : 'text.secondary',
                        '&:hover': {
                          bgcolor: selected ? `${mark.color}.dark` : 'action.hover',
                        },
                        '&.Mui-disabled': {
                          opacity: 0.48,
                          color: selected ? `${mark.color}.contrastText` : 'text.disabled',
                        },
                      }}
                    >
                      <Iconify icon={mark.icon} width={20} />
                    </ButtonBase>
                  </span>
                </CustomTooltip>
              );
            })}
          </Box>
        </Stack>
      );
    },
  },
];
