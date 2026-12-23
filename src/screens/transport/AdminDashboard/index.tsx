'use client';

import type { RootState } from 'src/redux/store';
import type { TransportDashboardOverview } from 'src/redux/transport/vehicle-management/dashboard-report-api';

import { useSelector } from 'react-redux';
import { fTime } from 'src/utils/format-time';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { RouterLink } from 'src/routes/components';
import { Scrollbar } from 'src/components/scrollbar';
import { TransportStatus } from 'src/enums/trasnport-status';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { Box, Card, Alert, Stack, Button, Typography } from '@mui/material';
import { hasGrantedPermission, hasNavigationPermission } from 'src/utils/permissions';
import { useGetTransportDashboardOverviewQuery } from 'src/redux/transport/vehicle-management/dashboard-report-api';
import {
  transportPaths,
  transportPermissions,
  transportSetupViewPermissions,
  transportAttendancePermissions,
  transportPricingModelPermissions,
} from 'src/constants/transport-menu';

import { TransportDashboardPanels } from './Components/TransportDashboardPanels';

import type { DashboardActionLinks } from './Components/TransportDashboardPanels';

const withQuery = (path: string, params: Record<string, string>) =>
  `${path}?${new URLSearchParams(params).toString()}`;

const attendanceLink = (
  operation: TransportDashboardOverview['operations'][number],
  date: string,
  extra: Record<string, string> = {}
) =>
  withQuery(transportPaths.attendance, {
    direction: operation.direction,
    tripId: operation.scheduledTripId,
    date,
    ...extra,
  });

const licenceLink = (reminder: TransportDashboardOverview['reminders'][number]) =>
  withQuery(transportPaths.driverManagement, { staffId: reminder.entityId });

const TransportAdminDashboard = () => {
  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const permissions = useSelector((state: RootState) => state.auth?.permissions);
  const academicYearId = currentYear?.id;
  const hasScope = Boolean(academicYearId);
  const canViewDashboard = hasNavigationPermission(permissions, transportPermissions.dashboard);
  const canViewSetup = hasGrantedPermission(permissions, transportSetupViewPermissions);
  const query = useGetTransportDashboardOverviewQuery(
    { academicYearId },
    {
      skip: !hasScope || !canViewDashboard,
      pollingInterval: 60000,
      skipPollingIfUnfocused: true,
      refetchOnFocus: true,
      refetchOnMountOrArgChange: true,
    }
  );

  const accessDenied =
    query.error && 'status' in query.error && [401, 403].includes(Number(query.error.status));
  // currentData is scoped to the selected academic year, even during a scope change.
  const overview = canViewDashboard && hasScope && !accessDenied ? query.currentData : undefined;
  const canNavigate = (permission: string) => hasNavigationPermission(permissions, permission);
  const canViewAttendance =
    overview?.attendanceAvailable &&
    hasGrantedPermission(permissions, transportAttendancePermissions.view);
  const canViewRoutes = canNavigate(transportPermissions.routeManagement);
  const canViewStaff = canNavigate(transportPermissions.driverManagement);
  const canViewVehicles = canNavigate(transportPermissions.vehicleManagement);
  const canViewRequests = canNavigate(transportPermissions.applicationManagement);
  const canViewStops = canNavigate(transportPermissions.stopManagement);
  const canViewPricing = hasGrantedPermission(permissions, transportPricingModelPermissions.view);
  const flaggedOperation = overview?.operations.find(
    (operation) => (operation.flaggedRiderCount ?? 0) > 0
  );
  const unmarkedOperation = overview?.operations.find(
    (operation) => (operation.unmarkedStudentCount ?? 0) > 0
  );
  const expiringVehicle = overview?.reminders.find((item) => item.type === 'DocumentExpiry');
  const expiringLicence = overview?.reminders.find((item) => item.type === 'LicenceExpiry');
  const assignmentGap = overview?.operations.find(
    (operation) => operation.hasAssignmentGap && operation.routeId
  );
  const links: DashboardActionLinks = {
    operations: (direction) =>
      canViewAttendance
        ? direction === 'Both'
          ? transportPaths.attendance
          : withQuery(transportPaths.attendance, { direction })
        : undefined,
    operation: (operation) =>
      canViewAttendance && overview ? attendanceLink(operation, overview.serviceDate) : undefined,
    attention: {
      flaggedRiders:
        canViewAttendance && overview && flaggedOperation
          ? attendanceLink(flaggedOperation, overview.serviceDate, { attention: 'flagged' })
          : undefined,
      unmarkedStudents:
        canViewAttendance && overview && unmarkedOperation
          ? attendanceLink(unmarkedOperation, overview.serviceDate, { attention: 'unmarked' })
          : undefined,
      assignmentGaps: canViewRoutes
        ? assignmentGap?.routeId
          ? withQuery(transportPaths.routeManagement, {
              routeId: assignmentGap.routeId,
              view: 'summary',
            })
          : transportPaths.routeManagement
        : undefined,
      pendingRequests: canViewRequests
        ? withQuery(transportPaths.applicationManagement, { status: 'Pending' })
        : undefined,
      expiringDocuments:
        canViewVehicles && expiringVehicle
          ? withQuery(transportPaths.vehicleManagement, {
              vehicleId: expiringVehicle.entityId,
              section: 'compliance',
            })
          : canViewStaff && expiringLicence
            ? licenceLink(expiringLicence)
            : canViewVehicles
              ? transportPaths.vehicleManagement
              : undefined,
      farePending: canViewPricing ? transportPaths.settings.feeConfiguration : undefined,
    },
    reminder: (item) => {
      if (item.type === 'LicenceExpiry') {
        return canViewStaff ? licenceLink(item) : undefined;
      }
      return canViewVehicles
        ? withQuery(transportPaths.vehicleManagement, {
            vehicleId: item.entityId,
            section: item.type === 'ServiceDue' ? 'maintenance' : 'compliance',
          })
        : undefined;
    },
    stops: canViewStops ? transportPaths.stopManagement : undefined,
    members: canViewRequests
      ? withQuery(transportPaths.applicationManagement, {
          status: TransportStatus[TransportStatus.Approve],
        })
      : undefined,
    staff: canViewStaff ? transportPaths.driverManagement : undefined,
    vehicles: canViewVehicles ? transportPaths.vehicleManagement : undefined,
    routes: canViewRoutes ? transportPaths.routeManagement : undefined,
  };

  const setupGuideAction = canViewSetup && (
    <Button
      component={RouterLink}
      href={transportPaths.setup}
      size="small"
      variant="outlined"
      color="inherit"
      startIcon={<Iconify icon="mdi:clipboard-list-outline" />}
      sx={{ flexShrink: 0 }}
    >
      Setup guide
    </Button>
  );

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
      <Stack component="header" sx={{ flexShrink: 0 }}>
        <CustomBreadcrumbs
          heading="Transport Dashboard"
          description={
            canViewDashboard
              ? "Review today's transport operations, important actions, capacity and attendance trends."
              : 'Review and configure available transport settings.'
          }
          links={[{ name: 'Transport', href: transportPaths.dashboard }, { name: 'Dashboard' }]}
          sx={{ backdropFilter: 'none' }}
          action={
            canViewDashboard && (
              <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap">
                {overview?.asOf && (
                  <Typography variant="caption" color="text.secondary" role="status">
                    {query.isFetching
                      ? 'Refreshing dashboard…'
                      : `Last updated ${fTime(overview.asOf)}`}
                  </Typography>
                )}
                {setupGuideAction}
                <Button
                  size="small"
                  variant="outlined"
                  color="inherit"
                  startIcon={<Iconify icon={GlobalIcons.refresh} />}
                  disabled={!hasScope || query.isFetching || Boolean(accessDenied)}
                  onClick={() => query.refetch()}
                  sx={{ flexShrink: 0 }}
                >
                  Refresh
                </Button>
              </Stack>
            )
          }
        />
      </Stack>
      <Scrollbar ariaLabel="Transport dashboard content" sx={{ flex: '1 1 0', minHeight: 0 }}>
        <Stack spacing={1.5} sx={{ pb: 2 }}>
          {!canViewDashboard ? (
            <Card sx={{ p: 2 }}>
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                gap={1.5}
                alignItems={{ sm: 'center' }}
                justifyContent="space-between"
              >
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="subtitle1">Transport Setup</Typography>
                  <Typography variant="body2" color="text.secondary">
                    Review and configure the transport settings available to you.
                  </Typography>
                </Box>
                {setupGuideAction}
              </Stack>
            </Card>
          ) : !hasScope ? (
            <Card role="status" sx={{ p: 3 }}>
              <Typography variant="body2" color="text.secondary">
                Select an academic year to view transport dashboard data.
              </Typography>
            </Card>
          ) : accessDenied ? (
            <Alert severity="warning">
              You do not have access to the selected transport dashboard.
            </Alert>
          ) : (
            <>
              {overview?.holidayName && (
                <Alert severity="info">
                  {overview.holidayName} — scheduled operating days apply.
                </Alert>
              )}
              <TransportDashboardPanels
                key={`${academicYearId}`}
                overview={overview}
                isLoading={!overview && query.isFetching}
                isFetching={query.isFetching}
                error={query.isError}
                onRetry={() => query.refetch()}
                links={links}
              />
            </>
          )}
        </Stack>
      </Scrollbar>
    </Box>
  );
};

export default TransportAdminDashboard;
