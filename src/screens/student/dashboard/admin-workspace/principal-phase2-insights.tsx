import type { IData, IColumn } from 'src/components/customizabaleTable/types';
import type {
  AdminTaskQueue,
  PrincipalEnrollmentGrowth,
  PrincipalAttendanceInsights,
} from 'src/redux/student/dashboard/student-admin-dashboard-api';

import { useState } from 'react';
import { useTheme } from '@mui/material/styles';
import { fNumber } from 'src/utils/format-number';
import { parseDateOnly } from 'src/utils/date-only';
import { Chart, useChart } from 'src/components/chart';
import { EmptyContent } from 'src/components/empty-content';
import CustomizableTable from 'src/components/customizabaleTable';
import { Box, Stack, Button, Typography, LinearProgress } from '@mui/material';
import {
  dashboardTaskPanelSx,
  dashboardTaskTableSx,
} from 'src/components/dashboard/dashboard-task-layout';

import { dashboardSafeHref } from './admin-phase2-records';
import {
  AdminReadState,
  AdminDashboardPanel,
  DashboardActionLink,
  DashboardWorkspaceLink,
} from './admin-dashboard-panel';

import type { DashboardReadState } from './admin-dashboard-panel';

export type PrincipalReadState<T> = DashboardReadState<T>;

export const principalAttendanceQueues = ['low-attendance-classes', 'repeated-absences'] as const;
type InsightQueue = (typeof principalAttendanceQueues)[number];

export function principalInsightQueues(data: PrincipalAttendanceInsights): AdminTaskQueue[] {
  return [
    {
      id: 'low-attendance-classes',
      module: 'attendance',
      priority: 'pending',
      label: 'Classes with low attendance',
      count: data.lowAttendanceClassCount,
      href: data.reportHref,
    },
    ...(data.repeatedAbsenceDetailsVisible
      ? [
          {
            id: 'repeated-absences',
            module: 'attendance',
            priority: 'pending',
            label: 'Repeated absences',
            count: data.repeatedAbsenceStudentCount,
            href: data.reportHref,
          } as const,
        ]
      : []),
  ];
}

const classLabel = (row: { className: string; divisionName?: string | null }) =>
  [row.className, row.divisionName].filter(Boolean).join(' · ');
const percent = (value: unknown) => (typeof value === 'number' ? `${fNumber(value)}%` : '—');
const dateLabel = (value: string) => parseDateOnly(value)?.format('DD MMM YYYY') ?? value;

function InsightTable({
  data,
  queue,
  compact = false,
  search = '',
  onSearch,
}: {
  data: PrincipalAttendanceInsights;
  queue: InsightQueue;
  compact?: boolean;
  search?: string;
  onSearch?: (value: string) => void;
}) {
  const absences = queue === 'repeated-absences';
  const rows = absences
    ? data.repeatedAbsences.map((row) => ({
        ...row,
        id: row.enrollmentId,
        classLabel: classLabel(row),
        name: row.studentName,
      }))
    : data.lowAttendanceClasses.map((row) => ({
        ...row,
        id: `${row.standardId}:${row.divisionId ?? ''}`,
        classLabel: classLabel(row),
        name: classLabel(row),
      }));
  const searchableRows = rows.map((row) => ({
    ...row,
    searchText: `${row.name} ${row.classLabel}`,
  }));
  const columns = [
    ...(absences ? [{ id: 'name', label: 'Student', rowHeader: true }] : []),
    { id: 'classLabel', label: 'Class', rowHeader: !absences },
    ...(absences
      ? [
          {
            id: 'consecutiveDays',
            label: 'Consecutive school days',
            align: 'right',
            render: (value: unknown) => fNumber(Number(value)),
          },
          ...(compact
            ? []
            : [
                {
                  id: 'to',
                  label: 'Last absent date',
                  render: (value: unknown) => dateLabel(String(value)),
                },
              ]),
        ]
      : [
          { id: 'attendanceRate', label: 'Attendance', align: 'right', render: percent },
          { id: 'coverage', label: 'Coverage', align: 'right', render: percent },
        ]),
    {
      id: 'action',
      label: 'Action',
      align: 'right',
      sticky: true,
      stickyPosition: 'right',
      excludeFromExport: true,
      render: (_value: unknown, row: IData) => (
        <DashboardActionLink
          href={dashboardSafeHref(row.href)}
          label={`View attendance for ${row.name}`}
        />
      ),
    },
  ].map((column) => ({ ...column, isSort: false, isFilter: false }) as IColumn);
  return (
    <Stack spacing={1} sx={!compact ? dashboardTaskPanelSx : undefined}>
      <CustomizableTable
        variant={compact ? 'compact' : 'embedded'}
        tableId={`student-principal-${queue}-${compact ? 'preview' : 'tasks'}`}
        tableTitle={absences ? 'Repeated absences' : 'Classes with low attendance'}
        columns={columns}
        data={compact ? searchableRows.slice(0, 3) : searchableRows}
        getRowKey={(row) => row.id}
        isSearch={!compact}
        searchTerm={!compact ? search : undefined}
        onSearchInputChange={onSearch}
        searchableFields={['searchText']}
        searchFieldProps={{
          placeholder: 'Search student or class',
          inputProps: { 'aria-label': 'Search student or class' },
        }}
        isFilter={false}
        isPagination={!compact}
        showToolbar={!compact}
        showColumns={!compact}
        showExport={!compact}
        showFullScreen={!compact}
        exportScope="all"
        showCheckbox={false}
        isShowedDense={false}
        noDataText={
          absences ? 'No confirmed repeated absences' : 'No confirmed low-attendance classes'
        }
        wrapperProps={{ sx: compact ? { minWidth: 0, boxShadow: 'none' } : dashboardTaskTableSx }}
        tableContainerProps={!compact ? { sx: { height: 1 } } : undefined}
      />
    </Stack>
  );
}

export function PrincipalAttendancePreview({
  query,
  queue,
  openQueue,
}: {
  query: PrincipalReadState<PrincipalAttendanceInsights>;
  queue: InsightQueue;
  openQueue: (queue: string) => void;
}) {
  const absences = queue === 'repeated-absences';
  const label = absences ? 'Repeated absences' : 'Classes with low attendance';
  const count = absences
    ? query.currentData?.repeatedAbsenceStudentCount
    : query.currentData?.lowAttendanceClassCount;
  return (
    <AdminDashboardPanel
      title={label}
      icon={absences ? 'mdi:account-alert-outline' : 'mdi:calendar-alert-outline'}
      description={
        absences
          ? 'Three or more consecutive scheduled school days absent, excluding approved leave.'
          : 'Attendance below 90% in fully covered classes during the displayed date range.'
      }
      action={
        Boolean(count) &&
        !query.isError && (
          <Button
            size="small"
            aria-label={`View all ${label.toLowerCase()}`}
            onClick={() => openQueue(queue)}
          >
            View all {count}
          </Button>
        )
      }
    >
      <AdminReadState query={query}>
        {(data) => (
          <Stack spacing={0.75}>
            {!absences && data.from && data.to && (
              <Typography variant="caption" color="text.secondary">
                {dateLabel(data.from)} – {dateLabel(data.to)}
              </Typography>
            )}
            <InsightTable data={data} queue={queue} compact />
          </Stack>
        )}
      </AdminReadState>
    </AdminDashboardPanel>
  );
}

export function PrincipalAttendanceTask({
  query,
  queue,
}: {
  query: PrincipalReadState<PrincipalAttendanceInsights>;
  queue: InsightQueue;
}) {
  const [search, setSearch] = useState('');
  const absences = queue === 'repeated-absences';
  return (
    <Stack spacing={1.5} sx={{ ...dashboardTaskPanelSx, p: 1.5 }}>
      <AdminReadState query={query}>
        {(data) => (
          <>
            <Stack direction={{ xs: 'column', sm: 'row' }} gap={1} alignItems={{ sm: 'center' }}>
              <Box sx={{ flex: 1 }}>
                <Typography component="h2" variant="h6">
                  {absences ? 'Repeated absences' : 'Classes with low attendance'} ·{' '}
                  {absences ? data.repeatedAbsenceStudentCount : data.lowAttendanceClassCount}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {data.from && data.to
                    ? `${dateLabel(data.from)} – ${dateLabel(data.to)}`
                    : 'Attendance'}
                </Typography>
              </Box>
              <DashboardWorkspaceLink
                href={dashboardSafeHref(data.reportHref)}
                label="View attendance report"
                text="View attendance report"
                icon="mdi:chart-box-outline"
              />
            </Stack>
            <InsightTable data={data} queue={queue} search={search} onSearch={setSearch} />
          </>
        )}
      </AdminReadState>
    </Stack>
  );
}

export function PrincipalAbsenceChart({
  query,
  openQueue,
}: {
  query: PrincipalReadState<PrincipalAttendanceInsights>;
  openQueue: (queue: string) => void;
}) {
  return (
    <AdminDashboardPanel
      title="Attendance follow-up"
      icon="mdi:account-alert-outline"
      action={
        Boolean(query.currentData?.repeatedAbsenceStudentCount) &&
        !query.isError && (
          <Button size="small" onClick={() => openQueue('repeated-absences')}>
            View details
          </Button>
        )
      }
    >
      <AdminReadState query={query}>
        {(data) => {
          const counts = new Map<string, number>();
          data.repeatedAbsences.forEach((row) =>
            counts.set(row.className, (counts.get(row.className) ?? 0) + 1)
          );
          return counts.size ? (
            <Stack spacing={1}>
              <Typography variant="h5">
                {fNumber(data.repeatedAbsenceStudentCount)}{' '}
                <Typography component="span" variant="body2">
                  students with repeated absences
                </Typography>
              </Typography>
              {Array.from(counts)
                .sort((a, b) => b[1] - a[1])
                .map(([label, value]) => (
                  <Stack key={label} direction="row" gap={1} alignItems="center">
                    <Typography variant="body2" sx={{ width: 120, overflowWrap: 'anywhere' }}>
                      {label}
                    </Typography>
                    <LinearProgress
                      variant="determinate"
                      value={(value / data.repeatedAbsenceStudentCount) * 100}
                      aria-label={`${label}: ${value} students`}
                      sx={{ flex: 1, height: 10, borderRadius: 1 }}
                    />
                    <Typography variant="subtitle2">{fNumber(value)}</Typography>
                  </Stack>
                ))}
            </Stack>
          ) : (
            <EmptyContent title="No confirmed repeated absences" sx={{ py: 2 }} />
          );
        }}
      </AdminReadState>
    </AdminDashboardPanel>
  );
}

function EnrollmentChart({ data }: { data: PrincipalEnrollmentGrowth }) {
  const theme = useTheme();
  const active =
    data.points.length > 0 && data.points.every((point) => point.activeStudents != null);
  const options = useChart({
    colors: [theme.palette.primary.main],
    chart: { toolbar: { show: false } },
    xaxis: {
      categories: data.points.map((point) => parseDateOnly(point.to)?.format('DD MMM') ?? point.to),
    },
    yaxis: { labels: { formatter: (value: number) => fNumber(value) } },
    legend: { show: false },
    stroke: { width: 2 },
    dataLabels: { enabled: true },
  });
  return (
    <Stack spacing={1}>
      <Stack direction="row" justifyContent="space-between" flexWrap="wrap">
        <Typography variant="subtitle2">
          {active ? 'Active students' : 'Verified enrollment starts'}
        </Typography>
        <Typography variant="subtitle2">
          {fNumber(data.currentActiveStudents)} currently active
        </Typography>
      </Stack>
      {data.netGrowth != null && (
        <Typography variant="body2">
          {data.netGrowth > 0 ? '+' : ''}
          {fNumber(data.netGrowth)} net change
        </Typography>
      )}
      {data.points.length ? (
        <Chart
          type={active ? 'line' : 'bar'}
          options={options}
          series={[
            {
              name: active ? 'Active students' : 'Verified enrollment starts',
              data: data.points.map((point) =>
                active ? point.activeStudents : point.newEnrollments
              ),
            },
          ]}
          height={210}
        />
      ) : (
        <EmptyContent title="No enrollment history in this period" />
      )}
      {!active && data.unknownEnrollmentDates > 0 && (
        <Typography variant="caption" color="text.secondary">
          {fNumber(data.unknownEnrollmentDates)} enrollments have no verified enrollment date.
        </Typography>
      )}
    </Stack>
  );
}

export function PrincipalEnrollmentChart({
  query,
}: {
  query: PrincipalReadState<PrincipalEnrollmentGrowth>;
}) {
  return (
    <AdminDashboardPanel
      title="Enrollment growth"
      icon="mdi:chart-line"
      description="Historical active totals are shown when verified enrollment and placement history supports them."
      action={
        <DashboardWorkspaceLink
          href={dashboardSafeHref(query.currentData?.href)}
          label="Open current active students"
          text="View students"
          icon="mdi:arrow-right"
        />
      }
    >
      <AdminReadState query={query}>{(data) => <EnrollmentChart data={data} />}</AdminReadState>
    </AdminDashboardPanel>
  );
}
