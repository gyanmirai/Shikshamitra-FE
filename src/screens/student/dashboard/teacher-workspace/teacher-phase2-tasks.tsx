import type { IData, IColumn } from 'src/components/customizabaleTable/types';
import type {
  TeacherDashboardClass,
  TeacherStudentDashboard,
  TeacherDashboardRegister,
  TeacherStudentDashboardTrend,
  TeacherStudentDashboardFollowUps,
} from 'src/redux/student/dashboard/student-module-dashboard-types';

import { useState } from 'react';
import { Label } from 'src/components/label';
import { fDate } from 'src/utils/format-time';
import { Iconify } from 'src/components/iconify';
import { formatDateOnly } from 'src/utils/date-only';
import CustomSelect from 'src/components/custom-select';
import { fNumber, fPercent } from 'src/utils/format-number';
import { EmptyContent } from 'src/components/empty-content';
import { StudentFeedback } from 'src/components/student-feedback';
import CustomizableTable from 'src/components/customizabaleTable';
import { EmployeeLeaveStatusType } from 'src/enums/employee-leave-status';
import { useGetStudentLeaveQuery } from 'src/redux/student/student-leave/student-leave-api';
import { attendanceRegisterConfigurationHref } from 'src/constants/attendance-report-links';
import {
  Box,
  List,
  Paper,
  Stack,
  Button,
  Skeleton,
  Typography,
  ListItemButton,
} from '@mui/material';
import {
  DashboardTaskLayout,
  dashboardTaskPanelSx,
  dashboardTaskTableSx,
} from 'src/components/dashboard/dashboard-task-layout';

import { teacherClassLabels } from './teacher-dashboard-class-labels';
import { liveDashboardOptions } from '../admin-workspace/admin-phase2-model';
import { registerStatuses, registerNeedsSubmission } from './teacher-dashboard-attendance';
import {
  DashboardActionLink,
  DashboardWorkspaceLink,
} from '../admin-workspace/admin-dashboard-panel';
import {
  dashboardSafeHref,
  useDashboardRecordsSearch,
} from '../admin-workspace/admin-phase2-records';

export const teacherTaskQueues = [
  'registers',
  'leave',
  'absences',
  'repeated-absences',
  'below-target',
] as const;
export type TeacherTaskQueue = (typeof teacherTaskQueues)[number];
export type TeacherTaskGroup = 'all' | 'today' | 'follow-up';

type Queue = {
  id: TeacherTaskQueue;
  label: string;
  icon: string;
  group: Exclude<TeacherTaskGroup, 'all'>;
  count?: number | null;
};

type TaskRow = {
  id: string;
  name: string;
  classLabel?: string;
  status?: TeacherDashboardRegister['status'];
  schoolDate?: string;
  canMark?: boolean;
  consecutiveDays?: number;
  lastAbsent?: string;
  percentage?: number;
  expectedDays?: number;
  recordedDays?: number;
  isProvisional?: boolean;
  href?: string | null;
};

type LeavePage = {
  totalCount: number;
  items: {
    id: string;
    studentName: string;
    leaveTypeName: string;
    leaveDate: string;
    endDate?: string | null;
    totalDays: number;
  }[];
};

const studentColumn: IColumn = { id: 'name', label: 'Student', rowHeader: true, minWidth: 145 };
const classColumn: IColumn = { id: 'classLabel', label: 'Class', minWidth: 100 };
const dateCell = (value: string) => formatDateOnly(value, 'D MMM YYYY');
const classLabel = (row: { className: string; divisionName: string }) =>
  [row.className, row.divisionName].filter(Boolean).join(' · ');

function safeReportLink(href?: string | null) {
  const safe = dashboardSafeHref(href);
  return safe ? attendanceRegisterConfigurationHref(safe) : undefined;
}

function rowAction(queue: TeacherTaskQueue, row: IData) {
  if (queue === 'registers') {
    const action = row.canMark
      ? row.status === 'draft'
        ? 'Continue draft'
        : 'Mark attendance'
      : 'View register';
    return (
      <DashboardActionLink
        href={dashboardSafeHref(row.href)}
        label={`${action} for ${row.name}`}
        icon="mdi:arrow-right"
      />
    );
  }
  return (
    <DashboardActionLink
      href={queue === 'absences' ? dashboardSafeHref(row.href) : safeReportLink(row.href)}
      label={`View attendance for ${row.name}`}
      icon="mdi:arrow-top-right"
    />
  );
}

function taskColumns(queue: TeacherTaskQueue): IColumn[] {
  let columns: IColumn[] = [studentColumn, classColumn];
  if (queue === 'registers') {
    columns = [
      { id: 'name', label: 'Class', rowHeader: true, minWidth: 145 },
      { id: 'schoolDate', label: 'School date', minWidth: 120, render: dateCell },
      {
        id: 'status',
        label: 'Status',
        minWidth: 120,
        render: (value: TeacherDashboardRegister['status']) => (
          <Label color={registerStatuses[value].tone}>{registerStatuses[value].label}</Label>
        ),
      },
    ];
  } else if (queue === 'absences') {
    columns.push({ id: 'schoolDate', label: 'School date', minWidth: 120, render: dateCell });
  } else if (queue === 'repeated-absences') {
    columns.push(
      {
        id: 'consecutiveDays',
        label: 'Consecutive school days',
        minWidth: 135,
        render: (value: number) => `${fNumber(value)} ${value === 1 ? 'day' : 'days'}`,
      },
      { id: 'lastAbsent', label: 'Last absent date', minWidth: 115, render: dateCell }
    );
  } else if (queue === 'below-target') {
    columns.push(
      {
        id: 'percentage',
        label: 'Recorded attendance',
        minWidth: 125,
        render: (value: number) => fPercent(value),
      },
      {
        id: 'recordedDays',
        label: 'Recorded / expected days',
        minWidth: 140,
        render: (value: number, row) => `${fNumber(value)} / ${fNumber(row.expectedDays)}`,
      },
      {
        id: 'isProvisional',
        label: 'Coverage',
        minWidth: 100,
        render: (value: boolean) =>
          value ? (
            <Label color="warning">Incomplete</Label>
          ) : (
            <Label color="success">Complete</Label>
          ),
      }
    );
  }
  return [
    ...columns,
    {
      id: 'action',
      label: 'Action',
      align: 'right',
      minWidth: 64,
      width: 64,
      excludeFromExport: true,
      render: (_value: unknown, row: IData) => rowAction(queue, row),
    } as IColumn,
  ].map((column) => ({
    ...column,
    isSort: false,
    isFilter: false,
    ...(['status', 'action'].includes(column.id) && {
      sticky: true,
      stickyPosition: 'right' as const,
    }),
  }));
}

const leaveColumns: IColumn[] = [
  { id: 'studentName', label: 'Student', rowHeader: true, minWidth: 145 },
  { id: 'classLabel', label: 'Class', minWidth: 100 },
  { id: 'leaveTypeName', label: 'Leave type', minWidth: 120 },
  { id: 'leaveDate', label: 'From', minWidth: 100, render: (value: string) => fDate(value) ?? '—' },
  { id: 'endDate', label: 'To', minWidth: 100, render: (value: string) => fDate(value) ?? '—' },
  { id: 'totalDays', label: 'Days', minWidth: 65, render: (value: number) => fNumber(value) },
  {
    id: 'action',
    label: 'Action',
    align: 'right',
    minWidth: 64,
    width: 64,
    sticky: true,
    stickyPosition: 'right',
    excludeFromExport: true,
    render: (_value: unknown, row: IData) => (
      <DashboardActionLink
        href={dashboardSafeHref(row.href)}
        label={`View pending requests for ${row.classLabel}`}
        icon="mdi:arrow-top-right"
      />
    ),
  },
].map((column) => ({ ...column, isSort: false, isFilter: false })) as IColumn[];

function TaskHeading({
  queue,
  href,
  description,
  actionText = 'View attendance report',
}: {
  queue: Queue;
  href?: string;
  description?: string;
  actionText?: string;
}) {
  return (
    <Stack direction={{ xs: 'column', sm: 'row' }} gap={1} alignItems={{ sm: 'center' }}>
      <Stack spacing={0.25} sx={{ flex: 1, minWidth: 0 }}>
        <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap">
          <Typography variant="h6" component="h2">
            {queue.label}
          </Typography>
          {queue.count != null && (
            <Label color="default">
              {fNumber(queue.count)}{' '}
              {queue.id === 'registers'
                ? 'registers'
                : queue.id === 'leave'
                  ? 'requests'
                  : 'students'}
            </Label>
          )}
        </Stack>
        {description && (
          <Typography variant="body2" color="text.secondary">
            {description}
          </Typography>
        )}
      </Stack>
      <DashboardWorkspaceLink
        href={href}
        label={actionText}
        text={actionText}
        icon="mdi:arrow-right"
      />
    </Stack>
  );
}

function LeaveTask({
  queue,
  classes,
  identityKey,
  academicYearId,
}: {
  queue: Queue;
  classes: TeacherDashboardClass[];
  identityKey: string;
  academicYearId: string;
}) {
  const classLabels = teacherClassLabels(classes);
  const [selection, setSelection] = useState<string>();
  const options = classes.filter((item) => dashboardSafeHref(item.pendingLeaveHref));
  const selected = options.find((item) => item.divisionId === selection) ?? options[0];
  const paging = useDashboardRecordsSearch(true);
  const query = useGetStudentLeaveQuery(
    {
      identityKey,
      academicYearId,
      educationMediumId: selected?.mediumId,
      standardId: selected?.standardId,
      divisionId: selected?.divisionId,
      status: EmployeeLeaveStatusType.Pending,
      filterText: paging.search || undefined,
      skipCount: paging.page * paging.pageSize,
      maxResultCount: paging.pageSize,
    },
    {
      ...liveDashboardOptions,
      skip: !selected || !identityKey || !academicYearId,
    }
  );
  const page = query.isError ? undefined : (query.currentData as LeavePage | undefined);
  const href = dashboardSafeHref(selected?.pendingLeaveHref);
  const label = selected ? classLabels.get(selected.divisionId) : undefined;
  const rows = (page?.items ?? []).map((row) => ({ ...row, classLabel: label, href }));
  return (
    <Stack spacing={1.5} sx={{ ...dashboardTaskPanelSx, p: 1.5 }}>
      <TaskHeading
        queue={queue}
        description={
          options.length > 1 ? 'Attendance · All selected classes' : 'Attendance · Pending now'
        }
        href={href}
        actionText="View requests"
      />
      {selected ? (
        <>
          {options.length > 1 && (
            <Stack direction={{ xs: 'column', sm: 'row' }} gap={1} alignItems={{ sm: 'center' }}>
              <CustomSelect
                label="Class"
                size="small"
                value={selected.divisionId}
                options={options.map((item) => ({
                  value: item.divisionId,
                  label: classLabels.get(item.divisionId) ?? classLabel(item),
                }))}
                onChange={(value) => {
                  setSelection(String(value));
                  paging.setPage(0);
                }}
                formControlProps={{ sx: { minWidth: { xs: 0, sm: 170 } } }}
              />
            </Stack>
          )}
          <CustomizableTable
            variant="embedded"
            tableId="student-teacher-tasks-leave"
            tableTitle="Pending leave requests"
            columns={leaveColumns}
            data={rows}
            getRowKey={(row) => String(row.id)}
            isLoading={!page && !query.isError}
            isRefreshing={Boolean(page && query.isFetching)}
            refreshIndicator="none"
            isSearch
            serverSideSearch
            searchTerm={paging.input}
            onSearchInputChange={paging.setInput}
            onServerSearch={paging.applyTableSearch}
            searchFieldProps={{
              placeholder: 'Search pending leave requests',
              inputProps: { 'aria-label': 'Search pending leave requests' },
            }}
            isFilter={false}
            showColumns
            showExport
            showFullScreen
            exportScope="loaded"
            exportLabel="Export page"
            showCheckbox={false}
            isShowedDense={false}
            isPagination
            serverSidePagination
            totalCount={page?.totalCount ?? 0}
            page={paging.page}
            rowsPerPage={paging.pageSize}
            rowsPerPageOptions={[10, 20, 25]}
            onServerPagination={(next, size) => {
              paging.setPage(next - 1);
              paging.setPageSize(size);
            }}
            noDataText="No matching leave requests."
            errorContent={
              query.isError ? (
                <Stack spacing={1} alignItems="center" sx={{ py: 2 }}>
                  <Typography variant="body2">Leave requests could not be loaded.</Typography>
                  <Button size="small" onClick={query.refetch}>
                    Retry
                  </Button>
                </Stack>
              ) : undefined
            }
            wrapperProps={{ sx: dashboardTaskTableSx }}
            tableContainerProps={{ sx: { height: 1 } }}
          />
          {page && options.length > 1 && (
            <Typography variant="caption" color="text.secondary">
              Results for {label}. Select another class to view its requests.
            </Typography>
          )}
        </>
      ) : (
        <EmptyContent
          title="Leave requests are unavailable with your current access"
          sx={{ py: 2 }}
        />
      )}
    </Stack>
  );
}

function ClassTask({
  queue,
  rows,
  href,
  description,
  loading,
  fetching,
  error,
  retry,
  available,
  partial,
}: {
  queue: Queue;
  rows: TaskRow[];
  href?: string;
  description?: string;
  loading?: boolean;
  fetching?: boolean;
  error?: boolean;
  retry?: () => unknown;
  available: boolean;
  partial?: boolean;
}) {
  const [search, setSearch] = useState('');
  const searchableRows = rows.map((row) => ({
    ...row,
    searchText: `${row.name} ${row.classLabel ?? ''}`,
  }));
  const filtered = searchableRows.filter((row) =>
    row.searchText.toLowerCase().includes(search.toLowerCase())
  );
  return (
    <Stack
      spacing={1.5}
      sx={{ ...dashboardTaskPanelSx, p: 1.5 }}
      aria-busy={Boolean(loading || fetching)}
    >
      <TaskHeading queue={queue} href={href} description={description} />
      {error ? (
        <StudentFeedback
          notificationKey={`teacher-dashboard-task-${queue.id}`}
          presentation="persistent"
          severity="error"
          action={
            retry && (
              <Button size="small" color="inherit" onClick={retry}>
                Retry
              </Button>
            )
          }
        >
          {queue.label} could not be loaded.
        </StudentFeedback>
      ) : loading && !available ? (
        <Skeleton variant="rounded" sx={{ minHeight: 160 }} aria-label={`Loading ${queue.label}`} />
      ) : !available ? (
        <EmptyContent title="Details are unavailable with your current access" sx={{ py: 2 }} />
      ) : (
        <>
          <CustomizableTable
            variant="embedded"
            tableId={`student-teacher-tasks-${queue.id}`}
            tableTitle={queue.label}
            columns={taskColumns(queue.id)}
            data={searchableRows}
            getRowKey={(row) => String(row.id)}
            isRefreshing={fetching}
            refreshIndicator="none"
            isFilter={false}
            isSearch
            searchTerm={search}
            onSearchInputChange={setSearch}
            searchableFields={['searchText']}
            searchFieldProps={{
              placeholder: 'Search student or class',
              inputProps: { 'aria-label': 'Search student or class' },
            }}
            showColumns
            showExport
            showFullScreen
            exportScope="all"
            exportLabel={partial ? 'Export visible records' : 'Export'}
            showCheckbox={false}
            isShowedDense={false}
            isPagination
            noDataText="No matching records."
            wrapperProps={{ sx: dashboardTaskTableSx }}
            tableContainerProps={{ sx: { height: 1 } }}
          />
          {partial && (
            <Typography variant="body2" color="text.secondary">
              Showing {fNumber(filtered.length)} visible records of {fNumber(queue.count)}. Open the
              class register for details.
            </Typography>
          )}
        </>
      )}
    </Stack>
  );
}

export function TeacherPhase2Tasks({
  data,
  divisionId,
  identityKey,
  academicYearId,
  insights,
  trend,
  queue,
  onQueueChange,
  groupFilter = 'all',
  search = '',
  insightsLoading,
  insightsError,
  retryInsights,
  trendLoading,
  trendError,
  retryTrend,
}: {
  data: TeacherStudentDashboard;
  divisionId?: string;
  identityKey: string;
  academicYearId: string;
  insights?: TeacherStudentDashboardFollowUps;
  trend?: TeacherStudentDashboardTrend;
  queue?: string;
  onQueueChange?: (queue: TeacherTaskQueue) => void;
  groupFilter?: TeacherTaskGroup;
  search?: string;
  insightsLoading?: boolean;
  insightsError?: boolean;
  retryInsights?: () => unknown;
  trendLoading?: boolean;
  trendError?: boolean;
  retryTrend?: () => unknown;
}) {
  const [localQueue, setLocalQueue] = useState<TeacherTaskQueue>();
  const classes = data.classes.filter((item) => !divisionId || item.divisionId === divisionId);
  const labelMap = teacherClassLabels(data.classes);
  const assigned = new Set(classes.map((item) => item.divisionId));
  const dayAvailable = data.availability === 'available';
  const registers = (data.registers ?? []).filter(
    (row) => assigned.has(row.divisionId) && registerNeedsSubmission(row)
  );
  const absences = data.absences ?? [];
  const repeatedAbsences =
    !insightsError && insights?.repeatedAbsenceDetailsVisible
      ? insights.repeatedAbsences
      : undefined;
  const belowTarget =
    !trendError && trend?.belowTargetDetailsVisible ? trend.belowTargetStudents : undefined;
  const today = data.schoolDate === data.schoolToday;
  const groups = [
    { id: 'today', label: today ? 'Today' : 'Daily work', color: 'primary.main' },
    { id: 'follow-up', label: 'Student follow-up', color: 'text.secondary' },
  ] as const;
  const candidates: Queue[] = [
    ...(dayAvailable && data.registers != null
      ? [
          {
            id: 'registers',
            label: 'Registers to submit',
            count: registers.length,
            icon: 'mdi:calendar-check-outline',
            group: 'today',
          } as const,
        ]
      : []),
    ...(data.pendingLeaveCount != null
      ? [
          {
            id: 'leave',
            label: 'Pending leave requests',
            count: data.pendingLeaveCount,
            icon: 'mdi:calendar-account-outline',
            group: 'today',
          } as const,
        ]
      : []),
    ...(dayAvailable && data.absentCount != null
      ? [
          {
            id: 'absences',
            label: today ? 'Today’s absences' : 'Absences on selected date',
            count: data.absentCount,
            icon: 'mdi:account-off-outline',
            group: 'today',
          } as const,
        ]
      : []),
    ...(dayAvailable && data.canViewTrend
      ? [
          {
            id: 'repeated-absences',
            label: 'Repeated absences',
            count: repeatedAbsences ? insights?.repeatedAbsenceStudentCount : undefined,
            icon: 'mdi:calendar-alert-outline',
            group: 'follow-up',
          } as const,
        ]
      : []),
    ...(dayAvailable && data.canViewTrend
      ? [
          {
            id: 'below-target',
            label: 'Below school target',
            count: !trendError ? trend?.belowTargetCount : undefined,
            icon: 'mdi:chart-line',
            group: 'follow-up',
          } as const,
        ]
      : []),
  ];
  const queues = candidates.filter(
    (item) =>
      (groupFilter === 'all' || item.group === groupFilter) &&
      item.label.toLowerCase().includes(search.trim().toLowerCase())
  );
  const selected =
    queues.find((item) => item.id === (queue ?? localQueue)) ??
    queues.find((item) => (item.count ?? 0) > 0) ??
    queues[0];
  if (!selected)
    return (
      <Paper variant="outlined" sx={{ p: 2 }}>
        <EmptyContent title="No matching tasks" sx={{ py: 2 }} />
      </Paper>
    );

  let rows: TaskRow[] = [];
  let href: string | undefined;
  let available = true;
  let partial = false;
  let description = 'Attendance';
  let loading = false;
  let error = false;
  let retry: (() => unknown) | undefined;
  if (selected.id === 'registers') {
    rows = registers.map((row) => ({
      id: row.divisionId,
      name: labelMap.get(row.divisionId) ?? classLabel(row),
      status: row.status,
      schoolDate: data.schoolDate,
      canMark: row.canMark,
      href: row.href,
    }));
    description = `${description} · ${dateCell(data.schoolDate)}`;
  } else if (selected.id === 'absences') {
    rows = absences.map((row) => ({
      id: row.studentId,
      name: row.name,
      classLabel: classLabel(row),
      schoolDate: data.schoolDate,
      href: row.href,
    }));
    available = data.absences != null;
    partial = available && data.absentCount != null && data.absentCount > rows.length;
    description = `${description} · ${dateCell(data.schoolDate)}`;
  } else if (selected.id === 'repeated-absences') {
    rows = (repeatedAbsences ?? []).map((row) => ({
      id: row.enrollmentId,
      name: row.studentName,
      classLabel: labelMap.get(row.divisionId) ?? classLabel(row),
      consecutiveDays: row.consecutiveDays,
      lastAbsent: row.to,
      href: row.href,
    }));
    available = repeatedAbsences != null;
    href = insightsError ? undefined : safeReportLink(insights?.reportHref);
    loading = Boolean(insightsLoading);
    error = Boolean(insightsError);
    retry = retryInsights;
  } else if (selected.id === 'below-target') {
    rows = (belowTarget ?? []).map((row) => ({
      id: row.enrollmentId,
      name: row.name,
      classLabel: classLabel(row),
      percentage: row.percentage,
      expectedDays: row.expectedDays,
      recordedDays: row.recordedDays,
      isProvisional: row.isProvisional,
      href: row.href,
    }));
    available = belowTarget != null;
    href = trendError ? undefined : safeReportLink(trend?.belowTargetReportHref);
    description = trend ? `Attendance · School target ${fPercent(trend.threshold)}` : description;
    loading = Boolean(trendLoading);
    error = Boolean(trendError);
    retry = retryTrend;
  }

  return (
    <DashboardTaskLayout
      queueLabel="Teacher task queues"
      queues={
        <Stack spacing={1}>
          {groups.map((group) => {
            const items = queues.filter((item) => item.group === group.id);
            if (!items.length) return null;
            return (
              <Box key={group.id}>
                <Stack direction="row" alignItems="center" spacing={1} sx={{ px: 1, py: 0.75 }}>
                  <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: group.color }} />
                  <Typography variant="subtitle2">{group.label}</Typography>
                </Stack>
                <List disablePadding>
                  {items.map((item) => (
                    <ListItemButton
                      key={item.id}
                      selected={selected.id === item.id}
                      aria-label={`${item.label}, ${item.count == null ? 'unavailable' : fNumber(item.count)}`}
                      onClick={() => {
                        setLocalQueue(item.id);
                        onQueueChange?.(item.id);
                      }}
                      sx={{
                        borderRadius: 0.75,
                        minHeight: 40,
                        gap: 1,
                        '&.Mui-selected': { borderLeft: 3, borderColor: 'primary.main' },
                      }}
                    >
                      <Iconify
                        icon={item.icon}
                        width={18}
                        sx={{ color: 'text.secondary', flexShrink: 0 }}
                      />
                      <Typography variant="body2" sx={{ flex: 1, minWidth: 0 }}>
                        {item.label}
                      </Typography>
                      <Typography variant="subtitle2">
                        {item.count == null ? '—' : fNumber(item.count)}
                      </Typography>
                    </ListItemButton>
                  ))}
                </List>
              </Box>
            );
          })}
        </Stack>
      }
    >
      {selected.id === 'leave' ? (
        <LeaveTask
          key={`${identityKey}:${academicYearId}:${divisionId ?? 'all'}`}
          queue={selected}
          classes={classes}
          academicYearId={academicYearId}
          identityKey={identityKey}
        />
      ) : (
        <ClassTask
          key={`${selected.id}:${identityKey}:${academicYearId}:${divisionId ?? 'all'}:${data.schoolDate}`}
          queue={selected}
          rows={rows}
          href={href}
          description={description}
          available={available}
          partial={partial}
          loading={loading && !available}
          fetching={loading && available}
          error={error}
          retry={retry}
        />
      )}
    </DashboardTaskLayout>
  );
}
