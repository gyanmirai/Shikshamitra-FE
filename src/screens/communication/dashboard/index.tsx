'use client';

import type { RootState } from 'src/redux/store';
import type { CommunicationDeliveryPerformance } from 'src/redux/communication/communicationTypes';

import Link from 'next/link';
import { useSelector } from 'react-redux';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { skipToken } from '@reduxjs/toolkit/query';
import { hasGrantedPermission } from 'src/utils/permissions';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { communicationPaths } from 'src/constants/comminication-menu';
import { Box, Card, Grid, Alert, Stack, Button, Skeleton, Typography } from '@mui/material';
import { useGetCommunicationDeliveryPerformanceQuery } from 'src/redux/communication/communicationApi';

import { formatDeliveryPeriod } from './delivery-performance-utils';
import { DeliveryPerformanceContent } from './components/DeliveryPerformanceContent';

function DashboardLoading() {
  return (
    <Stack spacing={1} role="status" aria-label="Loading delivery performance" aria-busy="true">
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        justifyContent="space-between"
        spacing={0.5}
        sx={{ px: 1 }}
      >
        <Skeleton width="min(100%, 380px)" />
        <Skeleton width={140} />
      </Stack>
      <Grid container spacing={1}>
        {Array.from({ length: 4 }, (_, index) => (
          <Grid key={index} size={{ xs: 6, sm: 3 }}>
            <Card
              variant="outlined"
              sx={{ boxShadow: 'none', p: 1.5, minHeight: { xs: 124, lg: 104 } }}
            >
              <Skeleton width="75%" />
              <Skeleton width="50%" height={40} />
              <Skeleton width="65%" />
            </Card>
          </Grid>
        ))}
      </Grid>
      <Card variant="outlined" sx={{ p: 2, minHeight: { xs: 300, sm: 220 } }}>
        <Skeleton width={140} />
        <Skeleton width={105} />
        <Grid container spacing={2} alignItems="center">
          <Grid size={{ xs: 12, sm: 4, md: 3 }}>
            <Skeleton width="65%" />
            <Skeleton width={95} height={38} />
            <Skeleton width="90%" />
          </Grid>
          <Grid size={{ xs: 12, sm: 8, md: 9 }}>
            <Skeleton variant="rounded" height={20} />
            <Stack direction="row" spacing={2} sx={{ mt: 1 }}>
              {[0, 1, 2].map((index) => (
                <Skeleton key={index} width="30%" />
              ))}
            </Stack>
          </Grid>
        </Grid>
        <Skeleton width="90%" sx={{ mt: 1 }} />
      </Card>
      <Grid container spacing={1}>
        <Grid size={{ xs: 12, lg: 7 }}>
          <Card variant="outlined" sx={{ p: 2, minHeight: 400 }}>
            <Skeleton width={140} />
            <Skeleton width={180} />
            <Skeleton variant="rounded" height={230} sx={{ my: 1 }} />
            <Skeleton width="50%" />
            <Skeleton width="40%" height={38} />
          </Card>
        </Grid>
        <Grid size={{ xs: 12, lg: 5 }}>
          <Card variant="outlined" sx={{ p: 2, height: 1 }}>
            <Skeleton width={140} />
            <Skeleton width={170} />
            <Stack spacing={1.5} sx={{ mt: 1 }}>
              {Array.from({ length: 5 }, (_, index) => (
                <Stack key={index} direction="row" spacing={1} alignItems="center">
                  <Skeleton width="25%" />
                  <Skeleton variant="rounded" height={8} sx={{ flex: 1 }} />
                  <Skeleton width={32} height={38} />
                </Stack>
              ))}
              <Skeleton width="100%" />
            </Stack>
          </Card>
        </Grid>
      </Grid>
      <Card variant="outlined" sx={{ p: 2 }}>
        <Skeleton width={160} />
        <Skeleton width={140} />
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} height={32} />
        ))}
      </Card>
    </Stack>
  );
}

function SnapshotContext({
  data,
  yearName,
  refreshing,
}: {
  data: CommunicationDeliveryPerformance;
  yearName?: string;
  refreshing: boolean;
}) {
  const generatedAt = new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: data.timeZone,
  }).format(new Date(data.generatedAt));

  return (
    <Stack
      direction={{ xs: 'column', md: 'row' }}
      justifyContent="space-between"
      alignItems={{ xs: 'flex-start', md: 'center' }}
      spacing={0.5}
      sx={{ px: 1 }}
    >
      <Stack direction="row" alignItems="baseline" spacing={1} useFlexGap flexWrap="wrap">
        <Typography variant="subtitle2" component="p">
          Delivery Performance
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {yearName ? `Academic year ${yearName} · ` : ''}
          {formatDeliveryPeriod(data)} · {data.timeZone}
        </Typography>
      </Stack>
      <Typography variant="caption" color="text.secondary" role="status">
        {refreshing ? 'Refreshing delivery performance…' : `Updated ${generatedAt}`}
      </Typography>
    </Stack>
  );
}

export default function CommunicationDashboard() {
  const year = useSelector((state: RootState) => state.globalState.currentYear);
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const canViewDashboard = hasGrantedPermission(permissions, 'Communication.Dashboard.View');
  const canViewHistory = hasGrantedPermission(permissions, 'Communication.History.View');
  const canCreate =
    hasGrantedPermission(permissions, 'Communication.Announcements.Add') &&
    hasGrantedPermission(permissions, 'Communication.Announcements.View');
  const canViewReports = hasGrantedPermission(permissions, 'ShikshaMitra.Module.Communication');
  const { currentData, isFetching, isError, error, refetch } =
    useGetCommunicationDeliveryPerformanceQuery(
      year?.id && canViewDashboard ? { academicYearId: year.id } : skipToken,
      {
        refetchOnMountOrArgChange: true,
      }
    );
  const forbidden = error && 'status' in error && error.status === 403;
  const data = forbidden || !canViewDashboard ? undefined : currentData;

  return (
    <Stack spacing={1} sx={{ minWidth: 0, pb: 2 }}>
      <CustomBreadcrumbs
        heading="Communication Dashboard"
        headingComponent="h1"
        description="Review delivery outcomes, channel usage and communication reliability."
        links={[{ name: 'Communication' }, { name: 'Dashboard' }]}
        action={
          <Stack
            direction="row"
            spacing={1}
            useFlexGap
            flexWrap="wrap"
            alignItems="center"
            justifyContent="flex-end"
          >
            <Button
              size="small"
              variant="outlined"
              color="inherit"
              startIcon={<Iconify icon={GlobalIcons.refresh} width={18} />}
              disabled={!year?.id || !canViewDashboard || forbidden || isFetching}
              onClick={() => refetch()}
            >
              Refresh
            </Button>
            {canCreate && year?.id && (
              <Button
                component={Link}
                href={`${communicationPaths.announcements}?create=1`}
                variant="contained"
                color="inherit"
                size="small"
                startIcon={<Iconify icon={GlobalIcons.addIcon} width={18} />}
              >
                Add announcement
              </Button>
            )}
          </Stack>
        }
        slotProps={{ action: { alignSelf: { xs: 'flex-end', md: 'center' } } }}
        sx={{ px: 1 }}
      />
      {!canViewDashboard ? (
        <Alert severity="warning">
          Delivery performance requires Communication Dashboard view permission.
        </Alert>
      ) : !year?.id ? (
        <Alert severity="info">
          Select an academic year in the school header to view delivery performance.
        </Alert>
      ) : (
        <>
          {data && <SnapshotContext data={data} yearName={year.name} refreshing={isFetching} />}
          {isError && (
            <Alert
              severity={forbidden || data ? 'warning' : 'error'}
              action={
                forbidden ? undefined : (
                  <Button color="inherit" size="small" onClick={() => refetch()}>
                    Retry
                  </Button>
                )
              }
            >
              {forbidden
                ? 'Delivery performance requires Dashboard access and permission to view the entire selected academic year.'
                : data
                  ? 'The dashboard could not refresh. Showing the last successful result.'
                  : 'Delivery performance could not be loaded.'}
            </Alert>
          )}
          {data ? (
            <Box aria-busy={isFetching}>
              <DeliveryPerformanceContent
                performance={data}
                canViewHistory={canViewHistory}
                canViewReports={canViewReports}
              />
            </Box>
          ) : (
            !isError && <DashboardLoading />
          )}
        </>
      )}
    </Stack>
  );
}
