import type { StudentDashboardAttendanceToday } from 'src/redux/student/dashboard/student-module-dashboard-types';

import { useState } from 'react';
import { useTheme } from '@mui/material/styles';
import { DatePicker } from '@mui/x-date-pickers';
import { fNumber } from 'src/utils/format-number';
import { formatStr } from 'src/utils/format-time';
import { Chart, useChart } from 'src/components/chart';
import { EmptyContent } from 'src/components/empty-content';
import { toDateOnly, parseDateOnly } from 'src/utils/date-only';
import { Box, Stack, Typography, useMediaQuery } from '@mui/material';
import { getThemePalette } from 'src/components/charts/base/chartUtils';
import DatePickerCalendarHeader from 'src/components/date-picker-calendar-header';

import { AdminDashboardPanel, DashboardWorkspaceLink } from './admin-dashboard-panel';
import { PrincipalAttendanceSummary } from '../principal/principal-attendance-summary';

import type { StudentSectionQuery } from '../hooks/use-student-dashboard-sections';

const CHART_SIZE = 172;
const registerLabels = ['Submitted', 'Draft', 'Not started'];

export function RegisterSubmissionChart({
  today,
}: {
  today: Pick<StudentDashboardAttendanceToday, 'submitted' | 'draft' | 'missing' | 'expected'>;
}) {
  const theme = useTheme();
  const palette = getThemePalette(theme);
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const values = [today.submitted ?? 0, today.draft ?? 0, today.missing ?? 0];
  const colors = [palette.primaryMain, theme.palette.warning.light, theme.palette.grey[400]];
  const options = useChart({
    labels: registerLabels,
    colors,
    legend: { show: false },
    tooltip: { enabled: false },
    dataLabels: { enabled: false },
    plotOptions: { pie: { donut: { size: '78%', labels: { total: { show: false } } } } },
    highcharts: {
      chart: { spacing: [0, 0, 0, 0], animation: false },
      accessibility: { enabled: false },
      exporting: { enabled: false },
      plotOptions: {
        series: {
          enableMouseTracking: false,
          animation: reduceMotion ? false : { duration: 300 },
        },
        pie: {
          borderColor: palette.paper,
          borderWidth: 1,
          center: ['50%', '50%'],
          size: '100%',
        },
      },
    },
  });

  return (
    <Stack direction="row" gap={2} flexWrap="wrap" alignItems="center">
      <Box
        sx={{
          position: 'relative',
          width: CHART_SIZE,
          height: CHART_SIZE,
          mx: 'auto',
          flexShrink: 0,
        }}
      >
        <Chart type="donut" series={values} options={options} height={CHART_SIZE} aria-hidden />
        <Stack
          alignItems="center"
          justifyContent="center"
          sx={{ position: 'absolute', inset: 0, pointerEvents: 'none', textAlign: 'center' }}
        >
          <Typography variant="h5" component="div">
            {fNumber(today.submitted)} / {fNumber(today.expected)}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 90 }}>
            Registers submitted
          </Typography>
        </Stack>
      </Box>
      <Stack
        component="ul"
        aria-label="Attendance register status"
        sx={{ flex: '1 1 128px', m: 0, p: 0, minWidth: 0, listStyle: 'none' }}
      >
        {registerLabels.map((label, index) => (
          <Stack
            key={label}
            component="li"
            direction="row"
            alignItems="center"
            spacing={1}
            sx={{ py: 0.75, '&:not(:last-child)': { borderBottom: 1, borderColor: 'divider' } }}
          >
            <Box
              aria-hidden
              sx={{
                width: 11,
                height: 11,
                flexShrink: 0,
                borderRadius: 0.5,
                bgcolor: colors[index],
              }}
            />
            <Typography variant="body2" sx={{ flex: 1 }}>
              {label}
            </Typography>
            <Typography variant="subtitle2">{fNumber(values[index])}</Typography>
          </Stack>
        ))}
      </Stack>
    </Stack>
  );
}

export function AdminDashboardAttendance({
  query,
  date,
  onDateChange,
  principal = false,
}: {
  query: StudentSectionQuery;
  date?: string;
  onDateChange: (value: string | undefined) => void;
  principal?: boolean;
}) {
  const summary = !query.isError ? query.currentData?.attendanceToday : undefined;
  const review = summary?.review ?? 0;
  const outsideYear = summary?.availability === 'outsideYear';
  const [dateError, setDateError] = useState('');

  return (
    <AdminDashboardPanel
      title={
        principal && (!date || date === summary?.schoolToday) ? 'Today’s Attendance' : 'Attendance'
      }
      icon="mdi:calendar-check-outline"
      query={query}
      action={
        <DatePicker
          label="Attendance date"
          value={parseDateOnly(date ?? summary?.schoolDate)}
          maxDate={parseDateOnly(summary?.schoolToday) ?? undefined}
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
            if (!context.validationError && value) onDateChange(toDateOnly(value) || undefined);
          }}
          onError={(error) =>
            setDateError(
              !error
                ? ''
                : error === 'maxDate'
                  ? 'Choose today or an earlier date.'
                  : 'Enter a valid date in DD/MM/YYYY format.'
            )
          }
          slotProps={{
            field: { clearable: Boolean(date) },
            textField: {
              size: 'small',
              error: Boolean(dateError),
              helperText: dateError,
              sx: { width: { xs: 160, sm: 180 } },
            },
          }}
        />
      }
    >
      {!summary ? (
        <Typography variant="body2" color="text.secondary">
          Daily attendance is unavailable with your current access.
        </Typography>
      ) : principal && !outsideYear && Boolean(summary.expected) ? (
        <PrincipalAttendanceSummary summary={summary} />
      ) : (
        <Stack spacing={1} sx={{ flex: 1 }}>
          {outsideYear || !summary.expected ? (
            <EmptyContent
              title="No attendance registers"
              description={
                principal
                  ? undefined
                  : outsideYear
                    ? 'Choose a date within the selected academic year.'
                    : 'Choose another date to check its registers.'
              }
              slotProps={{ img: { width: 96 } }}
              sx={{ minHeight: 174, py: 1 }}
            />
          ) : (
            <RegisterSubmissionChart today={summary} />
          )}
          {!principal && !outsideYear && (
            <Stack
              direction="row"
              alignItems="center"
              justifyContent="flex-end"
              gap={1}
              flexWrap="wrap"
              sx={{ flex: 1, alignContent: 'flex-end' }}
            >
              {review > 0 && (
                <Typography variant="caption" color="text.secondary" sx={{ mr: 'auto' }}>
                  {fNumber(review)} submitted {review === 1 ? 'register needs' : 'registers need'}{' '}
                  review
                </Typography>
              )}
              <DashboardWorkspaceLink
                href={summary.href}
                label="Open pending registers"
                icon="mdi:calendar-clock-outline"
              />
            </Stack>
          )}
        </Stack>
      )}
    </AdminDashboardPanel>
  );
}
