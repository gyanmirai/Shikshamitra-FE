'use client';

import type { RootState } from 'src/redux/store';
import type { GrantedPermission } from 'src/utils/permissions';

import { useSelector } from 'react-redux';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { View403 } from 'src/sections/error';
import { Label } from 'src/components/label';
import { RouterLink } from 'src/routes/components';
import { SetupFlowShell } from 'src/components/setup-flow';
import { SplashScreen } from 'src/components/loading-screen';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { useGetPricingModelQuery } from 'src/redux/transport/pricing-model-api';
import GlobalAcademicSearch from 'src/layouts/components/global-academic-search';
import { useGetSchoolLocationQuery } from 'src/redux/transport/school-location-api';
import { hasGrantedPermission, hasNavigationPermission } from 'src/utils/permissions';
import { Box, Card, Alert, Stack, Button, Divider, Skeleton, Typography } from '@mui/material';
import { transportPaths, transportPermissions, transportSetupViewPermissions } from 'src/constants/transport-menu';
import { useTransportNotificationRulesQuery, useTransportNotificationCatalogueQuery } from 'src/redux/transport/notifications-api';
import {
  useGetVehicleTypesQuery, useGetServiceTypesQuery, useGetZoneAreaOptionsQuery, useGetRequiredVehicleDocumentsQuery,
} from 'src/redux/transport/vehicle-management/vehicleSettingsApi';

import { transportSetupTasks, transportSetupStages } from './transport-setup-catalog';

type Task = typeof transportSetupTasks[number];
type Status = 'configured' | 'empty' | 'loading' | 'error' | 'select';
type Check = { status: Status; retry?: () => void };

function check(query: { isError: boolean; isFetching: boolean; isUninitialized: boolean; refetch: () => unknown },
  configured: boolean, ready: boolean): Check {
  if (!ready) return { status: 'select' };
  if (query.isError) return { status: 'error', retry: query.refetch };
  if (query.isFetching || query.isUninitialized) return { status: 'loading' };
  return { status: configured ? 'configured' : 'empty' };
}

const hasEntries = (value: unknown) => Array.isArray(value) && value.some((row) => row?.isActive !== false);

function TransportSetupWorkspace({ tenantId, userId, identity, yearId, boardId, mediumId, permissions }: {
  tenantId: string; userId: string; identity: string; yearId: string; boardId: string; mediumId: string; permissions: GrantedPermission[];
}) {
  const router = useRouter();
  const tasks = transportSetupTasks.filter((task) => hasGrantedPermission(permissions, task.permission));
  const stages = transportSetupStages.filter((stage) =>
    stage.key === 'welcome' || stage.key === 'review' || tasks.some((task) => task.stage === stage.key));
  const storageKey = `transport-setup:${identity}:${yearId}:${mediumId}`;
  const [step, setStep] = useState('welcome');
  const [storageError, setStorageError] = useState(false);
  const allowed = (key: Task['key']) => tasks.some((task) => task.key === key);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(storageKey);
      if (saved) setStep(saved);
    } catch {
      setStorageError(true);
    }
  }, [storageKey]);

  const options = { refetchOnMountOrArgChange: true, refetchOnFocus: true };
  const scope = { academicMediumId: mediumId };
  const location = useGetSchoolLocationQuery(tenantId, { ...options, skip: !allowed('location') });
  const vehicles = useGetVehicleTypesQuery(scope, { ...options, skip: !mediumId || !allowed('vehicle') });
  const documents = useGetRequiredVehicleDocumentsQuery(scope, { ...options, skip: !mediumId || !allowed('documents') });
  const servicing = useGetServiceTypesQuery(scope, { ...options, skip: !mediumId || !allowed('servicing') });
  const zones = useGetZoneAreaOptionsQuery(scope, { ...options, skip: !mediumId || !allowed('zones') });
  const pricing = useGetPricingModelQuery({ academicYearId: yearId }, { ...options, skip: !yearId || !allowed('pricing') });
  const notificationIdentity = { tenantCacheKey: tenantId, userCacheKey: userId };
  const catalogue = useTransportNotificationCatalogueQuery(notificationIdentity, { ...options, skip: !allowed('notifications') });
  const hasMediumScope = Boolean(yearId && boardId && mediumId);
  const notificationScopeReady = Boolean(catalogue.currentData &&
    (catalogue.currentData.canAccessWholeSchoolScope || hasMediumScope));
  const notificationScope = hasMediumScope ? { academicYearId: yearId, boardId, mediumId } : {};
  const notificationRules = useTransportNotificationRulesQuery({ ...notificationIdentity, scope: notificationScope },
    { ...options, skip: !allowed('notifications') || !notificationScopeReady });
  const checks: Record<Task['key'], Check> = {
    location: check(location, Boolean(location.currentData?.location), allowed('location')),
    vehicle: check(vehicles, hasEntries(vehicles.currentData), Boolean(mediumId && allowed('vehicle'))),
    documents: check(documents, hasEntries(documents.currentData), Boolean(mediumId && allowed('documents'))),
    servicing: check(servicing, hasEntries(servicing.currentData), Boolean(mediumId && allowed('servicing'))),
    zones: check(zones, hasEntries(zones.currentData), Boolean(mediumId && allowed('zones'))),
    pricing: check(pricing, Boolean(pricing.currentData?.isLocked && pricing.currentData?.current), Boolean(yearId && allowed('pricing'))),
    notifications: catalogue.isError ? { status: 'error', retry: catalogue.refetch }
      : catalogue.isFetching ? { status: 'loading' }
        : check(notificationRules, Boolean(notificationRules.currentData?.items.some((item) => item.effectiveRule?.enabled)),
          allowed('notifications') && notificationScopeReady),
  };

  const active = Math.max(stages.findIndex((stage) => stage.key === step), 0);
  const stage = stages[active];
  const review = stage.key === 'review';
  const overview = stage.key === 'welcome' || review;
  const visibleTasks = overview ? tasks : tasks.filter((task) => task.stage === stage.key);
  const configuredCount = tasks.filter(({ key }) => checks[key].status === 'configured').length;
  const stepStates = Object.fromEntries(stages.filter(({ key }) =>
    tasks.some((task) => task.stage === key) && tasks.filter((task) => task.stage === key).every((task) => checks[task.key].status === 'configured')
  ).map(({ key }) => [key, 'complete' as const]));

  function saveStep(next: string) {
    setStep(next);
    try {
      window.localStorage.setItem(storageKey, next);
    } catch {
      setStorageError(true);
    }
  }

  const exitPath = hasNavigationPermission(permissions, transportPermissions.dashboard)
    ? transportPaths.dashboard : tasks[0].path;

  return (
    <SetupFlowShell steps={stages} activeStep={active} furthestStep={stages.length - 1} stepStates={stepStates}
      disabled={false} onStep={(index) => saveStep(stages[index].key)} schoolCode="Transport module"
      sidebarTitle="Transport setup" headerLabel="Transport setup guide"
      contextLabel="Your place in the guide is saved in this browser."
      footer={
        <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1} flexWrap="wrap">
          <Button size="small" color="inherit" variant="outlined" disabled={active === 0}
            onClick={() => saveStep(stages[active - 1].key)}>Back</Button>
          <Stack direction="row" gap={1} flexWrap="wrap">
            <Button size="small" color="inherit" variant="outlined"
              onClick={() => { saveStep(stage.key); router.push(exitPath); }}>Save & exit</Button>
            <Button size="small" variant="contained" color="inherit" onClick={() => {
              if (review) { saveStep('review'); router.push(exitPath); }
              else saveStep(stages[active + 1].key);
            }}>{review ? 'Finish' : 'Continue'}</Button>
          </Stack>
        </Stack>
      }>
      <Stack spacing={2}>
        <CustomBreadcrumbs heading={stage.title} headingComponent="h1" links={[]}
          description={overview ? 'Review the settings needed to run school transport.'
            : 'Open each setting to configure it. Return to the guide to review the updated status.'}
          action={<Box sx={{ width: { xs: '100%', sm: 200 } }}><GlobalAcademicSearch /></Box>} />
        {storageError && <Alert severity="info">Your place in the guide cannot be saved in this browser.</Alert>}
        {(!yearId || !mediumId) && <Alert severity="info">Select an academic year, board and medium to review all applicable settings.</Alert>}
        {overview && <Card sx={{ p: 2 }}>
          <Typography variant="h6">{configuredCount} of {tasks.length} settings configured</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            {review ? 'Review any remaining settings. You can return to the guide at any time.'
              : 'Open each available setting and review its current configuration.'}
          </Typography>
        </Card>}
        <Card sx={{ p: { xs: 1.5, sm: 2 } }}>
          <Stack divider={<Divider />} spacing={1.5}>
            {visibleTasks.map((task) => {
              const { status, retry } = checks[task.key];
              return (
                <Stack key={task.key} direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'center' }}>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    {(overview || task.title !== stage.title) && <Typography variant="subtitle2" component="p">{task.title}</Typography>}
                    <Typography variant="body2" color="text.secondary">{task.description}</Typography>
                  </Box>
                  {status === 'loading' ? <Skeleton width={90} aria-label="Checking status" />
                    : <Label color={status === 'configured' ? 'success' : status === 'error' ? 'error' : 'default'}>
                      {{ configured: 'Configured', empty: 'Review needed', select: 'Select context', error: 'Unavailable' }[status]}
                    </Label>}
                  {retry && <Button size="small" onClick={retry}>Retry</Button>}
                  <Button component={RouterLink} href={task.path} variant="outlined" color="inherit" size="small"
                    onClick={() => saveStep(stage.key)}>Open setting</Button>
                </Stack>
              );
            })}
          </Stack>
        </Card>
        {review && <Alert severity="info">After configuring settings, register vehicles and staff, create stops and routes, and review transport requests.</Alert>}
      </Stack>
    </SetupFlowShell>
  );
}

export default function TransportSetupScreen() {
  const { sessionContext, user, permissions, loading, permissionsInitialized } = useSelector((state: RootState) => state.auth);
  const { currentYear, currentBoard, currentMedium } = useSelector((state: RootState) => state.globalState);
  if (loading || !permissionsInitialized) return <SplashScreen />;
  const tenantId = sessionContext?.tenantId;
  if (sessionContext?.accountMode !== 'tenant' || !tenantId || !user?.sub ||
    !hasGrantedPermission(permissions, transportPermissions.root) ||
    !hasGrantedPermission(permissions, transportSetupViewPermissions)) return <View403 />;
  const identity = `${tenantId}:${user.sub}`;
  const yearId = currentYear?.id ?? '';
  const boardId = currentBoard?.id ?? '';
  const mediumId = currentMedium?.id ?? '';
  return <TransportSetupWorkspace key={`${identity}:${yearId}:${mediumId}`} identity={identity}
    tenantId={tenantId} userId={user.sub} yearId={yearId} boardId={boardId} mediumId={mediumId} permissions={permissions} />;
}
