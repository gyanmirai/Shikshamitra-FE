import { FinanceInsights, FinanceInsightsHeaderSlot } from 'src/screens/finance/components/FinanceInsights';
import type { Dayjs } from 'dayjs';
import type { ReactNode } from 'react';
import type { RootState } from 'src/redux/store';
import type { GrantedPermission } from 'src/utils/permissions';
import type { DateRange } from 'src/components/custom-date-range-picker';
import type { FinanceDashboardScope } from 'src/redux/finance/financeDashboardApi';

import dayjs from 'dayjs';
import { useSelector } from 'react-redux';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useSearchParams } from 'next/navigation';
import { skipToken } from '@reduxjs/toolkit/query';
import { fPercent } from 'src/utils/format-number';
import { hasGrantedPermission } from 'src/utils/permissions';
import { useRef, Fragment, useState, useEffect } from 'react';
import { FormSectionCard } from 'src/components/form-section-card';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { financePaths, financePermissions } from 'src/constants/finance-menu';
import { CustomDateRangePicker } from 'src/components/custom-date-range-picker';
import { DashboardWorkRow } from 'src/screens/mainDashboard/dashboard-work-row';
import { useAssignmentStudentsQuery } from 'src/redux/finance/studentFeeAssignment';
import { Box, List, Stack, Alert, Button, Skeleton, Typography } from '@mui/material';
import FinanceListFilterRow from 'src/screens/finance/components/FinanceListFilterRow';
import {
  serializeFinanceTableFilters,
  unassignedFeeStructureFilter,
} from 'src/screens/finance/components/financeTableQuery';
import {
  useGetFinanceDashboardActivityQuery,
  useGetFinanceDashboardOverviewQuery,
} from 'src/redux/finance/financeDashboardApi';

import FinanceRoleClassTable from './FinanceRoleClassTable';
import FinanceDashboardScopeFields from './FinanceDashboardScopeFields';
import { MetricGrid, OverdueAging, ActivityCards } from './FinanceRoleMetrics';
import { formatDashboardMoney } from '../FinanceAdminDashboard/finance-dashboard-format';
import { FinanceCollectionCharts } from '../FinanceAdminDashboard/Components/MoneyTransitMap';
import { getFinanceRoleWork, financeRoleCollectionsHref } from './finance-role-dashboard-model';
import {
  financeDashboardSections,
  structureAssignmentViewPermission,
} from '../FinanceAdminDashboard/finance-dashboard-routing';

import type { Metric } from './FinanceRoleMetrics';
import type { FinanceDashboardView } from '../FinanceAdminDashboard/finance-dashboard-routing';

const { fees } = financePermissions;
const selectionKeys = ['boardId', 'mediumId', 'classId', 'divisionId', 'periodFrom', 'periodTo'];
const assignmentFilter = serializeFinanceTableFilters([unassignedFeeStructureFilter]);
const earliest = (a: Dayjs, b: Dayjs) => (a.isBefore(b, 'day') ? a : b);
const latest = (a: Dayjs, b: Dayjs) => (a.isAfter(b, 'day') ? a : b);
const iso = (date: Dayjs) => date.format('YYYY-MM-DD');
const schoolDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const isValidRange = ([from, to]: DateRange, start: Dayjs, end: Dayjs) =>
  Boolean(
    from?.isValid() &&
    to?.isValid() &&
    !to.isBefore(from, 'day') &&
    !from.isBefore(start, 'day') &&
    !to.isAfter(end, 'day')
  );

function DashboardError({
  query,
  label,
}: {
  query: { error?: unknown; refetch: () => unknown };
  label: string;
}) {
  const { error } = query;
  const denied =
    typeof error === 'object' && error !== null && 'status' in error && error.status === 403;
  return (
    <Alert
      severity={denied ? 'warning' : 'error'}
      action={
        denied ? undefined : (
          <Button color="inherit" size="small" onClick={() => query.refetch()}>
            Retry
          </Button>
        )
      }
    >
      {denied
        ? `${label} is unavailable for your access in this academic year.`
        : `${label} could not be loaded.`}
    </Alert>
  );
}

function FinanceRoleWorkspace({
  view,
  permissions,
  academicYearId,
  yearStart,
  yearEnd,
  yearLabel,
  scopeKey,
}: {
  view: FinanceDashboardView;
  permissions: GrantedPermission[] | undefined;
  academicYearId: string;
  yearStart: Dayjs;
  yearEnd: Dayjs;
  yearLabel: string;
  scopeKey: string;
}) {
  const sections = financeDashboardSections(view, permissions);
  const can = (name: string) => hasGrantedPermission(permissions, name);
  const hasFees = sections.includes('fees');
  const hasActivity = sections.includes('activity');
  const hasFeeScope = hasFees || can(fees.refundActions.view);
  const hasOverview = hasFeeScope || sections.includes('attention');
  const today = dayjs(schoolDate.format(new Date())).startOf('day');
  const defaultEnd = latest(yearStart, earliest(today, yearEnd));
  const presets = [
    { label: 'Last 7 days', start: latest(yearStart, defaultEnd.subtract(6, 'day')) },
    { label: 'This month', start: latest(yearStart, defaultEnd.startOf('month')) },
    { label: 'Academic year to date', start: yearStart },
  ];
  const params = useSearchParams();
  const matchingYear = params.get('dashboardYear') === academicYearId;
  const storageKey = `finance-role-dashboard:${scopeKey}:${academicYearId}`;
  const restored = useRef(false);
  const [range, setRange] = useState<DateRange>(() => {
    const from = params.get('periodFrom');
    const to = params.get('periodTo');
    const saved: DateRange = [from ? dayjs(from) : null, to ? dayjs(to) : null];
    return matchingYear && isValidRange(saved, yearStart, yearEnd)
      ? saved
      : [latest(yearStart, defaultEnd.subtract(6, 'day')), defaultEnd];
  });

  const activePreset = presets.find(
    ({ start }) => range[0]?.isSame(start, 'day') && range[1]?.isSame(defaultEnd, 'day')
  );

  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    if (matchingYear) return;
    try {
      const saved = new URLSearchParams(window.sessionStorage.getItem(storageKey) ?? '');
      if (!saved.size) return;
      const url = new URL(window.location.href);
      url.searchParams.set('dashboardYear', academicYearId);
      selectionKeys.forEach((name) => {
        const value = saved.get(name);
        if (value) url.searchParams.set(name, value);
      });
      window.history.replaceState(null, '', url);
      const start = saved.get('periodFrom');
      const end = saved.get('periodTo');
      const previous: DateRange = [start ? dayjs(start) : null, end ? dayjs(end) : null];
      if (isValidRange(previous, yearStart, yearEnd)) setRange(previous);
    } catch {
      // The URL still preserves filters during browser navigation.
    }
  }, [academicYearId, matchingYear, storageKey, yearStart, yearEnd]);

  const save = (next: Record<string, string | undefined>) => {
    const url = new URL(window.location.href);
    if (url.searchParams.get('dashboardYear') !== academicYearId) {
      selectionKeys.forEach((key) => url.searchParams.delete(key));
    }
    url.searchParams.set('dashboardYear', academicYearId);
    Object.entries(next).forEach(([key, value]) => {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    });
    window.history.replaceState(null, '', url);
    const saved = new URLSearchParams();
    selectionKeys.forEach((name) => {
      const value = url.searchParams.get(name);
      if (value) saved.set(name, value);
    });
    try {
      window.sessionStorage.setItem(storageKey, saved.toString());
    } catch {
      // The URL remains the active selection.
    }
  };
  const updateRange = (next: DateRange) => {
    setRange(next);
    const [from, to] = next;
    if (isValidRange(next, yearStart, yearEnd) && from && to)
      save({ periodFrom: iso(from), periodTo: iso(to) });
  };

  const overview = useGetFinanceDashboardOverviewQuery(
    hasOverview ? { academicYearId, scopeKey, roleView: true } : skipToken,
    { refetchOnMountOrArgChange: true }
  );
  const currentOverview = overview.isError ? undefined : overview.currentData;
  const classes = currentOverview?.academicClasses ?? [];
  const divisions = currentOverview?.academicDivisions ?? [];
  const requestedBoard = matchingYear ? params.get('boardId') : null;
  const requestedMedium = matchingYear ? params.get('mediumId') : null;
  const requestedClass = matchingYear ? params.get('classId') : null;
  const requestedDivision = matchingYear ? params.get('divisionId') : null;
  const boardId = classes.some((row) => row.boardId === requestedBoard)
    ? (requestedBoard ?? undefined)
    : undefined;
  const boardClasses = classes.filter((row) => !boardId || row.boardId === boardId);
  const mediumId = boardClasses.some((row) => row.mediumId === requestedMedium)
    ? (requestedMedium ?? undefined)
    : undefined;
  const scopedClasses = boardClasses.filter((row) => !mediumId || row.mediumId === mediumId);
  const selectedClass = scopedClasses.find((row) => row.classId === requestedClass);
  const selectedDivision = selectedClass
    ? divisions.find(
        (row) => row.classId === selectedClass.classId && row.divisionId === requestedDivision
      )
    : undefined;
  const scope: FinanceDashboardScope = {
    boardId,
    mediumId,
    classId: selectedClass?.classId,
    divisionId: selectedDivision?.divisionId,
  };
  const scopeIsFiltered = Boolean(boardId || mediumId || selectedClass);
  const scopeLabels = [
    boardId
      ? (boardClasses[0]?.boardName ?? boardClasses[0]?.boardMedium.split(' / ', 1)[0])
      : undefined,
    mediumId ? (scopedClasses[0]?.mediumName ?? scopedClasses[0]?.boardMedium) : undefined,
    selectedClass?.className,
    selectedDivision?.name,
  ].filter((label): label is string => Boolean(label));
  const pendingScope =
    hasFeeScope &&
    matchingYear &&
    Boolean(requestedBoard || requestedMedium || requestedClass) &&
    !currentOverview &&
    !overview.isError;
  const hasSelection = hasFees && scopeIsFiltered;
  const context = { academicYearId, scopeKey, ...scope };
  const filtered = useGetFinanceDashboardOverviewQuery(
    hasSelection ? { ...context, roleView: view === 'finance' ? true : undefined } : skipToken,
    { refetchOnMountOrArgChange: true }
  );
  const position = hasSelection ? filtered : overview;
  const balances = position.isError ? undefined : position.currentData?.balances;
  const dueStart = latest(yearStart, today.add(1, 'day'));
  const dueEnd = earliest(yearEnd, today.add(30, 'day'));
  const hasDueWindow = !dueStart.isAfter(dueEnd, 'day');
  const due = useGetFinanceDashboardOverviewQuery(
    hasFees && hasDueWindow && !pendingScope
      ? { ...context, from: iso(dueStart), to: iso(dueEnd), roleView: true }
      : skipToken,
    { refetchOnMountOrArgChange: true }
  );
  const [from, to] = range;
  const period =
    hasActivity && !pendingScope && isValidRange(range, yearStart, yearEnd) && from && to
      ? { ...context, from: iso(from), to: iso(to), roleView: true }
      : skipToken;
  const activity = useGetFinanceDashboardActivityQuery(period, { refetchOnMountOrArgChange: true });
  const activityData = period !== skipToken && !activity.isError ? activity.currentData : undefined;
  const { count: assignmentCount } = useAssignmentStudentsQuery(
    can(structureAssignmentViewPermission)
      ? { academicYearId, scopeKey, filters: assignmentFilter, skipCount: 0, maxResultCount: 1 }
      : skipToken,
    {
      refetchOnMountOrArgChange: true,
      selectFromResult: ({ currentData, isError }) => ({
        count: isError ? null : currentData?.totalCount,
      }),
    }
  );
  const queue = currentOverview
    ? getFinanceRoleWork(
        [
          ...(currentOverview.reviewWork ?? []),
          ...currentOverview.work.filter(({ kind }) => kind === 'refundPayment'),
        ],
        permissions
      )
    : [];

  const asOf = today.format('DD MMM YYYY');
  const placements = new Set(scopedClasses.map((row) => `${row.boardId}:${row.mediumId}`));
  const collectionClass = selectedClass ?? (placements.size === 1 ? scopedClasses[0] : undefined);
  const collectionScope = collectionClass
    ? { ...scope, boardId: collectionClass.boardId, mediumId: collectionClass.mediumId }
    : undefined;
  const outstandingHref = collectionScope
    ? financeRoleCollectionsHref('outstanding', collectionScope)
    : undefined;
  const overdueHref = collectionScope
    ? financeRoleCollectionsHref('overdue', collectionScope)
    : undefined;
  const feeMetrics: Metric[] = balances
    ? [
        {
          title: 'Total Outstanding Fees',
          amount: balances.outstanding,
          icon: 'mdi:clipboard-text-outline',
          href: outstandingHref,
        },
        {
          title: 'Overdue Fees',
          amount: balances.overdue,
          icon: 'mdi:calendar-alert',
          helper:
            view === 'finance' && balances.outstanding > 0
              ? `${fPercent((balances.overdue / balances.outstanding) * 100)} of outstanding fees`
              : undefined,
          href: overdueHref,
        },
        {
          title: 'Students with Overdue Fees',
          amount: balances.studentsWithOverdueFees,
          icon: 'mdi:account-clock-outline',
          count: true,
          href: overdueHref,
        },
        {
          title: 'Fees Due in the Next 30 Days',
          amount: hasDueWindow ? (due.isError ? null : due.currentData?.balances?.outstanding) : 0,
          icon: 'mdi:calendar-arrow-right',
          helper: due.isFetching ? 'Loading due fees' : undefined,
        },
      ]
    : [];
  const panels: Record<(typeof sections)[number], ReactNode> = {
    attention: currentOverview && (
      <FormSectionCard
        title="Needs Attention"
        aria-label="Needs Attention"
        description={scopeIsFiltered ? 'All permitted work for this academic year' : undefined}
        contentSpacing={1}
      >
        {queue.length || (assignmentCount ?? 0) > 0 ? (
          <List disablePadding>
            {queue.map(({ kind, title, count, href, amount }) => (
              <DashboardWorkRow
                key={kind}
                widget={{
                  id: kind,
                  title,
                  count,
                  drilldownUrl: href,
                  subtitle: amount == null ? undefined : formatDashboardMoney(amount),
                }}
              />
            ))}
            {(assignmentCount ?? 0) > 0 && (
              <DashboardWorkRow
                widget={{
                  id: 'unassigned',
                  title: 'Students missing a fee structure',
                  count: assignmentCount ?? 0,
                  drilldownUrl: `${financePaths.fees.structureAssign}?status=unassigned`,
                }}
              />
            )}
          </List>
        ) : (
          <Typography variant="body2">
            No requests or fee setup issues need your attention.
          </Typography>
        )}
      </FormSectionCard>
    ),
    fees: balances && (
      <Stack component="section" aria-label="Fee position" spacing={1}>
        <MetricGrid metrics={feeMetrics} />
        {view === 'finance' && <OverdueAging buckets={balances.overdueAging} />}
        {due.isError && <DashboardError query={due} label="Upcoming fees" />}
      </Stack>
    ),
    activity: (
      <Box component="section" aria-label="Period activity">
        {pendingScope ? (
          <Skeleton aria-label="Loading academic scope" variant="rounded" height={80} />
        ) : period === skipToken ? (
          <Alert severity="info">Select activity dates within this academic year.</Alert>
        ) : activity.isError ? (
          <DashboardError query={activity} label="Period activity" />
        ) : !activityData ? (
          <Skeleton aria-label="Loading finance activity" variant="rounded" height={80} />
        ) : (
          <ActivityCards
            activity={activityData}
            permissions={permissions}
            accountsFirst={view === 'accountant'}
          />
        )}
      </Box>
    ),
    classes: balances && (
      <FinanceRoleClassTable
        key={JSON.stringify(scope)}
        classes={balances.classes}
        canViewCharges={can(fees.chargeActions.view)}
        canExport={can(financePermissions.reports)}
        canExportCharges={can(fees.chargeActions.export)}
        divisionId={scope.divisionId}
        context={[`Academic year: ${yearLabel}`, `Balances as of: ${asOf}`, ...scopeLabels]}
      />
    ),
    charts: activityData && period !== skipToken && (
      <FinanceCollectionCharts activity={activityData} from={period.from} to={period.to} />
    ),
  };

  return (
    <Stack spacing={1} sx={{ minWidth: 0 }}>
      <FinanceInsights
        inHeader
        title="Finance Dashboard Insights"
        description={activityData?.yearWideAccounts
          ? 'Fee balances reflect the selected academic scope. Income and expenses cover the whole school for the selected dates.'
          : 'Fee balances reflect the selected academic scope. Income and expenses cover the selected dates within your access.'}
        loading={position.isFetching && !position.currentData}
        error={position.isError}
        onRetry={position.refetch}
        counts={[
          ['Students with overdue fees', hasFees ? balances?.studentsWithOverdueFees : undefined],
          ['Students without a fee structure', assignmentCount],
          ...queue.map(({ title, count }) => [title, count] as const),
        ]}
        amounts={[
          ...(hasFees && balances ? [
            ['Outstanding fees', balances.outstanding],
            ['Overdue fees', balances.overdue],
          ] as const : []),
          ...(activityData && can(`${financePermissions.accounts.income}.View`)
            ? [['Confirmed income for selected dates', activityData.confirmedIncome]] as const
            : []),
          ...(activityData && can(`${financePermissions.accounts.expense}.View`)
            ? [['Confirmed expenses for selected dates', activityData.confirmedExpenses]] as const
            : []),
        ]}
      />
      {hasActivity && (
        <Stack
          role="group"
          aria-label="Activity date presets"
          direction="row"
          justifyContent="flex-end"
          spacing={1}
          useFlexGap
          flexWrap="wrap"
          sx={{ px: 1 }}
        >
          {presets.map((preset) => (
            <Button
              key={preset.label}
              type="button"
              color="inherit"
              size="small"
              variant={preset === activePreset ? 'soft' : 'outlined'}
              aria-pressed={preset === activePreset}
              startIcon={<Iconify icon={GlobalIcons.calendar} width={18} aria-hidden />}
              onClick={() => updateRange([preset.start, defaultEnd])}
              sx={{ minHeight: { xs: 44, sm: 32 } }}
            >
              {preset.label}
            </Button>
          ))}
        </Stack>
      )}
      {(hasActivity || hasFeeScope) && (
        <FinanceListFilterRow aria-label="Finance dashboard filters" sx={{ mb: 0 }}>
          {hasActivity && (
            <Box sx={{ width: { xs: 1, sm: 224 }, maxWidth: 1 }}>
              <CustomDateRangePicker
                label="Activity date range"
                title="Select activity dates"
                value={range}
                onChange={updateRange}
                minDate={yearStart}
                maxDate={yearEnd}
                dateFormat="DD/MM/YYYY"
                calendarIconPosition="start"
                showShortcuts={false}
                allowManualInput
              />
            </Box>
          )}
          {hasFeeScope && (
            <FinanceDashboardScopeFields
              classes={classes}
              divisions={divisions}
              scope={scope}
              setScope={(selection) =>
                save({
                  boardId: selection.boardId,
                  mediumId: selection.mediumId,
                  classId: selection.classId,
                  divisionId: selection.divisionId,
                })
              }
            />
          )}
        </FinanceListFilterRow>
      )}
      {hasOverview &&
        (overview.isError ? (
          <DashboardError query={overview} label="Finance overview" />
        ) : (
          !currentOverview && (
            <Skeleton aria-label="Loading finance overview" variant="rounded" height={120} />
          )
        ))}
      {hasSelection &&
        (filtered.isError ? (
          <DashboardError query={filtered} label="Class fee balances" />
        ) : (
          !balances && (
            <Skeleton aria-label="Loading class fee balances" variant="rounded" height={120} />
          )
        ))}
      {sections.map((section) => (
        <Fragment key={section}>{panels[section]}</Fragment>
      ))}
      {sections.length === 0 && (
        <Alert severity="info">
          Your account has dashboard access. Finance summaries require additional permissions.
        </Alert>
      )}
    </Stack>
  );
}

export default function FinanceRoleDashboard({ view }: { view: FinanceDashboardView }) {
  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const {
    user,
    sessionContext,
    permissions,
    loading,
    permissionsInitialized,
    initializationVersion,
  } = useSelector((state: RootState) => state.auth);
  const academicYearId = currentYear?.id;
  const yearStart = currentYear?.startDate ? dayjs(currentYear.startDate).startOf('day') : null;
  const yearEnd = currentYear?.endDate ? dayjs(currentYear.endDate).startOf('day') : null;
  const scopeKey = `${sessionContext?.tenantId ?? ''}:${user?.sub ?? ''}:${initializationVersion}`;
  const canOpenDashboard = Boolean(
    user?.sub &&
    sessionContext?.tenantId &&
    hasGrantedPermission(permissions, financePermissions.dashboard)
  );
  const needsAcademicYear =
    !academicYearId ||
    !yearStart ||
    !yearEnd ||
    !yearStart.isValid() ||
    !yearEnd.isValid() ||
    yearEnd.isBefore(yearStart, 'day');
  let content: ReactNode;
  if (loading || !permissionsInitialized) {
    content = <Skeleton aria-label="Loading finance permissions" variant="rounded" height={120} />;
  } else if (!canOpenDashboard) {
    content = (
      <Alert severity="warning">The Finance Dashboard is unavailable for your account.</Alert>
    );
  } else if (needsAcademicYear) {
    content = <Alert severity="info">Select an academic year to view finance information.</Alert>;
  } else {
    content = (
      <FinanceRoleWorkspace
        key={`${scopeKey}:${academicYearId}`}
        view={view}
        permissions={permissions}
        academicYearId={academicYearId}
        yearStart={yearStart}
        yearEnd={yearEnd}
        scopeKey={scopeKey}
        yearLabel={currentYear?.name || `${yearStart.year()}–${yearEnd.year()}`}
      />
    );
  }
  return (
    <Box sx={{ pb: 3, minWidth: 0 }}>
      <CustomBreadcrumbs
        heading="Finance Dashboard"
        action={!loading && permissionsInitialized && canOpenDashboard && (
          needsAcademicYear ? (
            <FinanceInsights
              title="Finance Dashboard Insights"
              description="Finance activity and fee balances for the academic year."
              guidance="Select an academic year to view dashboard insights."
            />
          ) : <FinanceInsightsHeaderSlot />
        )}
        links={[{ name: 'Finance', href: financePaths.dashboard }, { name: 'Dashboard' }]}
        sx={{ mb: 0.5 }}
      />
      {content}
    </Box>
  );
}
