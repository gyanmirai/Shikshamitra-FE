'use client';

import type { GrantedPermission } from 'src/utils/permissions';
import type { DateRange } from 'src/components/custom-date-range-picker';
import type {
  AdminDashboardInput,
  AdminDashboardPeriod,
} from 'src/redux/student/dashboard/student-admin-dashboard-api';
import type {
  StaffDashboardDivision,
  StudentModuleDashboardLink,
  StudentModuleDashboardContext,
} from 'src/redux/student/dashboard/student-module-dashboard-types';

import { DatePicker } from '@mui/x-date-pickers';
import { Iconify } from 'src/components/iconify';
import { useSearchParams } from 'next/navigation';
import { fNumber } from 'src/utils/format-number';
import { fDateTime } from 'src/utils/format-time';
import { CustomTabs } from 'src/components/custom-tabs';
import CustomSelect from 'src/components/custom-select';
import { EmptyContent } from 'src/components/empty-content';
import { hasGrantedPermission } from 'src/utils/permissions';
import { toDateOnly, parseDateOnly } from 'src/utils/date-only';
import { useRef, useState, useEffect, useCallback } from 'react';
import { StudentFeedback } from 'src/components/student-feedback';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { CustomDateRangePicker } from 'src/components/custom-date-range-picker';
import DatePickerCalendarHeader from 'src/components/date-picker-calendar-header';
import {
  DashboardTabContent,
  dashboardTaskPanelSx,
} from 'src/components/dashboard/dashboard-task-layout';
import {
  studentPaths,
  studentVisibilityPermissions,
  studentAttendanceNotificationPermissions,
} from 'src/constants/student-menu';
import {
  Box,
  Tab,
  Card,
  Grid,
  Paper,
  Stack,
  Button,
  Tooltip,
  Skeleton,
  IconButton,
  Typography,
} from '@mui/material';
import {
  useGetStaffStudentDashboardQuery,
  useGetStudentModuleDashboardFiltersQuery,
} from 'src/redux/student/dashboard/student-module-dashboard-api';
import {
  useGetAdminDashboardTasksQuery,
  useGetAdminDashboardActivityQuery,
  useGetAdminDashboardAttendanceAnalyticsQuery,
} from 'src/redux/student/dashboard/student-admin-dashboard-api';

import { StaffAttendanceSnapshot } from './staff-dashboard-activity';
import { AdminPhase2Tasks } from '../admin-workspace/admin-phase2-tasks';
import { AdminPhase2Preview } from '../admin-workspace/admin-phase2-preview';
import { useBirthdaySchoolDay } from '../../records/use-birthday-school-day';
import { DashboardCount } from '../admin-workspace/admin-dashboard-overview';
import { StaffLeaveChart, StaffClassOverview } from './staff-phase2-insights';
import StudentDashboardShortcuts from '../components/student-dashboard-shortcuts';
import { StudentDashboardSkeleton } from '../components/student-dashboard-skeleton';
import StudentDirectoryFilterFields from '../../records/student-directory-filter-fields';
import { StaffClassAttendance, StaffPendingRegistersDialog } from './staff-dashboard-registers';
import { dashboardSafeHref, AdminRecordsSearch } from '../admin-workspace/admin-phase2-records';
import {
  AdminReadState,
  DashboardActionLink,
  StudentDashboardMetricIcon,
} from '../admin-workspace/admin-dashboard-panel';
import {
  Attention,
  ActivityCard,
  QuickActions,
  RecentActivity,
  scopedDashboardHref,
} from '../admin-workspace/admin-phase2-today';
import {
  OnboardingChart,
  ActivityAnalytics,
  ApplicationsByStage,
  AttendanceAnalytics,
} from '../admin-workspace/admin-phase2-analytics';
import {
  dashboardApiScope,
  validDashboardFilters,
  emptyDashboardFilters,
  dashboardFiltersFromUrl,
  dashboardDisplayFilters,
} from '../admin-dashboard-scope';
import {
  adminTabs,
  validDate,
  adminModules,
  includesModule,
  dashboardPeriod,
  adminTaskPriorities,
  canDisplayAdminTask,
  liveDashboardOptions,
  updateDashboardQuery,
} from '../admin-workspace/admin-phase2-model';

import type { AdminDashboardTab } from '../admin-workspace/admin-phase2-model';
import type { AdminPreviewRequest } from '../admin-workspace/admin-phase2-preview';
import type { DirectoryFilters } from '../../records/student-directory-filter-fields';

type StaffMetric = {
  label: string;
  action: string;
  value?: number;
  icon: string;
  href?: string;
  onOpen?: () => void;
};

const isPendingRegister = ({ registerStatus }: StaffDashboardDivision) =>
  registerStatus === 'missing' || registerStatus === 'draft';

function StaffMetrics({ metrics }: { metrics: StaffMetric[] }) {
  if (!metrics.length) return null;
  return (
    <Grid container spacing={1.5} aria-label="Student dashboard totals">
      {metrics.map(({ label, action, value, icon, href, onOpen }) => {
        const name = `${action} (${fNumber(value)})`;
        return (
          <Grid key={label} size={{ xs: 12, sm: 6, lg: 12 / metrics.length }}>
            <Card
              role="group"
              aria-label={label}
              variant="outlined"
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
              <StudentDashboardMetricIcon icon={icon} />
              <Stack sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="body2" fontWeight={600}>
                  {label}
                </Typography>
                {value == null ? (
                  <Skeleton width={48} height={31} aria-label={`Loading ${label}`} />
                ) : (
                  <DashboardCount value={value} />
                )}
              </Stack>
              {value == null ? null : onOpen ? (
                <Tooltip title={action}>
                  <IconButton
                    size="small"
                    aria-label={name}
                    onClick={onOpen}
                    sx={{
                      width: { xs: 44, sm: 36 },
                      height: { xs: 44, sm: 36 },
                      color: 'text.secondary',
                      flexShrink: 0,
                    }}
                  >
                    <Iconify icon="mdi:chevron-right" width={20} aria-hidden />
                  </IconButton>
                </Tooltip>
              ) : (
                <DashboardActionLink
                  href={href}
                  label={action}
                  ariaLabel={name}
                  icon="mdi:chevron-right"
                />
              )}
            </Card>
          </Grid>
        );
      })}
    </Grid>
  );
}

export default function StaffDashboardWorkspace({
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
  const params = useSearchParams();
  const academicYearId = year.id ?? '';
  const filters = dashboardFiltersFromUrl(params, academicYearId);
  const scope = dashboardApiScope(filters);
  const hasFilters = Object.values(filters).some(Boolean);
  const tab = adminTabs.includes(params.get('tab') as AdminDashboardTab)
    ? (params.get('tab') as AdminDashboardTab)
    : 'today';
  const hasLink = (id: string) => links.some((link) => link.id === id);
  const canViewAttendance = hasLink('attendance');
  const canViewDirectory = hasLink('directory');
  const canViewLeave = hasLink('leave');
  const canViewReports = hasLink('attendance-reports');
  const admissionsVisible = hasLink('inquiries') || hasLink('applications');
  const setupVisible = hasLink('onboarding');
  const canViewActivity =
    canViewAttendance ||
    canViewDirectory ||
    canViewLeave ||
    canViewReports ||
    admissionsVisible ||
    setupVisible;
  const moduleLinks = {
    admissions: links.some((link) =>
      ['inquiries', 'applications', 'assessments', 'reviews'].includes(link.id)
    ),
    onboarding: setupVisible,
    records: links.some((link) =>
      ['directory', 'documents', 'transitions', 'reports'].includes(link.id)
    ),
    attendance: canViewAttendance || canViewLeave || canViewReports,
    notification:
      hasGrantedPermission(permissions, studentAttendanceNotificationPermissions.view) &&
      hasGrantedPermission(permissions, studentVisibilityPermissions.notification),
  };
  const availableModules = adminModules.filter((item) => item.id === 'all' || moduleLinks[item.id]);
  const module = availableModules.find((item) => item.id === params.get('module'))?.id ?? 'all';
  const showAdmissions = admissionsVisible && includesModule(module, 'admissions');
  const showSetup = setupVisible && includesModule(module, 'onboarding');
  const showRecords = canViewDirectory && includesModule(module, 'records');
  const showAttendance = canViewAttendance && includesModule(module, 'attendance');
  const showLeave = canViewLeave && includesModule(module, 'attendance');
  const showTrend = canViewReports && includesModule(module, 'attendance');
  const [date, setDate] = useState<string>();
  const [registersOpen, setRegistersOpen] = useState<'pending' | 'all'>();
  const [taskSearch, setTaskSearch] = useState('');
  const [preview, setPreview] = useState<{ request: AdminPreviewRequest; key: string }>();
  const classTable = useRef<HTMLDivElement>(null);
  const priority =
    adminTaskPriorities.find((item) => item.id === params.get('priority'))?.id ?? 'all';
  const yearStart = toDateOnly(year.startDate) || undefined;
  const yearEnd = toDateOnly(year.endDate) || undefined;
  const clockDay = useBirthdaySchoolDay();
  const requestedDate = date ?? (yearEnd && yearEnd < clockDay ? yearEnd : undefined);
  const analyticsPeriod = dashboardPeriod({
    day: clockDay,
    yearStart,
    yearEnd,
    preset: params.get('period'),
    from: params.get('from'),
    to: params.get('to'),
  });
  const validPeriod =
    analyticsPeriod.from <= analyticsPeriod.to &&
    (!yearStart || analyticsPeriod.from >= yearStart) &&
    (!yearEnd || analyticsPeriod.to <= yearEnd);
  const query = useGetStaffStudentDashboardQuery(
    {
      identityKey,
      academicYearId,
      ...scope,
      date: requestedDate,
      includeAdmissions: (tab !== 'tasks' && (showAdmissions || showSetup)) || undefined,
      ...(tab === 'analytics' && showLeave && validPeriod
        ? { from: analyticsPeriod.from, to: analyticsPeriod.to }
        : {}),
    },
    {
      ...liveDashboardOptions,
      skip: !canViewActivity || !academicYearId || tab === 'tasks',
    }
  );
  const filterQuery = useGetStudentModuleDashboardFiltersQuery(
    { identityKey, academicYearId, workspace: 'staff' },
    {
      ...liveDashboardOptions,
      skip:
        !canViewActivity ||
        !academicYearId ||
        tab !== 'tasks' ||
        context.scopeLabel === 'No academic scope is assigned',
    }
  );
  const scopeError = tab === 'tasks' ? filterQuery.isError : query.isError;
  // The workspace remounts for each identity and year. Keep only the shared hierarchy and
  // school clock during a date or class change. Counts always come from currentData.
  const options = !scopeError
    ? tab === 'tasks'
      ? filterQuery.currentData
      : query.data?.options
    : undefined;
  const invalidFilters = Boolean(options && !validDashboardFilters(filters, options));
  const ready = Boolean(
    academicYearId &&
    identityKey &&
    canViewActivity &&
    (!hasFilters || options) &&
    !invalidFilters &&
    context.scopeLabel !== 'No academic scope is assigned'
  );
  const data = !query.isError && !invalidFilters ? query.currentData : undefined;
  const loading = query.isFetching && !data;
  const attendance = showAttendance ? (data?.attendance ?? undefined) : undefined;
  const scopeInput: AdminDashboardInput = {
    identityKey,
    academicYearId,
    ...scope,
    workspace: 'staff',
    date: requestedDate,
  };
  const tasksEnabled =
    ready && tab !== 'analytics' && (showAdmissions || showSetup || showAttendance || showLeave);
  const tasks = useGetAdminDashboardTasksQuery(scopeInput, {
    ...liveDashboardOptions,
    skip: !tasksEnabled,
  });
  // Either independently authorized response supplies the attendance policy's school date.
  const schoolToday = canViewAttendance
    ? (data?.attendance?.schoolToday ??
      tasks.currentData?.schoolDate ??
      query.data?.attendance?.schoolToday)
    : undefined;
  const lastSchoolDay =
    yearEnd && yearEnd < (schoolToday ?? clockDay) ? yearEnd : (schoolToday ?? clockDay);
  const day = date && validDate(date) ? date : lastSchoolDay;
  const attendanceContext =
    attendance ??
    (loading && schoolToday && showAttendance
      ? { schoolToday, schoolDate: date ?? schoolToday }
      : undefined);
  const period: AdminDashboardPeriod = {
    ...scopeInput,
    ...(tab === 'analytics' ? analyticsPeriod : { from: day, to: day, groupBy: 'day' }),
    module: module === 'admissions' || module === 'onboarding' ? module : 'all',
    includeWorkflows: tab === 'analytics',
  };
  const activityEnabled =
    ready &&
    tab !== 'tasks' &&
    (showAdmissions || showSetup) &&
    (tab === 'analytics' ||
      !canViewAttendance ||
      Boolean(requestedDate || schoolToday || data || (query.isError && !tasks.isFetching))) &&
    period.from <= period.to;
  const activity = useGetAdminDashboardActivityQuery(period, {
    ...liveDashboardOptions,
    skip: !activityEnabled,
  });
  const attendanceQuery = useGetAdminDashboardAttendanceAnalyticsQuery(period, {
    ...liveDashboardOptions,
    skip: !ready || tab !== 'analytics' || !showTrend || !validPeriod,
  });
  const visibleTasks =
    !tasks.isError && tasks.currentData
      ? {
          ...tasks.currentData,
          queues: tasks.currentData.queues.filter((queue) =>
            canDisplayAdminTask(queue, links, permissions)
          ),
        }
      : undefined;
  const taskState = {
    currentData: visibleTasks,
    isFetching: tasks.isFetching,
    isError: tasks.isError,
    refetch: tasks.refetch,
  };
  const canViewMilestone = (id: string) =>
    id === 'newInquiries'
      ? hasLink('inquiries')
      : id === 'setupCompleted'
        ? hasLink('onboarding')
        : ['applicationsSubmitted', 'admissionsFinalized'].includes(id) && hasLink('applications');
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
          conversion: null,
          workflows: hasLink('applications') ? activity.currentData.workflows : [],
        }
      : undefined;
  const activityState = {
    currentData: activityData,
    isFetching: activity.isFetching,
    isError: activity.isError,
    refetch: activity.refetch,
  };
  const admissionsState = {
    currentData: data?.admissions ?? undefined,
    isFetching: query.isFetching,
    isError: query.isError,
    refetch: query.refetch,
  };
  const rows = data?.rows ?? [];
  const pendingRows = rows.filter(isPendingRegister);
  const assignedRegisters = rows.filter((row) => Boolean(row.registerHref));
  const pendingRegisters =
    attendance && attendance.availability !== 'outsideYear' ? pendingRows.length : undefined;
  const pendingLeave = showLeave ? (data?.pendingLeave ?? undefined) : undefined;
  const leaveHref = showLeave ? dashboardSafeHref(data?.leaveHref) : undefined;
  const directoryHref = showRecords ? dashboardSafeHref(data?.directoryHref) : undefined;
  const activeStudents = showRecords ? (data?.activeStudents ?? undefined) : undefined;
  const scopeParams = new URLSearchParams({ year: academicYearId });
  Object.entries(filters).forEach(([key, value]) => {
    if (value) scopeParams.set(key, value);
  });
  const scopeQuery = scopeParams.toString();
  const registerHref =
    showAttendance && assignedRegisters.length
      ? scopedDashboardHref(
          `${studentPaths.attendance.markAttendance}?date=${day}&status=all&dashboard=pending-registers&workspace=staff`,
          scopeQuery
        )
      : undefined;
  const previewKey = JSON.stringify({ scopeInput, tab, module, from: period.from, to: period.to });
  const openPreview = (request: AdminPreviewRequest) => setPreview({ request, key: previewKey });
  const updateFilters = useCallback(
    (changes: Partial<DirectoryFilters>) => {
      setRegistersOpen(undefined);
      setPreview(undefined);
      const next = new URLSearchParams(window.location.search);
      const values = { ...dashboardFiltersFromUrl(next, academicYearId), ...changes };
      updateDashboardQuery({ ...values, year: academicYearId, queue: undefined });
    },
    [academicYearId]
  );
  useEffect(() => {
    if (academicYearId && params.get('year') && params.get('year') !== academicYearId)
      updateFilters(emptyDashboardFilters);
  }, [academicYearId, params, updateFilters]);
  const updateDate = (value?: string) => {
    setDate(value);
    setRegistersOpen(undefined);
    setPreview(undefined);
  };
  const metrics: StaffMetric[] = [];
  const admissionCards = [
    {
      id: 'openInquiries',
      label: 'Open inquiries',
      queue: 'snapshot-open-inquiries',
      icon: 'mdi:message-question-outline',
      allowed: showAdmissions && hasLink('inquiries'),
    },
    {
      id: 'pipeline',
      label: 'Applications in pipeline',
      queue: 'snapshot-pipeline',
      icon: 'mdi:layers-outline',
      allowed: showAdmissions && hasLink('applications'),
    },
    {
      id: 'setup',
      label: 'Setup pending',
      queue: 'snapshot-setup',
      icon: 'mdi:account-cog-outline',
      allowed: showSetup,
    },
  ];
  admissionCards
    .filter((card) => card.allowed)
    .forEach((card) => {
      const metric = data?.admissions?.metrics.find(
        (item) => item.id === card.id && hasGrantedPermission(permissions, item.permission)
      );
      if (metric || loading)
        metrics.push({
          label: card.label,
          action: `View ${card.label.toLowerCase()}`,
          icon: card.icon,
          value: metric?.value,
          onOpen: () =>
            openPreview({
              kind: 'queue',
              queue: card.queue,
              label: card.label,
              href: metric?.href,
            }),
        });
    });
  if (!showAdmissions && !showSetup) {
    if (showRecords || showAttendance)
      metrics.push({
        label: 'Assigned divisions',
        action: 'View assigned divisions',
        value: data ? rows.length : undefined,
        icon: 'mdi:account-group-outline',
        onOpen: () => {
          classTable.current?.scrollIntoView?.({ block: 'nearest' });
          classTable.current?.focus({ preventScroll: true });
        },
      });
    if (showAttendance && (pendingRegisters != null || loading))
      metrics.push({
        label: 'Registers pending',
        action: 'View pending registers',
        value: pendingRegisters,
        icon: 'mdi:clipboard-text-outline',
        onOpen: () => setRegistersOpen('pending'),
      });
    if (showLeave && (pendingLeave != null || loading))
      metrics.push({
        label: 'Leave requests pending',
        action: 'View pending leave requests',
        value: pendingLeave,
        icon: 'mdi:calendar-edit-outline',
        href: leaveHref,
      });
  }
  if (showRecords && (activeStudents != null || loading))
    metrics.push({
      label: 'Active students',
      action: 'View active students',
      value: activeStudents,
      icon: 'mdi:school-outline',
      onOpen: () =>
        openPreview({
          kind: 'queue',
          queue: 'snapshot-active-students',
          label: 'Active students',
          href: directoryHref,
        }),
    });
  const quickActions = links.filter(
    (link) =>
      !['directory', 'attendance', 'leave', 'inquiries', 'applications', 'onboarding'].includes(
        link.id
      )
  );
  const fetching =
    confirmingAccess ||
    query.isFetching ||
    filterQuery.isFetching ||
    activity.isFetching ||
    tasks.isFetching ||
    attendanceQuery.isFetching;
  const activityCard = (
    <ActivityCard query={activityState} module={module} period={period} preview={openPreview} />
  );
  const attention = (
    <Attention
      staff
      query={taskState}
      module={module}
      preview={openPreview}
      openTasks={() => updateDashboardQuery({ tab: 'tasks', queue: undefined })}
    />
  );
  const taskList = (
    <AdminPhase2Tasks
      scope={scopeInput}
      module={module}
      priority={priority}
      search={taskSearch}
      summary={visibleTasks}
      loading={tasks.isFetching}
      error={tasks.isError}
      retry={tasks.refetch}
    />
  );
  const timestamps = [
    data?.generatedAt,
    activityData?.generatedAt,
    visibleTasks?.generatedAt,
    attendanceQuery.currentData?.generatedAt,
  ]
    .filter((value): value is string => Boolean(value))
    .sort();
  const tabs = [
    { value: 'today', label: 'Today', icon: 'mdi:calendar-today-outline' },
    { value: 'analytics', label: 'Analytics', icon: 'mdi:chart-box-outline' },
    { value: 'tasks', label: 'Tasks', icon: 'mdi:clipboard-list-outline' },
  ];
  const controlsAvailable = Boolean(
    academicYearId && context.scopeLabel !== 'No academic scope is assigned'
  );

  return (
    <Box
      role="region"
      aria-label="Student dashboard"
      aria-busy={confirmingAccess || query.isFetching}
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
          description="View student activity and tasks in your assigned academic scope."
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
                onClick={refresh}
                disabled={fetching}
                startIcon={<Iconify icon="mdi:refresh" />}
              >
                Refresh
              </Button>
            </Stack>
          }
        />
        {canViewActivity && academicYearId && (options || (scopeError && hasFilters)) && (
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
                options && {
                  ...options,
                  academicYears: [{ id: academicYearId, name: year.name ?? academicYearId }],
                }
              }
              isLoading={false}
              disabled={!options}
              requireParentSelection
              requireClassForDivision
              divisionHelpInTooltip
              allClassesLabel="All assigned classes"
              onChange={updateFilters}
            />
            <Button
              size="small"
              color="inherit"
              variant="outlined"
              disabled={!hasFilters}
              onClick={() => updateFilters(emptyDashboardFilters)}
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
            onChange={(_event, value) => {
              updateDashboardQuery({
                tab: value === 'today' ? undefined : value,
                queue: undefined,
              });
              setPreview(undefined);
              setRegistersOpen(undefined);
            }}
            guardUnsavedChanges={false}
            density="compact"
            variant="scrollable"
            scrollButtons="auto"
            allowScrollButtonsMobile
            aria-label="Common dashboard views"
            sx={{ flex: '1 1 285px', minWidth: 0 }}
          >
            {tabs.map((item) => (
              <Tab
                key={item.value}
                value={item.value}
                label={item.label}
                icon={<Iconify icon={item.icon} width={20} aria-hidden />}
                iconPosition="start"
                id={`staff-tab-${item.value}`}
                aria-controls={`staff-panel-${item.value}`}
              />
            ))}
          </CustomTabs>
          {controlsAvailable && (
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
              <Box sx={{ width: { xs: 1, sm: 180 } }}>
                <CustomSelect
                  label="Module"
                  value={module}
                  multiple={false}
                  options={availableModules.map((item) =>
                    item.id === 'all' ? { ...item, name: 'All permitted modules' } : item
                  )}
                  labelKey="name"
                  valueKey="id"
                  onChange={(value) => {
                    updateDashboardQuery({
                      module: value === 'all' ? undefined : String(value),
                      queue: undefined,
                    });
                    setRegistersOpen(undefined);
                    setPreview(undefined);
                  }}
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
                      updateDate(
                        toDateOnly(value) === lastSchoolDay ? undefined : toDateOnly(value)
                      );
                  }}
                  slotProps={{ textField: { size: 'small', sx: { width: { xs: 1, sm: 170 } } } }}
                />
              )}
              {tab === 'analytics' && (
                <Box sx={{ width: { xs: 1, sm: 270 } }}>
                  <CustomDateRangePicker
                    label="Analytics dates"
                    dateFormat="DD/MM/YYYY"
                    value={[parseDateOnly(analyticsPeriod.from), parseDateOnly(analyticsPeriod.to)]}
                    minDate={parseDateOnly(yearStart) ?? undefined}
                    maxDate={parseDateOnly(lastSchoolDay) ?? undefined}
                    showShortcuts
                    shortcuts={(['7', '30', 'year'] as const).map((preset) => ({
                      label: preset === 'year' ? 'Academic year' : `Last ${preset} days`,
                      getValue: (): DateRange => {
                        const range = dashboardPeriod({
                          day: lastSchoolDay,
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
              {tab === 'tasks' && (
                <>
                  <Box sx={{ flex: '1 1 160px', minWidth: 0 }}>
                    <AdminRecordsSearch
                      label="Search tasks"
                      value={taskSearch}
                      onChange={setTaskSearch}
                    />
                  </Box>
                  <Box sx={{ width: { xs: 1, sm: 170 } }}>
                    <CustomSelect
                      label="Priority"
                      value={priority}
                      multiple={false}
                      options={[
                        { id: 'all', name: 'All priorities' },
                        ...adminTaskPriorities.map((item) => ({ id: item.id, name: item.label })),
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
            </Stack>
          )}
        </Box>
      </Stack>
      <DashboardTabContent tasks={tab === 'tasks'} label="Student dashboard content">
        <Stack
          role="tabpanel"
          id={`staff-panel-${tab}`}
          aria-labelledby={`staff-tab-${tab}`}
          spacing={1.5}
          sx={{ pb: 2, minWidth: 0, ...(tab === 'tasks' ? dashboardTaskPanelSx : {}) }}
        >
          {!links.length && !moduleLinks.notification ? (
            <StudentFeedback notificationKey="STU-0725" presentation="inline" severity="info">
              No student workspaces are available with your current permissions.
            </StudentFeedback>
          ) : canViewActivity && !academicYearId ? (
            <StudentFeedback notificationKey="STU-0718" presentation="inline" severity="info">
              Select an academic year in the header to see your assigned classes.
            </StudentFeedback>
          ) : context.scopeLabel === 'No academic scope is assigned' ? (
            <StudentFeedback notificationKey="STU-0717" presentation="inline" severity="info">
              No academic scope is assigned for this account.
            </StudentFeedback>
          ) : scopeError ? (
            <>
              <StudentFeedback
                notificationKey="STU-0727"
                presentation="inline"
                severity="error"
                action={
                  <Button
                    size="small"
                    onClick={tab === 'tasks' ? filterQuery.refetch : query.refetch}
                  >
                    Retry
                  </Button>
                }
              >
                {tab === 'tasks'
                  ? 'Academic filter choices could not be loaded.'
                  : 'The student summary could not be loaded.'}
              </StudentFeedback>
              {activityEnabled && activityCard}
              {tasksEnabled && tab === 'today' && attention}
              {tasksEnabled && tab === 'tasks' && taskList}
            </>
          ) : invalidFilters ? (
            <StudentFeedback notificationKey="STU-0719" presentation="inline" severity="info">
              These filters are no longer available in your assigned scope. Select Reset filters to
              continue.
            </StudentFeedback>
          ) : canViewActivity && !options && (hasFilters || tab !== 'tasks') ? (
            <StudentDashboardSkeleton showHeading={false} />
          ) : tab === 'today' ? (
            <>
              <StaffMetrics metrics={metrics} />
              {(tasksEnabled || attendanceContext) && (
                <Grid container spacing={1.5}>
                  {tasksEnabled && (
                    <Grid size={{ xs: 12, lg: attendanceContext ? 6 : 12 }}>{attention}</Grid>
                  )}
                  {attendanceContext && (
                    <Grid size={{ xs: 12, lg: tasksEnabled ? 6 : 12 }}>
                      <StaffAttendanceSnapshot
                        attendance={attendance}
                        {...attendanceContext}
                        date={date}
                        yearStart={yearStart}
                        yearEnd={yearEnd}
                        onDateChange={updateDate}
                        onOpenRegisters={() => setRegistersOpen('all')}
                      />
                    </Grid>
                  )}
                </Grid>
              )}
              <Grid container spacing={1.5} alignItems="stretch">
                {(showAdmissions || showSetup) && (
                  <Grid size={{ xs: 12, lg: 7 }}>{activityCard}</Grid>
                )}
                <Grid size={{ xs: 12, lg: showAdmissions || showSetup ? 5 : 12 }}>
                  <QuickActions
                    staff
                    staffLinks={links}
                    module={module}
                    permissions={permissions}
                    scopeQuery={scopeQuery}
                    registerHref={registerHref}
                  />
                </Grid>
              </Grid>
              <Grid container spacing={1.5}>
                {(showAdmissions || showSetup) && (
                  <Grid size={{ xs: 12, lg: showRecords || showAttendance ? 7 : 12 }}>
                    <RecentActivity
                      key={previewKey}
                      query={activityState}
                      module={module}
                      period={period}
                      preview={openPreview}
                    />
                  </Grid>
                )}
                {(showRecords || showAttendance) && (
                  <Grid size={{ xs: 12, lg: showAdmissions || showSetup ? 5 : 12 }}>
                    <Box ref={classTable} tabIndex={-1}>
                      {showRecords && data?.classes ? (
                        <StaffClassOverview data={data} />
                      ) : (
                        <StaffClassAttendance
                          rows={rows}
                          directoryHref={directoryHref}
                          showAttendance={Boolean(attendanceContext)}
                          showStudents={showRecords}
                          loading={loading}
                          refreshing={Boolean(data && query.isFetching)}
                        />
                      )}
                    </Box>
                  </Grid>
                )}
              </Grid>
              {registersOpen && attendance && (
                <StaffPendingRegistersDialog
                  title={registersOpen === 'all' ? 'Assigned registers' : 'Pending registers'}
                  rows={registersOpen === 'all' ? assignedRegisters : pendingRows}
                  onClose={() => setRegistersOpen(undefined)}
                />
              )}
              {quickActions.length > 0 && !canViewActivity && (
                <StudentDashboardShortcuts links={quickActions} />
              )}
            </>
          ) : tab === 'analytics' ? (
            <Grid container spacing={1.5} alignItems="stretch">
              {(showAdmissions || showSetup) && (
                <Grid size={{ xs: 12, lg: 6 }}>
                  <ActivityAnalytics
                    query={activityState}
                    module={module}
                    period={period}
                    preview={openPreview}
                  />
                </Grid>
              )}
              {showAdmissions && hasLink('applications') && (
                <Grid size={{ xs: 12, lg: 6 }}>
                  <ApplicationsByStage query={activityState} />
                </Grid>
              )}
              {showSetup && (
                <Grid size={{ xs: 12, lg: 6 }}>
                  <OnboardingChart
                    query={admissionsState}
                    permissions={permissions}
                    preview={openPreview}
                  />
                </Grid>
              )}
              {showTrend && <AttendanceAnalytics query={attendanceQuery} trendOnly />}
              {showRecords && (
                <Grid size={{ xs: 12, lg: 6 }}>
                  <AdminReadState
                    query={{
                      currentData: data,
                      isFetching: query.isFetching,
                      isError: query.isError,
                      refetch: query.refetch,
                    }}
                  >
                    {(value) => <StaffClassOverview data={value} title="Class-wise strength" />}
                  </AdminReadState>
                </Grid>
              )}
              {showLeave && validPeriod && (
                <Grid size={{ xs: 12, lg: 6 }}>
                  <AdminReadState
                    query={{
                      currentData: data?.leaveAnalytics ?? undefined,
                      isFetching: query.isFetching,
                      isError: query.isError,
                      refetch: query.refetch,
                    }}
                  >
                    {(value) => <StaffLeaveChart data={value} />}
                  </AdminReadState>
                </Grid>
              )}
              {!showAdmissions && !showSetup && !showTrend && !showRecords && !showLeave && (
                <EmptyContent title="No analytics available for this module" />
              )}
            </Grid>
          ) : (
            taskList
          )}
          {preview?.key === previewKey && (
            <AdminPhase2Preview
              key={previewKey}
              request={preview.request}
              scope={scopeInput}
              close={() => setPreview(undefined)}
            />
          )}
        </Stack>
      </DashboardTabContent>
    </Box>
  );
}
