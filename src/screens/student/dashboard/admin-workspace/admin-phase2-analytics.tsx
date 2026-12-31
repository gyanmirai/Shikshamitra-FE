import type { GrantedPermission } from 'src/utils/permissions';
import type { IData, IColumn } from 'src/components/customizabaleTable/types';
import type { StudentModuleDashboardSection } from 'src/redux/student/dashboard/student-module-dashboard-types';
import type {
  AdminActivity,
  AdminTaskSummary,
  AdminDashboardInput,
  AdminDashboardModule,
  AdminDashboardPeriod,
  AdminAttendanceAnalytics,
  PrincipalEnrollmentGrowth,
  PrincipalAttendanceInsights,
} from 'src/redux/student/dashboard/student-admin-dashboard-api';

import { useState } from 'react';
import { fNumber } from 'src/utils/format-number';
import { parseDateOnly } from 'src/utils/date-only';
import { alpha, useTheme } from '@mui/material/styles';
import { Chart, useChart } from 'src/components/chart';
import CustomSelect from 'src/components/custom-select';
import CustomTooltip from 'src/components/custom-tooltip';
import { EmptyContent } from 'src/components/empty-content';
import { hasGrantedPermission } from 'src/utils/permissions';
import CustomizableTable from 'src/components/customizabaleTable';
import { Box, Card, Grid, Stack, Button, Typography, LinearProgress } from '@mui/material';
import { useGetStudentModuleDashboardClassStrengthQuery } from 'src/redux/student/dashboard/student-module-dashboard-api';
import {
  studentPaths,
  studentPermissions,
  studentVisibilityPermissions,
  studentAttendanceNotificationPermissions,
} from 'src/constants/student-menu';

import { dashboardSafeHref } from './admin-phase2-records';
import { scopedDashboardHref } from './admin-phase2-today';
import { AdminDashboardClasses } from './admin-dashboard-classes';
import { includesModule, activityLabels, liveDashboardOptions } from './admin-phase2-model';
import { PrincipalAbsenceChart, PrincipalEnrollmentChart } from './principal-phase2-insights';
import {
  AdminReadState,
  AdminDashboardPanel,
  DashboardActionLink,
  DashboardActionButton,
  DashboardWorkspaceLink,
  StudentDashboardMetricIcon,
} from './admin-dashboard-panel';

import type { AdminPreviewRequest } from './admin-phase2-preview';
import type { PrincipalReadState } from './principal-phase2-insights';
import type { StudentSectionQueries } from '../hooks/use-student-dashboard-sections';

type ReadState<T> = {
  currentData?: T;
  isFetching: boolean;
  isError: boolean;
  refetch: () => unknown;
};
const percent = (value: unknown) =>
  typeof value === 'number'
    ? `${value.toLocaleString(undefined, { maximumFractionDigits: 1 })}%`
    : '—';
const bucketLabel = (from: string, to: string) => {
  const start = parseDateOnly(from)?.format('DD MMM') ?? from;
  const end = parseDateOnly(to)?.format('DD MMM') ?? to;
  return from === to ? start : `${start} – ${end}`;
};

function ColumnsChart({
  categories,
  series,
  percentage = false,
  dateAxis = false,
  compact = false,
  onSelect,
}: {
  categories: string[];
  series: { name: string; data: (number | null)[] }[];
  percentage?: boolean;
  dateAxis?: boolean;
  compact?: boolean;
  onSelect?: (pointIndex: number, seriesIndex: number) => void;
}) {
  const theme = useTheme();
  const options = useChart({
    colors: [
      theme.palette.primary.main,
      theme.palette.grey[600],
      theme.palette.grey[500],
      theme.palette.grey[300],
    ],
    chart: { toolbar: { show: false }, animations: { enabled: false } },
    plotOptions: { bar: { horizontal: false, borderRadius: 3, columnWidth: '70%' } },
    dataLabels: {
      enabled: true,
      formatter: (v: number | null) =>
        v == null || (!percentage && v === 0) ? '' : percentage ? percent(v) : fNumber(v),
    },
    xaxis: {
      categories,
      labels: dateAxis
        ? { rotate: 0, formatter: (value: string) => String(value).replace(' – ', '<br/>– ') }
        : { rotate: -20 },
    },
    yaxis: {
      min: 0,
      ...(percentage ? { max: 100 } : {}),
      labels: { formatter: (v: number) => (percentage ? `${v}%` : fNumber(v)) },
    },
    legend: { show: series.length > 1, position: 'bottom', horizontalAlign: 'center' },
    tooltip: {
      y: {
        formatter: (v: number | null) =>
          v == null ? 'Unavailable' : percentage ? percent(v) : fNumber(v),
      },
    },
    highcharts: {
      chart: { animation: false, ...(dateAxis ? { spacing: [12, 8, 8, 8] } : {}) },
      yAxis: { allowDecimals: percentage, title: { text: '' } },
      ...(dateAxis
        ? {
            xAxis: {
              labels: {
                align: 'center',
                autoRotation: [0],
                rotation: 0,
                reserveSpace: true,
                style: { fontSize: theme.typography.pxToRem(11), textOverflow: 'none' },
              },
            },
            legend: {
              layout: 'horizontal',
              align: 'center',
              verticalAlign: 'bottom',
              alignColumns: !compact,
              itemDistance: compact ? 8 : 16,
              itemMarginTop: 3,
              itemMarginBottom: 3,
              symbolWidth: 10,
              padding: compact ? 2 : 4,
              ...(compact
                ? {
                    symbolPadding: 4,
                    itemStyle: { fontSize: theme.typography.pxToRem(11) },
                  }
                : {}),
              ...(!compact && series.length > 2 ? { width: 380, itemWidth: 190 } : {}),
            },
            responsive: {
              rules: [
                {
                  condition: { maxWidth: 410 },
                  chartOptions: {
                    legend: { width: '100%', itemWidth: undefined, layout: 'vertical' },
                  },
                },
              ],
            },
          }
        : {}),
      accessibility: { enabled: true },
      exporting: { enabled: false },
      plotOptions: {
        series: {
          animation: false,
          point: {
            events: {
              click(this: { index: number; series: { index: number } }) {
                // eslint-disable-next-line react/no-this-in-sfc -- Highcharts binds the clicked point.
                onSelect?.(this.index, this.series.index);
              },
            },
          },
        },
      },
    },
  });
  if (!categories.length || series.every((row) => !row.data.length))
    return <EmptyContent title="No data in this period" sx={{ py: 2 }} />;
  return (
    <Chart
      type="bar"
      options={options}
      series={series}
      height={compact ? 240 : dateAxis ? (series.length > 2 ? 290 : 260) : 220}
    />
  );
}

export function ActivityAnalytics({
  query,
  module,
  period,
  preview,
}: {
  query: ReadState<AdminActivity>;
  module: AdminDashboardModule;
  period: AdminDashboardPeriod;
  preview: (request: AdminPreviewRequest) => void;
}) {
  return (
    <AdminDashboardPanel
      title="Admissions activity"
      icon="mdi:chart-box-outline"
      description="Each milestone is counted on its own event date in the selected range."
    >
      <AdminReadState query={query}>
        {(data) => {
          const metrics = data.milestones.filter((item) =>
            includesModule(module, item.id === 'setupCompleted' ? 'onboarding' : 'admissions')
          );
          return (
            <Stack spacing={1}>
              <Grid container rowSpacing={0.5} columnSpacing={0} alignItems="stretch">
                {metrics.map((metric) => (
                  <Grid
                    key={metric.id}
                    size={{ xs: 6, sm: 12 / Math.max(1, metrics.length) }}
                    sx={{
                      minWidth: 0,
                      borderRight: { xs: 0, sm: 1 },
                      borderColor: 'divider',
                      '&:last-child': { borderRight: 0 },
                    }}
                  >
                    <CustomTooltip title={activityLabels[metric.id] ?? metric.label} describeChild>
                      <Button
                        fullWidth
                        size="small"
                        color="inherit"
                        variant="text"
                        onClick={() =>
                          preview({
                            kind: 'activity',
                            metric: metric.id,
                            label: metric.label,
                            period,
                            href: metric.href,
                          })
                        }
                        sx={{
                          textAlign: 'left',
                          alignItems: 'center',
                          justifyContent: 'flex-start',
                          gap: 0.75,
                          minWidth: 0,
                          minHeight: 44,
                          px: 1,
                          height: 1,
                        }}
                      >
                        <Typography
                          variant="subtitle1"
                          sx={{ flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}
                        >
                          {fNumber(metric.value)}
                        </Typography>
                        <Typography variant="caption" noWrap sx={{ minWidth: 0 }}>
                          {activityLabels[metric.id] ?? metric.label}
                        </Typography>
                      </Button>
                    </CustomTooltip>
                  </Grid>
                ))}
              </Grid>
              <ColumnsChart
                dateAxis
                compact
                categories={data.buckets.map((bucket) => bucketLabel(bucket.from, bucket.to))}
                series={metrics.map((metric) => ({
                  name: activityLabels[metric.id] ?? metric.label,
                  data: data.buckets.map(
                    (bucket) => bucket.values.find((item) => item.id === metric.id)?.value ?? null
                  ),
                }))}
                onSelect={(pointIndex, seriesIndex) => {
                  const bucket = data.buckets[pointIndex];
                  const metric = metrics[seriesIndex];
                  const value = bucket?.values.find((item) => item.id === metric?.id);
                  if (bucket && metric && value)
                    preview({
                      kind: 'activity',
                      metric: metric.id,
                      label: `${metric.label} · ${bucketLabel(bucket.from, bucket.to)}`,
                      period: { ...period, from: bucket.from, to: bucket.to },
                      href: value.href,
                    });
                }}
              />
            </Stack>
          );
        }}
      </AdminReadState>
    </AdminDashboardPanel>
  );
}

function Conversion({
  query,
  period,
  scopeQuery,
  preview,
}: {
  query: ReadState<AdminActivity>;
  period: AdminDashboardPeriod;
  scopeQuery: string;
  preview: (request: AdminPreviewRequest) => void;
}) {
  return (
    <AdminDashboardPanel
      title="Inquiry cohort conversion"
      icon="mdi:filter-outline"
      description="Unique inquiries created in the selected date range, followed through their submitted and finalized milestones as of the reported date. Stage widths show the workflow sequence."
    >
      <AdminReadState query={query}>
        {(data) => {
          const cohort = data.conversion;
          if (!cohort) return <EmptyContent title="Conversion unavailable" sx={{ py: 2 }} />;
          const levels = [
            { id: 'cohortInquiries', label: 'Inquiries', value: cohort.inquiries, width: '100%' },
            {
              id: 'cohortSubmitted',
              label: 'Applications submitted',
              value: cohort.submitted,
              width: '84%',
            },
            {
              id: 'cohortFinalized',
              label: 'Admissions finalized',
              value: cohort.finalized,
              width: '68%',
            },
          ];
          return (
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              alignItems="center"
              gap={2}
              sx={{ flex: 1, justifyContent: 'center', py: { xs: 1, sm: 0.5 }, minWidth: 0 }}
            >
              <Stack spacing={0.5} sx={{ flex: 1, width: 1, minWidth: 0 }} alignItems="center">
                {levels.map((level) => (
                  <Button
                    key={level.id}
                    color="inherit"
                    onClick={() =>
                      preview({
                        kind: 'activity',
                        metric: level.id,
                        label: level.label,
                        period,
                        href: scopedDashboardHref(
                          `${studentPaths.enrollment.inquiries}?dashboardActivity=${level.id}&activityFrom=${period.from}&activityTo=${period.to}`,
                          scopeQuery
                        ),
                      })
                    }
                    sx={{
                      width: level.width,
                      minWidth: 0,
                      minHeight: { xs: 56, sm: 64 },
                      bgcolor: (theme) => alpha(theme.palette.primary.main, 0.16),
                      color: 'text.primary',
                      borderRadius: 0,
                      clipPath: 'polygon(0 0, 100% 0, 92% 100%, 8% 100%)',
                      flexDirection: 'column',
                      px: 2,
                      '&:hover': { bgcolor: 'background.neutral' },
                    }}
                  >
                    <Typography variant="subtitle1">{fNumber(level.value)}</Typography>
                    <Typography variant="caption" textAlign="center">
                      {level.label}
                    </Typography>
                  </Button>
                ))}
              </Stack>
              <Stack
                alignItems="center"
                sx={{
                  flexShrink: 0,
                  alignSelf: { sm: 'stretch' },
                  justifyContent: 'center',
                }}
              >
                <Typography variant="h3">{percent(cohort.rate)}</Typography>
                <Typography variant="body2">Conversion</Typography>
                <Typography variant="caption" color="text.secondary">
                  As of{' '}
                  {parseDateOnly(cohort.asOf.slice(0, 10))?.format('DD MMM YYYY') ?? cohort.asOf}
                </Typography>
              </Stack>
            </Stack>
          );
        }}
      </AdminReadState>
    </AdminDashboardPanel>
  );
}

export function ApplicationsByStage({ query }: { query: ReadState<AdminActivity> }) {
  const [selectedId, setSelectedId] = useState('');
  const workflows = query.currentData?.workflows ?? [];
  const selected = workflows.find((workflow) => workflow.id === selectedId) ?? workflows[0];
  const largestStage = Math.max(1, ...(selected?.stages.map((stage) => stage.value) ?? []));
  const columns: IColumn[] = [
    { id: 'label', label: 'Stage', minWidth: 130, rowHeader: true },
    {
      id: 'value',
      label: 'Applications',
      align: 'right',
      render: (value: number) => (
        <Stack direction="row" alignItems="center" gap={1}>
          <LinearProgress
            variant="determinate"
            value={(value / largestStage) * 100}
            sx={{ minWidth: 40, width: 1, height: 6, borderRadius: 1 }}
          />
          <Typography variant="subtitle2">{fNumber(value)}</Typography>
        </Stack>
      ),
    },
    {
      id: 'averageDays',
      label: 'Avg. time',
      align: 'right',
      render: (value: number | null) =>
        typeof value !== 'number'
          ? '—'
          : `${value.toLocaleString(undefined, { maximumFractionDigits: 1 })} d`,
    },
    {
      id: 'action',
      label: 'Action',
      align: 'right',
      render: (_value: unknown, row: IData) => (
        <DashboardActionLink
          href={dashboardSafeHref(row.href)}
          label={`View ${row.label} applications`}
        />
      ),
    },
  ].map((c) => ({ ...c, isSort: false, isFilter: false }) as IColumn);
  return (
    <AdminDashboardPanel
      title="Applications by stage"
      icon="mdi:layers-outline"
      description="Current application count for the selected workflow and academic scope."
      action={
        selected && (
          <Box sx={{ width: { xs: '100%', sm: 240 }, maxWidth: 1 }}>
            <CustomSelect
              label="Workflow"
              multiple={false}
              value={selected.id}
              options={workflows.map((workflow) => ({
                id: workflow.id,
                name: `${workflow.name} (v${workflow.version})`,
              }))}
              labelKey="name"
              valueKey="id"
              onChange={(value) => setSelectedId(String(value))}
            />
          </Box>
        )
      }
      actionFullWidthOnMobile
    >
      <AdminReadState query={query}>
        {() =>
          selected ? (
            <CustomizableTable
              variant="compact"
              tableId="student-phase2-stages"
              tableTitle="Applications by stage"
              columns={columns}
              data={selected.stages}
              getRowKey={(row) => row.id}
              isSearch={false}
              isFilter={false}
              isPagination={false}
              showToolbar={false}
              showCheckbox={false}
              isShowedDense={false}
              noDataText="No application stages available."
              wrapperProps={{ sx: { flex: '0 0 auto', minHeight: 0 } }}
              tableContainerProps={{
                sx: {
                  flex: '0 0 auto',
                  height: 'auto',
                  maxHeight: selected.stages.length
                    ? Math.min(320, (selected.stages.length + 1) * 48)
                    : 240,
                },
              }}
            />
          ) : (
            <EmptyContent title="Admission stages are unavailable" sx={{ py: 2 }} />
          )
        }
      </AdminReadState>
    </AdminDashboardPanel>
  );
}

const taskQueue: Record<string, string> = {
  gr: 'onboarding-gr-number',
  roll: 'onboarding-roll-number',
  division: 'onboarding-division',
  documents: 'onboarding-documents',
  credentials: 'onboarding-credentials',
  ready: 'onboarding-ready',
};

export function OnboardingChart({
  query,
  permissions,
  preview,
}: {
  query: ReadState<StudentModuleDashboardSection>;
  permissions: GrantedPermission[];
  preview: (request: AdminPreviewRequest) => void;
}) {
  return (
    <AdminDashboardPanel
      title="Onboarding bottlenecks"
      icon="mdi:clipboard-check-outline"
      description="Current cases by incomplete setup requirement. A case can have multiple outstanding tasks."
    >
      <AdminReadState query={query}>
        {(data) => {
          const tasks = (data.onboardingTasks ?? [])
            .filter((item) => hasGrantedPermission(permissions, item.permission))
            .toSorted((a, b) => b.value - a.value);
          if (!tasks.length)
            return <EmptyContent title="No setup requirements available" sx={{ py: 2 }} />;
          const largestCount = Math.max(1, ...tasks.map((item) => item.value));
          return (
            <Stack divider={<Box sx={{ borderBottom: 1, borderColor: 'divider' }} />}>
              {tasks.map((item) => (
                <Box
                  key={item.id}
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: {
                      xs: 'minmax(0, 1fr) auto auto',
                      sm: 'minmax(140px, 1fr) minmax(80px, 1.4fr) minmax(32px, auto) auto',
                    },
                    alignItems: 'center',
                    gap: 1,
                    py: 0.5,
                  }}
                >
                  <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                    {item.label}
                  </Typography>
                  <LinearProgress
                    aria-label={item.label}
                    aria-valuetext={`${fNumber(item.value)} pending cases`}
                    variant="determinate"
                    value={(item.value / largestCount) * 100}
                    sx={{
                      height: 7,
                      borderRadius: 1,
                      gridColumn: { xs: '1 / -1', sm: 'auto' },
                      gridRow: { xs: 2, sm: 'auto' },
                    }}
                  />
                  <Typography
                    variant="subtitle2"
                    textAlign="right"
                    sx={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {fNumber(item.value)}
                  </Typography>
                  {taskQueue[item.id] && (
                    <DashboardActionButton
                      label={`View ${item.label}: ${fNumber(item.value)} cases`}
                      onClick={() =>
                        preview({
                          kind: 'queue',
                          queue: taskQueue[item.id],
                          label: item.label,
                          href: item.href,
                        })
                      }
                    />
                  )}
                </Box>
              ))}
            </Stack>
          );
        }}
      </AdminReadState>
    </AdminDashboardPanel>
  );
}

export function AttendanceAnalytics({
  query,
  trendOnly = false,
}: {
  query: ReadState<AdminAttendanceAnalytics>;
  trendOnly?: boolean;
}) {
  const columns: IColumn[] = [
    {
      id: 'className',
      label: 'Class',
      rowHeader: true,
      render: (_value: unknown, row: IData) =>
        [row.className, row.divisionName].filter(Boolean).join(' · '),
    },
    { id: 'coverage', label: 'Coverage', align: 'right', render: percent },
    { id: 'attendanceRate', label: 'Attendance', align: 'right', render: percent },
    {
      id: 'action',
      label: 'Action',
      align: 'right',
      render: (_value: unknown, row: IData) => (
        <DashboardActionLink
          href={dashboardSafeHref(row.href)}
          label={`View attendance for ${row.className}`}
        />
      ),
    },
  ].map((c) => ({ ...c, isSort: false, isFilter: false }) as IColumn);
  return (
    <>
      <Grid size={{ xs: 12, lg: 6 }}>
        <AdminDashboardPanel
          title="Attendance trend"
          icon="mdi:calendar-check-outline"
          description="Attendance is unavailable when expected register coverage is incomplete. Register completion uses expected registers."
          action={
            <DashboardWorkspaceLink
              href={dashboardSafeHref(query.currentData?.reportHref)}
              label="View attendance details"
              text="View details"
              icon="mdi:arrow-right"
            />
          }
        >
          <AdminReadState query={query}>
            {(data) => (
              <Stack spacing={1}>
                <ColumnsChart
                  dateAxis
                  categories={data.points.map((row) => bucketLabel(row.from, row.to))}
                  series={[
                    {
                      name: 'Registers submitted',
                      data: data.points.map((row) => row.registerCompletion),
                    },
                    { name: 'Attendance rate', data: data.points.map((row) => row.attendanceRate) },
                  ]}
                  percentage
                />
                {data.points.some((row) => row.attendanceRate == null) && (
                  <Typography variant="caption" color="text.secondary">
                    — Attendance unavailable for incomplete or unscheduled periods
                  </Typography>
                )}
              </Stack>
            )}
          </AdminReadState>
        </AdminDashboardPanel>
      </Grid>
      {!trendOnly && (
        <Grid size={{ xs: 12, lg: 6 }}>
          <AdminDashboardPanel
            title="Attendance by class"
            icon="mdi:account-group-outline"
            action={
              <DashboardWorkspaceLink
                href={dashboardSafeHref(query.currentData?.reportHref)}
                label="View class attendance"
                text="View details"
                icon="mdi:arrow-right"
              />
            }
          >
            <AdminReadState query={query}>
              {(data) => (
                <CustomizableTable
                  variant="compact"
                  tableId="student-phase2-attendance-classes"
                  tableTitle="Attendance by class"
                  columns={columns}
                  data={data.classes}
                  getRowKey={(row) => `${row.standardId}:${row.divisionId ?? ''}`}
                  isSearch={false}
                  isFilter={false}
                  isPagination={false}
                  showToolbar={false}
                  showCheckbox={false}
                  isShowedDense={false}
                  noDataText="No attendance records in this period."
                  tableContainerProps={{
                    sx: {
                      flex: '0 0 auto',
                      height: 'auto',
                      maxHeight: data.classes.length
                        ? Math.min(320, (data.classes.length + 1) * 48)
                        : 240,
                    },
                  }}
                />
              )}
            </AdminReadState>
          </AdminDashboardPanel>
        </Grid>
      )}
    </>
  );
}

function StudentDistribution({ scope }: { scope: AdminDashboardInput }) {
  const query = useGetStudentModuleDashboardClassStrengthQuery(scope, liveDashboardOptions);
  const data = query.currentData?.items;
  const available = Boolean(
    data?.length &&
    data.every(
      (row) =>
        typeof row.boys === 'number' &&
        typeof row.girls === 'number' &&
        typeof row.notRecorded === 'number' &&
        typeof row.otherRecorded === 'number'
    )
  );
  const theme = useTheme();
  const items = [
    { label: 'Boys', key: 'boys', color: theme.palette.primary.main },
    { label: 'Girls', key: 'girls', color: theme.palette.grey[600] },
    { label: 'Not recorded', key: 'notRecorded', color: theme.palette.grey[300] },
    { label: 'Other recorded', key: 'otherRecorded', color: theme.palette.grey[400] },
  ] as const;
  const counts = items
    .map((item) => ({
      ...item,
      value: available ? data!.reduce((sum, row) => sum + (row[item.key] ?? 0), 0) : 0,
    }))
    .filter((item) => item.key !== 'otherRecorded' || item.value > 0);
  const total = data?.reduce((sum, row) => sum + row.totalStudents, 0);
  const options = useChart({
    labels: counts.map((row) => row.label),
    colors: counts.map((row) => row.color),
    legend: { show: false },
    dataLabels: { enabled: false },
    plotOptions: { pie: { donut: { size: '78%', labels: { total: { show: false } } } } },
    chart: { animations: { enabled: false } },
    highcharts: { accessibility: { enabled: true }, exporting: { enabled: false } },
  });
  return (
    <AdminDashboardPanel
      title="Student distribution"
      icon="mdi:account-group-outline"
      action={
        <Typography variant="caption" color="text.secondary">
          Current
        </Typography>
      }
    >
      <AdminReadState query={query}>
        {() =>
          available && total ? (
            <Stack direction={{ xs: 'column', sm: 'row' }} alignItems="center" gap={1.5}>
              <Box sx={{ width: 156, height: 156, position: 'relative' }}>
                <Chart
                  type="donut"
                  options={options}
                  series={counts.map((row) => row.value)}
                  height={156}
                />
                <Stack
                  sx={{
                    position: 'absolute',
                    inset: 0,
                    alignItems: 'center',
                    justifyContent: 'center',
                    pointerEvents: 'none',
                  }}
                >
                  <Typography variant="h6">{fNumber(total)}</Typography>
                  <Typography variant="caption">Total students</Typography>
                </Stack>
              </Box>
              <Stack flex={1} width={1}>
                {counts.map((row) => (
                  <Stack
                    key={row.label}
                    direction="row"
                    alignItems="center"
                    gap={1}
                    sx={{ py: 0.5 }}
                  >
                    <Box sx={{ width: 10, height: 10, bgcolor: row.color, borderRadius: 0.5 }} />
                    <Typography variant="body2" sx={{ flex: 1 }}>
                      {row.label}
                    </Typography>
                    <Typography variant="subtitle2">{fNumber(row.value)}</Typography>
                  </Stack>
                ))}
              </Stack>
            </Stack>
          ) : (
            <EmptyContent
              title={
                data?.length
                  ? 'Distribution unavailable'
                  : 'No active class placements match this scope.'
              }
              sx={{ py: 2 }}
            />
          )
        }
      </AdminReadState>
    </AdminDashboardPanel>
  );
}

function PrincipalSetupStatus({
  query,
  permissions,
  preview,
}: {
  query: ReadState<StudentModuleDashboardSection>;
  permissions: GrantedPermission[];
  preview: (request: AdminPreviewRequest) => void;
}) {
  return (
    <AdminDashboardPanel
      title="Student setup status"
      icon="mdi:clipboard-check-outline"
      description="Ready and overdue cases are subsets of pending student setup."
    >
      <AdminReadState query={query}>
        {(data) => {
          const items = [
            {
              metric: data.metrics.find((item) => item.id === 'setup'),
              label: 'Pending',
              queue: 'snapshot-setup',
            },
            {
              metric: data.metrics.find((item) => item.id === 'ready'),
              label: 'Ready for activation',
              queue: 'onboarding-ready',
            },
            {
              metric: data.workGroups?.find((item) => item.id === 'overdueSetup'),
              label: 'Overdue',
              queue: 'setup-overdue',
            },
          ].filter(
            (item) => item.metric && hasGrantedPermission(permissions, item.metric.permission)
          );
          const total = items.find((item) => item.queue === 'snapshot-setup')?.metric?.value ?? 0;
          return items.length ? (
            <Stack spacing={1.5}>
              {items.map(
                ({ metric, label, queue }) =>
                  metric && (
                    <Stack direction="row" alignItems="center" gap={1} key={queue}>
                      <Typography variant="body2" sx={{ flexBasis: { xs: 110, sm: 150 } }}>
                        {label}
                      </Typography>
                      <LinearProgress
                        aria-label={label}
                        variant="determinate"
                        value={total ? Math.min(100, (metric.value / total) * 100) : 0}
                        sx={{ flex: 1, height: 8, borderRadius: 1 }}
                      />
                      <Typography variant="subtitle2">{fNumber(metric.value)}</Typography>
                      <DashboardActionButton
                        label={`View ${label}`}
                        onClick={() => preview({ kind: 'queue', queue, label, href: metric.href })}
                      />
                    </Stack>
                  )
              )}
            </Stack>
          ) : (
            <EmptyContent title="No student setup data" />
          );
        }}
      </AdminReadState>
    </AdminDashboardPanel>
  );
}

export function AdminPhase2Analytics({
  scope,
  scopeQuery,
  module,
  permissions,
  queries,
  activity,
  attendance,
  tasks,
  period,
  directoryHref,
  preview,
  principal = false,
  insights,
  enrollmentGrowth,
  openInsightQueue,
}: {
  scope: AdminDashboardInput;
  scopeQuery: string;
  module: AdminDashboardModule;
  permissions: GrantedPermission[];
  queries: StudentSectionQueries;
  activity: ReadState<AdminActivity>;
  attendance: ReadState<AdminAttendanceAnalytics>;
  tasks: ReadState<AdminTaskSummary>;
  period: AdminDashboardPeriod;
  directoryHref?: string;
  preview: (request: AdminPreviewRequest) => void;
  principal?: boolean;
  insights?: PrincipalReadState<PrincipalAttendanceInsights>;
  enrollmentGrowth?: PrincipalReadState<PrincipalEnrollmentGrowth>;
  openInsightQueue?: (queue: string) => void;
}) {
  const records = includesModule(module, 'records') && Boolean(directoryHref);
  const admission = includesModule(module, 'admissions') && !queries.admissions.isUninitialized;
  const setup = includesModule(module, 'onboarding') && !queries.admissions.isUninitialized;
  const attendanceAllowed =
    includesModule(module, 'attendance') &&
    hasGrantedPermission(permissions, studentPermissions.attendance.reports) &&
    hasGrantedPermission(permissions, studentVisibilityPermissions.attendance);
  const reports = [
    {
      module: 'admissions',
      label: 'Admission reports',
      path: studentPaths.enrollment.reports,
      permission: studentPermissions.enrollment.reports.view,
      visibility: studentVisibilityPermissions.admissions,
    },
    {
      module: 'records',
      label: 'Student reports',
      path: studentPaths.records.reports,
      permission: studentPermissions.records.reports,
      visibility: studentVisibilityPermissions.records,
    },
    {
      module: 'attendance',
      label: 'Attendance reports',
      path: studentPaths.attendance.reports,
      permission: studentPermissions.attendance.reports,
      visibility: studentVisibilityPermissions.attendance,
    },
    {
      module: 'notification',
      label: 'Notification delivery history',
      path: `${studentPaths.notification}?view=history`,
      permission: studentAttendanceNotificationPermissions.view,
      visibility: studentVisibilityPermissions.notification,
    },
  ] as const;
  const allowedReports = reports.filter(
    (r) =>
      includesModule(module, r.module) &&
      hasGrantedPermission(permissions, r.permission) &&
      hasGrantedPermission(permissions, r.visibility)
  );
  if (principal)
    return (
      <Grid container spacing={1.5} alignItems="stretch">
        {attendanceAllowed && <AttendanceAnalytics query={attendance} />}
        {insights &&
          insights.currentData?.repeatedAbsenceDetailsVisible !== false &&
          openInsightQueue && (
            <Grid size={{ xs: 12, lg: enrollmentGrowth ? 6 : 12 }}>
              <PrincipalAbsenceChart query={insights} openQueue={openInsightQueue} />
            </Grid>
          )}
        {enrollmentGrowth && (
          <Grid size={{ xs: 12, lg: insights ? 6 : 12 }}>
            <PrincipalEnrollmentChart query={enrollmentGrowth} />
          </Grid>
        )}
        {(admission || setup) && (
          <Grid size={{ xs: 12, lg: admission ? 7 : 12 }}>
            <ActivityAnalytics query={activity} module={module} period={period} preview={preview} />
          </Grid>
        )}
        {admission && (
          <Grid size={{ xs: 12, lg: 5 }}>
            <Conversion
              query={activity}
              period={period}
              scopeQuery={scopeQuery}
              preview={preview}
            />
          </Grid>
        )}
        {setup && (
          <Grid size={{ xs: 12, lg: records ? 6 : 12 }}>
            <PrincipalSetupStatus
              query={queries.admissions}
              permissions={permissions}
              preview={preview}
            />
          </Grid>
        )}
        {records && (
          <>
            <Grid size={{ xs: 12, lg: setup ? 6 : 12 }}>
              <StudentDistribution scope={scope} />
            </Grid>
            <Grid size={12}>
              <AdminDashboardClasses
                compact
                identityKey={scope.identityKey}
                academicYearId={scope.academicYearId}
                scope={scope}
                directoryHref={directoryHref!}
              />
            </Grid>
          </>
        )}
        {!admission && !setup && !attendanceAllowed && !records && (
          <EmptyContent title="No analytics available for this module" />
        )}
      </Grid>
    );
  return (
    <Grid container spacing={1.5} alignItems="stretch">
      {(admission || setup) && (
        <Grid size={{ xs: 12, lg: admission ? 7 : 12 }}>
          <ActivityAnalytics query={activity} module={module} period={period} preview={preview} />
        </Grid>
      )}
      {admission && (
        <Grid size={{ xs: 12, lg: 5 }}>
          <Conversion query={activity} period={period} scopeQuery={scopeQuery} preview={preview} />
        </Grid>
      )}
      {admission && (
        <Grid size={{ xs: 12, lg: setup ? 6 : 12 }}>
          <ApplicationsByStage query={activity} />
        </Grid>
      )}
      {setup && (
        <Grid size={{ xs: 12, lg: admission ? 6 : 12 }}>
          <OnboardingChart query={queries.admissions} permissions={permissions} preview={preview} />
        </Grid>
      )}
      {attendanceAllowed && <AttendanceAnalytics query={attendance} />}
      {records && (
        <>
          <Grid size={{ xs: 12, lg: 5 }}>
            <StudentDistribution scope={scope} />
          </Grid>
          <Grid size={{ xs: 12, lg: 7 }}>
            <AdminDashboardClasses
              compact
              identityKey={scope.identityKey}
              academicYearId={scope.academicYearId}
              scope={scope}
              directoryHref={directoryHref!}
            />
          </Grid>
          <Grid size={{ xs: 12, lg: allowedReports.length ? 5 : 12 }}>
            <AdminDashboardPanel
              title="Student record completeness"
              icon="mdi:file-document-outline"
            >
              <AdminReadState query={tasks}>
                {(data) => (
                  <Grid container spacing={1}>
                    {data.queues
                      .filter((q) => q.id === 'details-pending' || q.id === 'house-unassigned')
                      .map((q) => (
                        <Grid key={q.id} size={{ xs: 12, sm: 6 }}>
                          <Card
                            variant="outlined"
                            sx={{ p: 1, display: 'flex', alignItems: 'center', gap: 1 }}
                          >
                            <StudentDashboardMetricIcon icon="mdi:file-document-outline" />
                            <Stack flex={1}>
                              <Typography variant="body2">{q.label}</Typography>
                              <Typography variant="h6">{fNumber(q.count)}</Typography>
                            </Stack>
                            <DashboardActionButton
                              label={`View ${q.label}`}
                              onClick={() =>
                                preview({
                                  kind: 'queue',
                                  queue: q.id,
                                  label: q.label,
                                  href: q.href,
                                })
                              }
                            />
                          </Card>
                        </Grid>
                      ))}
                  </Grid>
                )}
              </AdminReadState>
            </AdminDashboardPanel>
          </Grid>
        </>
      )}
      {allowedReports.length > 0 && (
        <Grid size={{ xs: 12, lg: records ? 7 : 12 }}>
          <AdminDashboardPanel title="Reports and delivery history" icon="mdi:chart-box-outline">
            <Stack direction="row" gap={1} flexWrap="wrap">
              {allowedReports.map((report) => (
                <DashboardWorkspaceLink
                  key={report.path}
                  href={scopedDashboardHref(report.path, scopeQuery)}
                  label={report.label}
                  text={report.label}
                  icon="mdi:file-document-outline"
                />
              ))}
            </Stack>
          </AdminDashboardPanel>
        </Grid>
      )}
      {!admission && !setup && !attendanceAllowed && !records && !allowedReports.length && (
        <EmptyContent title="No analytics available for this module" />
      )}
    </Grid>
  );
}
