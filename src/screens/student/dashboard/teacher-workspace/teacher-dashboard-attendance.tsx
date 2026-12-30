import type { IColumn } from 'src/components/customizabaleTable/types';
import type { TeacherStudentDashboard } from 'src/redux/student/dashboard/student-module-dashboard-types';

import Link from 'next/link';
import { useState } from 'react';
import { Label } from 'src/components/label';
import { DatePicker } from '@mui/x-date-pickers';
import { fNumber } from 'src/utils/format-number';
import { formatStr } from 'src/utils/format-time';
import { EmptyContent } from 'src/components/empty-content';
import { toDateOnly, parseDateOnly } from 'src/utils/date-only';
import CustomizableTable from 'src/components/customizabaleTable';
import { Box, Stack, Button, Typography, LinearProgress } from '@mui/material';
import DatePickerCalendarHeader from 'src/components/date-picker-calendar-header';

import { AdminDashboardPanel } from '../admin-workspace/admin-dashboard-panel';

type Registers = NonNullable<TeacherStudentDashboard['registers']>;
type Register = Registers[number];

export const registerStatuses = {
  missing: { label: 'Not started', tone: 'warning' },
  draft: { label: 'Draft', tone: 'info' },
  submitted: { label: 'Submitted', tone: 'success' },
  review: { label: 'Needs review', tone: 'warning' },
  notScheduled: { label: 'No attendance scheduled', tone: 'default' },
} as const satisfies Record<
  Register['status'],
  { label: string; tone: 'default' | 'warning' | 'info' | 'success' }
>;

export const registerNeedsSubmission = ({ status }: Pick<Register, 'status'>) =>
  status === 'missing' || status === 'draft';

function countCell(count: unknown) {
  return typeof count === 'number' ? (
    fNumber(count)
  ) : (
    <Box component="span" aria-label="Unavailable">
      —
    </Box>
  );
}

const attendanceColumns: IColumn[] = (
  [
    { id: 'classLabel', label: 'Class', rowHeader: true, minWidth: 100 },
    {
      id: 'status',
      label: 'Register status',
      minWidth: 136,
      render: (value: Register['status']) => (
        <Label color={registerStatuses[value].tone} variant="soft">
          {registerStatuses[value].label}
        </Label>
      ),
    },
    { id: 'present', label: 'Present', align: 'right', render: countCell },
    { id: 'absent', label: 'Absent', align: 'right', render: countCell },
    { id: 'onApprovedLeave', label: 'On leave', align: 'right', render: countCell },
    {
      id: 'action',
      label: 'Action',
      minWidth: 128,
      align: 'right',
      excludeFromExport: true,
      render: (_value, row) => {
        const register = row as Register & { classLabel: string };
        if (!register.href || register.status === 'notScheduled') return null;
        const startsRegister = register.canMark && register.status === 'missing';
        let action = 'View register';
        if (startsRegister) action = 'Mark attendance';
        else if (register.canMark && register.status === 'draft') action = 'Continue draft';
        return (
          <Button
            component={Link}
            href={register.href}
            prefetch={false}
            size="small"
            color={startsRegister ? 'primary' : 'inherit'}
            variant={startsRegister ? 'contained' : 'outlined'}
            aria-label={`${action} for ${register.classLabel}`}
            sx={{ whiteSpace: 'nowrap' }}
          >
            {action}
          </Button>
        );
      },
    },
  ] satisfies IColumn[]
).map((column) => ({ ...column, isSort: false, isFilter: false }));

export function TeacherDashboardAttendance({
  data,
  classLabels,
  date,
  schoolToday,
  yearStart,
  yearEnd,
  pendingOnly,
  fetching,
  onDateChange,
  onClearPending,
  phase2 = false,
}: {
  data?: TeacherStudentDashboard;
  classLabels: ReadonlyMap<string, string>;
  date?: string;
  schoolToday?: string;
  yearStart?: string;
  yearEnd?: string;
  pendingOnly: boolean;
  fetching: boolean;
  onDateChange: (date: string | undefined) => void;
  onClearPending: () => void;
  phase2?: boolean;
}) {
  const [dateError, setDateError] = useState('');
  const viewedDate = date ?? data?.schoolDate ?? schoolToday;
  const isToday = !viewedDate || viewedDate === schoolToday;
  const registers = data?.registers ?? [];
  const expected = registers.filter(({ status }) => status !== 'notScheduled').length;
  const submitted = registers.filter(
    ({ status }) => status === 'submitted' || status === 'review'
  ).length;
  const progressLabel = `${fNumber(submitted)} of ${fNumber(expected)} ${expected === 1 ? 'register' : 'registers'} submitted`;
  const minDate = parseDateOnly(yearStart) ?? undefined;
  const maxDate =
    parseDateOnly(yearEnd && schoolToday && yearEnd < schoolToday ? yearEnd : schoolToday) ??
    undefined;
  const todayAllowed =
    schoolToday && (!yearStart || schoolToday >= yearStart) && (!yearEnd || schoolToday <= yearEnd);
  const tableRows = (pendingOnly ? registers.filter(registerNeedsSubmission) : registers).map(
    (register) => ({
      ...register,
      classLabel:
        classLabels.get(register.divisionId) ?? `${register.className} · ${register.divisionName}`,
    })
  );

  return (
    <AdminDashboardPanel
      title={phase2 ? 'Class attendance registers' : isToday ? 'Today’s Attendance' : 'Attendance'}
      icon="mdi:calendar-check-outline"
      description={
        data?.provisional ? 'Some classes do not have a confirmed attendance schedule.' : undefined
      }
      actionFullWidthOnMobile
      action={
        !phase2 &&
        (!data || data.registers != null) && (
          <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap">
            {todayAllowed && (
              <Button
                size="small"
                variant="outlined"
                color="inherit"
                disabled={isToday}
                onClick={() => onDateChange(undefined)}
              >
                Today
              </Button>
            )}
            <DatePicker
              label="Attendance date"
              value={parseDateOnly(viewedDate)}
              minDate={minDate}
              maxDate={maxDate}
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
          </Stack>
        )
      }
    >
      <Stack spacing={1.25} aria-busy={fetching}>
        {data && data.availability === 'outsideYear' ? (
          <EmptyContent
            title="Choose a date in this academic year"
            slotProps={{ img: { width: 90 } }}
            sx={{ py: 2 }}
          />
        ) : data && data.registers == null ? (
          <Typography variant="body2" color="text.secondary">
            Attendance is unavailable with your current access.
          </Typography>
        ) : (
          <>
            {!phase2 && expected > 0 && (
              <Stack spacing={0.75}>
                <Typography variant="subtitle2">{progressLabel}</Typography>
                <LinearProgress
                  variant="determinate"
                  value={(submitted / expected) * 100}
                  aria-label="Attendance register submission progress"
                  aria-valuetext={progressLabel}
                  sx={{
                    height: 8,
                    borderRadius: 1,
                    '& .MuiLinearProgress-bar': { borderRadius: 1 },
                    '@media (prefers-reduced-motion: reduce)': {
                      '& .MuiLinearProgress-bar': { transition: 'none' },
                    },
                  }}
                />
              </Stack>
            )}
            {pendingOnly && (
              <Stack direction="row" gap={1} justifyContent="space-between" alignItems="center">
                <Typography variant="subtitle2">Registers to submit</Typography>
                <Button size="small" color="inherit" onClick={onClearPending}>
                  Show all registers
                </Button>
              </Stack>
            )}
            <CustomizableTable
              variant="embedded"
              tableId="student-dashboard-teacher-attendance"
              tableTitle="Attendance registers"
              columns={attendanceColumns}
              data={tableRows}
              getRowKey={(register) => register.divisionId}
              isLoading={!data && fetching}
              isRefreshing={Boolean(data && fetching)}
              isShowedDense={false}
              isSearch={false}
              isFilter={false}
              isPagination={false}
              showToolbar={false}
              showCheckbox={false}
              noDataText={
                pendingOnly
                  ? 'No registers to submit for this date.'
                  : 'No registers for this date.'
              }
              wrapperProps={{ sx: { boxShadow: 'none' } }}
              tableContainerProps={{ sx: { overflowX: 'auto', maxHeight: 365 } }}
            />
          </>
        )}
      </Stack>
    </AdminDashboardPanel>
  );
}
