import type { IData, IColumn } from 'src/components/customizabaleTable/types';
import type {
  TeacherStudentDashboard,
  TeacherStudentDashboardTrend,
  TeacherStudentDashboardFollowUps,
} from 'src/redux/student/dashboard/student-module-dashboard-types';

import { useState } from 'react';
import { useTheme } from '@mui/material/styles';
import { formatDateOnly } from 'src/utils/date-only';
import { Chart, useChart } from 'src/components/chart';
import CustomSelect from 'src/components/custom-select';
import { fNumber, fPercent } from 'src/utils/format-number';
import { EmptyContent } from 'src/components/empty-content';
import CustomizableTable from 'src/components/customizabaleTable';
import { Box, Card, Grid, Stack, Button, Typography } from '@mui/material';
import { attendanceRegisterConfigurationHref } from 'src/constants/attendance-report-links';

import { TeacherDashboardTrend } from './teacher-dashboard-trend';
import { dashboardSafeHref } from '../admin-workspace/admin-phase2-records';
import {
  AdminReadState,
  AdminDashboardPanel,
  DashboardActionLink,
  DashboardActionButton,
  DashboardWorkspaceLink,
  type DashboardReadState,
  StudentDashboardMetricIcon,
} from '../admin-workspace/admin-dashboard-panel';

const count = (value: unknown) => (typeof value === 'number' ? fNumber(value) : '—');
const rate = (value: unknown) => (typeof value === 'number' ? fPercent(value) : '—');
const className = (row: { className: string; divisionName: string }) =>
  `${row.className} · ${row.divisionName}`;
const coverage = (submitted?: number | null, expected?: number | null) =>
  submitted != null && expected != null ? `${fNumber(submitted)}/${fNumber(expected)}` : '—';
const reportLink = (href?: string | null) => {
  const safe = dashboardSafeHref(href);
  return safe ? attendanceRegisterConfigurationHref(safe) : undefined;
};

function RegisterCompletion({ data }: { data: TeacherStudentDashboardTrend }) {
  const theme = useTheme();
  const rows = data.classes ?? [];
  const values = rows.map((row) =>
    row.expectedRegisters && row.submittedRegisters != null
      ? (row.submittedRegisters / row.expectedRegisters) * 100
      : null
  );
  const options = useChart({
    colors: [theme.palette.primary.main, theme.palette.grey[500]],
    chart: { stacked: true },
    xaxis: { categories: rows.map(className) },
    yaxis: { min: 0, max: 100, labels: { formatter: (value: number) => fPercent(value) } },
    plotOptions: { bar: { horizontal: false, borderRadius: 3, columnWidth: '55%' } },
    legend: { show: true, position: 'bottom', horizontalAlign: 'center' },
    tooltip: {
      y: { formatter: (value: number | null) => (value == null ? 'Unavailable' : fPercent(value)) },
    },
  });
  return values.some((value) => value != null) ? (
    <Chart
      type="bar"
      options={options}
      series={[
        { name: 'Registers submitted', data: values },
        {
          name: 'Registers pending',
          data: values.map((value) => (value == null ? null : 100 - value)),
        },
      ]}
      height={220}
    />
  ) : (
    <EmptyContent title="No confirmed register coverage in this period" sx={{ py: 2 }} />
  );
}

function AttendanceBreakdown({ data }: { data: TeacherStudentDashboardTrend }) {
  const theme = useTheme();
  const marks = [
    { label: 'Present', value: data.present, color: theme.palette.primary.main },
    { label: 'Absent', value: data.absent, color: theme.palette.grey[500] },
    { label: 'Approved leave', value: data.approvedLeave, color: theme.palette.grey[400] },
  ];
  const total = marks.reduce((sum, row) => sum + (row.value ?? 0), 0);
  const options = useChart({
    labels: marks.map((row) => row.label),
    colors: marks.map((row) => row.color),
    legend: { show: false },
    dataLabels: { enabled: false },
    plotOptions: { pie: { donut: { size: '78%' } } },
  });
  if (marks.some((row) => row.value == null))
    return <EmptyContent title="Attendance breakdown unavailable" sx={{ py: 2 }} />;
  if (!total) return <EmptyContent title="No recorded attendance in this period" sx={{ py: 2 }} />;
  return (
    <Stack direction={{ xs: 'column', sm: 'row' }} alignItems="center" gap={2}>
      <Box sx={{ position: 'relative', width: 158, height: 158, flexShrink: 0 }}>
        <Chart
          type="donut"
          options={options}
          series={marks.map((row) => row.value ?? 0)}
          height={158}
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
          <Typography variant="h5">{fNumber(total)}</Typography>
          <Typography variant="caption" textAlign="center" sx={{ maxWidth: 90 }}>
            Recorded student-days
          </Typography>
        </Stack>
      </Box>
      <Stack spacing={1} sx={{ flex: 1, minWidth: 0, width: 1 }}>
        {marks.map((row) => (
          <Stack key={row.label} direction="row" gap={1} alignItems="center">
            <Box
              sx={{ width: 10, height: 10, borderRadius: 0.5, bgcolor: row.color, flexShrink: 0 }}
            />
            <Typography variant="body2" sx={{ flex: 1 }}>
              {row.label}
            </Typography>
            <Typography variant="subtitle2">{count(row.value)}</Typography>
            <Typography variant="caption" color="text.secondary">
              {fPercent(((row.value ?? 0) / total) * 100)}
            </Typography>
          </Stack>
        ))}
      </Stack>
    </Stack>
  );
}

const classColumns = (
  [
    { id: 'classLabel', label: 'Class', rowHeader: true },
    { id: 'activeStudents', label: 'Students', align: 'right', render: count },
    { id: 'registers', label: 'Registers submitted', align: 'right' },
    { id: 'attendanceRate', label: 'Attendance rate', align: 'right', render: rate },
    {
      id: 'action',
      label: 'Action',
      align: 'right',
      render: (_value: unknown, row: IData) => (
        <DashboardActionLink
          href={reportLink(row.reportHref)}
          label={`View attendance for ${row.classLabel}`}
        />
      ),
    },
  ] satisfies IColumn[]
).map((column) => ({ ...column, isSort: false, isFilter: false }));

function ClassAttendance({ data }: { data: TeacherStudentDashboardTrend }) {
  const rows = (data.classes ?? []).map((row) => ({
    ...row,
    classLabel: className(row),
    registers: coverage(row.submittedRegisters, row.expectedRegisters),
  }));
  return (
    <CustomizableTable
      variant="compact"
      tableId="teacher-phase2-attendance-classes"
      tableTitle="Attendance by class"
      columns={classColumns}
      data={rows}
      getRowKey={(row) => row.divisionId}
      isSearch={false}
      isFilter={false}
      isPagination={false}
      showToolbar={false}
      showCheckbox={false}
      isShowedDense={false}
      noDataText="No class attendance available"
      wrapperProps={{ sx: { flex: '0 0 auto', boxShadow: 'none' } }}
      tableContainerProps={{ sx: { flex: '0 0 auto', maxHeight: 320 } }}
    />
  );
}

type FollowUpRow = {
  id: string;
  name: string;
  classLabel: string;
  percentage?: number | null;
  consecutiveDays?: number;
  lastAbsent?: string;
  href?: string | null;
  isProvisional?: boolean;
  belowTarget: boolean;
  repeated: boolean;
};
function FollowUpTable({
  trend,
  insights,
  search,
}: {
  trend: DashboardReadState<TeacherStudentDashboardTrend>;
  insights: DashboardReadState<TeacherStudentDashboardFollowUps>;
  search: string;
}) {
  const [filter, setFilter] = useState('all');
  const below =
    !trend.isError && trend.currentData?.belowTargetDetailsVisible !== false
      ? (trend.currentData?.belowTargetStudents ?? [])
      : [];
  const repeated =
    !insights.isError && insights.currentData?.repeatedAbsenceDetailsVisible
      ? insights.currentData.repeatedAbsences
      : [];
  const records = new Map<string, FollowUpRow>();
  below.forEach((row) =>
    records.set(row.studentId, {
      id: row.studentId,
      name: row.name,
      classLabel: className(row),
      percentage: row.percentage,
      isProvisional: row.isProvisional,
      lastAbsent: row.lastAbsentDate ?? undefined,
      href: row.href,
      belowTarget: true,
      repeated: false,
    })
  );
  repeated.forEach((row) => {
    const previous = records.get(row.studentId);
    records.set(row.studentId, {
      ...previous,
      id: row.studentId,
      name: row.studentName,
      classLabel: className(row),
      consecutiveDays: row.consecutiveDays,
      lastAbsent: row.to,
      href: row.href ?? previous?.href,
      belowTarget: previous?.belowTarget ?? false,
      repeated: true,
    });
  });
  const filtered = Array.from(records.values()).filter(
    (row) =>
      (filter === 'all' || (filter === 'below' ? row.belowTarget : row.repeated)) &&
      `${row.name} ${row.classLabel}`
        .toLocaleLowerCase()
        .includes(search.trim().toLocaleLowerCase())
  );
  const columns = (
    [
      { id: 'name', label: 'Student', rowHeader: true },
      { id: 'classLabel', label: 'Class' },
      {
        id: 'percentage',
        label: 'Recorded attendance',
        align: 'right',
        render: (value: unknown, row: IData) => (
          <Stack direction="row" justifyContent="flex-end" gap={0.5} alignItems="center">
            <Typography variant="body2">{rate(value)}</Typography>
            {row.isProvisional && (
              <Typography variant="caption" color="text.secondary">
                Provisional
              </Typography>
            )}
          </Stack>
        ),
      },
      { id: 'consecutiveDays', label: 'Consecutive absent days', align: 'right', render: count },
      {
        id: 'lastAbsent',
        label: 'Last absent',
        render: (value: unknown) =>
          typeof value === 'string' ? formatDateOnly(value, 'D MMM') : '—',
      },
      {
        id: 'action',
        label: 'Action',
        align: 'right',
        render: (_value: unknown, row: IData) => (
          <DashboardActionLink
            href={reportLink(row.href)}
            label={`View attendance for ${row.name}`}
          />
        ),
      },
    ] satisfies IColumn[]
  ).map((column) => ({ ...column, isSort: false, isFilter: false }));
  const target = !trend.isError ? trend.currentData?.threshold : undefined;
  return (
    <AdminDashboardPanel
      title="Students needing follow-up"
      icon="mdi:account-alert-outline"
      description="Below-target and repeated-absence records may overlap. Each student appears once."
      actionFullWidthOnMobile
      action={
        <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap">
          {target != null && (
            <Typography variant="caption" color="text.secondary">
              School target: {fPercent(target)}
            </Typography>
          )}
          <CustomSelect
            label="Follow-ups"
            size="small"
            value={filter}
            options={[
              { value: 'all', label: 'All follow-ups' },
              { value: 'below', label: 'Below school target' },
              { value: 'repeated', label: 'Repeated absences' },
            ]}
            onChange={(value) => setFilter(String(value))}
            formControlProps={{ sx: { minWidth: 175 } }}
          />
          <DashboardWorkspaceLink
            href={reportLink(
              filter === 'repeated'
                ? insights.currentData?.reportHref
                : filter === 'below'
                  ? trend.currentData?.belowTargetReportHref
                  : trend.currentData?.reportHref
            )}
            label="View follow-up report"
            text="View report"
            icon="mdi:arrow-right"
          />
        </Stack>
      }
    >
      <Stack gap={1}>
        {trend.isError && (
          <Button size="small" onClick={() => trend.refetch()}>
            Retry attendance analytics
          </Button>
        )}
        {insights.isError && (
          <Button size="small" onClick={() => insights.refetch()}>
            Retry repeated absences
          </Button>
        )}
        {(trend.currentData?.belowTargetDetailsVisible === false ||
          insights.currentData?.repeatedAbsenceDetailsVisible === false) && (
          <Typography variant="caption" color="text.secondary">
            Some student details are unavailable with your current access.
          </Typography>
        )}
        <CustomizableTable
          variant="compact"
          tableId="teacher-phase2-follow-ups"
          tableTitle="Students needing follow-up"
          columns={columns}
          data={filtered}
          getRowKey={(row) => row.id}
          isLoading={
            (!trend.currentData && trend.isFetching) ||
            (!insights.currentData && insights.isFetching)
          }
          isSearch={false}
          isFilter={false}
          isPagination={filtered.length > 10}
          showToolbar={false}
          showCheckbox={false}
          isShowedDense={false}
          noDataText="No confirmed students needing follow-up"
          wrapperProps={{ sx: { flex: '0 0 auto', boxShadow: 'none' } }}
        />
      </Stack>
    </AdminDashboardPanel>
  );
}

export function TeacherPhase2Analytics({
  data,
  trend,
  insights,
  search,
  openTask,
}: {
  data: TeacherStudentDashboard;
  trend: DashboardReadState<TeacherStudentDashboardTrend>;
  insights: DashboardReadState<TeacherStudentDashboardFollowUps>;
  search: string;
  openTask: (queue: string) => void;
}) {
  const analytics = !trend.isError ? trend.currentData : undefined;
  const followUps =
    !insights.isError && insights.currentData?.repeatedAbsenceDetailsVisible
      ? insights.currentData
      : undefined;
  const summaries = [
    {
      label: 'Active students',
      value: count(data.activeStudents),
      icon: 'mdi:account-group-outline',
      href: dashboardSafeHref(data.studentsHref),
    },
    {
      label: 'Registers submitted',
      value: coverage(analytics?.submittedRegisters, analytics?.expectedRegisters),
      icon: 'mdi:calendar-check-outline',
      href: reportLink(analytics?.reportHref),
    },
    {
      label: 'Below school target',
      value: count(analytics?.belowTargetCount),
      icon: 'mdi:target',
      queue: 'below-target',
    },
    {
      label: 'Repeated absences',
      value: count(followUps?.repeatedAbsenceStudentCount),
      icon: 'mdi:account-alert-outline',
      queue: 'repeated-absences',
    },
  ];
  if (!data.canViewTrend)
    return <EmptyContent title="Attendance analytics are unavailable with your current access" />;
  return (
    <Stack spacing={1.5}>
      <Grid container spacing={1.5}>
        {summaries.map((summary) => (
          <Grid key={summary.label} size={{ xs: 12, sm: 6, lg: 3 }}>
            <Card
              variant="outlined"
              sx={{
                p: 1.5,
                minHeight: 84,
                borderRadius: 2,
                display: 'flex',
                alignItems: 'center',
                gap: 1,
              }}
            >
              <StudentDashboardMetricIcon icon={summary.icon} />
              <Stack sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="body2">{summary.label}</Typography>
                <Typography variant="h4">{summary.value}</Typography>
              </Stack>
              {summary.href ? (
                <DashboardActionLink
                  href={summary.href}
                  label={`View ${summary.label.toLowerCase()}`}
                />
              ) : (
                summary.queue &&
                summary.value !== '—' &&
                summary.value !== '0' && (
                  <DashboardActionButton
                    label={`View ${summary.label.toLowerCase()}`}
                    onClick={() => openTask(summary.queue!)}
                  />
                )
              )}
            </Card>
          </Grid>
        ))}
      </Grid>
      <Grid container spacing={1.5}>
        <Grid size={{ xs: 12, lg: 6 }}>
          <TeacherDashboardTrend query={trend} />
        </Grid>
        <Grid size={{ xs: 12, lg: 6 }}>
          <AdminDashboardPanel
            title="Register completion"
            icon="mdi:calendar-check-outline"
            action={
              <DashboardWorkspaceLink
                href={reportLink(analytics?.reportHref)}
                label="View register completion report"
                text="View details"
                icon="mdi:arrow-right"
              />
            }
          >
            <AdminReadState query={trend}>
              {(result) => <RegisterCompletion data={result} />}
            </AdminReadState>
          </AdminDashboardPanel>
        </Grid>
        <Grid size={{ xs: 12, lg: 6 }}>
          <AdminDashboardPanel title="Attendance by class" icon="mdi:account-group-outline">
            <AdminReadState query={trend}>
              {(result) => <ClassAttendance data={result} />}
            </AdminReadState>
          </AdminDashboardPanel>
        </Grid>
        <Grid size={{ xs: 12, lg: 6 }}>
          <AdminDashboardPanel
            title="Attendance breakdown"
            icon="mdi:chart-donut"
            description="Counts are recorded student-days during the selected reporting period."
          >
            <AdminReadState query={trend}>
              {(result) => <AttendanceBreakdown data={result} />}
            </AdminReadState>
          </AdminDashboardPanel>
        </Grid>
        <Grid size={12}>
          <FollowUpTable trend={trend} insights={insights} search={search} />
        </Grid>
      </Grid>
    </Stack>
  );
}
