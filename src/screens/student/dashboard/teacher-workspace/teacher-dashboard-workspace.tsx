'use client';

import type { DateRange } from 'src/components/custom-date-range-picker';

import { useRef, useState } from 'react';
import { DatePicker } from '@mui/x-date-pickers';
import { Iconify } from 'src/components/iconify';
import { useSearchParams } from 'next/navigation';
import { fDateTime } from 'src/utils/format-time';
import { CustomTabs } from 'src/components/custom-tabs';
import CustomSelect from 'src/components/custom-select';
import { studentPaths } from 'src/constants/student-menu';
import { EmptyContent } from 'src/components/empty-content';
import { toDateOnly, parseDateOnly } from 'src/utils/date-only';
import { StudentFeedback } from 'src/components/student-feedback';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { CustomDateRangePicker } from 'src/components/custom-date-range-picker';
import DatePickerCalendarHeader from 'src/components/date-picker-calendar-header';
import { attendanceRegisterConfigurationHref } from 'src/constants/attendance-report-links';
import { Box, Tab, Grid, Card, Paper, Stack, Button, Skeleton, Typography } from '@mui/material';
import {
  DashboardTabContent,
  dashboardTaskPanelSx,
} from 'src/components/dashboard/dashboard-task-layout';
import {
  useGetTeacherStudentDashboardQuery,
  useGetTeacherStudentDashboardTrendQuery,
  useGetTeacherStudentDashboardFollowUpsQuery,
} from 'src/redux/student/dashboard/student-module-dashboard-api';

import { TeacherPhase2Tasks } from './teacher-phase2-tasks';
import { TeacherPhase2Analytics } from './teacher-phase2-analytics';
import { TeacherDashboardSummary } from './teacher-dashboard-summary';
import { teacherClassLabels } from './teacher-dashboard-class-labels';
import { AdminRecordsSearch } from '../admin-workspace/admin-phase2-records';
import { TeacherAttention, TeacherBirthdays } from './teacher-dashboard-support';
import { TeacherQuickActions, TeacherDailyAttendance } from './teacher-phase2-today';
import {
  registerNeedsSubmission,
  TeacherDashboardAttendance,
} from './teacher-dashboard-attendance';
import {
  adminTabs,
  liveDashboardOptions,
  updateDashboardQuery,
  type AdminDashboardTab,
} from '../admin-workspace/admin-phase2-model';

type Period = { from: string; to: string };
const taskGroups = [
  { value: 'all', label: 'All tasks' },
  { value: 'today', label: 'Daily tasks' },
  { value: 'follow-up', label: 'Student follow-up' },
];

function reveal(element: HTMLElement | null) {
  element?.scrollIntoView?.({ block: 'nearest' });
  element?.focus({ preventScroll: true });
}

function rangeEnding(
  end?: string,
  yearStart?: string,
  yearEnd?: string,
  days = 7
): Period | undefined {
  if (!end) return undefined;
  const to = yearEnd && yearEnd < end ? yearEnd : end;
  if (yearStart && to < yearStart) return undefined;
  const from = parseDateOnly(to)
    ?.subtract(days - 1, 'day')
    .format('YYYY-MM-DD');
  if (!from) return undefined;
  return { from: yearStart && from < yearStart ? yearStart : from, to };
}

function CardSkeleton({ height }: { height: number }) {
  return (
    <Card variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
      <Skeleton variant="text" width={160} height={28} />
      <Skeleton variant="rounded" height={height} sx={{ mt: 1 }} />
    </Card>
  );
}

export default function TeacherDashboardWorkspace({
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
  const [divisionId, setDivisionId] = useState<string | undefined>(
    () => params.get('division') || undefined
  );
  const [date, setDate] = useState<string>();
  const [range, setRange] = useState<Period>();
  const [taskRange, setTaskRange] = useState<Period>();
  const [rangeError, setRangeError] = useState('');
  const [dateError, setDateError] = useState('');
  const [search, setSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState<'all' | 'today' | 'follow-up'>('all');
  const [pendingOnly, setPendingOnly] = useState(false);
  const classesRef = useRef<HTMLDivElement>(null);
  const attendanceRef = useRef<HTMLDivElement>(null);
  const supportRef = useRef<HTMLDivElement>(null);
  const input = { identityKey, academicYearId: academicYearId ?? '', divisionId };
  const query = useGetTeacherStudentDashboardQuery(
    { ...input, date },
    { ...liveDashboardOptions, skip: !academicYearId || !identityKey }
  );
  const data = query.isError ? undefined : query.currentData;
  const classes = query.data?.classes;
  const schoolToday = query.data?.schoolToday;
  const viewedDate = date ?? data?.schoolDate ?? schoolToday;
  const schoolDate = date ?? schoolToday;
  const isToday = !viewedDate || viewedDate === schoolToday;
  const selectedClass = classes?.find((option) => option.divisionId === divisionId);
  const labels = teacherClassLabels(classes ?? []);
  const selectedLabels = selectedClass
    ? [labels.get(selectedClass.divisionId)]
    : Array.from(labels.values());
  const permitted = Boolean(
    academicYearId && identityKey && data?.classes.length && data.canViewTrend
  );
  const analyticsPeriod = range ?? rangeEnding(schoolToday, yearStart, yearEnd);
  const dailyPeriod = rangeEnding(schoolDate, yearStart, yearEnd);
  const taskPeriod = taskRange ?? dailyPeriod;
  const reportingPeriod = tab === 'analytics' ? analyticsPeriod : taskPeriod;
  const trend = useGetTeacherStudentDashboardTrendQuery(
    { ...input, ...reportingPeriod },
    { ...liveDashboardOptions, skip: !permitted || tab === 'today' || !reportingPeriod }
  );
  const followUpPeriod =
    tab === 'analytics' ? analyticsPeriod : tab === 'tasks' ? taskRange : undefined;
  const followUpDate = followUpPeriod?.to ?? schoolDate ?? '';
  const insights = useGetTeacherStudentDashboardFollowUpsQuery(
    { ...input, schoolDate: followUpDate, from: followUpPeriod?.from },
    {
      ...liveDashboardOptions,
      skip:
        !permitted ||
        !followUpDate ||
        (tab !== 'analytics' && data?.availability !== 'available') ||
        (tab === 'analytics' && !analyticsPeriod),
    }
  );
  const insightData = insights.isError ? undefined : insights.currentData;
  const trendData = trend.isError ? undefined : trend.currentData;
  const pendingCount =
    data?.availability === 'available'
      ? data.registers?.filter(registerNeedsSubmission).length
      : undefined;
  const options = [
    { value: '', label: 'All assigned classes' },
    ...Array.from(labels, ([id, label]) => ({ value: id, label })),
  ];
  const showRegisters = () => {
    setPendingOnly(false);
    reveal(attendanceRef.current);
  };
  const showPending = () => {
    setPendingOnly(true);
    reveal(attendanceRef.current);
  };
  const showAbsences = () =>
    reveal(
      supportRef.current?.querySelector<HTMLElement>('[data-teacher-absences]') ??
        supportRef.current
    );
  const selectDate = (value: string | undefined) => {
    setDate(value === schoolToday ? undefined : value);
    setPendingOnly(false);
    setTaskRange(undefined);
  };
  const selectRange = ([from, to]: DateRange) => {
    if (!from?.isValid() || !to?.isValid()) return;
    const fromDate = toDateOnly(from);
    const toDate = toDateOnly(to);
    const end = yearEnd && schoolToday && yearEnd < schoolToday ? yearEnd : schoolToday;
    if (
      fromDate > toDate ||
      (yearStart && fromDate < yearStart) ||
      (end && toDate > end) ||
      to.diff(from, 'day') > 30
    ) {
      setRangeError('Choose up to 31 days within this academic year.');
      return;
    }
    setRangeError('');
    setRange({ from: fromDate, to: toDate });
  };
  const openTask = (queue?: string, fromAnalytics = false) => {
    setGroupFilter('all');
    setSearch('');
    if (fromAnalytics && analyticsPeriod) {
      setTaskRange(analyticsPeriod);
      setDate(analyticsPeriod.to === schoolToday ? undefined : analyticsPeriod.to);
    } else setTaskRange(undefined);
    updateDashboardQuery({ tab: 'tasks', queue });
  };
  const switchTab = (value: AdminDashboardTab) => {
    setSearch('');
    setGroupFilter('all');
    setTaskRange(undefined);
    setPendingOnly(false);
    updateDashboardQuery({ tab: value === 'today' ? undefined : value, queue: undefined });
  };
  const reportHref =
    data?.canViewTrend && dailyPeriod
      ? attendanceRegisterConfigurationHref(
          `${studentPaths.attendance.reports}?${new URLSearchParams({ year: academicYearId ?? '', assignedOnly: '1', from: dailyPeriod.from, to: dailyPeriod.to, ...(selectedClass ? { board: selectedClass.boardId, medium: selectedClass.mediumId, class: selectedClass.standardId, division: selectedClass.divisionId } : {}) })}`
        )
      : undefined;
  const lastUpdated = Math.min(
    ...[
      query.fulfilledTimeStamp,
      tab === 'analytics' || tab === 'tasks' ? trend.fulfilledTimeStamp : undefined,
      insights.fulfilledTimeStamp,
    ].filter((value): value is number => value != null)
  );
  const fetching = confirmingAccess || query.isFetching || trend.isFetching || insights.isFetching;
  const maxDate = yearEnd && schoolToday && yearEnd < schoolToday ? yearEnd : schoolToday;
  const canChooseToday =
    schoolToday && (!yearStart || schoolToday >= yearStart) && (!yearEnd || schoolToday <= yearEnd);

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
          links={[{ name: 'Student', href: studentPaths.dashboard }, { name: 'Dashboard' }]}
          sx={{ backdropFilter: 'none' }}
          action={
            <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap">
              {Number.isFinite(lastUpdated) && (
                <Typography variant="caption" color="text.secondary">
                  Updated {fDateTime(new Date(lastUpdated), 'DD MMM YYYY hh:mm:ss a')}
                </Typography>
              )}
              <Button
                size="small"
                variant="outlined"
                color="inherit"
                disabled={fetching}
                onClick={refresh}
                startIcon={<Iconify icon="mdi:refresh" />}
              >
                Refresh
              </Button>
            </Stack>
          }
        />
        {classes?.length ? (
          <Stack
            component={Paper}
            ref={classesRef}
            variant="outlined"
            sx={{ p: 1, borderRadius: 2 }}
            direction={{ xs: 'column', sm: 'row' }}
            alignItems={{ sm: 'center' }}
            gap={1}
          >
            <CustomSelect
              label="My Classes"
              size="small"
              value={selectedClass?.divisionId ?? ''}
              options={options}
              onChange={(value) => {
                const nextDivision = value ? String(value) : undefined;
                setDivisionId(nextDivision);
                updateDashboardQuery({ division: nextDivision });
                setPendingOnly(false);
                setSearch('');
              }}
              formControlProps={{ sx: { width: { xs: '100%', sm: 280 } } }}
            />
            <Typography
              variant="body2"
              color="text.secondary"
              noWrap
              title={selectedLabels.join(', ')}
              sx={{ minWidth: 0, flex: 1 }}
            >
              {selectedLabels.join(', ')}
            </Typography>
          </Stack>
        ) : null}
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
            aria-label="Class Teacher dashboard views"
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
            {(
              [
                { value: 'today', label: 'Today', icon: 'mdi:calendar-today-outline' },
                { value: 'analytics', label: 'Analytics', icon: 'mdi:chart-box-outline' },
                { value: 'tasks', label: 'Tasks', icon: 'mdi:clipboard-list-outline' },
              ] as const
            ).map((item) => (
              <Tab
                key={item.value}
                value={item.value}
                label={item.label}
                icon={<Iconify icon={item.icon} width={20} aria-hidden />}
                iconPosition="start"
                id={`teacher-dashboard-tab-${item.value}`}
                aria-controls={`teacher-dashboard-panel-${item.value}`}
              />
            ))}
          </CustomTabs>
          {data?.classes.length ? (
            <Stack
              direction="row"
              alignItems="center"
              justifyContent="flex-end"
              flexWrap="wrap"
              gap={1}
              sx={{ p: 1, ml: 'auto', minWidth: 0 }}
            >
              {tab !== 'today' && (
                <Box sx={{ width: { xs: 1, sm: 190 }, minWidth: 0 }}>
                  <AdminRecordsSearch
                    label={tab === 'tasks' ? 'Search tasks' : 'Search student'}
                    value={search}
                    onChange={setSearch}
                  />
                </Box>
              )}
              {tab === 'analytics' ? (
                <Box sx={{ width: { xs: 1, sm: 270 } }}>
                  <CustomDateRangePicker
                    label="Attendance dates"
                    dateFormat="DD/MM/YYYY"
                    value={[
                      parseDateOnly(analyticsPeriod?.from),
                      parseDateOnly(analyticsPeriod?.to),
                    ]}
                    minDate={parseDateOnly(yearStart) ?? undefined}
                    maxDate={parseDateOnly(maxDate) ?? undefined}
                    showShortcuts
                    shortcuts={[
                      {
                        label: 'Last 7 days',
                        getValue: () => {
                          const period = rangeEnding(schoolToday, yearStart, yearEnd);
                          return [parseDateOnly(period?.from), parseDateOnly(period?.to)];
                        },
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
                <>
                  {canChooseToday && !isToday && (
                    <Button
                      size="small"
                      variant="outlined"
                      color="inherit"
                      onClick={() => selectDate(undefined)}
                    >
                      Today
                    </Button>
                  )}
                  <DatePicker
                    label="Attendance date"
                    value={parseDateOnly(viewedDate)}
                    minDate={parseDateOnly(yearStart) ?? undefined}
                    maxDate={parseDateOnly(maxDate) ?? undefined}
                    format="DD/MM/YYYY"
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
                </>
              )}
              {tab === 'tasks' && (
                <CustomSelect
                  label="Task group"
                  size="small"
                  value={groupFilter}
                  options={taskGroups}
                  onChange={(value) => setGroupFilter(value as typeof groupFilter)}
                  formControlProps={{ sx: { width: { xs: 1, sm: 170 } } }}
                />
              )}
            </Stack>
          ) : null}
        </Box>
      </Stack>
      <DashboardTabContent tasks={tab === 'tasks'} label="Student dashboard content">
        <Box
          role="tabpanel"
          id={`teacher-dashboard-panel-${tab}`}
          aria-labelledby={`teacher-dashboard-tab-${tab}`}
          sx={{ pb: 2, minWidth: 0, ...(tab === 'tasks' ? dashboardTaskPanelSx : {}) }}
        >
          {!academicYearId ? (
            <StudentFeedback notificationKey="STU-0718" presentation="inline" severity="info">
              Select an academic year in the Student header to see your dashboard.
            </StudentFeedback>
          ) : query.isError ? (
            <StudentFeedback
              notificationKey="STU-0780"
              presentation="persistent"
              severity="error"
              action={
                <Stack direction="row" gap={0.5}>
                  {divisionId && (
                    <Button
                      size="small"
                      color="inherit"
                      onClick={() => {
                        setDivisionId(undefined);
                        updateDashboardQuery({ division: undefined });
                      }}
                    >
                      Clear class filter
                    </Button>
                  )}
                  <Button size="small" color="inherit" onClick={() => query.refetch()}>
                    Retry
                  </Button>
                </Stack>
              }
            >
              Your class dashboard could not be loaded.
            </StudentFeedback>
          ) : !data ? (
            <Stack role="status" aria-label="Loading student dashboard" aria-busy spacing={1.5}>
              <TeacherDashboardSummary isToday={isToday} />
              <Grid container spacing={1.5}>
                <Grid size={{ xs: 12, lg: 7 }}>
                  <CardSkeleton height={220} />
                </Grid>
                <Grid size={{ xs: 12, lg: 5 }}>
                  <CardSkeleton height={220} />
                </Grid>
              </Grid>
            </Stack>
          ) : !data.classes.length ? (
            <Card variant="outlined" sx={{ borderRadius: 2 }}>
              <EmptyContent
                title="No classes assigned"
                description="Classes for this academic year appear here once they are assigned to you."
                sx={{ minHeight: 250 }}
              />
            </Card>
          ) : tab === 'today' ? (
            <Stack spacing={1.5}>
              <TeacherDashboardSummary
                data={data}
                pendingCount={pendingCount}
                divisionId={divisionId}
                isToday={isToday}
                onOpenClasses={() =>
                  reveal(
                    classesRef.current?.querySelector<HTMLElement>('[role="combobox"]') ?? null
                  )
                }
                onOpenPending={showPending}
                onOpenAbsences={showAbsences}
              />
              <Grid container spacing={1.5} alignItems="stretch">
                <Grid size={{ xs: 12, lg: 7 }}>
                  <TeacherDailyAttendance data={data} onOpenRegisters={showRegisters} />
                </Grid>
                <Grid size={{ xs: 12, lg: 5 }}>
                  <TeacherQuickActions
                    data={data}
                    reportHref={reportHref}
                    onOpenPending={showPending}
                    onOpenLeave={() => openTask('leave')}
                  />
                </Grid>
                <Grid size={{ xs: 12, lg: data.canViewBirthdays ? 6 : 12 }}>
                  <Box ref={supportRef} tabIndex={-1} sx={{ height: 1 }}>
                    <TeacherAttention
                      data={data}
                      divisionId={divisionId}
                      pendingCount={pendingCount}
                      onOpenPending={showPending}
                      repeatedAbsenceCount={
                        insightData?.repeatedAbsenceDetailsVisible
                          ? insightData.repeatedAbsenceStudentCount
                          : undefined
                      }
                      followUpLoading={!insightData && insights.isFetching}
                      followUpError={insights.isError}
                      retryFollowUp={insights.refetch}
                      openTasks={openTask}
                    />
                  </Box>
                </Grid>
                {data.canViewBirthdays && (
                  <Grid size={{ xs: 12, lg: 6 }}>
                    <TeacherBirthdays
                      data={data}
                      identityKey={identityKey}
                      academicYearId={academicYearId}
                      divisionId={divisionId}
                    />
                  </Grid>
                )}
                <Grid size={12}>
                  <Box ref={attendanceRef} tabIndex={-1}>
                    <TeacherDashboardAttendance
                      phase2
                      data={data}
                      classLabels={labels}
                      date={date}
                      schoolToday={schoolToday}
                      yearStart={yearStart}
                      yearEnd={yearEnd}
                      pendingOnly={pendingOnly}
                      fetching={query.isFetching}
                      onDateChange={selectDate}
                      onClearPending={() => setPendingOnly(false)}
                    />
                  </Box>
                </Grid>
              </Grid>
            </Stack>
          ) : tab === 'analytics' ? (
            <TeacherPhase2Analytics
              data={data}
              trend={trend}
              insights={insights}
              search={search}
              openTask={(queue) => openTask(queue, true)}
            />
          ) : (
            <TeacherPhase2Tasks
              data={data}
              divisionId={divisionId}
              academicYearId={academicYearId}
              identityKey={identityKey}
              insights={insightData}
              trend={trendData}
              queue={params.get('queue') ?? undefined}
              onQueueChange={(queue) => updateDashboardQuery({ queue })}
              groupFilter={groupFilter}
              search={search}
              insightsLoading={insights.isFetching}
              insightsError={insights.isError}
              retryInsights={insights.refetch}
              trendLoading={trend.isFetching}
              trendError={trend.isError}
              retryTrend={trend.refetch}
            />
          )}
        </Box>
      </DashboardTabContent>
    </Box>
  );
}
