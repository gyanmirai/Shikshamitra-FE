'use client';

import { FinanceInsights, FinanceInsightsHeaderSlot } from 'src/screens/finance/components/FinanceInsights';
import type { Dayjs } from 'dayjs';
import type { ReactNode } from 'react';
import type { RootState } from 'src/redux/store';
import type { GrantedPermission } from 'src/utils/permissions';
import type { DateRange } from 'src/components/custom-date-range-picker';

import dayjs from 'dayjs';
import { useState } from 'react';
import { useSelector } from 'react-redux';
import { skipToken } from '@reduxjs/toolkit/query';
import { GlobalIcons } from 'src/utils/icons';
import { hasGrantedPermission } from 'src/utils/permissions';
import { Iconify } from 'src/components/iconify';
import { Box, Alert, Stack, Button, Skeleton } from '@mui/material';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { financePaths, financePermissions } from 'src/constants/finance-menu';
import { CustomDateRangePicker } from 'src/components/custom-date-range-picker';
import { useAssignmentStudentsQuery } from 'src/redux/finance/studentFeeAssignment';
import FinanceListFilterRow from 'src/screens/finance/components/FinanceListFilterRow';
import {
  serializeFinanceTableFilters,
  unassignedFeeStructureFilter,
} from 'src/screens/finance/components/financeTableQuery';
import {
  useGetFinanceDashboardActivityQuery,
  useGetFinanceDashboardOverviewQuery,
} from 'src/redux/finance/financeDashboardApi';

import ExposureAtlas from './ExposureAtlas';
import FinanceFeePosition from './FinanceFeePosition';
import { FinanceAttentionQueue } from './FinanceActionRail';
import { collectionsViewPermission } from '../finance-dashboard-links';
import { FinanceActivityMetrics, FinanceCollectionCharts } from './MoneyTransitMap';

const minDate = (a: Dayjs, b: Dayjs) => (a.isBefore(b, 'day') ? a : b);
const maxDate = (a: Dayjs, b: Dayjs) => (a.isAfter(b, 'day') ? a : b);
const initialEnd = (start: Dayjs, end: Dayjs) => maxDate(start, minDate(schoolToday(), end));
const schoolDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const schoolToday = () => dayjs(schoolDate.format(new Date())).startOf('day');
const unassignedFilter = serializeFinanceTableFilters([unassignedFeeStructureFilter]);
const activityPresets = [
  { value: 'week', label: 'Last 7 days' },
  { value: 'month', label: 'This month' },
  { value: 'year', label: 'Full year to date' },
] as const;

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
  const [range, setRange] = useState<DateRange>(() => {
    const end = initialEnd(yearStart, yearEnd);
    return [maxDate(yearStart, end.subtract(6, 'day')), end];
  });

  const [from, to] = range;
  const period =
    from?.isValid() &&
    to?.isValid() &&
    !to.isBefore(from, 'day') &&
    !from.isBefore(yearStart, 'day') &&
    !to.isAfter(yearEnd, 'day')
      ? { academicYearId, scopeKey, from: from.format('YYYY-MM-DD'), to: to.format('YYYY-MM-DD') }
      : skipToken;
  const today = schoolToday();
  const nextDueStart = maxDate(yearStart, today.add(1, 'day'));
  const nextDueEnd = minDate(yearEnd, today.add(30, 'day'));
  const hasUpcomingWindow = !nextDueStart.isAfter(nextDueEnd, 'day');
  const overview = useGetFinanceDashboardOverviewQuery(
    { academicYearId, scopeKey },
    {
      refetchOnMountOrArgChange: true,
    }
  );
  const upcoming = useGetFinanceDashboardOverviewQuery(
    hasUpcomingWindow && hasGrantedPermission(permissions, collectionsViewPermission)
      ? {
          academicYearId,
          scopeKey,
          from: nextDueStart.format('YYYY-MM-DD'),
          to: nextDueEnd.format('YYYY-MM-DD'),
        }
      : skipToken,
    { refetchOnMountOrArgChange: true }
  );
  const activity = useGetFinanceDashboardActivityQuery(period, { refetchOnMountOrArgChange: true });
  const { unassignedCount } = useAssignmentStudentsQuery(
    hasGrantedPermission(permissions, `${financePermissions.fees.structureAssign}.View`)
      ? { academicYearId, scopeKey, filters: unassignedFilter, skipCount: 0, maxResultCount: 1 }
      : skipToken,
    {
      refetchOnMountOrArgChange: true,
      selectFromResult: ({ currentData, isError }) => ({
        unassignedCount: isError ? null : (currentData?.totalCount ?? null),
      }),
    }
  );

  const setPreset = (preset: 'week' | 'month' | 'year') => {
    const end = initialEnd(yearStart, yearEnd);
    const start =
      preset === 'year'
        ? yearStart
        : preset === 'month'
          ? end.startOf('month')
          : end.subtract(6, 'day');
    setRange([maxDate(yearStart, start), end]);
  };

  const currentOverview = overview.isError ? undefined : overview.currentData;
  const currentActivity =
    period === skipToken || activity.isError ? undefined : activity.currentData;
  const upcomingAmount = !hasUpcomingWindow
    ? 0
    : upcoming.isError
      ? null
      : (upcoming.currentData?.balances?.outstanding ?? null);
  let periodContent: ReactNode;
  if (period === skipToken) {
    periodContent = <Alert severity="info">Select activity dates within this academic year.</Alert>;
  } else if (activity.isError) {
    periodContent = <LoadError error={activity.error} retry={activity.refetch} />;
  } else if (!currentActivity) {
    periodContent = <Skeleton aria-label="Loading period activity" variant="rounded" height={86} />;
  } else {
    periodContent = <FinanceActivityMetrics activity={currentActivity} permissions={permissions} />;
  }

  return (
    <Stack spacing={2} sx={{ minWidth: 0 }}>
      <FinanceInsights
        inHeader
        title="Finance Dashboard Insights"
        description="Fee balances and assignment coverage for the academic year, with account totals for the selected activity dates."
        loading={overview.isFetching && !currentOverview}
        error={overview.isError}
        onRetry={overview.refetch}
        counts={[
          ['Students with overdue fees', currentOverview?.balances?.studentsWithOverdueFees],
          ['Students without a fee structure', unassignedCount],
        ]}
        amounts={[
          ...(currentOverview?.balances ? [
            ['Outstanding fees', currentOverview.balances.outstanding],
            ['Overdue fees', currentOverview.balances.overdue],
          ] as const : []),
          ...(currentActivity && hasGrantedPermission(permissions, `${financePermissions.accounts.income}.View`)
            ? [['Confirmed income for selected dates', currentActivity.confirmedIncome]] as const
            : []),
          ...(currentActivity && hasGrantedPermission(permissions, `${financePermissions.accounts.expense}.View`)
            ? [['Confirmed expenses for selected dates', currentActivity.confirmedExpenses]] as const
            : []),
        ]}
      />
      <FinanceListFilterRow aria-label="Activity date controls" sx={{ mb: 0, p: 1.5 }}>
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          spacing={1}
          useFlexGap
          flexWrap="wrap"
          sx={{ width: 1, minWidth: 0 }}
        >
          <Box sx={{ flex: '1 1 288px', maxWidth: { md: 320 }, minWidth: 0 }}>
            <CustomDateRangePicker
              value={range}
              onChange={setRange}
              label="Activity date range"
              title="Select activity date range"
              dateFormat="DD MMM YYYY"
              minDate={yearStart}
              maxDate={yearEnd}
              calendarIconPosition="start"
              showShortcuts={false}
              allowManualInput
            />
          </Box>
          <Stack
            direction="row"
            spacing={1}
            useFlexGap
            flexWrap="wrap"
            sx={{ minWidth: 0, maxWidth: '100%' }}
          >
            {activityPresets.map(({ value, label }) => (
              <Button
                key={value}
                type="button"
                size="small"
                color="inherit"
                variant="outlined"
                startIcon={<Iconify icon={GlobalIcons.calendar} width={18} aria-hidden />}
                onClick={() => setPreset(value)}
              >
                {label}
              </Button>
            ))}
          </Stack>
        </Stack>
      </FinanceListFilterRow>
      {periodContent}
      {overview.isError && <LoadError error={overview.error} retry={overview.refetch} />}
      {!overview.isError && !currentOverview && (
        <Skeleton
          aria-label="Loading current fee balances and work queues"
          variant="rounded"
          height={145}
        />
      )}
      {currentOverview?.balances && (
        <FinanceFeePosition
          balances={currentOverview.balances}
          upcoming={upcomingAmount}
          upcomingLoading={upcoming.isFetching}
          permissions={permissions}
        />
      )}
      {currentOverview && (
        <FinanceAttentionQueue
          permissions={permissions}
          unassignedCount={unassignedCount}
          work={[
            ...(currentOverview.reviewWork ?? []),
            ...currentOverview.work.filter(
              (entry) => entry.kind === 'refundPayment' || entry.kind === 'refundFailed'
            ),
          ]}
        />
      )}
      {currentOverview?.balances && (
        <ExposureAtlas
          classes={currentOverview.balances.classes}
          yearLabel={yearLabel}
          asOf={today.format('DD MMM YYYY')}
          permissions={permissions}
        />
      )}
      {period !== skipToken && currentActivity && (
        <FinanceCollectionCharts activity={currentActivity} from={period.from} to={period.to} />
      )}
    </Stack>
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
    content = (
      <Alert severity="info">Select an academic year to view finance information.</Alert>
    );
  } else {
    content = (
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
        description="Review outstanding fees, finance work and period activity within your academic scope."
        links={[{ name: 'Finance', href: financePaths.dashboard }, { name: 'Dashboard' }]}
        sx={{ mb: 2 }}
      />
      {content}
    </Box>
  );
}
