import type { TeacherStudentDashboardTrend } from 'src/redux/student/dashboard/student-module-dashboard-types';

import { Chart, useChart } from 'src/components/chart';
import { fPercent } from 'src/utils/format-number';
import { formatDateOnly } from 'src/utils/date-only';
import { Box, useMediaQuery } from '@mui/material';
import { EmptyContent } from 'src/components/empty-content';
import { attendanceRegisterConfigurationHref } from 'src/constants/attendance-report-links';

import { dashboardSafeHref } from '../admin-workspace/admin-phase2-records';
import {
  AdminDashboardPanel,
  AdminReadState,
  DashboardWorkspaceLink,
  type DashboardReadState,
} from '../admin-workspace/admin-dashboard-panel';

function TrendChart({ data }: { data: TeacherStudentDashboardTrend }) {
  const points = data.points;
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const option = useChart({
    legend: { show: false },
    xaxis: {
      categories: points.map(({ date }) => formatDateOnly(date, 'D MMM')),
      tickAmount: Math.min(7, points.length),
    },
    yaxis: { min: 0, max: 100, labels: { formatter: (value: number) => fPercent(value) } },
    tooltip: {
      y: { formatter: (value: number | null) => (value == null ? 'Unavailable' : fPercent(value)) },
    },
    chart: { animations: { enabled: !reduceMotion, speed: 300 } },
    stroke: { width: 2, curve: 'straight' },
    markers: { size: 3 },
    highcharts: { plotOptions: { series: { connectNulls: false } } },
  });
  if (!points.some(({ percentage }) => percentage != null))
    return (
      <EmptyContent
        title={
          data.from
            ? 'No complete attendance for these dates'
            : 'Choose dates in this academic year'
        }
        slotProps={{ img: { width: 90 } }}
        sx={{ minHeight: 160, py: 2 }}
      />
    );
  return (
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
        series={[{ name: 'Attendance rate', data: points.map(({ percentage }) => percentage) }]}
        height={220}
        aria-hidden
      />
    </Box>
  );
}

export function TeacherDashboardTrend({
  query,
}: {
  query: DashboardReadState<TeacherStudentDashboardTrend>;
}) {
  const reportHref = dashboardSafeHref(query.currentData?.reportHref);
  return (
    <AdminDashboardPanel
      title="Attendance Trend"
      icon="mdi:chart-line"
      description="Attendance rate is unavailable when expected register coverage is incomplete."
      action={
        <DashboardWorkspaceLink
          href={
            !query.isError && reportHref
              ? attendanceRegisterConfigurationHref(reportHref)
              : undefined
          }
          label="View attendance report"
          text="View report"
          icon="mdi:arrow-right"
        />
      }
    >
      <AdminReadState query={query}>{(data) => <TrendChart data={data} />}</AdminReadState>
    </AdminDashboardPanel>
  );
}
