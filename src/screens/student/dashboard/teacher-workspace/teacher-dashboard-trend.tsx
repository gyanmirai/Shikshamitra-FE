import type { DateRange } from 'src/components/custom-date-range-picker';

import Link from 'next/link';
import { useState } from 'react';
import { Iconify } from 'src/components/iconify';
import { Chart, useChart } from 'src/components/chart';
import { fNumber, fPercent } from 'src/utils/format-number';
import { EmptyContent } from 'src/components/empty-content';
import { CustomDateRangePicker } from 'src/components/custom-date-range-picker';
import { toDateOnly, parseDateOnly, formatDateOnly } from 'src/utils/date-only';
import { attendanceLiveRegisterHref } from 'src/constants/attendance-report-links';
import { Box, Stack, Button, Skeleton, Typography, useMediaQuery } from '@mui/material';
import { useGetTeacherStudentDashboardTrendQuery } from 'src/redux/student/dashboard/student-module-dashboard-api';

import {
  AdminDashboardPanel,
  DashboardWorkspaceLink,
} from '../admin-workspace/admin-dashboard-panel';

export function TeacherDashboardTrend({
  identityKey,
  academicYearId,
  divisionId,
  schoolToday,
  yearStart,
  yearEnd,
}: {
  identityKey: string;
  academicYearId: string;
  divisionId?: string;
  schoolToday?: string;
  yearStart?: string;
  yearEnd?: string;
}) {
  const [range, setRange] = useState<{ from: string; to: string }>();
  const [rangeError, setRangeError] = useState('');
  const query = useGetTeacherStudentDashboardTrendQuery(
    { identityKey, academicYearId, divisionId, ...range },
    { refetchOnFocus: true, refetchOnReconnect: true }
  );
  const trend = query.isError ? undefined : query.currentData;
  const lastRange = query.data;
  const points = trend?.points ?? [];
  const hasRates = points.some(({ percentage }) => percentage != null);
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const end = yearEnd && schoolToday && yearEnd < schoolToday ? yearEnd : schoolToday;
  const option = useChart({
    legend: { show: false },
    xaxis: {
      categories: points.map(({ date }) => formatDateOnly(date, 'D MMM')),
      tickAmount: Math.min(7, points.length),
    },
    yaxis: { min: 0, max: 100, labels: { formatter: (value: number) => fPercent(value) } },
    tooltip: { y: { formatter: (value: number) => fPercent(value) } },
    chart: { animations: { enabled: !reduceMotion, speed: 300 } },
    stroke: { width: 2, curve: 'straight' },
    markers: { size: 3 },
    highcharts: { plotOptions: { series: { connectNulls: false } } },
  });

  const chooseRange = ([start, finish]: DateRange) => {
    if (!start?.isValid() || !finish?.isValid()) return;
    const from = toDateOnly(start);
    const to = toDateOnly(finish);
    if (to < from || (yearStart && from < yearStart) || (end && to > end)) {
      setRangeError('Choose a valid range in this academic year.');
      return;
    }
    if (finish.diff(start, 'day') > 30) {
      setRangeError('Choose up to 31 days.');
      return;
    }
    setRangeError('');
    setRange({ from, to });
  };

  return (
    <AdminDashboardPanel
      title="Attendance Trend"
      icon="mdi:chart-line"
      actionFullWidthOnMobile
      action={
        <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap">
          <Box sx={{ width: { xs: '100%', sm: 246 }, maxWidth: '100%' }}>
            <CustomDateRangePicker
              label="Attendance dates"
              dateFormat="DD/MM/YYYY"
              value={[
                parseDateOnly(range?.from ?? lastRange?.from),
                parseDateOnly(range?.to ?? lastRange?.to),
              ]}
              minDate={parseDateOnly(yearStart) ?? undefined}
              maxDate={parseDateOnly(end) ?? undefined}
              referenceDate={parseDateOnly(end) ?? undefined}
              error={Boolean(rangeError)}
              helperText={rangeError}
              onChange={chooseRange}
            />
          </Box>
          <DashboardWorkspaceLink
            href={trend?.reportHref ? attendanceLiveRegisterHref(trend.reportHref) : undefined}
            label="View attendance report"
            text="View report"
            icon="mdi:arrow-right"
          />
        </Stack>
      }
    >
      <Stack spacing={1} aria-busy={query.isFetching}>
        {query.isError ? (
          <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
            <Typography variant="body2" color="error.main" role="status">
              Attendance trend could not be loaded.
            </Typography>
            <Button size="small" variant="outlined" color="inherit" onClick={() => query.refetch()}>
              Retry
            </Button>
          </Stack>
        ) : !trend ? (
          <Skeleton variant="rounded" height={200} aria-label="Loading attendance trend" />
        ) : (
          <>
            {trend.belowTargetHref ? (
              <Button
                component={Link}
                href={attendanceLiveRegisterHref(trend.belowTargetHref)}
                prefetch={false}
                color="inherit"
                size="small"
                endIcon={<Iconify icon="mdi:arrow-right" width={16} />}
                sx={{ alignSelf: 'flex-start' }}
              >
                {fNumber(trend.belowTargetCount)}{' '}
                {trend.belowTargetCount === 1 ? 'student' : 'students'} below{' '}
                {fPercent(trend.threshold)}
              </Button>
            ) : trend.belowTargetCount > 0 ? (
              <Typography variant="body2" color="text.secondary">
                {fNumber(trend.belowTargetCount)}{' '}
                {trend.belowTargetCount === 1 ? 'student' : 'students'} below{' '}
                {fPercent(trend.threshold)}
              </Typography>
            ) : null}
            {hasRates ? (
              <Box
                role="img"
                aria-label={points
                  .map(
                    ({ date, percentage }) =>
                      `${formatDateOnly(date, 'D MMM')}: ${percentage == null ? 'unavailable' : fPercent(percentage)}`
                  )
                  .join('; ')}
              >
                <Chart
                  type="area"
                  options={option}
                  series={[
                    { name: 'Attendance', data: points.map(({ percentage }) => percentage) },
                  ]}
                  height={205}
                  aria-hidden
                />
              </Box>
            ) : (
              <EmptyContent
                title={
                  trend.from
                    ? 'No complete attendance for these dates'
                    : 'Choose dates in this academic year'
                }
                slotProps={{ img: { width: 90 } }}
                sx={{ minHeight: 160, py: 2 }}
              />
            )}
          </>
        )}
      </Stack>
    </AdminDashboardPanel>
  );
}
