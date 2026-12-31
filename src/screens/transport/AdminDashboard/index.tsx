'use client';

import type { RootState } from 'src/redux/store';
import type {
  TransportDashboardTarget,
  TransportDashboardDirection,
  TransportDashboardTaskQueue,
} from 'src/redux/transport/dashboard-phase2-api';

import { fTime } from 'src/utils/format-time';
import { GlobalIcons } from 'src/utils/icons';
import { DatePicker } from '@mui/x-date-pickers';
import { Iconify } from 'src/components/iconify';
import { useSearchParams } from 'next/navigation';
import { transportType } from 'src/redux/tagTypes';
import { RouterLink } from 'src/routes/components';
import { Scrollbar } from 'src/components/scrollbar';
import { useDispatch, useSelector } from 'react-redux';
import { CustomTabs } from 'src/components/custom-tabs';
import CustomSelect from 'src/components/custom-select';
import { hasGrantedPermission } from 'src/utils/permissions';
import { TransportStatus } from 'src/enums/trasnport-status';
import { toDateOnly, parseDateOnly } from 'src/utils/date-only';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { useMemo, useState, Suspense, useEffect, useCallback } from 'react';
import { CustomDateRangePicker } from 'src/components/custom-date-range-picker';
import DatePickerCalendarHeader from 'src/components/date-picker-calendar-header';
import { dashboardIdentityKey } from 'src/screens/student/dashboard/dashboard-access';
import { useBirthdaySchoolDay } from 'src/screens/student/records/use-birthday-school-day';
import { AdminRecordsSearch } from 'src/screens/student/dashboard/admin-workspace/admin-phase2-records';
import {
  DashboardTabContent,
  dashboardTaskPanelSx,
} from 'src/components/dashboard/dashboard-task-layout';
import {
  Box,
  Tab,
  Card,
  Chip,
  Alert,
  Paper,
  Stack,
  Button,
  Skeleton,
  Typography,
} from '@mui/material';
import {
  transportPaths,
  transportRequestPermissions,
  transportSetupViewPermissions,
} from 'src/constants/transport-menu';
import {
  validDate,
  dashboardPeriod,
  updateDashboardQuery,
} from 'src/screens/student/dashboard/admin-workspace/admin-phase2-model';
import {
  transportDashboardPhase2Api,
  useGetTransportDashboardTodayQuery,
  useGetTransportDashboardTasksQuery,
  useGetTransportDashboardAnalyticsQuery,
} from 'src/redux/transport/dashboard-phase2-api';

import { TransportDrawer } from '../components/transport-form-drawer';
import { TaskDetails, TransportDashboardTasks } from './Components/TransportDashboardTasks';
import {
  TransportDashboardTodayPanels,
  TransportDashboardAnalyticsPanels,
} from './Components/TransportDashboardPanels';
import {
  dashboardTabs,
  dashboardHref,
  taskCategories,
  taskPriorities,
  dashboardAccess,
  targetDestination,
  dashboardDirections,
  dashboardLiveOptions,
  dashboardQuickActions,
} from './dashboard-phase2-model';

import type { DashboardTab } from './dashboard-phase2-model';
import type { DashboardMetric, DashboardActionLinks } from './Components/TransportDashboardPanels';

const periodOptions = [
  { value: '7', label: 'Last 7 days' },
  { value: '30', label: 'Last 30 days' },
  { value: 'year', label: 'Academic year' },
  { value: 'custom', label: 'Custom range' },
];
const fieldSx = { width: { xs: 1, sm: 180 }, flexShrink: 0 };
const metricSnapshots = {
  members: {
    label: 'Total Members',
    category: 'requests',
    permission: transportRequestPermissions.view,
  },
  staff: {
    label: 'Total Staff',
    category: 'staff',
    permission: 'Transport.TransportStaffManagement.View',
  },
  vehicles: {
    label: 'Total Vehicles',
    category: 'vehicles',
    permission: 'Transport.VehicleManagement.View',
  },
  routes: {
    label: 'Total Routes',
    category: 'routes',
    permission: 'Transport.RouteManagement.View',
  },
} as const;

function Workspace() {
  const params = useSearchParams();
  const dispatch = useDispatch();
  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const { user, permissions } = useSelector((state: RootState) => state.auth);
  const academicYearId = currentYear?.id ?? '';
  const identityKey = dashboardIdentityKey(user, permissions ?? []);
  const access = useMemo(() => dashboardAccess(permissions ?? []), [permissions]);
  const canViewSetup = hasGrantedPermission(permissions, transportSetupViewPermissions);
  const ready = Boolean(academicYearId && identityKey && access.dashboard);
  const [taskSearch, setTaskSearch] = useState('');
  const [preview, setPreview] = useState<DashboardMetric>();
  const tabParam = params.get('tab') as DashboardTab;
  const tab = dashboardTabs.includes(tabParam) ? tabParam : 'today';
  const routeId = params.get('route') || undefined;
  const directionParam = params.get('direction');
  const direction: TransportDashboardDirection =
    directionParam === 'Pickup' || directionParam === 'Drop' ? directionParam : 'Both';
  const schoolDay = useBirthdaySchoolDay();
  const start = toDateOnly(currentYear?.startDate) || undefined;
  const end = toDateOnly(currentYear?.endDate) || undefined;
  const boundedDay = start && schoolDay < start ? start : end && schoolDay > end ? end : schoolDay;
  const requestedDay = params.get('date');
  const day =
    validDate(requestedDay) && (!start || requestedDay >= start) && requestedDay <= boundedDay
      ? requestedDay
      : boundedDay;
  const periodPreset =
    periodOptions.find((option) => option.value === params.get('period'))?.value ?? '30';
  const period = dashboardPeriod({
    day: boundedDay,
    yearStart: start,
    yearEnd: end,
    preset: periodPreset,
    from: params.get('from'),
    to: params.get('to'),
  });
  const scope = { identityKey, academicYearId, routeId, direction };
  const datedScope = { ...scope, date: day };
  const today = useGetTransportDashboardTodayQuery(datedScope, {
    ...dashboardLiveOptions,
    skip: !ready || tab !== 'today',
  });
  const analytics = useGetTransportDashboardAnalyticsQuery(
    { ...scope, from: period.from, to: period.to },
    { ...dashboardLiveOptions, skip: !ready || tab !== 'analytics' }
  );
  const tasks = useGetTransportDashboardTasksQuery(datedScope, {
    ...dashboardLiveOptions,
    skip: !ready || tab === 'analytics',
  });
  const selectedQuery = tab === 'today' ? today : analytics;
  const overview = ready && !selectedQuery.isError ? selectedQuery.currentData : undefined;
  const taskData = ready && !tasks.isError ? tasks.currentData : undefined;
  const primaryQuery = tab === 'tasks' ? tasks : selectedQuery;
  const accessDenied = Boolean(
    primaryQuery.error &&
    'status' in primaryQuery.error &&
    [401, 403].includes(Number(primaryQuery.error.status))
  );
  const refreshing = primaryQuery.isFetching || (tab === 'today' && tasks.isFetching);
  const asOf = tab === 'tasks' ? taskData?.asOf : overview?.asOf;
  const optionsKey = `${identityKey}:${academicYearId}`;
  const [knownRoutes, setKnownRoutes] = useState<{
    key: string;
    options: { id: string; name: string }[];
  }>();
  useEffect(() => {
    if (overview?.routeOptions) setKnownRoutes({ key: optionsKey, options: overview.routeOptions });
  }, [optionsKey, overview?.routeOptions]);
  const routeOptions =
    overview?.routeOptions ?? (knownRoutes?.key === optionsKey ? knownRoutes.options : []);
  const routeChoices = [{ id: 'all', name: 'All routes' }, ...routeOptions];
  if (routeId && !routeOptions.some((route) => route.id === routeId))
    routeChoices.push({ id: routeId, name: 'Selected route' });
  const category = Object.keys(taskCategories).includes(params.get('category') ?? '')
    ? params.get('category')!
    : 'all';
  const priority = taskPriorities.some((item) => item.id === params.get('priority'))
    ? params.get('priority')!
    : 'all';
  const metricActions = (Object.keys(metricSnapshots) as DashboardMetric[]).reduce<
    Partial<Record<DashboardMetric, () => void>>
  >((actions, metric) => {
    if (hasGrantedPermission(permissions, metricSnapshots[metric].permission))
      actions[metric] = () => setPreview(metric);
    return actions;
  }, {});
  const previewQueue: TransportDashboardTaskQueue | undefined =
    preview && overview && metricActions[preview]
      ? {
          id: `snapshot-${preview}`,
          count: overview.totals[preview],
          category: metricSnapshots[preview].category,
          label: metricSnapshots[preview].label,
          priority: 'pending',
        }
      : undefined;

  const openTasks = useCallback((queue?: string) => {
    setTaskSearch('');
    updateDashboardQuery({ tab: 'tasks', queue, category: undefined, priority: undefined });
  }, []);

  const activityHref = useCallback(
    (target: TransportDashboardTarget) => targetDestination(target, access)?.href,
    [access]
  );

  const canViewAttendance = access.attendance && Boolean(overview?.attendanceAvailable);
  const links: DashboardActionLinks = {
    operations: canViewAttendance
      ? (serviceDirection) =>
          dashboardHref(transportPaths.attendance, {
            date: day,
            direction: serviceDirection === 'Both' ? undefined : serviceDirection,
          })
      : undefined,
    operation: canViewAttendance
      ? (operation) =>
          dashboardHref(transportPaths.attendance, {
            tripId: operation.scheduledTripId,
            direction: operation.direction,
            date: overview?.serviceDate ?? day,
          })
      : undefined,
    reminder: (item) =>
      item.type === 'LicenceExpiry'
        ? access.staff
          ? dashboardHref(transportPaths.driverManagement, { staffId: item.entityId })
          : undefined
        : access.vehicles
          ? dashboardHref(transportPaths.vehicleManagement, {
              vehicleId: item.entityId,
              section: item.type === 'ServiceDue' ? 'maintenance' : 'compliance',
            })
          : undefined,
    stops: access.stops ? transportPaths.stopManagement : undefined,
    members: access.requests
      ? dashboardHref(transportPaths.applicationManagement, {
          status: TransportStatus[TransportStatus.Approve],
        })
      : undefined,
    staff: access.staff ? transportPaths.driverManagement : undefined,
    vehicles: access.vehicles ? transportPaths.vehicleManagement : undefined,
    routes: access.routes ? transportPaths.routeManagement : undefined,
    seating: access.seating
      ? dashboardHref(transportPaths.seatingArrangement, {
          routeId,
          direction,
          date: overview?.snapshotDate ?? day,
        })
      : undefined,
  };

  const setupGuide = canViewSetup && (
    <Button
      component={RouterLink}
      href={transportPaths.setup}
      size="small"
      color="inherit"
      variant="outlined"
      startIcon={<Iconify icon="mdi:clipboard-list-outline" />}
    >
      Setup guide
    </Button>
  );
  const refresh = () =>
    dispatch(transportDashboardPhase2Api.util.invalidateTags([transportType.transportDashboard]));

  return (
    <Box
      role="region"
      aria-label="Transport dashboard"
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
      <Stack spacing={1} component="header" sx={{ flexShrink: 0 }}>
        <CustomBreadcrumbs
          heading="Transport Dashboard"
          description="Review daily services, current fleet and route setup, effective membership and tasks. Analytics trends follow the selected date range."
          links={[{ name: 'Transport', href: transportPaths.dashboard }, { name: 'Dashboard' }]}
          sx={{ backdropFilter: 'none' }}
          action={
            access.dashboard && (
              <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap">
                {asOf && (
                  <Typography variant="caption" color="text.secondary" role="status">
                    {refreshing ? 'Refreshing dashboard…' : `Last updated ${fTime(asOf)}`}
                  </Typography>
                )}
                {setupGuide}
                <Button
                  size="small"
                  variant="outlined"
                  color="inherit"
                  startIcon={<Iconify icon={GlobalIcons.refresh} />}
                  disabled={!ready || refreshing || accessDenied}
                  onClick={refresh}
                >
                  Refresh
                </Button>
              </Stack>
            )
          }
        />
        {access.dashboard && (
          <Paper variant="outlined" sx={{ borderRadius: 2, px: 1, minWidth: 0 }}>
            <CustomTabs
              value={tab}
              onChange={(_event, value) => {
                setTaskSearch('');
                setPreview(undefined);
                updateDashboardQuery({
                  tab: value === 'today' ? undefined : value,
                  queue: undefined,
                  category: undefined,
                  priority: undefined,
                });
              }}
              guardUnsavedChanges={false}
              density="compact"
              variant="scrollable"
              scrollButtons="auto"
              allowScrollButtonsMobile
              aria-label="Transport dashboard views"
              sx={{ minWidth: 0, '& .MuiTabs-indicator': { display: 'none' } }}
              slotProps={{
                flexContainer: { gap: 1 },
                tab: { gap: 0.75, minWidth: 'auto', borderRadius: 1, color: 'text.secondary' },
                selected: { color: 'text.primary', bgcolor: 'action.selected' },
              }}
            >
              {(
                [
                  ['today', 'Today', 'mdi:calendar-today-outline'],
                  ['analytics', 'Analytics', 'mdi:chart-box-outline'],
                  ['tasks', 'Tasks', 'mdi:clipboard-list-outline'],
                ] as const
              ).map(([value, label, icon]) => (
                <Tab
                  key={value}
                  value={value}
                  label={label}
                  icon={<Iconify icon={icon} width={20} aria-hidden />}
                  iconPosition="start"
                  id={`transport-dashboard-tab-${value}`}
                  aria-controls={`transport-dashboard-panel-${value}`}
                />
              ))}
            </CustomTabs>
          </Paper>
        )}
        {ready && !accessDenied && (
          <Stack
            component={Paper}
            variant="outlined"
            direction="row"
            alignItems="center"
            flexWrap="wrap"
            gap={1}
            sx={{ p: 1, borderRadius: 2, minWidth: 0 }}
          >
            {tab === 'today' && (
              <DatePicker
                label="Date"
                value={parseDateOnly(day)}
                minDate={parseDateOnly(start) ?? undefined}
                maxDate={parseDateOnly(boundedDay) ?? undefined}
                format="DD/MM/YYYY"
                slots={{ calendarHeader: DatePickerCalendarHeader }}
                slotProps={{ textField: { size: 'small', sx: fieldSx } }}
                onChange={(value, context) => {
                  if (!context.validationError && value?.isValid())
                    updateDashboardQuery({
                      date: toDateOnly(value) === boundedDay ? undefined : toDateOnly(value),
                    });
                }}
              />
            )}
            {tab === 'analytics' && (
              <>
                <Box sx={fieldSx}>
                  <CustomSelect
                    label="Period"
                    value={periodPreset}
                    options={periodOptions}
                    labelKey="label"
                    valueKey="value"
                    onChange={(value) =>
                      updateDashboardQuery({
                        period: String(value),
                        from: undefined,
                        to: undefined,
                      })
                    }
                  />
                </Box>
                <Box sx={{ width: { xs: 1, sm: 270 } }}>
                  <CustomDateRangePicker
                    label="Date range"
                    dateFormat="DD/MM/YYYY"
                    value={[parseDateOnly(period.from), parseDateOnly(period.to)]}
                    minDate={parseDateOnly(start) ?? undefined}
                    maxDate={parseDateOnly(boundedDay) ?? undefined}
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
              </>
            )}
            {tab !== 'tasks' ? (
              <>
                <Box sx={{ flex: '1 1 210px', minWidth: { xs: 0, sm: 190 } }}>
                  <CustomSelect
                    label="Route"
                    value={routeId ?? 'all'}
                    options={routeChoices}
                    labelKey="name"
                    valueKey="id"
                    onChange={(value) =>
                      updateDashboardQuery({ route: value === 'all' ? undefined : String(value) })
                    }
                  />
                </Box>
                <Box sx={fieldSx}>
                  <CustomSelect
                    label="Direction"
                    value={direction}
                    options={dashboardDirections}
                    labelKey="label"
                    valueKey="value"
                    onChange={(value) =>
                      updateDashboardQuery({
                        direction: value === 'Both' ? undefined : String(value),
                      })
                    }
                  />
                </Box>
              </>
            ) : (
              <>
                {(routeId || direction !== 'Both' || requestedDay) && (
                  <Chip
                    size="small"
                    label={[
                      routeId
                        ? (taskData?.routeName ??
                          routeOptions.find((route) => route.id === routeId)?.name ??
                          'Selected route')
                        : 'Filtered operations',
                      direction !== 'Both' ? direction : '',
                      requestedDay ?? '',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                    onDelete={() =>
                      updateDashboardQuery({
                        route: undefined,
                        direction: undefined,
                        date: undefined,
                        queue: undefined,
                      })
                    }
                  />
                )}
                <Box sx={{ flex: '1 1 0' }} />
                <Box sx={{ width: { xs: 1, sm: 210 } }}>
                  <CustomSelect
                    label="Category"
                    value={category}
                    options={[
                      { value: 'all', label: 'All categories' },
                      ...Object.entries(taskCategories).map(([value, label]) => ({ value, label })),
                    ]}
                    labelKey="label"
                    valueKey="value"
                    onChange={(value) =>
                      updateDashboardQuery({
                        category: value === 'all' ? undefined : String(value),
                        queue: undefined,
                      })
                    }
                  />
                </Box>
                <Box sx={{ width: { xs: 1, sm: 240 } }}>
                  <AdminRecordsSearch
                    label="Search tasks"
                    value={taskSearch}
                    onChange={setTaskSearch}
                  />
                </Box>
                <Box sx={fieldSx}>
                  <CustomSelect
                    label="Priority"
                    value={priority}
                    options={[
                      { value: 'all', label: 'All priorities' },
                      ...taskPriorities.map((item) => ({ value: item.id, label: item.label })),
                    ]}
                    labelKey="label"
                    valueKey="value"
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
      </Stack>
      <DashboardTabContent tasks={tab === 'tasks'} label="Transport dashboard content">
        <Stack
          role="tabpanel"
          id={`transport-dashboard-panel-${tab}`}
          aria-labelledby={`transport-dashboard-tab-${tab}`}
          spacing={1.5}
          sx={{ pb: 2, minWidth: 0, ...(tab === 'tasks' ? dashboardTaskPanelSx : {}) }}
        >
          {!access.dashboard ? (
            <Card sx={{ p: 2 }}>
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                alignItems={{ sm: 'center' }}
                justifyContent="space-between"
                gap={1.5}
              >
                <Box>
                  <Typography variant="subtitle1">Transport Setup</Typography>
                  <Typography variant="body2" color="text.secondary">
                    Review and configure the transport settings available to you.
                  </Typography>
                </Box>
                {setupGuide}
              </Stack>
            </Card>
          ) : !academicYearId ? (
            <Card sx={{ p: 2 }} role="status">
              <Typography color="text.secondary" variant="body2">
                Select an academic year to view transport dashboard data.
              </Typography>
            </Card>
          ) : !identityKey ? (
            <Skeleton variant="rounded" height={300} aria-label="Loading dashboard access" />
          ) : accessDenied ? (
            <Alert severity="warning">
              You do not have access to the selected transport dashboard.
            </Alert>
          ) : tab === 'tasks' ? (
            <TransportDashboardTasks
              scope={datedScope}
              tasks={taskData}
              isLoading={tasks.isFetching}
              isError={tasks.isError}
              retry={tasks.refetch}
              filters={{ category, priority, search: taskSearch }}
              selectedId={params.get('queue')}
              onSelect={(queue) => updateDashboardQuery({ queue })}
              access={access}
            />
          ) : (
            <>
              {selectedQuery.isError && (
                <Stack direction="row" gap={1} alignItems="center" justifyContent="space-between">
                  <Typography variant="body2" color="text.secondary">
                    Dashboard information could not be loaded.
                  </Typography>
                  <Button size="small" onClick={selectedQuery.refetch}>
                    Retry
                  </Button>
                </Stack>
              )}
              {tab === 'today' ? (
                <>
                  {overview?.holidayName && (
                    <Alert severity="info">
                      {overview.holidayName} – scheduled operating days apply.
                    </Alert>
                  )}
                  <TransportDashboardTodayPanels
                    overview={overview}
                    isLoading={today.isFetching && !overview}
                    links={links}
                    direction={direction}
                    tasks={taskData}
                    tasksLoading={tasks.isFetching && !taskData}
                    onRetryTasks={tasks.refetch}
                    onOpenTask={openTasks}
                    quickActions={dashboardQuickActions(access)}
                    activityHref={activityHref}
                    metricActions={metricActions}
                  />
                </>
              ) : (
                <TransportDashboardAnalyticsPanels
                  overview={overview}
                  isLoading={analytics.isFetching && !overview}
                  links={links}
                  direction={direction}
                />
              )}
            </>
          )}
        </Stack>
      </DashboardTabContent>
      {tab === 'today' && previewQueue && (
        <TransportDrawer
          wide
          title={previewQueue.label}
          description="Browse the detail records in the selected dashboard scope."
          onClose={() => setPreview(undefined)}
        >
          <Scrollbar ariaLabel={`${previewQueue.label} preview`} sx={{ flex: 1, minHeight: 0 }}>
            <TaskDetails
              key={`${datedScope.academicYearId}:${datedScope.date}:${datedScope.routeId ?? ''}:${datedScope.direction}:${previewQueue.id}`}
              scope={datedScope}
              queue={previewQueue}
              access={access}
              snapshot
            />
          </Scrollbar>
        </TransportDrawer>
      )}
    </Box>
  );
}

export default function TransportAdminDashboard() {
  return (
    <Suspense
      fallback={
        <Skeleton variant="rounded" height={300} aria-label="Loading transport dashboard" />
      }
    >
      <Workspace />
    </Suspense>
  );
}
