'use client';

import type { Dayjs } from 'dayjs';
import type { ReactNode } from 'react';
import type { RootState } from 'src/redux/store';
import type { GrantedPermission } from 'src/utils/permissions';
import type { DateRange } from 'src/components/custom-date-range-picker';
import type { FinanceDashboardScope } from 'src/redux/finance/financeDashboardApi';

import dayjs from 'dayjs';
import { useState } from 'react';
import dynamic from 'next/dynamic';
import { useSelector } from 'react-redux';
import { Iconify } from 'src/components/iconify';
import { useSearchParams } from 'next/navigation';
import { skipToken } from '@reduxjs/toolkit/query';
import CustomSelect from 'src/components/custom-select';
import { CustomTabs } from 'src/components/custom-tabs';
import { hasGrantedPermission } from 'src/utils/permissions';
import { financePermissions } from 'src/constants/finance-menu';
import { Box, Tab, Alert, Paper, Stack, Button, Skeleton } from '@mui/material';
import { useAssignmentStudentsQuery } from 'src/redux/finance/studentFeeAssignment';
import { useGetFeeStructuresQuery } from 'src/redux/finance/financeFeeStructure';
import { useGetFinanceAuditEventsQuery } from 'src/redux/finance/audit/financeAuditApi';
import {
  useGetFinanceReportOptionsQuery,
  useGetFinanceReportExportsQuery,
} from 'src/redux/finance/reports/financeReportsApi';
import FinanceListFilterRow from 'src/screens/finance/components/FinanceListFilterRow';
import FinanceDashboardLayout from 'src/screens/finance/components/FinanceDashboardLayout';
import FinanceActivityDateControls from 'src/screens/finance/components/FinanceActivityDateControls';
import FinanceDashboardScopeFields from 'src/screens/finance/FinanceRoleDashboard/FinanceDashboardScopeFields';
import {
  serializeFinanceTableFilters,
  unassignedFeeStructureFilter,
} from 'src/screens/finance/components/financeTableQuery';
import {
  useGetFinanceDashboardActivityQuery,
  useGetFinanceDashboardOverviewQuery,
  useGetFinanceDashboardChecklistQuery,
} from 'src/redux/finance/financeDashboardApi';
import type { FinanceAnalyticsSection } from '../finance-phase2-model';

import { FinanceOverview } from './FinanceOverview';
import { collectionsViewPermission } from '../finance-dashboard-links';
import { availableFinanceAnalyticsSections } from '../finance-phase2-model';
import { structureAssignmentViewPermission } from '../finance-dashboard-routing';
import { FinancePeriodChecklist, financeChecklistOptions } from './FinancePeriodChecklist';

const minDate = (a: Dayjs, b: Dayjs) => (a.isBefore(b, 'day') ? a : b);
const maxDate = (a: Dayjs, b: Dayjs) => (a.isAfter(b, 'day') ? a : b);
const schoolDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const schoolToday = () => dayjs(schoolDate.format(new Date())).startOf('day');
const iso = (date: Dayjs) => date.format('YYYY-MM-DD');
const unassignedFilter = serializeFinanceTableFilters([unassignedFeeStructureFilter]);
const tabs = [
  { id: 'overview', label: 'Overview', icon: 'mdi:view-dashboard-outline' },
  { id: 'analytics', label: 'Analytics', icon: 'mdi:chart-box-outline' },
  { id: 'checklist', label: 'Period Checklist', icon: 'mdi:clipboard-list-outline' },
] as const;
const scopeKeys = ['boardId', 'mediumId', 'classId', 'divisionId'] as const;
type FinanceTab = (typeof tabs)[number]['id'];
const FinanceAnalytics = dynamic(
  () => import('./FinanceAnalytics').then((module) => module.FinanceAnalytics),
  {
    loading: () => (
      <Skeleton aria-label="Loading finance analytics" variant="rounded" height={260} />
    ),
  }
);

function LoadError({ error, retry }: { error: unknown; retry: () => void }) {
  const denied =
    typeof error === 'object' && error !== null && 'status' in error && error.status === 403;

  return (
    <Alert
      severity={denied ? 'warning' : 'error'}
      action={
        denied ? undefined : (
          <Button color="inherit" onClick={retry}>
            Retry
          </Button>
        )
      }
    >
      {denied
        ? 'Finance data is unavailable for your access in this academic year.'
        : 'Finance data could not be loaded.'}
    </Alert>
  );
}

function validRange([from, to]: DateRange, yearStart: Dayjs, yearEnd: Dayjs) {
  return Boolean(
    from?.isValid() &&
    to?.isValid() &&
    !to.isBefore(from, 'day') &&
    !from.isBefore(yearStart, 'day') &&
    !to.isAfter(yearEnd, 'day')
  );
}

function FinanceYearDashboard({
  academicYearId,
  scopeKey,
  yearStart,
  yearEnd,
  yearLabel,
  permissions,
}: {
  academicYearId: string;
  scopeKey: string;
  yearStart: Dayjs;
  yearEnd: Dayjs;
  yearLabel: string;
  permissions: GrantedPermission[] | undefined;
}) {
  const params = useSearchParams();
  const matchingYear = params.get('dashboardYear') === academicYearId;
  const presetEnd = maxDate(yearStart, minDate(schoolToday(), yearEnd));
  const [tab, setTab] = useState<FinanceTab>(
    () => tabs.find((item) => item.id === params.get('tab'))?.id ?? 'overview'
  );
  const analyticsSections = availableFinanceAnalyticsSections(permissions);
  const [requestedAnalyticsSection, setAnalyticsSection] = useState(
    () => params.get('analyticsSection') ?? 'fees'
  );
  const analyticsSection =
    analyticsSections.find((item) => item.id === requestedAnalyticsSection)?.id ??
    analyticsSections[0]?.id ??
    'fees';
  const [scope, setScope] = useState<FinanceDashboardScope>(() =>
    matchingYear
      ? Object.fromEntries(scopeKeys.map((key) => [key, params.get(key) ?? undefined]))
      : {}
  );
  const [range, setRange] = useState<DateRange>(() => {
    const from = params.get('periodFrom');
    const to = params.get('periodTo');
    const saved: DateRange = [from ? dayjs(from) : null, to ? dayjs(to) : null];
    return matchingYear && validRange(saved, yearStart, yearEnd) ? saved : [presetEnd, presetEnd];
  });
  const [module, setModule] = useState('all');
  const save = (values: Record<string, string | undefined>) => {
    const url = new URL(window.location.href);
    if (url.searchParams.get('dashboardYear') !== academicYearId) {
      [...scopeKeys, 'periodFrom', 'periodTo'].forEach((key) => url.searchParams.delete(key));
    }
    url.searchParams.set('dashboardYear', academicYearId);
    Object.entries(values).forEach(([key, value]) => {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    });
    window.history.replaceState(null, '', url);
  };
  const changeTab = (value: FinanceTab) => {
    setTab(value);
    save({ tab: value === 'overview' ? undefined : value });
  };
  const changeAnalyticsSection = (section: FinanceAnalyticsSection) => {
    setAnalyticsSection(section);
    save({ analyticsSection: section });
  };
  const openAnalytics = (section: FinanceAnalyticsSection = 'fees') => {
    setAnalyticsSection(section);
    setTab('analytics');
    save({ tab: 'analytics', analyticsSection: section });
  };
  const changeScope = (next: FinanceDashboardScope) => {
    setScope(next);
    save(Object.fromEntries(scopeKeys.map((key) => [key, next[key]])));
  };
  const changeRange = (next: DateRange) => {
    setRange(next);
    if (validRange(next, yearStart, yearEnd) && next[0] && next[1])
      save({ periodFrom: iso(next[0]), periodTo: iso(next[1]) });
  };

  const can = (permission: string) => hasGrantedPermission(permissions, permission);
  const hasFeeScope =
    can(collectionsViewPermission) || can(financePermissions.fees.refundActions.view);
  const overview = useGetFinanceDashboardOverviewQuery(
    { academicYearId, scopeKey, roleView: true, includeDetails: true },
    { refetchOnMountOrArgChange: true }
  );
  const currentOverview = overview.isError ? undefined : overview.currentData;
  const classes = currentOverview?.academicClasses ?? [];
  const divisions = currentOverview?.academicDivisions ?? [];
  const selected = Boolean(scope.boardId || scope.mediumId || scope.classId || scope.divisionId);
  const scopeValid =
    !selected ||
    Boolean(
      currentOverview &&
      classes.some(
        (row) =>
          (!scope.boardId || row.boardId === scope.boardId) &&
          (!scope.mediumId || row.mediumId === scope.mediumId) &&
          (!scope.classId || row.classId === scope.classId) &&
          (!scope.divisionId ||
            divisions.some(
              (division) =>
                division.classId === row.classId && division.divisionId === scope.divisionId
            ))
      )
    );
  const context = { academicYearId, scopeKey, ...scope, roleView: true, includeDetails: true };
  const filtered = useGetFinanceDashboardOverviewQuery(
    selected && scopeValid && can(collectionsViewPermission) && tab !== 'checklist'
      ? context
      : skipToken,
    { refetchOnMountOrArgChange: true }
  );
  const position = selected ? filtered : overview;
  const balances = !position.isError && scopeValid ? position.currentData?.balances : undefined;
  const [from, to] = range;
  const periodDates =
    from && to && validRange(range, yearStart, yearEnd)
      ? { from: iso(from), to: iso(to) }
      : undefined;
  const dateValid = Boolean(periodDates);
  const period = periodDates && scopeValid ? { ...context, ...periodDates } : skipToken;
  const activity = useGetFinanceDashboardActivityQuery(period, { refetchOnMountOrArgChange: true });
  const checklist = useGetFinanceDashboardChecklistQuery(
    periodDates ? { academicYearId, scopeKey, ...periodDates } : skipToken,
    { refetchOnMountOrArgChange: true }
  );
  const assignmentArgs = {
    academicYearId,
    scopeKey,
    boardId: scope.boardId,
    educationMediumId: scope.mediumId,
    standardId: scope.classId,
    divisionId: scope.divisionId,
    skipCount: 0,
    maxResultCount: 1,
  };
  const assignment = useAssignmentStudentsQuery(
    scopeValid &&
      can(structureAssignmentViewPermission) &&
      (tab === 'overview' || (tab === 'analytics' && analyticsSection === 'setup'))
      ? { ...assignmentArgs, filters: unassignedFilter }
      : skipToken,
    {
      refetchOnMountOrArgChange: true,
      selectFromResult: ({ currentData, isError, isFetching, isUninitialized }) => ({
        unassignedCount: isError ? null : (currentData?.totalCount ?? null),
        isFetching,
        isUninitialized,
      }),
    }
  );
  const eligible = useAssignmentStudentsQuery(
    scopeValid &&
      can(structureAssignmentViewPermission) &&
      (tab === 'overview' || (tab === 'analytics' && analyticsSection === 'setup'))
      ? assignmentArgs
      : skipToken,
    { refetchOnMountOrArgChange: true }
  );
  const structures = useGetFeeStructuresQuery(
    { academicYearId, page: 1, pageSize: 6 },
    {
      skip:
        !can(financePermissions.fees.settings.feeStructureActions.view) ||
        (tab !== 'overview' && (tab !== 'analytics' || analyticsSection !== 'setup')),
    }
  );
  const reportOptions = useGetFinanceReportOptionsQuery(undefined, {
    skip: !can(financePermissions.reports),
  });
  const reportExports = useGetFinanceReportExportsQuery(undefined, {
    skip: !can(financePermissions.reports) || tab !== 'analytics' || analyticsSection !== 'setup',
  });
  const auditArgs = periodDates
    ? {
        academicYearId,
        fromDate: new Date(`${periodDates.from}T00:00:00+05:30`).toISOString(),
        toDate: new Date(`${periodDates.to}T23:59:59.999+05:30`).toISOString(),
        skipCount: 0,
        maxResultCount: 5,
      }
    : undefined;
  const audit = useGetFinanceAuditEventsQuery(
    auditArgs && can(financePermissions.auditTrail) ? auditArgs : skipToken
  );
  const assignmentAudit = useGetFinanceAuditEventsQuery(
    auditArgs &&
      can(financePermissions.auditTrail) &&
      can(structureAssignmentViewPermission) &&
      tab === 'checklist'
      ? { ...auditArgs, subModuleCode: 'fee_assignment', maxResultCount: 1 }
      : skipToken
  );
  const annualActivity = useGetFinanceDashboardActivityQuery(
    tab === 'analytics' && analyticsSection !== 'setup' && scopeValid
      ? { ...context, from: iso(yearStart), to: iso(presetEnd) }
      : skipToken,
    { refetchOnMountOrArgChange: true }
  );
  const yearNumber = Number(yearLabel.match(/20\d{2}/)?.[0]);
  const previousYear = reportOptions.currentData?.academicYears?.find(
    (year) => Number(year.label.match(/20\d{2}/)?.[0]) === yearNumber - 1
  );
  const reportScope = reportOptions.currentData?.scope ?? [];
  const currentPlacement = reportScope.find(
    (row) =>
      row.academicYearId === academicYearId &&
      (!scope.boardId || row.board.id === scope.boardId) &&
      (!scope.mediumId || row.medium.id === scope.mediumId) &&
      (!scope.classId || row.class.id === scope.classId)
  );
  const matchingPrior =
    selected && currentPlacement
      ? reportScope.find(
          (row) =>
            row.academicYearId === previousYear?.id &&
            (!scope.boardId || row.board.label === currentPlacement.board.label) &&
            (!scope.mediumId || row.medium.label === currentPlacement.medium.label) &&
            (!scope.classId || row.class.label === currentPlacement.class.label) &&
            (!scope.divisionId ||
              row.divisions.some(
                (d) =>
                  d.label ===
                  currentPlacement.divisions.find((c) => c.id === scope.divisionId)?.label
              ))
        )
      : undefined;
  const priorScope: FinanceDashboardScope = matchingPrior
    ? {
        boardId: scope.boardId ? matchingPrior.board.id : undefined,
        mediumId: scope.mediumId ? matchingPrior.medium.id : undefined,
        classId: scope.classId ? matchingPrior.class.id : undefined,
        divisionId: scope.divisionId
          ? matchingPrior.divisions.find(
              (d) =>
                d.label ===
                currentPlacement?.divisions.find((c) => c.id === scope.divisionId)?.label
            )?.id
          : undefined,
      }
    : {};
  const prior = useGetFinanceDashboardOverviewQuery(
    tab === 'analytics' &&
      analyticsSection === 'fees' &&
      previousYear &&
      can(collectionsViewPermission) &&
      (!selected || matchingPrior)
      ? {
          academicYearId: previousYear.id,
          scopeKey,
          ...priorScope,
          roleView: true,
          includeDetails: true,
        }
      : skipToken
  );
  const eligibleCount = eligible.isError ? null : (eligible.currentData?.totalCount ?? null);
  const setup = {
    eligible: eligibleCount,
    assigned:
      eligibleCount == null || assignment.unassignedCount == null
        ? null
        : Math.max(0, eligibleCount - assignment.unassignedCount),
    missing: assignment.unassignedCount,
    structures: structures.isError ? null : (structures.currentData?.totalCount ?? null),
    reports: reportOptions.isError
      ? null
      : (reportOptions.currentData?.reportTypes?.length ?? null),
  };
  const activityData = period !== skipToken && !activity.isError ? activity.currentData : undefined;
  const work = currentOverview && [
    ...(currentOverview.reviewWork ?? []),
    ...currentOverview.work.filter(
      (entry) => entry.kind === 'refundPayment' || entry.kind === 'refundFailed'
    ),
  ];
  const checklistData = !checklist.isError ? checklist.currentData : undefined;
  const moduleOptions = financeChecklistOptions(permissions);
  const activeModule = moduleOptions.some(({ value }) => value === module) ? module : 'all';
  const controls = (
    <>
      {hasFeeScope && (
        <FinanceListFilterRow
          aria-label="Finance dashboard academic filters"
          sx={{ mb: 0, boxShadow: 'none', border: 1, borderColor: 'divider' }}
          action={
            <Button
              size="small"
              variant="outlined"
              color="inherit"
              disabled={!selected}
              onClick={() => changeScope({})}
            >
              Reset filters
            </Button>
          }
        >
          <FinanceDashboardScopeFields
            classes={classes}
            divisions={divisions}
            scope={scope}
            setScope={changeScope}
            separateBoardMedium
          />
        </FinanceListFilterRow>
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
          onChange={(_event, value: FinanceTab) => changeTab(value)}
          guardUnsavedChanges={false}
          density="compact"
          variant="scrollable"
          scrollButtons="auto"
          allowScrollButtonsMobile
          aria-label="Finance dashboard views"
          sx={{
            flex: '1 1 300px',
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
          {tabs.map(({ id, label, icon }) => (
            <Tab
              key={id}
              value={id}
              label={label}
              iconPosition="start"
              icon={<Iconify icon={icon} width={20} aria-hidden />}
              id={`finance-dashboard-tab-${id}`}
              aria-controls={`finance-dashboard-panel-${id}`}
            />
          ))}
        </CustomTabs>
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="flex-end"
          flexWrap="wrap"
          gap={1}
          sx={{ p: 1, ml: 'auto', minWidth: 0, flex: { xs: '1 1 100%', sm: '0 1 auto' } }}
        >
          {tab === 'checklist' && (
            <Box sx={{ width: { xs: 1, sm: 190 } }}>
              <CustomSelect
                name="module"
                label="Module"
                size="small"
                fullWidth
                isSearch
                options={moduleOptions.map(({ value, label }) => ({ value, label }))}
                value={activeModule}
                onChange={(value) => setModule(String(value))}
              />
            </Box>
          )}
          <FinanceActivityDateControls
            compact
            range={range}
            yearStart={yearStart}
            yearEnd={yearEnd}
            presetEnd={presetEnd}
            presetDayLabel={
              presetEnd.isSame(schoolToday(), 'day')
                ? 'Today'
                : presetEnd.isSame(yearEnd, 'day')
                  ? 'Year end date'
                  : 'Year start date'
            }
            onChange={changeRange}
          />
        </Stack>
      </Box>
    </>
  );
  const queryTimes = [
    overview.fulfilledTimeStamp,
    selected ? filtered.fulfilledTimeStamp : undefined,
    activity.fulfilledTimeStamp,
    checklist.fulfilledTimeStamp,
  ].filter((value): value is number => value !== undefined);

  return (
    <FinanceDashboardLayout
      controls={controls}
      queries={[
        overview,
        filtered,
        activity,
        assignment,
        eligible,
        checklist,
        structures,
        reportOptions,
        reportExports,
        audit,
        assignmentAudit,
        annualActivity,
        prior,
      ]}
      updatedAt={queryTimes.length ? Math.max(...queryTimes) : undefined}
    >
      <Stack
        role="tabpanel"
        id={`finance-dashboard-panel-${tab}`}
        aria-labelledby={`finance-dashboard-tab-${tab}`}
        spacing={1.5}
      >
        {overview.isError && <LoadError error={overview.error} retry={overview.refetch} />}
        {!scopeValid && currentOverview && (
          <Alert
            severity="warning"
            action={
              <Button color="inherit" onClick={() => changeScope({})}>
                Reset filters
              </Button>
            }
          >
            The selected academic scope is no longer available.
          </Alert>
        )}
        {!currentOverview && !overview.isError && (
          <Skeleton
            aria-label="Loading academic scope and current balances"
            variant="rounded"
            height={96}
          />
        )}
        {selected && filtered.isError && tab !== 'checklist' && (
          <LoadError error={filtered.error} retry={filtered.refetch} />
        )}
        {!dateValid && (
          <Alert severity="info">Select activity dates within this academic year.</Alert>
        )}
        {activity.isError && <LoadError error={activity.error} retry={activity.refetch} />}
        {period !== skipToken && activity.isFetching && !activityData && (
          <Skeleton aria-label="Loading period activity" variant="rounded" height={96} />
        )}
        {tab !== 'overview' && checklist.isError && (
          <LoadError error={checklist.error} retry={checklist.refetch} />
        )}
        {tab !== 'overview' && checklist.isFetching && !checklistData && (
          <Skeleton aria-label="Loading period checklist" variant="rounded" height={96} />
        )}
        {tab === 'overview' && (
          <FinanceOverview
            balances={balances}
            activity={activityData}
            work={work}
            periodWork={checklistData}
            scope={scope}
            permissions={permissions}
            setup={setup}
            periodLabel={
              from && to
                ? `${from.format('DD MMM YYYY')} – ${to.format('DD MMM YYYY')}`
                : 'Select activity period'
            }
            onAnalytics={openAnalytics}
            onChecklist={() => changeTab('checklist')}
            onAcademicGroup={(next) => {
              changeScope(next);
              openAnalytics('fees');
            }}
          />
        )}
        {tab === 'analytics' && (
          <>
            <FinanceAnalytics
              activity={activityData}
              balances={balances}
              work={checklistData}
              overviewWork={work}
              section={analyticsSection}
              onSectionChange={changeAnalyticsSection}
              scope={scope}
              permissions={permissions}
              setup={setup}
              structures={structures.currentData?.items ?? []}
              reports={reportOptions.currentData?.reportTypes ?? []}
              reportOptions={reportOptions.currentData}
              onReportQueued={() => {
                if (!reportExports.isUninitialized) reportExports.refetch();
              }}
              academicYearId={academicYearId}
              scopeKey={scopeKey}
              academicClasses={classes}
              exports={reportExports.currentData ?? []}
              audit={audit.currentData?.items ?? []}
              annualActivity={annualActivity.isError ? undefined : annualActivity.currentData}
              previousBalances={prior.isError ? undefined : prior.currentData?.balances}
              currentYearLabel={yearLabel}
              previousYearLabel={previousYear?.label}
              yearFrom={iso(yearStart)}
              yearTo={iso(presetEnd)}
              from={dateValid && from ? iso(from) : ''}
              to={dateValid && to ? iso(to) : ''}
            />
          </>
        )}
        {tab === 'checklist' && dateValid && from && to && (activityData || checklistData) && (
          <FinancePeriodChecklist
            activity={activityData}
            work={checklistData}
            auditCount={audit.isError ? undefined : audit.currentData?.totalCount}
            assignmentActivityCount={
              assignmentAudit.isError ? undefined : assignmentAudit.currentData?.totalCount
            }
            module={activeModule}
            permissions={permissions}
            periodLabel={`${from.format('DD MMM YYYY')} – ${to.format('DD MMM YYYY')}`}
          />
        )}
      </Stack>
    </FinanceDashboardLayout>
  );
}

export default function FinanceAdminDashboardExperience() {
  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const {
    user,
    sessionContext,
    initializationVersion,
    permissions,
    loading,
    permissionsInitialized,
  } = useSelector((state: RootState) => state.auth);
  const academicYearId = typeof currentYear?.id === 'string' ? currentYear.id : '';
  const yearStart = currentYear?.startDate ? dayjs(currentYear.startDate).startOf('day') : null;
  const yearEnd = currentYear?.endDate ? dayjs(currentYear.endDate).startOf('day') : null;
  const yearLabel =
    currentYear?.name ||
    (yearStart && yearEnd ? `${yearStart.year()}–${yearEnd.year()}` : 'Academic year');
  const userId = user?.sub;
  const tenantId = sessionContext?.tenantId;
  const scopeKey = `${tenantId ?? ''}:${userId ?? ''}:${initializationVersion}`;

  let content: ReactNode;
  const canOpenDashboard = Boolean(
    tenantId && userId && hasGrantedPermission(permissions, financePermissions.dashboard)
  );
  const needsAcademicYear =
    !academicYearId ||
    !yearStart ||
    !yearEnd ||
    !yearStart.isValid() ||
    !yearEnd.isValid() ||
    yearEnd.isBefore(yearStart, 'day');
  if (loading || !permissionsInitialized) {
    content = <Skeleton aria-label="Loading finance access" variant="rounded" height={145} />;
  } else if (!canOpenDashboard) {
    content = (
      <Alert severity="warning">Finance dashboard access is unavailable for your account.</Alert>
    );
  } else if (needsAcademicYear) {
    content = <Alert severity="info">Select an academic year to view finance information.</Alert>;
  } else {
    return (
      <FinanceYearDashboard
        key={`${scopeKey}:${academicYearId}:${yearStart.format('YYYY-MM-DD')}:${yearEnd.format('YYYY-MM-DD')}`}
        academicYearId={academicYearId}
        scopeKey={scopeKey}
        yearStart={yearStart}
        yearEnd={yearEnd}
        yearLabel={yearLabel}
        permissions={permissions}
      />
    );
  }

  return <FinanceDashboardLayout>{content}</FinanceDashboardLayout>;
}
