'use client';

import type { RootState } from 'src/redux/store';

import { useSelector } from 'react-redux';
import { hrPaths } from 'src/constants/hr-menus';
import { Iconify } from 'src/components/iconify';
import { useRef, useMemo, useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { hasGrantedPermission } from 'src/utils/permissions';
import { HrNotice } from 'src/screens/hr/components/hr-notice';
import { hrSetupOperatorPermissions } from 'src/constants/hr-setup';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { HrSetupCoordinator } from 'src/screens/hr/setup/hr-setup-coordinator';
import { Box, Stack, Alert, Button, Typography, LinearProgress } from '@mui/material';
import { useGetHROperationalOverviewQuery } from 'src/redux/hr/hrOperationalDashboardApi';

import { getDashboardLinks } from './dashboard-links';
import { AttentionCard } from './components/AttentionCard';
import { AttendanceTodayCard } from './components/AttendanceTodayCard';
import { AwayCard, PeopleCard, PayrollCard } from './components/OverviewCards';
import {
  indiaToday,
  formatUpdatedAt,
  formatSchoolDate,
  dashboardPermissions,
  obsoleteDashboardKeys,
  isDashboardAccessError,
} from './operational-dashboard-state';

export default function OperationalDashboard({ cacheIdentity }: { cacheIdentity: string }) {
  const params = useSearchParams();
  const router = useRouter();
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const academicYearId = useSelector((state: RootState) => state.globalState.currentYear?.id);
  const granted = (name: string) => hasGrantedPermission(permissions, name);
  const canView = granted(dashboardPermissions.view);
  const setupAcademicYearId = hasGrantedPermission(permissions, hrSetupOperatorPermissions)
    ? academicYearId
    : undefined;
  const [announcement, setAnnouncement] = useState('');
  const [legacyNotice, setLegacyNotice] = useState(false);
  const noticedLegacy = useRef(false);
  const args = useMemo(
    () => ({ accessKey: cacheIdentity, setupAcademicYearId }),
    [cacheIdentity, setupAcademicYearId]
  );
  const overview = useGetHROperationalOverviewQuery(args, {
    skip: !canView,
    pollingInterval: 60000,
    skipPollingIfUnfocused: true,
    refetchOnFocus: true,
    refetchOnMountOrArgChange: true,
  });
  const accessDenied = isDashboardAccessError(overview.error);
  const data = canView && !accessDenied ? (overview.currentData ?? overview.data) : undefined;
  const links = useMemo(() => getDashboardLinks(permissions), [permissions]);
  const visible = {
    attendance: granted(dashboardPermissions.attendance) && data?.attendanceState !== 'Forbidden',
    payroll: granted(dashboardPermissions.payroll) && data?.payrollState !== 'Forbidden',
    leave: granted(dashboardPermissions.leave) && data?.leaveState !== 'Forbidden',
    workforce: granted(dashboardPermissions.employees) && data?.workforceState !== 'Forbidden',
    onboarding: granted(dashboardPermissions.onboarding) && data?.onboardingState !== 'Forbidden',
    appraisal: granted(dashboardPermissions.appraisals) && data?.appraisalState !== 'Forbidden',
  };
  const showPeople = visible.workforce || visible.onboarding || visible.appraisal;
  const showStatus = visible.attendance || visible.payroll;
  const anyVisible = Object.values(visible).some(Boolean);
  // Workforce alone has no work queue, so the attention list needs at least one checked area.
  const showAttention =
    visible.attendance ||
    visible.leave ||
    visible.payroll ||
    visible.onboarding ||
    visible.appraisal;

  useEffect(() => {
    const next = new URLSearchParams(params.toString());
    if (!obsoleteDashboardKeys.some((key) => next.has(key))) return;
    obsoleteDashboardKeys.forEach((key) => next.delete(key));
    if (!noticedLegacy.current) {
      setLegacyNotice(true);
      noticedLegacy.current = true;
    }
    router.replace(`${hrPaths.dashboard}${next.size ? `?${next}` : ''}`, { scroll: false });
  }, [params, router]);

  const refresh = async () => {
    setAnnouncement('');
    const result = await overview.refetch();
    setAnnouncement(
      result.error ? 'Refresh failed. Check the displayed data state.' : 'Dashboard refreshed.'
    );
  };
  const loading = !data && overview.isFetching;

  return (
    <Box
      data-testid="hr-dashboard-shell"
      sx={{ gap: 1, pb: 2, minWidth: 0, display: 'flex', flexDirection: 'column' }}
    >
      <Box data-testid="hr-dashboard-header">
        <CustomBreadcrumbs
          layout="inline"
          heading="HR Dashboard"
          headingComponent="h1"
          description="See what needs attention today and where each HR area stands."
          hideRedundantLink
          links={[{ name: 'HR Dashboard' }]}
          action={
            canView && (
              <Button
                size="small"
                variant="outlined"
                onClick={refresh}
                disabled={overview.isFetching}
                startIcon={<Iconify icon="mdi:refresh" />}
                aria-label="Refresh HR dashboard"
                sx={{ minWidth: 110 }}
              >
                {overview.isFetching ? (loading ? 'Loading…' : 'Refreshing…') : 'Refresh'}
              </Button>
            )
          }
        />
        {canView && !accessDenied && (
          <Box>
            <Stack direction="row" useFlexGap flexWrap="wrap" gap={0.75} sx={{ px: 1, pb: 0.5 }}>
              <Typography variant="caption">
                {formatSchoolDate(data?.asOfDate || indiaToday())} · IST
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {data?.scopeLabel || 'Your permitted staff scope'}
              </Typography>
              <Typography
                variant="caption"
                color={overview.isError ? 'text.primary' : 'text.secondary'}
                sx={{ ml: { sm: 'auto' } }}
              >
                {data
                  ? `${overview.isError ? 'Stale · ' : ''}Updated ${formatUpdatedAt(data.generatedAt)} IST`
                  : loading
                    ? 'Loading dashboard…'
                    : 'Update time unavailable'}
              </Typography>
            </Stack>
            <Box sx={{ height: 2 }}>
              {overview.isFetching && (
                <LinearProgress
                  aria-label={loading ? 'Loading dashboard data' : 'Refreshing dashboard data'}
                  sx={{
                    height: 2,
                    '@media (prefers-reduced-motion: reduce)': {
                      '& .MuiLinearProgress-bar': { animation: 'none' },
                    },
                  }}
                />
              )}
            </Box>
          </Box>
        )}
      </Box>
      {canView && !accessDenied && (
        <HrSetupCoordinator
          savedReady={overview.currentData?.hrSetupReady}
          checkingSavedStatus={!overview.currentData && overview.isFetching}
          onChecked={overview.refetch}
        />
      )}
      {!canView || accessDenied ? (
        <Alert severity="warning">You do not have permission to view the HR dashboard.</Alert>
      ) : (
        <>
          {legacyNotice && (
            <HrNotice severity="info" onClose={() => setLegacyNotice(false)}>
              This dashboard always shows today. Use Staff Directory or Attendance to filter staff
              or open an earlier date.
            </HrNotice>
          )}
          {overview.isError && (
            <Alert severity="warning">
              {data
                ? 'The dashboard could not be updated. Any previously loaded summaries may be stale.'
                : 'Dashboard data could not be loaded. Refresh to retry.'}
            </Alert>
          )}
          {data && !anyVisible && (
            <HrNotice role="alert" severity="info">
              No HR summaries are available with your current permissions.
            </HrNotice>
          )}
          {(loading || data) && anyVisible && (
            <Stack spacing={2} aria-busy={loading}>
              {showAttention && (
                <Box
                  sx={{
                    gap: 2,
                    display: 'grid',
                    gridTemplateColumns: {
                      xs: 'minmax(0, 1fr)',
                      lg: showStatus ? 'minmax(0, 7fr) minmax(0, 5fr)' : 'minmax(0, 1fr)',
                    },
                  }}
                >
                  {/* Phones read the queue first. Desktop keeps today's figures on the left. */}
                  <Box sx={{ minWidth: 0, order: { lg: 1 } }}>
                    <AttentionCard data={data} links={links} />
                  </Box>
                  {showStatus && (
                    <Stack
                      spacing={2}
                      sx={{
                        minWidth: 0,
                        '& > section': { height: 'auto', flexShrink: 0 },
                        '& > section:last-of-type': { flexGrow: 1 },
                      }}
                    >
                      {visible.attendance && <AttendanceTodayCard data={data} links={links} />}
                      {visible.payroll && <PayrollCard data={data} links={links} />}
                    </Stack>
                  )}
                </Box>
              )}
              {(visible.leave || showPeople) && (
                <Box
                  sx={{
                    gap: 2,
                    display: 'grid',
                    gridTemplateColumns: {
                      xs: 'minmax(0, 1fr)',
                      md: 'repeat(auto-fit, minmax(300px, 1fr))',
                    },
                  }}
                >
                  {visible.leave && <AwayCard data={data} links={links} />}
                  {showPeople && <PeopleCard data={data} links={links} visible={visible} />}
                </Box>
              )}
            </Stack>
          )}
        </>
      )}
      <Box
        role="status"
        aria-label="HR dashboard updates"
        aria-live="polite"
        aria-atomic="true"
        sx={{
          position: 'absolute',
          width: 1,
          height: 1,
          overflow: 'hidden',
          clipPath: 'inset(50%)',
        }}
      >
        {loading ? 'Loading dashboard…' : announcement}
      </Box>
    </Box>
  );
}
