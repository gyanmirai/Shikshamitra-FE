'use client';

import type { RootState } from 'src/redux/store';
import type { LibraryDashboardOverview } from 'src/redux/library/library-adapters';

import { useSelector } from 'react-redux';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { formatDateOnly } from 'src/utils/date-only';
import { libraryPaths } from 'src/constants/library-menus';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { useGetLibraryDashboardOverviewQuery } from 'src/redux/library/dashboard-api';
import { Box, Alert, Stack, Button, Skeleton, Typography, LinearProgress } from '@mui/material';

import { Inventory } from './inventory';
import { Circulation } from './circulation';
import { hasSchoolDay } from './dashboard-date-values';
import { DashboardAlerts } from './alerts/DashboardAlerts';
import { DashboardFinancePanel } from './finance/DashboardFinancePanel';
import { DashboardActions, DashboardMetrics } from './dashboard-summary';

export default function LibraryDashboard() {
  const principal = useSelector((s: RootState) => s.auth.employee?.role?.name === 'Principal');
  const academicYearId = useSelector((s: RootState) => s.globalState.currentYear?.id);
  const { currentData, isFetching, isError, error, refetch } = useGetLibraryDashboardOverviewQuery(
    { academicYearId },
    { skip: !academicYearId, refetchOnMountOrArgChange: true }
  );
  const failed = isError || (currentData != null && currentData.academicYearId !== academicYearId);
  // RTK Query retains both the last result and error while retrying a rejected refresh.
  const overview = academicYearId && !failed && !error ? currentData : undefined;

  return (
    <Box data-testid="library-dashboard-page">
      <CustomBreadcrumbs
        heading="Library Dashboard"
        headingComponent="h1"
        description="Review library stock, borrowing, reservations and charges for the selected academic year."
        links={[{ name: 'Library', href: libraryPaths.dashboard }, { name: 'Dashboard' }]}
        action={
          <Button
            size="small"
            color="inherit"
            variant="outlined"
            disabled={!academicYearId || isFetching}
            onClick={() => refetch()}
            startIcon={<Iconify icon={GlobalIcons.refresh} />}
          >
            Refresh
          </Button>
        }
      />
      <Stack spacing={1.5} aria-busy={isFetching}>
        {!academicYearId ? (
          <Alert severity="info">Select an academic year to load the Library dashboard.</Alert>
        ) : (
          <>
            {failed && (
              <Alert
                severity="error"
                action={
                  <Button size="small" disabled={isFetching} onClick={() => refetch()}>
                    Retry
                  </Button>
                }
              >
                Could not load the Library dashboard overview.
              </Alert>
            )}
            {isFetching && (
              <LinearProgress
                aria-label={overview ? 'Refreshing library dashboard' : 'Loading library dashboard'}
              />
            )}
            {overview ? (
              <DashboardContent key={academicYearId} overview={overview} principal={principal} />
            ) : (
              !failed && (
                <Box
                  aria-hidden="true"
                  sx={{
                    display: 'grid',
                    gap: 1.5,
                    gridTemplateColumns: {
                      xs: 'repeat(2, 1fr)',
                      sm: 'repeat(3, 1fr)',
                      lg: 'repeat(6, 1fr)',
                    },
                  }}
                >
                  {Array.from({ length: 6 }, (_, i) => (
                    <Skeleton key={i} variant="rounded" height={88} />
                  ))}
                  <Skeleton variant="rounded" height={340} sx={{ gridColumn: '1 / -1' }} />
                </Box>
              )
            )}
          </>
        )}
      </Stack>
    </Box>
  );
}

export function DashboardContent({
  overview,
  principal,
}: {
  overview: LibraryDashboardOverview;
  principal: boolean;
}) {
  const permissions = useSelector((s: RootState) => s.auth.permissions);
  return (
    <>
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        spacing={1}
        useFlexGap
        flexWrap="wrap"
      >
        <Typography variant="body2" color="text.secondary">
          {hasSchoolDay(overview)
            ? `School date · ${formatDateOnly(overview.schoolAsOfDate, 'DD MMM YYYY')}`
            : 'School date unavailable'}
        </Typography>
        {!principal && <DashboardActions />}
      </Stack>
      <DashboardMetrics overview={overview} principal={principal} permissions={permissions} />
      <Box
        sx={{
          display: 'grid',
          gap: 1.5,
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1.65fr) minmax(0, 1fr)' },
        }}
      >
        <Circulation overview={overview} />
        <DashboardAlerts overview={overview} financialOnly={principal} />
      </Box>
      <Inventory overview={overview} principal={principal} />
      <DashboardFinancePanel overview={overview} />
    </>
  );
}
