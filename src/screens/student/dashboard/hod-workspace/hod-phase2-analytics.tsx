import type { IData, IColumn } from 'src/components/customizabaleTable/types';
import type {
  HodDashboardRow,
  HodStudentDashboard,
} from 'src/redux/student/dashboard/student-module-dashboard-types';

import { useMemo, useState } from 'react';
import { useTheme } from '@mui/material/styles';
import { formatDateOnly } from 'src/utils/date-only';
import { Chart, useChart } from 'src/components/chart';
import { fNumber, fPercent } from 'src/utils/format-number';
import { EmptyContent } from 'src/components/empty-content';
import CustomizableTable from 'src/components/customizabaleTable';
import { Card, Grid, Stack, Typography, LinearProgress } from '@mui/material';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';

import { HodDashboardProgress } from './hod-dashboard-progress';
import { hodRowKey, hodClasses, hodClassKey } from './hod-dashboard-data';
import {
  AdminDashboardPanel,
  DashboardActionButton,
  StudentDashboardMetricIcon,
} from '../admin-workspace/admin-dashboard-panel';

type Queue = 'registers' | 'syllabus' | 'evaluations';
type TrendPoint = NonNullable<HodStudentDashboard['attendanceTrend']>[number];
type Count = number | null;

const count = (value: Count) => (value == null ? '—' : fNumber(value));
const total = (values: (number | null | undefined)[]): Count =>
  values.some((value) => value == null)
    ? null
    : values.reduce<number>((sum, value) => sum + (value ?? 0), 0);
const fraction = (completed: Count, expected: Count) =>
  completed == null || expected == null ? '—' : `${count(completed)}/${count(expected)}`;

const chartHeight = 224;
const tableOptions = {
  variant: 'compact',
  isShowedDense: false,
  isSearch: false,
  isFilter: false,
  showToolbar: false,
  showCheckbox: false,
  wrapperProps: { sx: { boxShadow: 'none' } },
} as const;

function unavailableCount(values: (number | null | undefined)[]) {
  return values.some((value) => value == null);
}

type SubjectMetrics = {
  id: string;
  label: string;
  completed: Count;
  totalChapters: Count;
  remaining: Count;
  pending: Count;
};

function groupSubjects(rows: HodDashboardRow[]): SubjectMetrics[] {
  const groups = new Map<string, HodDashboardRow[]>();
  rows.forEach((row) => {
    const id = `${row.subjectId}:${row.mediumId}`;
    const group = groups.get(id) ?? [];
    group.push(row);
    groups.set(id, group);
  });
  const labelCounts = new Map<string, number>();
  groups.forEach(([row]) =>
    labelCounts.set(row.subjectName, (labelCounts.get(row.subjectName) ?? 0) + 1)
  );
  return Array.from(groups, ([id, group]) => {
    const row = group[0];
    const context = [row.boardName, row.mediumName].filter(Boolean).join(' · ');
    const completed = total(group.map((item) => item.completedChapters));
    const totalChapters = total(group.map((item) => item.totalChapters));
    return {
      id,
      label:
        (labelCounts.get(row.subjectName) ?? 0) > 1 && context
          ? `${row.subjectName} · ${context}`
          : row.subjectName,
      completed,
      totalChapters,
      remaining: completed == null || totalChapters == null ? null : totalChapters - completed,
      pending: total(group.map((item) => item.pendingEvaluations)),
    };
  }).sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));
}

function RegisterTrendChart({ points }: { points: TrendPoint[] }) {
  const theme = useTheme();
  const series = useMemo(
    () => [
      { name: 'Registers submitted', data: points.map((point) => point.submittedRegisters) },
      { name: 'Registers expected', data: points.map((point) => point.expectedRegisters) },
    ],
    [points]
  );
  const options = useChart({
    colors: [theme.palette.primary.main, theme.palette.grey[500]],
    chart: { toolbar: { show: false }, animations: { enabled: false } },
    xaxis: { categories: points.map((point) => formatDateOnly(point.date, 'D MMM')) },
    yaxis: { min: 0, labels: { formatter: (value: number) => fNumber(value) } },
    plotOptions: { bar: { horizontal: false, borderRadius: 2, columnWidth: '65%' } },
    dataLabels: { enabled: points.length <= 12, formatter: (value: Count) => count(value) },
    legend: { show: true, position: 'bottom', horizontalAlign: 'center' },
    tooltip: {
      y: { formatter: (value: Count) => (value == null ? 'Unavailable' : fNumber(value)) },
    },
    highcharts: {
      chart: { animation: false },
      accessibility: { enabled: true },
      yAxis: { allowDecimals: false, title: { text: '' } },
      exporting: { enabled: false },
      xAxis: { labels: { rotation: points.length > 12 ? -35 : 0 } },
    },
  });
  const hasConfirmedCoverage = points.some(
    ({ expectedRegisters, submittedRegisters }) =>
      expectedRegisters != null && submittedRegisters != null
  );
  const hasUnknownCoverage = points.some(
    ({ expectedRegisters, submittedRegisters }) =>
      expectedRegisters == null || submittedRegisters == null
  );
  if (!hasConfirmedCoverage)
    return (
      <EmptyContent
        title="No confirmed register coverage in this period"
        sx={{ minHeight: chartHeight, py: 2 }}
      />
    );
  if (!hasUnknownCoverage && points.every(({ expectedRegisters }) => expectedRegisters === 0))
    return (
      <EmptyContent
        title="No registers scheduled in this period"
        sx={{ minHeight: chartHeight, py: 2 }}
      />
    );
  return (
    <Stack>
      <Chart type="bar" options={options} series={series} height={chartHeight} />
      {hasUnknownCoverage && (
        <Typography variant="caption" color="text.secondary">
          Register coverage is unavailable for some dates.
        </Typography>
      )}
    </Stack>
  );
}

function SyllabusSubjectChart({ subjects }: { subjects: SubjectMetrics[] }) {
  const theme = useTheme();
  const series = useMemo(
    () => [
      {
        name: 'Completed',
        data: subjects.map((subject) => (subject.remaining == null ? null : subject.completed)),
      },
      { name: 'Remaining', data: subjects.map((subject) => subject.remaining) },
    ],
    [subjects]
  );
  const options = useChart({
    colors: [theme.palette.primary.main, theme.palette.grey[500]],
    chart: { stacked: true, toolbar: { show: false }, animations: { enabled: false } },
    xaxis: { categories: subjects.map((subject) => subject.label) },
    yaxis: { min: 0, labels: { formatter: (value: number) => fNumber(value) } },
    plotOptions: { bar: { horizontal: true, borderRadius: 2, barHeight: '60%' } },
    dataLabels: {
      enabled: true,
      formatter: (value: Count) => (value == null || value === 0 ? '' : fNumber(value)),
    },
    legend: { show: true, horizontalAlign: 'center', position: 'bottom' },
    tooltip: {
      y: { formatter: (value: Count) => (value == null ? 'Unavailable' : fNumber(value)) },
    },
    highcharts: {
      chart: { animation: false },
      accessibility: { enabled: true },
      exporting: { enabled: false },
      yAxis: { allowDecimals: false, title: { text: '' } },
    },
  });
  if (!subjects.some((subject) => subject.remaining != null && (subject.totalChapters ?? 0) > 0))
    return (
      <EmptyContent title="No available syllabus chapters" sx={{ minHeight: chartHeight, py: 2 }} />
    );
  return (
    <Stack>
      <Chart
        type="bar"
        options={options}
        series={series}
        height={Math.max(chartHeight, subjects.length * 34 + 65)}
      />
      {unavailableCount(subjects.map((subject) => subject.remaining)) && (
        <Typography variant="caption" color="text.secondary">
          Syllabus progress is unavailable for some subjects.
        </Typography>
      )}
    </Stack>
  );
}

function EvaluationBacklogChart({ subjects }: { subjects: SubjectMetrics[] }) {
  const theme = useTheme();
  const series = useMemo(
    () => [{ name: 'Pending evaluations', data: subjects.map((subject) => subject.pending) }],
    [subjects]
  );
  const options = useChart({
    colors: [theme.palette.primary.main],
    chart: { toolbar: { show: false }, animations: { enabled: false } },
    xaxis: { categories: subjects.map((subject) => subject.label) },
    yaxis: { min: 0, labels: { formatter: (value: number) => fNumber(value) } },
    plotOptions: { bar: { horizontal: false, borderRadius: 2, columnWidth: '50%' } },
    dataLabels: { enabled: true, formatter: (value: Count) => count(value) },
    legend: { show: false },
    tooltip: {
      y: { formatter: (value: Count) => (value == null ? 'Unavailable' : fNumber(value)) },
    },
    highcharts: {
      chart: { animation: false },
      accessibility: { enabled: true },
      exporting: { enabled: false },
      yAxis: { allowDecimals: false, title: { text: '' } },
      xAxis: { labels: { rotation: subjects.length > 5 ? -30 : 0 } },
    },
  });
  const hasUnknown = unavailableCount(subjects.map((subject) => subject.pending));
  if (!subjects.some((subject) => (subject.pending ?? 0) > 0))
    return (
      <EmptyContent
        title={
          hasUnknown ? 'No confirmed evaluation backlog' : 'No pending evaluations in this scope'
        }
        sx={{ minHeight: chartHeight, py: 2 }}
      />
    );
  return (
    <Stack>
      <Chart type="bar" options={options} series={series} height={chartHeight} />
      {hasUnknown && (
        <Typography variant="caption" color="text.secondary">
          Evaluation counts are unavailable for some subjects.
        </Typography>
      )}
    </Stack>
  );
}

function RegisterCoverageDialog({
  points,
  onClose,
  onOpenDate,
}: {
  points: TrendPoint[];
  onClose: () => void;
  onOpenDate: (date: string) => void;
}) {
  const columns: IColumn[] = [
    {
      id: 'date',
      label: 'School date',
      rowHeader: true,
      render: (value: string) => formatDateOnly(value, 'D MMM YYYY'),
    },
    { id: 'submittedRegisters', label: 'Submitted', align: 'right', render: count },
    { id: 'expectedRegisters', label: 'Expected', align: 'right', render: count },
    {
      id: 'action',
      label: 'Action',
      align: 'right',
      render: (_value: unknown, row: IData) =>
        row.expectedRegisters !== 0 && (
          <DashboardActionButton
            label={`View registers for ${formatDateOnly(row.date, 'D MMM YYYY')}`}
            onClick={() => {
              onClose();
              onOpenDate(row.date);
            }}
          />
        ),
    },
  ];
  return (
    <CustomDialog
      open
      handleClose={onClose}
      title="Register coverage by date"
      maxWidth="sm"
      hasForm={false}
      guardUnsavedChanges={false}
    >
      <DialogScrollContent>
        <CustomizableTable
          {...tableOptions}
          tableId="hod-analytics-register-coverage"
          tableTitle="Register coverage by date"
          columns={columns.map((column) => ({ ...column, isSort: false, isFilter: false }))}
          data={points}
          summaryRow={
            points.length
              ? {
                  label: 'Total',
                  values: {
                    submittedRegisters: count(
                      total(points.map((point) => point.submittedRegisters))
                    ),
                    expectedRegisters: count(total(points.map((point) => point.expectedRegisters))),
                  },
                }
              : undefined
          }
          getRowKey={(row) => row.date}
          isPagination={points.length > 10}
          noDataText="No register coverage available for these dates."
        />
      </DialogScrollContent>
    </CustomDialog>
  );
}

const syllabusColumns: IColumn[] = [
  { id: 'label', label: 'Subject', rowHeader: true, minWidth: 120 },
  { id: 'completed', label: 'Completed', align: 'right', render: count },
  { id: 'remaining', label: 'Remaining', align: 'right', render: count },
  { id: 'totalChapters', label: 'Total chapters', align: 'right', render: count },
].map((column) => ({ ...column, isSort: false, isFilter: false })) as IColumn[];

function SyllabusDetailsDialog({
  subjects,
  onClose,
}: {
  subjects: SubjectMetrics[];
  onClose: () => void;
}) {
  return (
    <CustomDialog
      open
      handleClose={onClose}
      title="Syllabus progress by subject"
      maxWidth="sm"
      hasForm={false}
      guardUnsavedChanges={false}
    >
      <DialogScrollContent>
        <CustomizableTable
          {...tableOptions}
          tableId="hod-analytics-syllabus-subjects"
          tableTitle="Syllabus progress by subject"
          columns={syllabusColumns}
          data={subjects}
          summaryRow={
            subjects.length
              ? {
                  label: 'Total',
                  values: {
                    completed: count(total(subjects.map((subject) => subject.completed))),
                    remaining: count(total(subjects.map((subject) => subject.remaining))),
                    totalChapters: count(total(subjects.map((subject) => subject.totalChapters))),
                  },
                }
              : undefined
          }
          getRowKey={(row) => row.id}
          isPagination={subjects.length > 10}
          noDataText="No syllabus progress available in this scope."
        />
      </DialogScrollContent>
    </CustomDialog>
  );
}

function BehindChaptersTable({
  rows,
  search,
  refreshing,
  onOpenClass,
}: {
  rows: HodDashboardRow[];
  search: string;
  refreshing: boolean;
  onOpenClass: (row: HodDashboardRow) => void;
}) {
  const classLabels = new Map(hodClasses(rows).map(({ id, label }) => [id, label]));
  const normalizedSearch = search.trim().toLowerCase();
  const behind = rows.filter((row) => {
    if (!(row.behindChapters && row.behindChapters > 0)) return false;
    const fields = [
      classLabels.get(hodClassKey(row)),
      row.subjectName,
      row.boardName,
      row.mediumName,
      ...(row.teachers ?? []).map((teacher) => teacher.name),
    ];
    return (
      !normalizedSearch || fields.some((field) => field?.toLowerCase().includes(normalizedSearch))
    );
  });
  const columns: IColumn[] = [
    {
      id: 'standardName',
      label: 'Class / Division',
      rowHeader: true,
      minWidth: 120,
      render: (_value: unknown, row: IData) => classLabels.get(hodClassKey(row as HodDashboardRow)),
    },
    { id: 'subjectName', label: 'Subject', minWidth: 110 },
    {
      id: 'behindChapters',
      label: 'Chapters behind',
      align: 'right',
      render: (value: Count) => (
        <Typography variant="subtitle2" color="error.main">
          {count(value)}
        </Typography>
      ),
    },
    {
      id: 'action',
      label: 'Action',
      align: 'right',
      render: (_value: unknown, row: IData) => (
        <DashboardActionButton
          label={`View overdue chapters for ${classLabels.get(hodClassKey(row as HodDashboardRow))}, ${row.subjectName}`}
          onClick={() => onOpenClass(row as HodDashboardRow)}
        />
      ),
    },
  ];
  return (
    <CustomizableTable
      {...tableOptions}
      tableId="hod-analytics-behind-chapters"
      tableTitle="Chapters behind schedule"
      columns={columns.map((column) => ({ ...column, isSort: false, isFilter: false }))}
      data={behind}
      getRowKey={(row) => hodRowKey(row as HodDashboardRow)}
      isRefreshing={refreshing}
      isPagination={behind.length > 6}
      noDataText="No overdue chapters match these filters."
    />
  );
}

export function HodPhase2Analytics({
  data,
  refreshing,
  search,
  onOpenClass,
  onOpenTasks,
  onOpenRegisters,
}: {
  data: HodStudentDashboard;
  refreshing: boolean;
  search: string;
  onOpenClass: (row: HodDashboardRow) => void;
  onOpenTasks: (queue: Queue) => void;
  onOpenRegisters: (date: string) => void;
}) {
  const [details, setDetails] = useState<'registers' | 'syllabus'>();
  const subjects = useMemo(() => groupSubjects(data.rows), [data.rows]);
  const trend = data.attendanceTrend ?? [];
  const submitted = trend.length ? total(trend.map((point) => point.submittedRegisters)) : null;
  const expected = trend.length ? total(trend.map((point) => point.expectedRegisters)) : null;
  const completedChapters = total(data.rows.map((row) => row.completedChapters));
  const totalChapters = total(data.rows.map((row) => row.totalChapters));
  const behindChapters = total(data.rows.map((row) => row.behindChapters));
  const evaluations = total(data.rows.map((row) => row.pendingEvaluations));
  const metricCards = [
    {
      visible: data.canViewAttendance,
      title: 'Registers submitted',
      icon: 'mdi:calendar-check-outline',
      value: fraction(submitted, expected),
      progress: submitted != null && expected ? (submitted * 100) / expected : undefined,
      action: trend.length ? () => setDetails('registers') : undefined,
      actionLabel: 'View range register details',
      current: false,
    },
    {
      visible: data.canViewProgress,
      title: 'Chapters completed',
      icon: 'mdi:book-open-variant-outline',
      value: fraction(completedChapters, totalChapters),
      progress:
        completedChapters != null && totalChapters
          ? (completedChapters * 100) / totalChapters
          : undefined,
      action: subjects.length ? () => setDetails('syllabus') : undefined,
      actionLabel: 'View syllabus completion details',
      current: true,
    },
    {
      visible: data.canViewProgress,
      title: 'Chapters behind schedule',
      icon: 'mdi:book-alert-outline',
      value: count(behindChapters),
      action: behindChapters ? () => onOpenTasks('syllabus') : undefined,
      actionLabel: 'View chapters behind schedule',
      current: true,
    },
    {
      visible: data.canViewEvaluations,
      title: 'Evaluations pending',
      icon: 'mdi:clipboard-check-outline',
      value: count(evaluations),
      action: evaluations ? () => onOpenTasks('evaluations') : undefined,
      actionLabel: 'View evaluations pending',
      current: true,
    },
  ].filter((metric) => metric.visible);
  const showAnalytics = metricCards.length > 0;

  return (
    <Stack spacing={1.5} aria-busy={refreshing}>
      {showAnalytics ? (
        <Grid container spacing={1.5}>
          {metricCards.map((metric) => (
            <Grid key={metric.title} size={{ xs: 12, sm: 6, lg: 12 / metricCards.length }}>
              <Card
                variant="outlined"
                role="group"
                aria-label={metric.title}
                sx={{
                  p: 1.5,
                  minHeight: 84,
                  height: 1,
                  borderRadius: 2,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1,
                }}
              >
                <StudentDashboardMetricIcon icon={metric.icon} />
                <Stack sx={{ flex: 1, minWidth: 0 }} spacing={0.25}>
                  <Stack direction="row" alignItems="center" gap={0.75} flexWrap="wrap">
                    <Typography variant="body2">{metric.title}</Typography>
                    {metric.current && (
                      <Typography variant="caption" color="text.secondary">
                        Current
                      </Typography>
                    )}
                  </Stack>
                  <Typography variant="h4">{metric.value}</Typography>
                  {metric.progress != null && (
                    <Stack direction="row" gap={0.75} alignItems="center">
                      <LinearProgress
                        variant="determinate"
                        value={metric.progress}
                        aria-label={`${metric.title} progress`}
                        sx={{ height: 5, borderRadius: 0.5, flex: 1 }}
                      />
                      <Typography variant="caption" color="text.secondary">
                        {fPercent(metric.progress)}
                      </Typography>
                    </Stack>
                  )}
                </Stack>
                {metric.action && (
                  <DashboardActionButton label={metric.actionLabel} onClick={metric.action} />
                )}
              </Card>
            </Grid>
          ))}
        </Grid>
      ) : (
        <EmptyContent title="Analytics are unavailable with your current access" />
      )}
      <Grid container spacing={1.5}>
        {data.canViewAttendance && (
          <Grid size={{ xs: 12, lg: 6 }} sx={{ minWidth: 0 }}>
            <AdminDashboardPanel
              title="Attendance register trend"
              icon="mdi:calendar-check-outline"
              description="Expected and submitted attendance registers for the selected dates and reporting-team classes."
              action={
                trend.length > 0 && (
                  <DashboardActionButton
                    label="View register trend details"
                    onClick={() => setDetails('registers')}
                  />
                )
              }
            >
              <RegisterTrendChart points={trend} />
            </AdminDashboardPanel>
          </Grid>
        )}
        {data.canViewProgress && (
          <Grid size={{ xs: 12, lg: 6 }} sx={{ minWidth: 0 }}>
            <AdminDashboardPanel
              title="Syllabus progress by subject"
              icon="mdi:book-open-variant-outline"
              description="Current chapter progress in the selected class and subject scope."
              action={
                subjects.length > 0 && (
                  <DashboardActionButton
                    label="View syllabus subject totals"
                    onClick={() => setDetails('syllabus')}
                  />
                )
              }
            >
              <SyllabusSubjectChart subjects={subjects} />
            </AdminDashboardPanel>
          </Grid>
        )}
        {data.canViewEvaluations && (
          <Grid size={{ xs: 12, lg: 6 }} sx={{ minWidth: 0 }}>
            <AdminDashboardPanel
              title="Evaluation backlog by subject"
              icon="mdi:clipboard-check-outline"
              description="Current pending student evaluations for each authorized subject."
              action={
                Boolean(evaluations) && (
                  <DashboardActionButton
                    label="View evaluation backlog tasks"
                    onClick={() => onOpenTasks('evaluations')}
                  />
                )
              }
            >
              <EvaluationBacklogChart subjects={subjects} />
            </AdminDashboardPanel>
          </Grid>
        )}
        {data.canViewProgress && (
          <Grid size={{ xs: 12, lg: 6 }} sx={{ minWidth: 0 }}>
            <AdminDashboardPanel
              title="Chapters behind schedule"
              icon="mdi:book-alert-outline"
              action={
                Boolean(behindChapters) && (
                  <DashboardActionButton
                    label="View overdue chapter tasks"
                    onClick={() => onOpenTasks('syllabus')}
                  />
                )
              }
            >
              <BehindChaptersTable
                rows={data.rows}
                search={search}
                refreshing={refreshing}
                onOpenClass={onOpenClass}
              />
            </AdminDashboardPanel>
          </Grid>
        )}
        <Grid size={12} sx={{ minWidth: 0 }}>
          <HodDashboardProgress
            data={data}
            loading={false}
            refreshing={refreshing}
            filter="all"
            search={search}
            onClear={() => {}}
            onOpenClass={onOpenClass}
          />
        </Grid>
      </Grid>
      {data.canViewAttendance && details === 'registers' && (
        <RegisterCoverageDialog
          points={trend}
          onClose={() => setDetails(undefined)}
          onOpenDate={onOpenRegisters}
        />
      )}
      {data.canViewProgress && details === 'syllabus' && (
        <SyllabusDetailsDialog subjects={subjects} onClose={() => setDetails(undefined)} />
      )}
    </Stack>
  );
}
