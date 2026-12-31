'use client';

import type { GrantedPermission } from 'src/utils/permissions';
import type { DateRange } from 'src/components/custom-date-range-picker';
import type { AdminDashboardPeriod } from 'src/redux/student/dashboard/student-admin-dashboard-api';
import type {
  StudentModuleDashboardLink,
  StudentModuleDashboardContext,
} from 'src/redux/student/dashboard/student-module-dashboard-types';

import { useState } from 'react';
import { DatePicker } from '@mui/x-date-pickers';
import { Iconify } from 'src/components/iconify';
import { useSearchParams } from 'next/navigation';
import { fDateTime } from 'src/utils/format-time';
import { CustomTabs } from 'src/components/custom-tabs';
import CustomSelect from 'src/components/custom-select';
import { hasGrantedPermission } from 'src/utils/permissions';
import { toDateOnly, parseDateOnly } from 'src/utils/date-only';
import { StudentFeedback } from 'src/components/student-feedback';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { Box, Tab, Paper, Stack, Button, Typography } from '@mui/material';
import { CustomDateRangePicker } from 'src/components/custom-date-range-picker';
import DatePickerCalendarHeader from 'src/components/date-picker-calendar-header';
import {
  DashboardTabContent,
  dashboardTaskPanelSx,
} from 'src/components/dashboard/dashboard-task-layout';
import {
  studentPaths,
  studentPermissions,
  studentVisibilityPermissions,
  studentAttendanceNotificationPermissions,
} from 'src/constants/student-menu';
import {
  useGetAdminDashboardTasksQuery,
  useGetAdminDashboardActivityQuery,
  useGetPrincipalEnrollmentGrowthQuery,
  useGetPrincipalAttendanceInsightsQuery,
  useGetAdminDashboardAttendanceAnalyticsQuery,
} from 'src/redux/student/dashboard/student-admin-dashboard-api';

import { AdminPhase2Today } from './admin-phase2-today';
import { AdminPhase2Tasks } from './admin-phase2-tasks';
import { AdminPhase2Preview } from './admin-phase2-preview';
import { AdminRecordsSearch } from './admin-phase2-records';
import { AdminPhase2Analytics } from './admin-phase2-analytics';
import { useAdminDashboardBirthdays } from './admin-dashboard-birthdays';
import { useAdminDashboardScope } from '../hooks/use-admin-dashboard-scope';
import { useBirthdaySchoolDay } from '../../records/use-birthday-school-day';
import { StudentDashboardSkeleton } from '../components/student-dashboard-skeleton';
import { useStudentDashboardSections } from '../hooks/use-student-dashboard-sections';
import StudentDirectoryFilterFields from '../../records/student-directory-filter-fields';
import { emptyDashboardFilters, dashboardDisplayFilters } from '../admin-dashboard-scope';
import {
  adminTabs,
  validDate,
  adminModules,
  includesModule,
  sectionsForTab,
  dashboardPeriod,
  adminTaskPriorities,
  canDisplayAdminTask,
  liveDashboardOptions,
  updateDashboardQuery,
} from './admin-phase2-model';

import type { AdminDashboardTab } from './admin-phase2-model';
import type { AdminPreviewRequest } from './admin-phase2-preview';

const modulePermissions = {
  admissions: {
    visibility: studentVisibilityPermissions.admissions,
    grants: studentPermissions.enrollment.root,
  },
  onboarding: {
    visibility: studentVisibilityPermissions.onboarding,
    grants: studentPermissions.onboarding.root,
  },
  records: {
    visibility: studentVisibilityPermissions.records,
    grants: studentPermissions.records.root,
  },
  attendance: {
    visibility: studentVisibilityPermissions.attendance,
    grants: studentPermissions.attendance.root,
  },
  notification: {
    visibility: studentVisibilityPermissions.notification,
    grants: [studentAttendanceNotificationPermissions.view],
  },
};

export default function AdminPhase2Workspace({
  context,
  links,
  permissions,
  identityKey,
  year,
  refresh,
  confirmingAccess,
}: {
  context: StudentModuleDashboardContext;
  links: StudentModuleDashboardLink[];
  permissions: GrantedPermission[];
  identityKey: string;
  year: { id?: string; name?: string; startDate?: string; endDate?: string };
  refresh: () => void;
  confirmingAccess: boolean;
}) {
  const principal = context.mode === 'principal';
  const params = useSearchParams();
  const academicYearId = year.id ?? '';
  const yearStart = toDateOnly(year.startDate) || undefined;
  const yearEnd = toDateOnly(year.endDate) || undefined;
  const tab = adminTabs.includes(params.get('tab') as AdminDashboardTab)
    ? (params.get('tab') as AdminDashboardTab)
    : 'today';
  const availableModules = adminModules.filter((item) => {
    if (item.id === 'all') return true;
    const { visibility, grants } = modulePermissions[item.id];
    return (
      hasGrantedPermission(permissions, visibility) &&
      grants.some((grant) => hasGrantedPermission(permissions, grant))
    );
  });
  const module = availableModules.find((item) => item.id === params.get('module'))?.id ?? 'all';
  const [taskSearch, setTaskSearch] = useState('');
  const taskPriority =
    adminTaskPriorities.find((item) => item.id === params.get('priority'))?.id ?? 'all';
  const schoolDay = useBirthdaySchoolDay();
  const requestedDay = params.get('date');
  const lastSchoolDay = yearEnd && yearEnd < schoolDay ? yearEnd : schoolDay;
  const day =
    validDate(requestedDay) &&
    requestedDay <= lastSchoolDay &&
    (!yearStart || requestedDay >= yearStart)
      ? requestedDay
      : lastSchoolDay;
  const analyticsPeriod = dashboardPeriod({
    day: schoolDay,
    yearStart,
    yearEnd,
    preset: params.get('period'),
    from: params.get('from'),
    to: params.get('to'),
  });
  const {
    filters,
    scope,
    options,
    valid,
    query: filterQuery,
    update,
  } = useAdminDashboardScope(identityKey, academicYearId, context.sections.length > 0);
  const input = { identityKey, academicYearId, ...scope };
  const ready = Boolean(academicYearId && identityKey && valid && context.sections.length);
  // Give the task queue a connection before the other independent dashboard summaries.
  const tasksEnabled =
    ready && (tab !== 'analytics' || (!principal && includesModule(module, 'records')));
  // Both tabs use the server's school date by default. Keep explicit and past-year dates.
  const taskInput = {
    ...input,
    ...(principal || (tab === 'today' && (requestedDay || day !== schoolDay)) ? { date: day } : {}),
  };
  const tasks = useGetAdminDashboardTasksQuery(taskInput, {
    ...liveDashboardOptions,
    skip: !tasksEnabled,
  });
  const selectedSections =
    principal && tab === 'tasks' && includesModule(module, 'attendance')
      ? context.sections.filter((section) => section === 'attendance')
      : sectionsForTab(context.sections, tab, module);
  const queries = useStudentDashboardSections(
    selectedSections,
    identityKey,
    academicYearId,
    scope,
    ready,
    tab === 'today' || (principal && tab === 'tasks') ? day : undefined,
    true,
    tab === 'today'
  );
  const period: AdminDashboardPeriod = {
    ...input,
    ...(tab === 'analytics' ? analyticsPeriod : { from: day, to: day, groupBy: 'day' as const }),
    module: module === 'admissions' || module === 'onboarding' ? module : 'all',
    includeWorkflows: tab === 'analytics' && !principal,
  };
  const periodValid =
    period.from <= period.to &&
    (!yearStart || period.from >= yearStart) &&
    (!yearEnd || period.to <= yearEnd);
  const activityEnabled =
    ready && periodValid && selectedSections.includes('admissions') && tab !== 'tasks';
  const activity = useGetAdminDashboardActivityQuery(
    { ...period, includeConversion: tab === 'analytics' },
    { ...liveDashboardOptions, skip: !activityEnabled }
  );
  const canViewInquiryActivity = links.some((link) => link.id === 'inquiries');
  const canViewApplicationActivity = links.some((link) => link.id === 'applications');
  const canViewSetupActivity = links.some((link) => link.id === 'onboarding');
  const canViewMilestone = (id: string) =>
    id === 'newInquiries'
      ? canViewInquiryActivity
      : id === 'setupCompleted'
        ? canViewSetupActivity
        : ['applicationsSubmitted', 'admissionsFinalized'].includes(id) &&
          canViewApplicationActivity;
  const activityData =
    !activity.isError && activity.currentData
      ? {
          ...activity.currentData,
          milestones: activity.currentData.milestones.filter((metric) =>
            canViewMilestone(metric.id)
          ),
          buckets: activity.currentData.buckets.map((bucket) => ({
            ...bucket,
            values: bucket.values.filter((metric) => canViewMilestone(metric.id)),
          })),
          recent: activity.currentData.recent.filter((row) => canViewMilestone(row.metric)),
          conversion:
            canViewInquiryActivity && canViewApplicationActivity
              ? activity.currentData.conversion
              : null,
          workflows: canViewApplicationActivity ? activity.currentData.workflows : [],
        }
      : undefined;
  const visibleActivity = {
    currentData: activityData,
    isFetching: activity.isFetching,
    isError: activity.isError,
    refetch: activity.refetch,
  };
  const attendanceEnabled =
    ready &&
    periodValid &&
    tab === 'analytics' &&
    includesModule(module, 'attendance') &&
    hasGrantedPermission(permissions, studentPermissions.attendance.reports) &&
    hasGrantedPermission(permissions, studentVisibilityPermissions.attendance);
  const attendance = useGetAdminDashboardAttendanceAnalyticsQuery(period, {
    ...liveDashboardOptions,
    skip: !attendanceEnabled,
  });
  const insightsEnabled =
    principal &&
    ready &&
    periodValid &&
    includesModule(module, 'attendance') &&
    hasGrantedPermission(permissions, studentPermissions.attendance.reports) &&
    hasGrantedPermission(permissions, studentVisibilityPermissions.attendance);
  const requestedInsightFrom = params.get('insightFrom');
  const taskInsightFrom =
    validDate(requestedInsightFrom) &&
    requestedInsightFrom <= day &&
    (!yearStart || requestedInsightFrom >= yearStart)
      ? requestedInsightFrom
      : undefined;
  const insights = useGetPrincipalAttendanceInsightsQuery(
    {
      ...input,
      schoolDate: tab === 'analytics' ? analyticsPeriod.to : day,
      from:
        tab === 'analytics' ? analyticsPeriod.from : tab === 'tasks' ? taskInsightFrom : undefined,
    },
    { ...liveDashboardOptions, skip: !insightsEnabled }
  );
  const growthEnabled =
    principal &&
    ready &&
    periodValid &&
    tab === 'analytics' &&
    includesModule(module, 'records') &&
    links.some((link) => link.id === 'directory');
  const enrollmentGrowth = useGetPrincipalEnrollmentGrowthQuery(period, {
    ...liveDashboardOptions,
    skip: !growthEnabled,
  });
  const taskSummary =
    !tasks.isError && tasks.currentData
      ? {
          ...tasks.currentData,
          queues: tasks.currentData.queues.filter((queue) =>
            canDisplayAdminTask(queue, links, permissions)
          ),
        }
      : undefined;
  const visibleTasks = {
    currentData: taskSummary,
    isFetching: tasks.isFetching,
    isError: tasks.isError,
    refetch: tasks.refetch,
  };
  const scopeParams = new URLSearchParams({ year: academicYearId });
  Object.entries(filters).forEach(([key, value]) => {
    if (value) scopeParams.set(key, value);
  });
  const scopeQuery = scopeParams.toString();
  const directoryHref =
    ready && links.some((item) => item.id === 'directory')
      ? `${studentPaths.records.directory}?population=Active&dashboard=class-strength&${scopeQuery}`
      : undefined;
  const birthdaysHref =
    ready && links.some((item) => item.id === 'birthdays')
      ? `${studentPaths.records.birthdays}?dashboard=birthdays&${scopeQuery}`
      : undefined;
  const birthdays = useAdminDashboardBirthdays({
    identityKey,
    academicYearId,
    scope,
    enabled: tab === 'today' && includesModule(module, 'records') && Boolean(birthdaysHref),
    live: true,
  });
  const [preview, setPreview] = useState<{ request: AdminPreviewRequest; key: string }>();
  const previewKey = JSON.stringify({ input, tab, module, from: period.from, to: period.to });
  const openPreview = (request: AdminPreviewRequest) => setPreview({ request, key: previewKey });
  const openInsightQueue = (queue: string) =>
    updateDashboardQuery({
      tab: 'tasks',
      module: 'attendance',
      priority: undefined,
      queue,
      date: tab === 'analytics' ? analyticsPeriod.to : day,
      insightFrom: tab === 'analytics' ? analyticsPeriod.from : undefined,
    });
  const activeQueries = selectedSections.map((key) => queries[key]);
  const fetching =
    confirmingAccess ||
    filterQuery.isFetching ||
    activeQueries.some((query) => query.isFetching) ||
    activity.isFetching ||
    attendance.isFetching ||
    tasks.isFetching ||
    insights.isFetching ||
    enrollmentGrowth.isFetching ||
    birthdays.isFetching;
  const timestamps = [
    ...activeQueries.map((query) => query.currentData?.generatedAt),
    activity.currentData?.generatedAt,
    attendance.currentData?.generatedAt,
    tasks.currentData?.generatedAt,
    insights.currentData?.generatedAt,
    enrollmentGrowth.currentData?.generatedAt,
  ]
    .filter((value): value is string => Boolean(value))
    .sort();
  const hasFilters = Object.values(filters).some(Boolean);
  const showScope = context.sections.length > 0;

  return (
    <Box
      role="region"
      aria-label="Student dashboard"
      aria-busy={confirmingAccess}
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: 1.5,
        height: 1,
        minHeight: 0,
        minWidth: 0,
        overflow: 'hidden',
      }}
    >
      <Stack component="header" spacing={1} sx={{ flexShrink: 0 }}>
        <CustomBreadcrumbs
          heading="Student Dashboard"
          description="Student activity, insights and tasks for the selected academic scope."
          links={[{ name: 'Student', href: studentPaths.dashboard }, { name: 'Dashboard' }]}
          sx={{ backdropFilter: 'none' }}
          action={
            <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap">
              {timestamps[0] && (
                <Typography variant="caption" color="text.secondary">
                  Updated {fDateTime(timestamps[0], 'DD MMM YYYY hh:mm:ss a')}
                </Typography>
              )}
              <Button
                size="small"
                variant="outlined"
                color="inherit"
                disabled={fetching}
                startIcon={<Iconify icon="mdi:refresh" />}
                onClick={() => {
                  refresh();
                  if (!birthdays.isUninitialized) birthdays.refetch();
                }}
              >
                Refresh
              </Button>
            </Stack>
          }
        />
        {academicYearId && showScope && (
          <Stack
            component={Paper}
            variant="outlined"
            direction={{ xs: 'column', lg: 'row' }}
            spacing={1}
            alignItems={{ xs: 'stretch', lg: 'center' }}
            sx={{ p: 1, borderRadius: 2 }}
          >
            <StudentDirectoryFilterFields
              values={options ? dashboardDisplayFilters(filters, options) : emptyDashboardFilters}
              options={
                options
                  ? {
                      ...options,
                      academicYears: [{ id: academicYearId, name: year.name ?? academicYearId }],
                    }
                  : undefined
              }
              isLoading={filterQuery.isFetching && !options}
              disabled={!options || filterQuery.isError}
              requireParentSelection
              requireClassForDivision
              divisionHelpInTooltip
              onChange={update}
            />
            <Button
              size="small"
              variant="outlined"
              color="inherit"
              onClick={() => update(emptyDashboardFilters)}
              disabled={!hasFilters}
              sx={{ flexShrink: 0, alignSelf: { xs: 'flex-end', lg: 'center' } }}
            >
              Reset filters
            </Button>
          </Stack>
        )}
        <Box
          component={Paper}
          variant="outlined"
          sx={{
            display: 'flex',
            alignItems: 'center',
            flexWrap: 'wrap',
            minWidth: 0,
            borderRadius: 2,
          }}
        >
          <CustomTabs
            value={tab}
            onChange={(_event, value) =>
              updateDashboardQuery({
                tab: value === 'today' ? undefined : value,
                queue: undefined,
                ...(principal ? { insightFrom: undefined } : {}),
              })
            }
            guardUnsavedChanges={false}
            density="compact"
            variant="scrollable"
            scrollButtons="auto"
            allowScrollButtonsMobile
            aria-label={principal ? 'Principal dashboard views' : 'Admin dashboard views'}
            sx={{
              flex: '1 1 285px',
              minWidth: 0,
              borderRadius: 'inherit',
              '& .MuiTabs-indicator': { display: 'none' },
            }}
            slotProps={{
              flexContainer: { gap: 1 },
              tab: { gap: 0.75, minWidth: 'auto', borderRadius: 1, color: 'text.secondary' },
              selected: { color: 'text.primary', bgcolor: 'action.selected' },
            }}
          >
            <Tab
              value="today"
              label="Today"
              icon={<Iconify icon="mdi:calendar-today-outline" width={20} aria-hidden />}
              iconPosition="start"
              id="admin-dashboard-tab-today"
              aria-controls="admin-dashboard-panel-today"
            />
            <Tab
              value="analytics"
              label="Analytics"
              icon={<Iconify icon="mdi:chart-box-outline" width={20} aria-hidden />}
              iconPosition="start"
              id="admin-dashboard-tab-analytics"
              aria-controls="admin-dashboard-panel-analytics"
            />
            <Tab
              value="tasks"
              label="Tasks"
              icon={<Iconify icon="mdi:clipboard-list-outline" width={20} aria-hidden />}
              iconPosition="start"
              id="admin-dashboard-tab-tasks"
              aria-controls="admin-dashboard-panel-tasks"
            />
          </CustomTabs>
          {ready && (
            <Stack
              direction="row"
              alignItems="center"
              justifyContent="flex-end"
              flexWrap="wrap"
              gap={1}
              sx={{
                p: 1,
                ml: 'auto',
                minWidth: 0,
                flex: tab === 'tasks' ? '1 1 520px' : { xs: '1 1 100%', sm: '0 1 auto' },
              }}
            >
              <Box sx={{ width: { xs: 1, sm: 180 }, flexShrink: 0 }}>
                <CustomSelect
                  label="Module"
                  value={module}
                  multiple={false}
                  options={availableModules}
                  labelKey="name"
                  valueKey="id"
                  onChange={(value) =>
                    updateDashboardQuery({
                      module: value === 'all' ? undefined : String(value),
                      queue: undefined,
                    })
                  }
                />
              </Box>
              {tab === 'today' && (
                <DatePicker
                  label="School date"
                  value={parseDateOnly(day)}
                  minDate={parseDateOnly(yearStart) ?? undefined}
                  maxDate={parseDateOnly(lastSchoolDay) ?? undefined}
                  format="DD/MM/YYYY"
                  slots={{ calendarHeader: DatePickerCalendarHeader }}
                  onChange={(value, ctx) => {
                    if (!ctx.validationError && value?.isValid())
                      updateDashboardQuery({
                        date: toDateOnly(value) === lastSchoolDay ? undefined : toDateOnly(value),
                      });
                  }}
                  slotProps={{ textField: { size: 'small', sx: { width: { xs: 1, sm: 180 } } } }}
                />
              )}
              {tab === 'tasks' && (
                <>
                  <Box sx={{ flex: '1 1 160px', minWidth: 0, width: { xs: 1, sm: 'auto' } }}>
                    <AdminRecordsSearch
                      label="Search tasks"
                      value={taskSearch}
                      onChange={setTaskSearch}
                    />
                  </Box>
                  <Box sx={{ width: { xs: 1, sm: 170 }, flexShrink: 0 }}>
                    <CustomSelect
                      label="Priority"
                      value={taskPriority}
                      multiple={false}
                      options={[
                        { id: 'all', name: 'All priorities' },
                        ...adminTaskPriorities.map((row) => ({ id: row.id, name: row.label })),
                      ]}
                      labelKey="name"
                      valueKey="id"
                      onChange={(value) =>
                        updateDashboardQuery({
                          priority: value === 'all' ? undefined : String(value),
                          queue: undefined,
                        })
                      }
                    />
                  </Box>
                </>
              )}
              {tab === 'analytics' && (
                <Box sx={{ width: { xs: 1, sm: 270 } }}>
                  <CustomDateRangePicker
                    label="Analytics dates"
                    dateFormat="DD/MM/YYYY"
                    value={[parseDateOnly(analyticsPeriod.from), parseDateOnly(analyticsPeriod.to)]}
                    minDate={parseDateOnly(yearStart) ?? undefined}
                    maxDate={
                      parseDateOnly(yearEnd && yearEnd < schoolDay ? yearEnd : schoolDay) ??
                      undefined
                    }
                    showShortcuts
                    shortcuts={(['7', '30', 'year'] as const).map((preset) => ({
                      label: preset === 'year' ? 'Academic year' : `Last ${preset} days`,
                      getValue: (): DateRange => {
                        const range = dashboardPeriod({
                          day: schoolDay,
                          yearStart,
                          yearEnd,
                          preset,
                        });
                        return [parseDateOnly(range.from), parseDateOnly(range.to)];
                      },
                    }))}
                    onChange={([from, to]) => {
                      if (from?.isValid() && to?.isValid() && !to.isBefore(from))
                        updateDashboardQuery({
                          period: 'custom',
                          from: toDateOnly(from),
                          to: toDateOnly(to),
                        });
                    }}
                  />
                </Box>
              )}
            </Stack>
          )}
        </Box>
      </Stack>
      <DashboardTabContent tasks={tab === 'tasks'} label="Student dashboard content">
        <Box
          role="tabpanel"
          id={`admin-dashboard-panel-${tab}`}
          aria-labelledby={`admin-dashboard-tab-${tab}`}
          sx={{ pb: 2, minWidth: 0, ...(tab === 'tasks' ? dashboardTaskPanelSx : {}) }}
        >
          {filterQuery.isError && (
            <StudentFeedback notificationKey="STU-0719" presentation="toast" severity="error">
              {valid
                ? 'Academic filter choices could not be loaded. Refresh to try again.'
                : 'Academic filter choices could not be loaded. Refresh to confirm the selected scope.'}
            </StudentFeedback>
          )}
          {!context.sections.length ? (
            <StudentFeedback notificationKey="STU-0717" presentation="inline" severity="info">
              No summaries are available with your current academic scope and permissions.
            </StudentFeedback>
          ) : !academicYearId ? (
            <StudentFeedback notificationKey="STU-0718" presentation="inline" severity="info">
              Select an academic year to see your dashboard.
            </StudentFeedback>
          ) : !valid && filterQuery.isError ? null : !valid && !options ? (
            <StudentDashboardSkeleton showHeading={false} />
          ) : !valid ? (
            <StudentFeedback
              notificationKey="STU-0720"
              presentation="persistent"
              severity="warning"
              action={
                <Button size="small" onClick={() => update(emptyDashboardFilters)}>
                  Clear filters
                </Button>
              }
            >
              These filters are outside the selected year or permitted scope.
            </StudentFeedback>
          ) : tab === 'today' ? (
            <AdminPhase2Today
              queries={queries}
              activity={visibleActivity}
              tasks={visibleTasks}
              module={module}
              permissions={permissions}
              links={links}
              period={period}
              birthdays={birthdays}
              birthdaysHref={birthdaysHref}
              scopeQuery={scopeQuery}
              preview={openPreview}
              openTasks={() =>
                updateDashboardQuery({
                  tab: 'tasks',
                  ...(principal ? { queue: undefined, insightFrom: undefined } : {}),
                })
              }
              principal={principal}
              insights={insightsEnabled ? insights : undefined}
              openInsightQueue={openInsightQueue}
            />
          ) : tab === 'analytics' ? (
            <AdminPhase2Analytics
              scope={input}
              scopeQuery={scopeQuery}
              module={module}
              permissions={permissions}
              queries={queries}
              activity={visibleActivity}
              attendance={attendance}
              tasks={visibleTasks}
              period={period}
              directoryHref={directoryHref}
              preview={openPreview}
              principal={principal}
              insights={insightsEnabled ? insights : undefined}
              enrollmentGrowth={growthEnabled ? enrollmentGrowth : undefined}
              openInsightQueue={openInsightQueue}
            />
          ) : (
            <AdminPhase2Tasks
              scope={taskInput}
              module={module}
              priority={taskPriority}
              search={taskSearch}
              summary={taskSummary}
              loading={tasks.isFetching}
              error={tasks.isError}
              retry={tasks.refetch}
              principal={principal}
              insights={insightsEnabled ? insights : undefined}
              registerSummary={
                principal && !queries.attendance.isError
                  ? (queries.attendance.currentData?.attendanceToday ?? undefined)
                  : undefined
              }
            />
          )}
        </Box>
      </DashboardTabContent>
      {preview && preview.key === previewKey && (
        <AdminPhase2Preview
          key={`${preview.key}:${preview.request.kind === 'queue' ? preview.request.queue : preview.request.metric}`}
          request={preview.request}
          scope={taskInput}
          close={() => setPreview(undefined)}
        />
      )}
    </Box>
  );
}
