'use client';

import type { RootState } from 'src/redux/store';
import type { IColumn } from 'src/components/customizabaleTable/types';
import type { AttendanceDaily } from 'src/redux/student/attendance-management/types';

import dayjs from 'dayjs';
import { useSelector } from 'react-redux';
import { useMemo, useState } from 'react';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import CommonCalender from 'src/components/calender';
import { fDate, formatStr } from 'src/utils/format-time';
import { useResponsive } from 'src/hooks/use-responsive';
import { EmptyContent } from 'src/components/empty-content';
import { StudentFeedback } from 'src/components/student-feedback';
import CustomizableTable from 'src/components/customizabaleTable';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { InfoTooltipIcon } from 'src/components/custom-tooltip/info-tooltip-icon';
import { DetailGrid, DetailField, DetailSection } from 'src/components/detail-view';
import { CalendarDateNavigator } from 'src/sections/calendar/calendar-date-navigator';
import { useGetAttendanceSummaryQuery } from 'src/redux/student/attendance-management/api';
import {
  attendanceError,
  attendanceStatus,
  isAttendanceDate,
} from 'src/redux/student/attendance-management/types';
import {
  Box,
  Stack,
  Paper,
  Button,
  Skeleton,
  ButtonBase,
  Typography,
  ToggleButton,
  LinearProgress,
  ToggleButtonGroup,
} from '@mui/material';

import type { StudentTabsComponentType } from '.';

export const Dot = ({
  children,
  color = 'primary.main',
}: {
  children?: React.ReactNode;
  color?: string;
}) => (
  <Stack direction="row" spacing={1}>
    <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: color, alignSelf: 'center' }} />
    <Typography variant="body2">{children}</Typography>
  </Stack>
);

const NO_ATTENDANCE = 'No eligible attendance days in this month.';

const visuallyHidden = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  overflow: 'hidden',
  whiteSpace: 'nowrap',
  clip: 'rect(0 0 0 0)',
} as const;

type AttendanceRow = AttendanceDaily & { statusLabel: string; detail: string };

function calendarStatus(row: AttendanceRow) {
  if (attendanceStatus(row.status) === 'Present') return row.halfDay ? 'Half-day' : 'Present';
  // Older summary responses only identify approved leave excluded from attendance credit.
  if (
    row.hasApprovedLeave ||
    row.exclusionReason === 'Approved leave excluded by recorded policy'
  ) {
    return 'Leave';
  }
  return row.statusLabel === 'Absent' ? 'Absent' : null;
}

function attendanceColor(status: string) {
  switch (status) {
    case 'Present':
      return 'success';
    case 'Absent':
      return 'error';
    case 'Leave':
    case 'Half-day':
      return 'info';
    case 'Unmarked':
      return 'warning';
    default:
      return 'default';
  }
}

const attendanceColumns: IColumn[] = [
  {
    id: 'date',
    label: 'Date',
    filterType: 'date',
    render: (value) => fDate(value, formatStr.split.date),
  },
  { id: 'detail', label: 'Details', minWidth: 180 },
  { id: 'remarks', label: 'Remarks', minWidth: 200 },
  {
    id: 'statusLabel',
    label: 'Attendance',
    width: 128,
    sticky: true,
    stickyPosition: 'right',
    render: (value) => <Label color={attendanceColor(value)}>{value}</Label>,
  },
];

function AttendanceCalendar({ startDate, rows }: { startDate: string; rows: AttendanceRow[] }) {
  const smUp = useResponsive('up', 'sm');
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const days = useMemo(() => new Map(rows.map((row) => [row.date.slice(0, 10), row])), [rows]);
  const selected = selectedDate ? days.get(selectedDate) : undefined;
  const selectedStatus = selected && calendarStatus(selected);
  const events = useMemo(
    () =>
      Array.from(days).flatMap(([date, row]) => {
        const title = calendarStatus(row);
        return title
          ? [
              {
                id: date,
                start: date,
                title,
                allDay: true,
                backgroundColor: 'transparent',
                borderColor: 'transparent',
              },
            ]
          : [];
      }),
    [days]
  );

  return (
    <>
      <CommonCalender
        data={events}
        initialDate={startDate}
        initialView={smUp ? 'dayGridMonth' : 'listMonth'}
        showCalendarToolbar={false}
        height="100%"
        showNonCurrentDates={false}
        fixedWeekCount={false}
        editable={false}
        droppable={false}
        selectable={false}
        eventResizableFromStart={false}
        eventInteractive
        displayEventTime={false}
        dateClick={({ dateStr }) => setSelectedDate(dateStr)}
        onDateClick={({ event }) => setSelectedDate(event.id)}
        dayCellContent={({ date, dayNumberText, isOther }) => {
          const day = dayjs(date).format('YYYY-MM-DD');
          if (isOther || !days.has(day)) return dayNumberText;

          return (
            <ButtonBase
              component="span"
              aria-label={`View attendance for ${fDate(day)}`}
              onClick={() => setSelectedDate(day)}
              sx={{
                borderRadius: 0.75,
                '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main' },
              }}
            >
              {dayNumberText}
            </ButtonBase>
          );
        }}
        eventContent={({ event, view }) => {
          const date = fDate(event.startStr);
          const status = (
            <Label color={attendanceColor(event.title)} sx={{ maxWidth: 1 }}>
              <Box
                component="span"
                sx={{ lineHeight: 'normal', overflow: 'hidden', textOverflow: 'ellipsis' }}
              >
                {event.title}
              </Box>
            </Label>
          );
          return view.type === 'listMonth' ? (
            <ButtonBase
              aria-label={`${date}: ${event.title}`}
              onClick={(click) => {
                click.stopPropagation();
                setSelectedDate(event.id);
              }}
              sx={{
                borderRadius: 0.75,
                '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main' },
              }}
            >
              {status}
            </ButtonBase>
          ) : (
            <>
              <Box component="span" sx={visuallyHidden}>
                {date}:{' '}
              </Box>
              {status}
            </>
          );
        }}
        containerProps={{
          variant: 'outlined',
          sx: {
            flex: 1,
            minHeight: 0,
            display: 'flex',
            flexDirection: 'column',
            '& .fc .fc-daygrid-day .fc-daygrid-day-frame': {
              minHeight: (theme) => theme.spacing(9),
            },
            '& .fc .fc-daygrid-day .fc-daygrid-day-top': { p: 0.5 },
            '& .fc-daygrid-day[data-date]': { cursor: 'pointer' },
            '& .fc-list-event-graphic': { display: 'none' },
            '& .fc-daygrid-event': { cursor: 'pointer' },
          },
        }}
      />
      {selected && (
        <CustomDialog
          open
          handleClose={() => setSelectedDate(null)}
          title="Attendance Details"
          titleStatus={
            <Stack direction="row" spacing={0.5} alignItems="center">
              <InfoTooltipIcon
                title="Shows attendance for the selected day."
                label="Attendance Details information"
                nearIcon
              />
              {selectedStatus && (
                <Label color={attendanceColor(selectedStatus)}>{selectedStatus}</Label>
              )}
            </Stack>
          }
          headerSx={{ py: 1, px: 1.5 }}
          hasForm={false}
          guardUnsavedChanges={false}
        >
          <DialogScrollContent sx={{ p: 1.5 }}>
            <DetailSection
              title="Daily record"
              icon={GlobalIcons.calendar}
              helpText="Details include recorded exceptions such as late arrival or half-day attendance."
              sx={{ p: 1.25 }}
            >
              <DetailGrid desktopColumns={2} desktopMinWidth={280}>
                <DetailField
                  label="Date"
                  value={fDate(selectedDate, formatStr.split.date)}
                  labelAppearance="standard"
                />
                <DetailField
                  label="Details"
                  value={
                    selectedStatus
                      ? selected.detail
                      : selected.exclusionReason || 'No attendance mark recorded.'
                  }
                  labelAppearance="standard"
                />
                <DetailField
                  label="Remarks"
                  value={selected.remarks}
                  labelAppearance="standard"
                  fullWidth
                />
              </DetailGrid>
            </DetailSection>
          </DialogScrollContent>
        </CustomDialog>
      )}
    </>
  );
}

export default function Attendance({ student }: StudentTabsComponentType) {
  const year = useSelector((state: RootState) => state.globalState.currentYear);
  const router = useRouter();
  const params = useSearchParams();
  const pathname = usePathname();
  const [view, setView] = useState<'calendar' | 'table'>('calendar');
  const requestedMonth = params.get('attendanceMonth');
  const today = dayjs();
  const month = isAttendanceDate(`${requestedMonth}-01`)
    ? dayjs(`${requestedMonth}-01`)
    : today.startOf('month');
  const startDate = month.format('YYYY-MM-DD');
  const studentId = student?.studentId ?? student?.id ?? '';
  const setMonth = (value: typeof month) => {
    if (value.isSame(month, 'month')) return;
    const next = new URLSearchParams(params.toString());
    next.set('attendanceMonth', value.format('YYYY-MM'));
    router.push(`${pathname}?${next.toString()}`, { scroll: false });
  };
  const query = useGetAttendanceSummaryQuery(
    {
      studentId,
      academicYearId: year?.id ?? '',
      startDate,
      endDate: month.endOf('month').format('YYYY-MM-DD'),
    },
    { skip: !studentId || !year?.id }
  );
  const metrics = query.isError ? undefined : query.currentData;
  const isLoading = !metrics && (query.isFetching || query.isLoading);
  const rows = useMemo(
    () =>
      (metrics?.daily ?? []).map((row) => ({
        ...row,
        statusLabel: attendanceStatus(row.status, row.expected),
        detail:
          row.exclusionReason ||
          [row.late ? 'Late' : '', row.halfDay ? 'Half-day' : ''].filter(Boolean).join(', ') ||
          '—',
      })),
    [metrics?.daily]
  );

  if (!year?.id) {
    return (
      <StudentFeedback notificationKey="STU-0728" presentation="inline" severity="info">
        Select an academic year to view this student’s attendance.
      </StudentFeedback>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, gap: 1 }}>
      <Stack
        component={Paper}
        variant="outlined"
        direction="row"
        useFlexGap
        flexWrap="wrap"
        gap={1}
        justifyContent="space-between"
        alignItems="center"
        sx={{ position: 'relative', flexShrink: 0, p: 1, bgcolor: 'background.paper' }}
      >
        <Stack direction="row" spacing={1} alignItems="center">
          <CalendarDateNavigator
            date={startDate}
            view="dayGridMonth"
            setDate={(value) =>
              setMonth(dayjs(typeof value === 'function' ? value(startDate) : value))
            }
            onPrevDate={() => setMonth(month.subtract(1, 'month'))}
            onNextDate={() => setMonth(month.add(1, 'month'))}
          />
          <Button size="small" variant="outlined" onClick={() => setMonth(today)}>
            Today
          </Button>
        </Stack>
        <ToggleButtonGroup
          size="small"
          exclusive
          aria-label="Attendance view"
          value={view}
          onChange={(_event, value: typeof view | null) => {
            if (value) setView(value);
          }}
          sx={{ '& .MuiToggleButton-root': { gap: 0.5 } }}
        >
          <ToggleButton value="calendar">
            <Iconify icon="mdi:calendar-month-outline" width={18} /> Calendar
          </ToggleButton>
          <ToggleButton value="table">
            <Iconify icon="mdi:table" width={18} /> Table
          </ToggleButton>
        </ToggleButtonGroup>
        {query.isFetching && metrics && view === 'calendar' && (
          <LinearProgress
            aria-label="Refreshing attendance"
            sx={{ position: 'absolute', inset: 'auto 0 0' }}
          />
        )}
      </Stack>
      {query.isError ? (
        <StudentFeedback
          notificationKey="STU-0729"
          presentation="toast"
          severity="error"
          toastAction={<Button onClick={() => query.refetch()}>Retry</Button>}
        >
          {attendanceError(query.error, 'Attendance summary could not be loaded.')}
        </StudentFeedback>
      ) : view === 'table' ? (
        <CustomizableTable
          tableId="student-canonical-attendance"
          tableTitle="Daily attendance history"
          wrapperProps={{ sx: { flex: 1, minHeight: 0 } }}
          tableContainerProps={{ sx: { height: 1 } }}
          isLoading={isLoading}
          isRefreshing={query.isFetching && !!metrics}
          data={rows}
          noDataText={NO_ATTENDANCE}
          columns={attendanceColumns}
        />
      ) : isLoading ? (
        <Skeleton
          variant="rounded"
          height="100%"
          sx={{ flex: 1, minHeight: 0 }}
          aria-label="Loading attendance"
          role="status"
        />
      ) : rows.length ? (
        <AttendanceCalendar
          key={`${studentId}-${year.id}-${startDate}`}
          startDate={startDate}
          rows={rows}
        />
      ) : (
        <EmptyContent title={NO_ATTENDANCE} filled sx={{ flex: 1, minHeight: 0 }} />
      )}
    </Box>
  );
}
