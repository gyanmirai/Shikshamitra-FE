import type { StaffDashboardAttendance } from 'src/redux/student/dashboard/student-module-dashboard-types';

import { useState } from 'react';
import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { DatePicker } from '@mui/x-date-pickers';
import { fNumber } from 'src/utils/format-number';
import { formatStr } from 'src/utils/format-time';
import { EmptyContent } from 'src/components/empty-content';
import { toDateOnly, parseDateOnly } from 'src/utils/date-only';
import { Box, Grid, Stack, Button, Skeleton, Typography } from '@mui/material';
import DatePickerCalendarHeader from 'src/components/date-picker-calendar-header';

import { RegisterSubmissionChart } from '../admin-workspace/admin-dashboard-attendance';
import {
  AdminDashboardPanel,
  DashboardWorkspaceLink,
} from '../admin-workspace/admin-dashboard-panel';

type Props = {
  attendance?: StaffDashboardAttendance;
  attendanceContext?: Pick<StaffDashboardAttendance, 'schoolToday' | 'schoolDate'>;
  loading?: boolean;
  showAttentionLoading?: boolean;
  pendingRegisters?: number;
  pendingLeave?: number;
  leaveHref?: string;
  date?: string;
  yearStart?: string;
  yearEnd?: string;
  onDateChange: (value: string | undefined) => void;
  onOpenRegisters: () => void;
};

export function StaffAttendanceSnapshot({
  attendance,
  schoolToday,
  schoolDate,
  date,
  yearStart,
  yearEnd,
  onDateChange,
  onOpenRegisters,
}: Pick<Props, 'date' | 'yearStart' | 'yearEnd' | 'onDateChange'> & {
  attendance?: StaffDashboardAttendance;
  schoolToday: string;
  schoolDate: string;
  onOpenRegisters?: () => void;
}) {
  const [invalidDate, setInvalidDate] = useState(false);
  const displayedDate = date ?? schoolDate;
  const latest = yearEnd && yearEnd < schoolToday ? yearEnd : schoolToday;
  return (
    <AdminDashboardPanel
      title={displayedDate === schoolToday ? 'Today’s Attendance' : 'Attendance'}
      icon="mdi:calendar-check-outline"
      actionFullWidthOnMobile
      action={
        onOpenRegisters ? (
          <Button
            size="small"
            color="inherit"
            variant="outlined"
            startIcon={<Iconify icon="mdi:clipboard-text-outline" />}
            onClick={onOpenRegisters}
            disabled={!attendance?.expected}
          >
            Open registers
          </Button>
        ) : (
          <DatePicker
            label="Attendance date"
            value={parseDateOnly(displayedDate)}
            minDate={parseDateOnly(yearStart) ?? undefined}
            maxDate={parseDateOnly(latest) ?? undefined}
            format={formatStr.split.date}
            views={['year', 'month', 'day']}
            openTo="day"
            slots={{ calendarHeader: DatePickerCalendarHeader }}
            onChange={(value, { validationError, source }) => {
              if (!validationError && (source === 'field' || !value)) {
                onDateChange(toDateOnly(value) || undefined);
              }
            }}
            onAccept={(value, { validationError }) => {
              if (!validationError && value) onDateChange(toDateOnly(value) || undefined);
            }}
            onError={(error) => setInvalidDate(Boolean(error))}
            slotProps={{
              field: { clearable: Boolean(date) },
              textField: {
                size: 'small',
                error: invalidDate,
                helperText: invalidDate
                  ? 'Choose a valid attendance date in the selected year.'
                  : '',
                sx: { width: { xs: 160, sm: 180 } },
              },
            }}
          />
        )
      }
    >
      {!attendance ? (
        <Skeleton variant="rounded" height={172} aria-label="Loading attendance" />
      ) : attendance.expected ? (
        <RegisterSubmissionChart today={attendance} />
      ) : (
        <EmptyContent
          title="No attendance registers"
          description={
            attendance.availability === 'outsideYear'
              ? 'Choose a date within the selected academic year.'
              : 'No registers were expected for these classes on this date.'
          }
          slotProps={{ img: { width: 96 } }}
          sx={{ minHeight: 174, py: 1 }}
        />
      )}
    </AdminDashboardPanel>
  );
}

export function StaffDashboardActivity({
  attendance,
  attendanceContext,
  loading = false,
  showAttentionLoading = false,
  pendingRegisters,
  pendingLeave,
  leaveHref,
  onOpenRegisters,
  ...dateProps
}: Props) {
  const needsAttention =
    showAttentionLoading || (pendingRegisters ?? 0) > 0 || (pendingLeave ?? 0) > 0;
  if (!attendanceContext && !needsAttention) return null;

  const attentionItems = [
    pendingRegisters != null &&
      pendingRegisters > 0 && {
        label: 'Attendance registers',
        status: 'Pending',
        count: pendingRegisters,
        action: (
          <Button
            size="small"
            variant="outlined"
            color="inherit"
            startIcon={<Iconify icon="mdi:clipboard-text-outline" />}
            onClick={onOpenRegisters}
          >
            View registers
          </Button>
        ),
      },
    pendingLeave != null &&
      pendingLeave > 0 && {
        label: 'Leave requests',
        status: 'Awaiting review',
        count: pendingLeave,
        action: (
          <DashboardWorkspaceLink
            href={leaveHref}
            label="View requests"
            text="View requests"
            icon="mdi:calendar-edit-outline"
          />
        ),
      },
  ].filter((item) => item !== false);
  return (
    <Grid container spacing={1.5} alignItems="stretch">
      {needsAttention && (
        <Grid size={{ xs: 12, lg: attendanceContext ? 7 : 12 }} sx={{ minWidth: 0 }}>
          <AdminDashboardPanel title="Needs Attention" icon="mdi:alert-outline">
            {loading ? (
              <Skeleton variant="rounded" height={110} aria-label="Loading needs attention" />
            ) : (
              <Stack component="ul" sx={{ p: 0, m: 0, listStyle: 'none' }}>
                {attentionItems.map(({ label, status, count, action }) => (
                  <Box
                    key={label}
                    component="li"
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: { xs: '1fr auto', sm: 'minmax(0, 1fr) auto 3ch auto' },
                      alignItems: 'center',
                      gap: 1,
                      py: 1.25,
                      '&:not(:last-of-type)': { borderBottom: 1, borderColor: 'divider' },
                    }}
                  >
                    <Typography variant="subtitle2">{label}</Typography>
                    <Label color="warning" sx={{ justifySelf: 'start' }}>
                      {status}
                    </Label>
                    <Typography variant="subtitle2" sx={{ textAlign: { sm: 'right' } }}>
                      {fNumber(count)}
                    </Typography>
                    <Box sx={{ justifySelf: 'end' }}>{action}</Box>
                  </Box>
                ))}
              </Stack>
            )}
          </AdminDashboardPanel>
        </Grid>
      )}
      {attendanceContext && (
        <Grid size={{ xs: 12, lg: needsAttention ? 5 : 12 }} sx={{ minWidth: 0 }}>
          <StaffAttendanceSnapshot attendance={attendance} {...attendanceContext} {...dateProps} />
        </Grid>
      )}
    </Grid>
  );
}
