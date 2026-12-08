import type { IColumn } from 'src/components/customizabaleTable/types';
import type {
  HodStudentDashboard,
  HodDashboardRegister,
} from 'src/redux/student/dashboard/student-module-dashboard-types';

import { useState } from 'react';
import { Label } from 'src/components/label';
import { DatePicker } from '@mui/x-date-pickers';
import { fNumber } from 'src/utils/format-number';
import { formatStr } from 'src/utils/format-time';
import { EmptyContent } from 'src/components/empty-content';
import { toDateOnly, parseDateOnly } from 'src/utils/date-only';
import CustomizableTable from 'src/components/customizabaleTable';
import { Stack, Skeleton, Typography, LinearProgress } from '@mui/material';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import DatePickerCalendarHeader from 'src/components/date-picker-calendar-header';

import { hodClasses, hodClassKey } from './hod-dashboard-data';
import {
  AdminDashboardPanel,
  DashboardWorkspaceLink,
} from '../admin-workspace/admin-dashboard-panel';
import {
  registerStatuses,
  registerNeedsSubmission,
} from '../teacher-workspace/teacher-dashboard-attendance';

export function HodRegisterStatus({ status }: { status: HodDashboardRegister['status'] }) {
  const { label, tone } = registerStatuses[status];
  return <Label color={tone}>{label}</Label>;
}

const registerColumns: IColumn[] = (
  [
    { id: 'className', label: 'Class', rowHeader: true, minWidth: 120 },
    {
      id: 'status',
      label: 'Register status',
      minWidth: 100,
      render: (status: HodDashboardRegister['status']) => <HodRegisterStatus status={status} />,
    },
    {
      id: 'action',
      label: 'Action',
      align: 'right',
      excludeFromExport: true,
      render: (_value, row) => (
        <DashboardWorkspaceLink
          href={row.href ?? undefined}
          label={`Open attendance register for ${row.className}`}
          text="Open register"
          icon="mdi:calendar-check-outline"
        />
      ),
    },
  ] satisfies IColumn[]
).map((column) => ({ ...column, isSort: false, isFilter: false }));

export function HodRegistersDialog({
  open,
  data,
  onClose,
}: {
  open: boolean;
  data: HodStudentDashboard;
  onClose: () => void;
}) {
  const classes = new Map(hodClasses(data.rows).map(({ id, label }) => [id, label]));
  const registers = data.registers.filter(registerNeedsSubmission).map((register) => ({
    ...register,
    className: classes.get(hodClassKey(register)),
  }));
  return (
    <CustomDialog
      open={open}
      handleClose={onClose}
      title="Registers to Submit"
      maxWidth="sm"
      hasForm={false}
      guardUnsavedChanges={false}
    >
      <DialogScrollContent>
        <CustomizableTable
          variant="embedded"
          tableId="hod-dashboard-registers"
          tableTitle="Registers to submit"
          columns={registerColumns}
          data={registers}
          getRowKey={(row) => hodClassKey(row as HodDashboardRegister)}
          isShowedDense={false}
          isSearch={false}
          isFilter={false}
          isPagination={false}
          showToolbar={false}
          showCheckbox={false}
          noDataText="No registers to submit for this date."
          wrapperProps={{ sx: { boxShadow: 'none' } }}
        />
      </DialogScrollContent>
    </CustomDialog>
  );
}

export const dashboardProgressSx = {
  height: 8,
  borderRadius: 1,
  '& .MuiLinearProgress-bar': { borderRadius: 1 },
  '@media (prefers-reduced-motion: reduce)': {
    '& .MuiLinearProgress-bar': { transition: 'none' },
  },
} as const;

export function HodDashboardAttendance({
  data,
  canViewAttendance,
  loading,
  requestedDate,
  schoolToday,
  yearStart,
  yearEnd,
  onDateChange,
}: {
  data?: HodStudentDashboard;
  canViewAttendance?: boolean;
  loading: boolean;
  requestedDate?: string;
  schoolToday?: string;
  yearStart?: string;
  yearEnd?: string;
  onDateChange: (date: string | undefined) => void;
}) {
  const [dateError, setDateError] = useState('');
  const date = requestedDate ?? data?.date ?? schoolToday;
  const registers = data?.registers ?? [];
  const expected = registers.filter(({ status }) => status !== 'notScheduled').length;
  const submitted = registers.filter(
    ({ status }) => status === 'submitted' || status === 'review'
  ).length;
  const draft = registers.filter(({ status }) => status === 'draft').length;
  const missing = registers.filter(({ status }) => status === 'missing').length;
  const review = registers.filter(({ status }) => status === 'review').length;
  const percentage = expected ? (100 * submitted) / expected : 0;
  const progressLabel = `${fNumber(submitted)} of ${fNumber(expected)} ${expected === 1 ? 'register' : 'registers'} submitted`;
  const maxDate = yearEnd && schoolToday && yearEnd < schoolToday ? yearEnd : schoolToday;
  const states = [
    { status: 'submitted', count: submitted },
    { status: 'draft', count: draft },
    { status: 'missing', count: missing },
  ] as const;

  return (
    <AdminDashboardPanel
      title={date && date !== schoolToday ? 'Attendance' : 'Today’s Attendance'}
      icon="mdi:calendar-check-outline"
      description={
        registers.some((register) => register.provisional)
          ? 'Some classes do not have a confirmed attendance schedule.'
          : undefined
      }
      actionFullWidthOnMobile
      action={
        canViewAttendance && (
          <DatePicker
            label="Attendance date"
            value={parseDateOnly(date)}
            minDate={parseDateOnly(yearStart) ?? undefined}
            maxDate={parseDateOnly(maxDate) ?? undefined}
            format={formatStr.split.date}
            openTo="day"
            views={['year', 'month', 'day']}
            slots={{ calendarHeader: DatePickerCalendarHeader }}
            onChange={(value, context) => {
              if (!context.validationError && (context.source === 'field' || !value)) {
                onDateChange(toDateOnly(value) || undefined);
              }
            }}
            onAccept={(value, context) => {
              if (value && !context.validationError) onDateChange(toDateOnly(value) || undefined);
            }}
            onError={(error) =>
              setDateError(error ? 'Choose a valid date within the academic year.' : '')
            }
            slotProps={{
              textField: {
                size: 'small',
                error: Boolean(dateError),
                helperText: dateError,
                sx: { width: { xs: 158, sm: 170 } },
              },
            }}
          />
        )
      }
    >
      {loading ? (
        <Skeleton variant="rounded" height={100} aria-label="Loading attendance" />
      ) : !data?.canViewAttendance ? (
        <EmptyContent
          title="Attendance is unavailable with your current access"
          slotProps={{ img: { width: 90 } }}
          sx={{ py: 2 }}
        />
      ) : data.attendanceAvailability === 'outsideYear' ? (
        <EmptyContent
          title="Choose a date in this academic year"
          slotProps={{ img: { width: 90 } }}
          sx={{ py: 2 }}
        />
      ) : !expected ? (
        <EmptyContent
          title="No registers expected for this date"
          slotProps={{ img: { width: 90 } }}
          sx={{ py: 2 }}
        />
      ) : (
        <Stack spacing={1.5}>
          <Typography variant="subtitle1">{progressLabel}</Typography>
          <Stack direction="row" spacing={1.5} alignItems="center">
            <LinearProgress
              variant="determinate"
              value={percentage}
              aria-label="Attendance register submission progress"
              aria-valuetext={progressLabel}
              sx={{ ...dashboardProgressSx, flex: 1 }}
            />
            <Typography variant="subtitle2">{Math.round(percentage)}%</Typography>
          </Stack>
          <Stack useFlexGap direction="row" spacing={1.5} flexWrap="wrap">
            {states.map(({ status, count }) => (
              <Stack key={status} direction="row" spacing={0.75} alignItems="center">
                <HodRegisterStatus status={status} />
                <Typography variant="subtitle2">{fNumber(count)}</Typography>
              </Stack>
            ))}
          </Stack>
          {review > 0 && (
            <Typography variant="caption" color="text.secondary">
              {fNumber(review)} submitted {review === 1 ? 'register needs' : 'registers need'}{' '}
              review
            </Typography>
          )}
        </Stack>
      )}
    </AdminDashboardPanel>
  );
}
