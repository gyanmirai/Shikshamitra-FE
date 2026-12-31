import { varAlpha } from 'src/theme/styles';
import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { Box, Stack, Typography } from '@mui/material';
import CustomTooltip from 'src/components/custom-tooltip';
import {
  OWN_ATTENDANCE_READ_ONLY,
  APPROVED_LEAVE_EDIT_REASON,
  canEditManualAttendanceRow,
  MANUAL_ATTENDANCE_UI_STATUS as STATUS,
  getManualAttendanceStatusDisabledReason,
} from 'src/screens/hr/attendance/manual-attendance/status-mapper';

import type { ManualAttendanceSaveRow, ManualAttendanceUiStatus } from './status-mapper';

export type AttendanceStatusRow = ManualAttendanceSaveRow & {
  id: string;
  employeeCode?: string;
  fullName?: string;
  approvedLeaveLabel?: string | null;
  approvedExpectedWorkStart?: string | null;
  approvedExpectedWorkEnd?: string | null;
};

const options = [
  {
    status: STATUS.Present,
    label: 'Present',
    slug: 'present',
    tone: 'success',
    icon: 'eva:checkmark-fill',
    hint: 'Click ✓ to mark this page as Present',
  },
  {
    status: STATUS.HalfDay,
    label: 'Half Day',
    slug: 'half-day',
    tone: 'info',
    icon: 'mdi:fraction-one-half',
    hint: 'Click ½ to mark this page as Half Day',
  },
  {
    status: STATUS.Pending,
    label: 'Pending',
    slug: 'pending',
    tone: 'warning',
    icon: 'eva:minus-fill',
    hint: 'Pending rows need individual attendance marks',
  },
  {
    status: STATUS.Absent,
    label: 'Absent',
    slug: 'absent',
    tone: 'error',
    icon: 'eva:close-fill',
    hint: 'Click ✗ to mark this page as Absent',
  },
] as const;

type StatusOption = (typeof options)[number];

const grid = {
  display: 'grid',
  gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
  width: '230px',
  gap: 0.25,
  px: 0.25,
};
const controls = {
  ...grid,
  height: '32px',
  bgcolor: 'background.neutral',
  borderRadius: '6px',
  p: 0.25,
};

const segmentBtnBase = {
  flex: 1,
  minWidth: 0,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  borderRadius: '4px',
  transition: 'all 0.2s',
};

type StatusButtonProps = {
  option: StatusOption;
  active: boolean;
  disabled: boolean;
  onMark: () => void;
  row?: AttendanceStatusRow;
  reason?: string | null;
};

function StatusButton({ option, active, disabled, onMark, row, reason }: StatusButtonProps) {
  const { label, slug, icon, tone } = option;
  const name = row
    ? `Mark ${row.employeeCode || row.fullName || row.id} ${label}`
    : `Mark this page as ${label}`;
  const button = {
    ...segmentBtnBase,
    bgcolor: active ? `${tone}.main` : 'transparent',
    color: active ? `${tone}.contrastText` : 'text.secondary',
  };
  const symbol = <Iconify icon={icon} width={18} />;
  if (!row && option.status === STATUS.Pending) return <Box sx={button}>{symbol}</Box>;
  return (
    <CustomTooltip title={reason || (row ? label : name)} arrow placement="top">
      <Box
        component="button"
        type="button"
        aria-label={name}
        data-testid={`manual-attendance-${row ? row.id : 'mark-all'}-${slug}`}
        aria-disabled={disabled}
        onClick={(event) => {
          if (!row) event.stopPropagation();
          if (!disabled) onMark();
        }}
        sx={{
          ...button,
          cursor: disabled ? 'not-allowed' : 'pointer',
          opacity: disabled ? 0.5 : 1,
          border: 0,
          font: 'inherit',
          '&:hover': {
            bgcolor: (theme) =>
              row && active
                ? theme.vars.palette[tone].dark
                : varAlpha(theme.vars.palette[tone].mainChannel, row ? 0.08 : 0.12),
          },
        }}
      >
        {symbol}
      </Box>
    </CustomTooltip>
  );
}

function StatusBadge({ option, rows }: { option: StatusOption; rows: AttendanceStatusRow[] }) {
  const { tone, label, hint } = option;
  const count = rows.length;
  const summary =
    count > 0 ? (
      <Box sx={{ p: 1, maxWidth: 260 }}>
        <Typography variant="caption" fontWeight={600} display="block" mb={0.5}>
          {label} ({count})
        </Typography>
        {rows.slice(0, 8).map((e) => (
          <Typography key={e.id} variant="caption" display="block">
            • {e.fullName} ({e.employeeCode})
          </Typography>
        ))}
        {count > 8 && (
          <Typography variant="caption" display="block" sx={{ fontStyle: 'italic', mt: 0.5 }}>
            +{count - 8} more
          </Typography>
        )}
        <Typography
          variant="caption"
          display="block"
          mt={1}
          sx={{ fontStyle: 'italic', opacity: 0.8 }}
        >
          {hint}
        </Typography>
      </Box>
    ) : (
      hint
    );
  return (
    <CustomTooltip
      title={summary}
      arrow
      placement="top"
      slotProps={{
        tooltip: {
          sx: {
            bgcolor: 'background.paper',
            color: 'text.primary',
            boxShadow: (t) => t.shadows[8],
            border: (t) => `1px solid ${t.vars.palette.divider}`,
            '& .MuiTooltip-arrow': {
              color: 'background.paper',
              '&::before': {
                border: (t) => `1px solid ${t.vars.palette.divider}`,
              },
            },
          },
        },
      }}
    >
      <Box
        sx={{
          flex: 1,
          height: '20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: '10px',
          bgcolor: (t) => varAlpha(t.vars.palette[tone].mainChannel, 0.16),
          color: `${tone}.dark`,
          fontSize: '0.75rem',
          fontWeight: 600,
          cursor: 'default',
        }}
      >
        {count}
      </Box>
    </CustomTooltip>
  );
}

type HeaderProps = {
  rows: AttendanceStatusRow[];
  onMark: (status: ManualAttendanceUiStatus) => void;
  isDisabled: (status: ManualAttendanceUiStatus) => boolean;
};

export function AttendanceStatusHeader({ rows, onMark, isDisabled }: HeaderProps) {
  const groups = options.map((option) => ({
    option,
    matches: rows.filter((row) => row.status === option.status),
  }));
  return (
    <Stack spacing={0.75} alignItems="flex-start" sx={{ width: 230 }}>
      <Box sx={grid}>
        {groups.map(({ option, matches }) => (
          <StatusBadge key={option.status} option={option} rows={matches} />
        ))}
      </Box>
      <Box sx={controls}>
        {groups.map(({ option, matches }) => (
          <StatusButton
            key={option.status}
            option={option}
            active={matches.length > 0}
            disabled={isDisabled(option.status)}
            onMark={() => onMark(option.status)}
          />
        ))}
      </Box>
    </Stack>
  );
}

type RowProps = {
  row: AttendanceStatusRow;
  value: string;
  onMark: (id: string, status: ManualAttendanceUiStatus) => void;
};

export function AttendanceStatusButtons({ row, value, onMark }: RowProps) {
  if (row.isOwnAttendance && !row.canEditOwnAttendance) {
    return (
      <Stack alignItems="flex-start">
        <Label color="info">{row.approvedLeaveLabel || value}</Label>
        <Typography variant="caption">{OWN_ATTENDANCE_READ_ONLY}</Typography>
      </Stack>
    );
  }
  if (
    !canEditManualAttendanceRow(row) ||
    (value === STATUS.OnLeave && !row.hasApprovedShiftRelativeHalfDay)
  ) {
    return (
      <CustomTooltip title={APPROVED_LEAVE_EDIT_REASON} arrow>
        <Box>
          <Label color="info">{row.approvedLeaveLabel || 'Approved leave'}</Label>
        </Box>
      </CustomTooltip>
    );
  }
  return (
    <Stack spacing={0.5}>
      {row.approvedExpectedWorkStart && row.approvedExpectedWorkEnd && (
        <Typography variant="caption" color="text.secondary">
          Expected work {row.approvedExpectedWorkStart} to {row.approvedExpectedWorkEnd}
        </Typography>
      )}
      <Box sx={controls}>
        {options.map((option) => {
          const reason = getManualAttendanceStatusDisabledReason(row, option.status);
          return (
            <StatusButton
              key={option.status}
              row={row}
              option={option}
              active={value === option.status}
              disabled={Boolean(reason)}
              reason={reason}
              onMark={() => onMark(row.id, option.status)}
            />
          );
        })}
      </Box>
    </Stack>
  );
}
