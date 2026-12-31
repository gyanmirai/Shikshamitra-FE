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
  const academicYearReady = useSelector((state: RootState) => state.globalState.academicYearReady);
  const granted = (name: string) => hasGrantedPermission(permissions, name);
  const canView = granted(dashboardPermissions.view);
  const canCheckSetup = hasGrantedPermission(permissions, hrSetupOperatorPermissions);
  const setupAcademicYearId = canCheckSetup ? academicYearId : undefined;
  // The header resolves the year alongside sign-in. Avoid starting a second overview
  // as soon as it selects the default year. Schools without a year still get the overview.
  const waitingForYear = canCheckSetup && !setupAcademicYearId && !academicYearReady;
  const [announcement, setAnnouncement] = useState('');
  const [legacyNotice, setLegacyNotice] = useState(false);
  const noticedLegacy = useRef(false);
  const args = useMemo(
    () => ({ accessKey: cacheIdentity, setupAcademicYearId }),
    [cacheIdentity, setupAcademicYearId]
  );
  const overview = useGetHROperationalOverviewQuery(args, {
    skip: !canView || waitingForYear,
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
  const pending = waitingForYear || overview.isFetching;
  const loading = !data && pending;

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
          sx={{
            flexDirection: { xs: 'row' },
            alignItems: { xs: 'center' },
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            minHeight: { xs: 40, md: 56 },
          }}
          slotProps={{ action: { alignSelf: { xs: 'center' }, '&&': { mt: 0 } } }}
          action={
            canView && (
              <Button
                size="small"
                variant="outlined"
                onClick={refresh}
                disabled={pending}
                startIcon={<Iconify icon="mdi:refresh" />}
                aria-label="Refresh HR dashboard"
                sx={{ minWidth: 110 }}
              >
                {pending ? (loading ? 'Loading…' : 'Refreshing…') : 'Refresh'}
              </Button>
            )
          }
        />
        {canView && !accessDenied && (
          <Box>
            <Stack
              direction="row"
              useFlexGap
              flexWrap="wrap"
              columnGap={1.25}
              rowGap={0.25}
              sx={{ px: 1, pb: 0.5 }}
            >
              <Typography variant="caption" sx={{ fontWeight: 'fontWeightBold' }}>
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
              {pending && (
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
          checkingSavedStatus={!overview.currentData && pending}
          onChecked={waitingForYear ? undefined : overview.refetch}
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
              {showAttention && <AttentionCard data={data} links={links} />}
              <Box
                sx={{
                  gap: 2,
                  display: 'grid',
                  gridTemplateColumns: {
                    xs: 'minmax(0, 1fr)',
                    lg: 'repeat(2, minmax(0, 1fr))',
                  },
                  '& > :last-of-type:nth-of-type(odd)': { gridColumn: '1 / -1' },
                }}
              >
                {visible.attendance && <AttendanceTodayCard data={data} links={links} />}
                {visible.payroll && <PayrollCard data={data} links={links} />}
                {visible.leave && <AwayCard data={data} links={links} />}
                {showPeople && <PeopleCard data={data} links={links} visible={visible} />}
              </Box>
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
