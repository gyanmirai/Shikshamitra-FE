'use client';

import type { DateRange } from 'src/components/custom-date-range-picker';
import type { HodDashboardRow } from 'src/redux/student/dashboard/student-module-dashboard-types';

import { DatePicker } from '@mui/x-date-pickers';
import { Iconify } from 'src/components/iconify';
import { useSearchParams } from 'next/navigation';
import { useRef, useState, useEffect } from 'react';
import { CustomTabs } from 'src/components/custom-tabs';
import CustomSelect from 'src/components/custom-select';
import { studentPaths } from 'src/constants/student-menu';
import { EmptyContent } from 'src/components/empty-content';
import { fDateTime, formatStr } from 'src/utils/format-time';
import { toDateOnly, parseDateOnly } from 'src/utils/date-only';
import { StudentFeedback } from 'src/components/student-feedback';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { CustomDateRangePicker } from 'src/components/custom-date-range-picker';
import DatePickerCalendarHeader from 'src/components/date-picker-calendar-header';
import { Box, Tab, Grid, Paper, Stack, Button, Skeleton, Typography } from '@mui/material';
import { useGetHodStudentDashboardQuery } from 'src/redux/student/dashboard/student-module-dashboard-api';
import {
  DashboardTabContent,
  dashboardTaskPanelSx,
} from 'src/components/dashboard/dashboard-task-layout';

import { HodPhase2Tasks } from './hod-phase2-tasks';
import { HodPhase2Analytics } from './hod-phase2-analytics';
import { HodQuickActions, HodSyllabusSummary } from './hod-phase2-today';
import { AdminRecordsSearch } from '../admin-workspace/admin-phase2-records';
import { HodDashboardSummary, HodDashboardAttention } from './hod-dashboard-summary';
import { HodRegistersDialog, HodDashboardAttendance } from './hod-dashboard-attendance';
import {
  hodRowKey,
  hodClassKey,
  validHodScope,
  hodFilterOptions,
  hodDashboardCounts,
} from './hod-dashboard-data';
import {
  HodClassDetails,
  HodClassesDialog,
  HodTeachersDialog,
  HodDashboardProgress,
} from './hod-dashboard-progress';
import {
  adminTabs,
  liveDashboardOptions,
  updateDashboardQuery,
  type AdminDashboardTab,
} from '../admin-workspace/admin-phase2-model';

import type { HodScope } from './hod-dashboard-data';

type Period = { from: string; to: string };
type TaskQueue = 'registers' | 'syllabus' | 'evaluations';
type Priority = 'all' | 'attention' | 'pending';
type OpenList = 'classes' | 'teachers' | 'registers' | 'all-registers';

const allOption = (label: string) => ({ value: 'all', label });
const selectedId = (value: string | number) => (value === 'all' ? undefined : String(value));
const priorities = [
  { value: 'all', label: 'All priorities' },
  { value: 'attention', label: 'Needs attention' },
  { value: 'pending', label: 'Other pending' },
];
const tabs = [
  { value: 'today', label: 'Today', icon: 'mdi:calendar-today-outline' },
  { value: 'analytics', label: 'Analytics', icon: 'mdi:chart-box-outline' },
  { value: 'tasks', label: 'Tasks', icon: 'mdi:clipboard-list-outline' },
] as const;

function rangeEnding(
  schoolToday?: string,
  yearStart?: string,
  yearEnd?: string,
  days = 7
): Period | undefined {
  if (!schoolToday) return undefined;
  const to = yearEnd && yearEnd < schoolToday ? yearEnd : schoolToday;
  if (yearStart && to < yearStart) return undefined;
  const from = parseDateOnly(to)
    ?.subtract(days - 1, 'day')
    .format('YYYY-MM-DD');
  if (!from) return undefined;
  return { from: yearStart && from < yearStart ? yearStart : from, to };
}

function HodWorkspaceSkeleton({ tab }: { tab: AdminDashboardTab }) {
  return (
    <Stack role="status" aria-label="Loading student dashboard" aria-busy spacing={1.5}>
      {tab !== 'tasks' && (
        <Grid container spacing={1.5}>
          {Array.from({ length: 4 }, (_, index) => (
            <Grid key={index} size={{ xs: 12, sm: 6, lg: 3 }}>
              <Skeleton variant="rounded" height={84} />
            </Grid>
          ))}
        </Grid>
      )}
      <Grid container spacing={1.5}>
        <Grid size={{ xs: 12, lg: tab === 'tasks' ? 4 : 6 }}>
          <Skeleton variant="rounded" height={220} />
        </Grid>
        <Grid size={{ xs: 12, lg: tab === 'tasks' ? 8 : 6 }}>
          <Skeleton variant="rounded" height={220} />
        </Grid>
      </Grid>
      {tab !== 'tasks' && <Skeleton variant="rounded" height={180} />}
    </Stack>
  );
}

export default function HodDashboardWorkspace({
  identityKey,
  academicYearId,
  yearStart,
  yearEnd,
  refresh,
  confirmingAccess,
}: {
  identityKey: string;
  academicYearId?: string;
  yearStart?: string;
  yearEnd?: string;
  refresh: () => void;
  confirmingAccess: boolean;
}) {
  const params = useSearchParams();
  const requestedTab = params.get('tab') as AdminDashboardTab;
  const tab = adminTabs.includes(requestedTab) ? requestedTab : 'today';
  const [scope, setScope] = useState<HodScope>(() => ({
    subjectId: params.get('subject') || undefined,
    standardId: params.get('class') || undefined,
    divisionId: params.get('division') || undefined,
  }));
  const [date, setDate] = useState<string>();
  const [range, setRange] = useState<Period>();
  const [dateError, setDateError] = useState('');
  const [rangeError, setRangeError] = useState('');
  const [search, setSearch] = useState('');
  const [priority, setPriority] = useState<Priority>('all');
  const [openList, setOpenList] = useState<OpenList>();
  const [openRowKey, setOpenRowKey] = useState<string>();
  const progressRef = useRef<HTMLDivElement>(null);
  const query = useGetHodStudentDashboardQuery(
    {
      identityKey,
      academicYearId: academicYearId ?? '',
      ...scope,
      ...(tab === 'analytics' ? range : { date }),
    },
    {
      ...liveDashboardOptions,
      skip: !academicYearId || !identityKey,
    }
  );
  const lastData = query.data;
  const options = hodFilterOptions(lastData?.options ?? [], scope);
  const validScope = lastData ? validHodScope(scope, options) : scope;
  const defaultRange = rangeEnding(lastData?.schoolToday, yearStart, yearEnd);
  const requestedRange = range ?? defaultRange;
  const rangeWaiting =
    tab === 'analytics' &&
    Boolean(lastData?.canViewAttendance && lastData.options.length && defaultRange && !range);
  const data =
    query.isError || validScope !== scope || rangeWaiting ? undefined : query.currentData;
  const loading = !data && !query.isError;
  const counts = data && hodDashboardCounts(data);
  const openRow = data?.rows.find((row) => hodRowKey(row) === openRowKey);
  const openRegister =
    openRow && data?.registers.find((register) => hodClassKey(register) === hodClassKey(openRow));
  const schoolToday = lastData?.schoolToday;
  const viewedDate = date ?? schoolToday ?? lastData?.date;
  const maxDate = schoolToday && yearEnd && yearEnd < schoolToday ? yearEnd : schoolToday;
  const hasScope = Object.values(scope).some(Boolean);

  useEffect(() => {
    if (validScope === scope) return;
    setScope(validScope);
    setOpenList(undefined);
    setOpenRowKey(undefined);
    updateDashboardQuery({
      subject: validScope.subjectId,
      class: validScope.standardId,
      division: validScope.divisionId,
    });
  }, [scope, validScope]);

  useEffect(() => {
    if (tab !== 'analytics' || range || !lastData?.canViewAttendance || !lastData.options.length)
      return;
    const period = rangeEnding(lastData.schoolToday, yearStart, yearEnd);
    if (period) setRange(period);
  }, [
    tab,
    range,
    lastData?.schoolToday,
    lastData?.canViewAttendance,
    lastData?.options.length,
    yearStart,
    yearEnd,
  ]);

  const selectScope = (next: HodScope) => {
    setScope(next);
    setOpenList(undefined);
    setOpenRowKey(undefined);
    updateDashboardQuery({
      subject: next.subjectId,
      class: next.standardId,
      division: next.divisionId,
    });
  };
  const selectDate = (value?: string) => {
    setDate(value === schoolToday ? undefined : value);
    setOpenList(undefined);
    setOpenRowKey(undefined);
  };
  const selectRange = ([from, to]: DateRange) => {
    if (!from?.isValid() || !to?.isValid()) return;
    const start = toDateOnly(from);
    const end = toDateOnly(to);
    if (
      start > end ||
      (yearStart && start < yearStart) ||
      (maxDate && end > maxDate) ||
      to.diff(from, 'day') > 30
    ) {
      setRangeError('Choose up to 31 days within this academic year.');
      return;
    }
    setRangeError('');
    setRange({ from: start, to: end });
  };
  const switchTab = (next: AdminDashboardTab) => {
    if (
      next === 'analytics' &&
      !range &&
      defaultRange &&
      lastData?.canViewAttendance &&
      lastData.options.length
    )
      setRange(defaultRange);
    setSearch('');
    setPriority('all');
    setOpenList(undefined);
    setOpenRowKey(undefined);
    updateDashboardQuery({ tab: next === 'today' ? undefined : next, queue: undefined });
  };
  const openTasks = (queue?: TaskQueue) => {
    setSearch('');
    setPriority('all');
    setOpenList(undefined);
    setOpenRowKey(undefined);
    updateDashboardQuery({ tab: 'tasks', queue });
  };
  const openDatedRegisters = (day: string) => {
    selectDate(day);
    setSearch('');
    setPriority('all');
    updateDashboardQuery({ tab: undefined, queue: undefined });
    setOpenList('all-registers');
  };
  const openClass = (row: HodDashboardRow) => {
    setOpenList(undefined);
    setOpenRowKey(hodRowKey(row));
  };
  const showProgress = () => {
    progressRef.current?.scrollIntoView?.({ block: 'nearest' });
    progressRef.current?.focus({ preventScroll: true });
  };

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
          description="See attendance, syllabus progress and evaluations for classes taught by your reporting team."
          links={[{ name: 'Student', href: studentPaths.dashboard }, { name: 'Dashboard' }]}
          sx={{ backdropFilter: 'none' }}
          action={
            <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap">
              {query.fulfilledTimeStamp && data && (
                <Typography variant="caption" color="text.secondary">
                  Updated {fDateTime(new Date(query.fulfilledTimeStamp), 'DD MMM YYYY hh:mm:ss a')}
                </Typography>
              )}
              <Button
                size="small"
                variant="outlined"
                color="inherit"
                disabled={confirmingAccess || query.isFetching || !academicYearId}
                onClick={refresh}
                startIcon={<Iconify icon="mdi:refresh" />}
              >
                Refresh
              </Button>
            </Stack>
          }
        />
        {academicYearId && (
          <Paper
            variant="outlined"
            sx={{
              p: 1,
              borderRadius: 2,
              display: 'grid',
              gap: 1,
              alignItems: 'center',
              gridTemplateColumns: {
                xs: 'minmax(0, 1fr)',
                sm: 'repeat(2, minmax(0, 1fr))',
                md: 'repeat(4, minmax(0, 1fr)) auto',
              },
            }}
          >
            <CustomSelect
              label="My Department"
              size="small"
              value="team"
              options={[
                { value: 'team', label: lastData?.departmentName?.trim() || 'My reporting team' },
              ]}
              onChange={() => {}}
              readOnly
              isLoading={!lastData && loading}
              fullWidth
            />
            <CustomSelect
              label="Subject"
              multiple={false}
              size="small"
              value={validScope.subjectId ?? 'all'}
              options={[allOption('All subjects'), ...options.subjects]}
              onChange={(value) => selectScope({ subjectId: selectedId(value) })}
              disabled={!options.subjects.length}
              fullWidth
            />
            <CustomSelect
              label="Class"
              multiple={false}
              size="small"
              value={validScope.standardId ?? 'all'}
              options={[allOption('All classes'), ...options.standards]}
              onChange={(value) =>
                selectScope({ subjectId: scope.subjectId, standardId: selectedId(value) })
              }
              disabled={!options.standards.length}
              fullWidth
            />
            <CustomSelect
              label="Division"
              multiple={false}
              size="small"
              value={validScope.divisionId ?? 'all'}
              options={[allOption('All divisions'), ...options.divisions]}
              onChange={(value) => selectScope({ ...scope, divisionId: selectedId(value) })}
              disabled={!options.divisions.length}
              fullWidth
            />
            <Button
              size="small"
              variant="outlined"
              color="inherit"
              disabled={!hasScope}
              onClick={() => selectScope({})}
            >
              Reset filters
            </Button>
          </Paper>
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
            onChange={(_event, value) => switchTab(value)}
            guardUnsavedChanges={false}
            density="compact"
            variant="scrollable"
            scrollButtons="auto"
            allowScrollButtonsMobile
            aria-label="HOD dashboard views"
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
            {tabs.map(({ value, label, icon }) => (
              <Tab
                key={value}
                value={value}
                label={label}
                icon={<Iconify icon={icon} width={20} aria-hidden />}
                iconPosition="start"
                id={`hod-dashboard-tab-${value}`}
                aria-controls={`hod-dashboard-panel-${value}`}
              />
            ))}
          </CustomTabs>
          {lastData?.options.length ? (
            <Stack
              direction="row"
              alignItems="center"
              justifyContent="flex-end"
              flexWrap="wrap"
              gap={1}
              sx={{ p: 1, ml: 'auto', minWidth: 0 }}
            >
              {tab !== 'today' && (
                <Box sx={{ width: { xs: 1, sm: 210 } }}>
                  <AdminRecordsSearch
                    label={tab === 'tasks' ? 'Search tasks' : 'Search class or subject'}
                    value={search}
                    onChange={setSearch}
                  />
                </Box>
              )}
              {tab === 'tasks' && (
                <CustomSelect
                  label="Priority"
                  size="small"
                  value={priority}
                  options={priorities}
                  onChange={(value) => setPriority(value as Priority)}
                  formControlProps={{ sx: { width: { xs: 1, sm: 170 } } }}
                />
              )}
              {lastData.canViewAttendance &&
                (tab === 'analytics' ? (
                  <Box sx={{ width: { xs: 1, sm: 265 }, minWidth: 0 }}>
                    <CustomDateRangePicker
                      label="Attendance dates"
                      dateFormat="DD/MM/YYYY"
                      value={[
                        parseDateOnly(requestedRange?.from),
                        parseDateOnly(requestedRange?.to),
                      ]}
                      minDate={parseDateOnly(yearStart) ?? undefined}
                      maxDate={parseDateOnly(maxDate) ?? undefined}
                      showShortcuts
                      shortcuts={[
                        {
                          label: 'Last 7 days',
                          getValue: () => [
                            parseDateOnly(defaultRange?.from),
                            parseDateOnly(defaultRange?.to),
                          ],
                        },
                        {
                          label: 'Last 30 days',
                          getValue: () => {
                            const period = rangeEnding(schoolToday, yearStart, yearEnd, 30);
                            return [parseDateOnly(period?.from), parseDateOnly(period?.to)];
                          },
                        },
                      ]}
                      error={Boolean(rangeError)}
                      helperText={rangeError}
                      onChange={selectRange}
                    />
                  </Box>
                ) : (
                  <DatePicker
                    label="Attendance date"
                    value={parseDateOnly(viewedDate)}
                    minDate={parseDateOnly(yearStart) ?? undefined}
                    maxDate={parseDateOnly(maxDate) ?? undefined}
                    format={formatStr.split.date}
                    slots={{ calendarHeader: DatePickerCalendarHeader }}
                    onChange={(value, context) => {
                      if (!context.validationError && (context.source === 'field' || !value))
                        selectDate(toDateOnly(value) || undefined);
                    }}
                    onAccept={(value, context) => {
                      if (value && !context.validationError)
                        selectDate(toDateOnly(value) || undefined);
                    }}
                    onError={(error) =>
                      setDateError(error ? 'Choose a date within the academic year.' : '')
                    }
                    slotProps={{
                      textField: {
                        size: 'small',
                        error: Boolean(dateError),
                        helperText: dateError,
                        sx: { width: { xs: 1, sm: 180 } },
                      },
                    }}
                  />
                ))}
            </Stack>
          ) : null}
        </Box>
      </Stack>
      <DashboardTabContent tasks={tab === 'tasks'} label="Student dashboard content">
        <Box
          role="tabpanel"
          id={`hod-dashboard-panel-${tab}`}
          aria-labelledby={`hod-dashboard-tab-${tab}`}
          sx={{ pb: 2, minWidth: 0, ...(tab === 'tasks' ? dashboardTaskPanelSx : {}) }}
        >
          {!academicYearId ? (
            <StudentFeedback notificationKey="STU-0718" presentation="inline" severity="info">
              Select an academic year in the Student header to see your dashboard.
            </StudentFeedback>
          ) : query.isError ? (
            <StudentFeedback
              notificationKey="hod-dashboard-load"
              presentation="persistent"
              severity="error"
              action={
                <Stack direction="row" gap={0.5} flexWrap="wrap">
                  {hasScope && (
                    <Button size="small" color="inherit" onClick={() => selectScope({})}>
                      Reset filters
                    </Button>
                  )}
                  <Button size="small" color="inherit" onClick={query.refetch}>
                    Retry
                  </Button>
                </Stack>
              }
            >
              Your department dashboard could not be loaded.
            </StudentFeedback>
          ) : !data ? (
            <HodWorkspaceSkeleton tab={tab} />
          ) : !data.options.length ? (
            <Paper variant="outlined" sx={{ p: 2 }}>
              <EmptyContent title="No reporting-team classes assigned" />
            </Paper>
          ) : tab === 'today' ? (
            <Stack spacing={1.5}>
              <HodDashboardSummary
                counts={counts}
                onOpenTeachers={() => setOpenList('teachers')}
                onOpenClasses={() => setOpenList('classes')}
                onOpenRegisters={() => setOpenList('registers')}
                onOpenEvaluations={() => openTasks('evaluations')}
              />
              <Grid container spacing={1.5} alignItems="stretch">
                <Grid size={{ xs: 12, lg: data.canViewAttendance ? 6 : 12 }} sx={{ minWidth: 0 }}>
                  <HodDashboardAttention
                    counts={counts}
                    onOpenTasks={() => openTasks()}
                    onOpenRegisters={() => openTasks('registers')}
                    onOpenSyllabus={() => openTasks('syllabus')}
                    onOpenEvaluations={() => openTasks('evaluations')}
                  />
                </Grid>
                {data.canViewAttendance && (
                  <Grid size={{ xs: 12, lg: 6 }} sx={{ minWidth: 0 }}>
                    <HodDashboardAttendance
                      data={data}
                      loading={false}
                      onOpenRegisters={() => setOpenList('all-registers')}
                    />
                  </Grid>
                )}
                {data.canViewProgress && (
                  <Grid size={{ xs: 12, lg: 6 }} sx={{ minWidth: 0 }}>
                    <HodSyllabusSummary data={data} onOpen={showProgress} />
                  </Grid>
                )}
                <Grid size={{ xs: 12, lg: data.canViewProgress ? 6 : 12 }} sx={{ minWidth: 0 }}>
                  <HodQuickActions
                    data={data}
                    onOpenRegisters={() => setOpenList('all-registers')}
                    onOpenSyllabus={() => openTasks('syllabus')}
                    onOpenEvaluations={() => openTasks('evaluations')}
                    onOpenTeam={() => setOpenList('teachers')}
                  />
                </Grid>
              </Grid>
              <Box ref={progressRef} tabIndex={-1}>
                <HodDashboardProgress
                  data={data}
                  loading={false}
                  refreshing={query.isFetching}
                  filter="all"
                  onClear={showProgress}
                  onOpenClass={openClass}
                />
              </Box>
            </Stack>
          ) : tab === 'analytics' ? (
            <HodPhase2Analytics
              data={data}
              refreshing={query.isFetching}
              search={search}
              onOpenClass={openClass}
              onOpenTasks={openTasks}
              onOpenRegisters={openDatedRegisters}
            />
          ) : (
            <HodPhase2Tasks
              data={data}
              refreshing={query.isFetching}
              queue={params.get('queue') ?? undefined}
              onQueueChange={(queue) => updateDashboardQuery({ queue })}
              search={search}
              priority={priority}
              onOpenClass={openClass}
              onOpenRegisters={() => setOpenList('registers')}
            />
          )}
          {data && openList === 'classes' && (
            <HodClassesDialog data={data} onClose={() => setOpenList(undefined)} />
          )}
          {data && openList === 'teachers' && (
            <HodTeachersDialog data={data} onClose={() => setOpenList(undefined)} />
          )}
          {data && (openList === 'registers' || openList === 'all-registers') && (
            <HodRegistersDialog
              open
              data={data}
              pendingOnly={openList === 'registers'}
              onClose={() => setOpenList(undefined)}
            />
          )}
          {openRow && (
            <HodClassDetails
              row={openRow}
              register={openRegister}
              onClose={() => setOpenRowKey(undefined)}
            />
          )}
        </Box>
      </DashboardTabContent>
    </Box>
  );
}
