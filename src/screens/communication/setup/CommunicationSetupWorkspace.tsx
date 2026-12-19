'use client';

import type { SetupFlowTask } from 'src/components/setup-flow';
import type { CommunicationSetupScope } from 'src/redux/communication/setup/communicationSetupApi';

import dynamic from 'next/dynamic';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useRef, useState, useEffect } from 'react';
import { CustomTabs } from 'src/components/custom-tabs';
import { SetupFlowShell } from 'src/components/setup-flow';
import { useRouter, useSearchParams } from 'next/navigation';
import { FormSectionCard } from 'src/components/form-section-card';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { communicationPaths } from 'src/constants/comminication-menu';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import SetupGuideFooter from 'src/components/setup-flow/setup-guide-footer';
import GlobalAcademicSearch from 'src/layouts/components/global-academic-search';
import { AcademicInsights } from 'src/screens/academic/components/academic-insights';
import { CompactHeaderHelpContext } from 'src/components/custom-tooltip/header-help-spacing';
import { Box, Tab, Stack, Alert, Button, Divider, Skeleton, Typography } from '@mui/material';
import { SetupGuideEmbeddingProvider } from 'src/components/setup-flow/setup-guide-embedding';
import { TableRefreshIndicatorContext } from 'src/components/customizabaleTable/refresh-indicator-context';
import {
  useCommunicationSetupStateQuery,
  useSaveCommunicationSetupProgressMutation,
} from 'src/redux/communication/setup/communicationSetupApi';

import {
  communicationSetupStages,
  communicationSetupSettings,
} from './communication-setup-catalog';

import type { CommunicationSetupSetting } from './communication-setup-catalog';

function LoadingManager() {
  return (
    <Stack spacing={1} role="status" aria-label="Loading Communication setting">
      <Skeleton height={40} />
      <Skeleton variant="rounded" height={240} />
    </Stack>
  );
}

const CatalogSetting = dynamic(
  () => import('src/screens/communication/settings/CommunicationSetting'),
  {
    loading: LoadingManager,
  }
);
const NotificationChannels = dynamic(
  () => import('src/screens/communication/settings/NotificationChannels'),
  { loading: LoadingManager }
);
const GroupManagement = dynamic(() => import('src/screens/calendar/GroupManagement'), {
  loading: LoadingManager,
});

function SettingManager({ setting }: { setting: CommunicationSetupSetting }) {
  if (setting.key === 'notification-channels') return <NotificationChannels />;
  if (setting.key === 'group-management') {
    return (
      <GroupManagement
        moduleLink={{ name: 'Communication', href: communicationPaths.dashboard }}
        groupManagementPath={communicationPaths.groupManagement}
        exportLabel="Export"
      />
    );
  }
  return <CatalogSetting kind={setting.key} />;
}

export default function CommunicationSetupWorkspace({
  scope,
  visible,
  returnTo,
}: {
  scope: CommunicationSetupScope;
  visible: CommunicationSetupSetting[];
  returnTo: string;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const query = useCommunicationSetupStateQuery(scope, {
    skip: !scope.academicYearId,
    refetchOnMountOrArgChange: true,
  });
  const [save, mutation] = useSaveCommunicationSetupProgressMutation();
  const state =
    query.currentData?.academicYearId === scope.academicYearId ? query.currentData : undefined;
  const permitted = state
    ? visible.filter((setting) => state.checks.some((check) => check.key === setting.key))
    : visible;
  const stages = communicationSetupStages.filter(
    (stage) => stage.key === 'review' || permitted.some((setting) => setting.stage === stage.key)
  );
  const keys = [...permitted.map((setting) => setting.key), 'review'];
  const urlKey =
    params.get('guideYear') === scope.academicYearId || !params.has('guideYear')
      ? params.get('setting')
      : null;
  const current =
    urlKey && keys.includes(urlKey)
      ? urlKey
      : state?.currentKey && keys.includes(state.currentKey)
        ? state.currentKey
        : keys[0];
  const setting = permitted.find((item) => item.key === current);
  const stage = setting?.stage ?? 'review';
  const activeStep = stages.findIndex((item) => item.key === stage);
  const stageItems = permitted.filter((item) => item.stage === stage);
  const deferred = state?.deferredKeys.filter((key) => keys.includes(key)) ?? [];
  const [editorOpen, setEditorOpen] = useState(false);
  const [actionContainer, setActionContainer] = useState<HTMLDivElement | null>(null);
  const [pendingTarget, setPendingTarget] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [conflict, setConflict] = useState(false);
  const lock = useRef(false);
  const mounted = useRef(false);
  const titleRef = useRef<HTMLSpanElement>(null);
  const saving = mutation.isLoading || pendingTarget !== null;
  const disabled = editorOpen || !state || query.isFetching || query.isError || saving || conflict;
  const { confirmation } = useUnsavedNavigation(false, {
    push: router.push,
    blockNavigation: editorOpen || saving,
    guardContextChanges: true,
  });

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    if (pendingTarget && urlKey === pendingTarget) setPendingTarget(null);
  }, [pendingTarget, urlKey]);
  useEffect(() => {
    titleRef.current?.focus({ preventScroll: true });
  }, [current]);

  function hrefFor(key: string) {
    const search = new URLSearchParams(params.toString());
    search.set('guideYear', scope.academicYearId);
    search.set('setting', key);
    return `${communicationPaths.setup}?${search}`;
  }

  async function persist(
    target = current,
    deferredKeys = deferred,
    finishReview = false,
    exit = false
  ) {
    if (disabled || !state || lock.current) return;
    lock.current = true;
    setMessage('');
    setError('');
    try {
      await save({
        scope,
        progress: {
          concurrencyStamp: state.concurrencyStamp,
          currentKey: target,
          deferredKeys,
          finishReview,
        },
      }).unwrap();
      if (!mounted.current) return;
      setMessage(finishReview ? 'Communication setup review saved.' : 'Saved');
      if (exit) router.push(returnTo);
      else {
        if (target !== current) setPendingTarget(target);
        router[target === current ? 'replace' : 'push'](hrefFor(target), { scroll: false });
      }
    } catch (failure) {
      if (!mounted.current) return;
      const stale =
        typeof failure === 'object' &&
        failure !== null &&
        'status' in failure &&
        failure.status === 409;
      setConflict(stale);
      setError(
        stale
          ? 'Another user updated the guide. Reload saved progress before continuing.'
          : 'Progress could not be saved. Try again.'
      );
    } finally {
      lock.current = false;
    }
  }

  async function refresh() {
    const result = await query.refetch();
    if (conflict && result.data?.academicYearId === scope.academicYearId) {
      setConflict(false);
      setError('');
      router.replace(hrefFor(result.data.currentKey ?? keys[0]), { scroll: false });
    }
  }

  function next(defer = false) {
    if (current === 'review') {
      persist(current, deferred, true);
      return;
    }
    const nextKey = keys[keys.indexOf(current) + 1] ?? 'review';
    const remaining = deferred.filter((key) => key !== current);
    persist(nextKey, defer ? [...remaining, current] : remaining);
  }

  function checkLabel(key: string) {
    if (query.isError) return 'Check unavailable';
    if (state?.checks.find((check) => check.key === key)?.configured)
      return 'Active configuration available';
    return deferred.includes(key) ? 'Deferred · configuration needed' : 'Configuration needed';
  }

  const configuredCount = permitted.filter((item) =>
    state?.checks.some((check) => check.key === item.key && check.configured)
  ).length;
  const stepStates: Record<string, 'complete' | 'deferred'> = {};
  if (state && !query.isError && !query.isFetching) {
    stages.forEach((item) => {
      if (item.key === 'review') {
        if (state.reviewedAt) stepStates[item.key] = 'complete';
      } else {
        const items = permitted.filter((entry) => entry.stage === item.key);
        if (
          items.every((entry) =>
            state.checks.some((check) => check.key === entry.key && check.configured)
          )
        ) {
          stepStates[item.key] = 'complete';
        } else if (items.some((entry) => deferred.includes(entry.key))) {
          stepStates[item.key] = 'deferred';
        }
      }
    });
  }

  const tableStage = Boolean(setting && setting.key !== 'notification-channels');
  const tasks: SetupFlowTask[] =
    state && stage === 'settings'
      ? stageItems.map((item) => ({
          key: item.key,
          title: item.title,
          href: hrefFor(item.key),
          state: query.isError
            ? 'unavailable'
            : query.isFetching
              ? undefined
              : state.checks.some((check) => check.key === item.key && check.configured)
                ? 'complete'
                : deferred.includes(item.key)
                  ? 'deferred'
                  : 'pending',
          statusLabel:
            query.isFetching && !query.isError ? 'Checking configuration' : checkLabel(item.key),
        }))
      : [];

  return (
    <CompactHeaderHelpContext.Provider value>
      <TableRefreshIndicatorContext.Provider value="skeleton">
        <SetupFlowShell
          density="compact"
          contentMaxWidth={stage === 'review' ? 1040 : 'none'}
          fillContent={tableStage}
          steps={stages}
          activeStep={activeStep}
          furthestStep={stages.length - 1}
          stepStates={stepStates}
          disabled={disabled}
          tasks={tasks}
          activeTaskKey={current}
          onTask={(key) => {
            persist(key);
          }}
          onStep={(index) => {
            const target = stages[index].key;
            persist(permitted.find((item) => item.stage === target)?.key ?? 'review');
          }}
          schoolCode="Communication module"
          sidebarTitle="Communication setup"
          headerLabel="Communication setup guide"
          contextLabel="Progress is saved for the selected academic year."
          footer={
            <SetupGuideFooter
              first={current === keys[0]}
              review={current === 'review'}
              hasSetting={Boolean(setting)}
              disabled={disabled}
              saving={saving}
              message={editorOpen ? 'Save or close the open editor before continuing.' : message}
              onBack={() => persist(keys[keys.indexOf(current) - 1])}
              onSave={() => persist()}
              onExit={() => persist(current, deferred, false, true)}
              onContinue={() => next()}
              onDefer={() => next(true)}
            />
          }
        >
          <Stack
            spacing={1}
            sx={
              tableStage
                ? { flex: { xs: '1 0 auto', sm: 1 }, minHeight: 0, minWidth: 0 }
                : undefined
            }
          >
            <CustomBreadcrumbs
              headingComponent="h1"
              heading={
                <Box component="span" ref={titleRef} tabIndex={-1} sx={{ outline: 'none' }}>
                  {stages[activeStep].title}
                </Box>
              }
              description="Save changes in each setting before continuing. Guide progress is saved per academic year."
              links={[]}
              slotProps={{
                action: { maxWidth: '100%', ml: { md: 'auto' } },
                heading: {},
                moreLink: {},
                breadcrumbs: {},
              }}
              sx={{ flexShrink: 0, minHeight: 44 }}
              action={
                <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap" sx={{ minWidth: 0 }}>
                  <Box
                    inert={editorOpen || saving}
                    sx={{ flex: '1 1 160px', minWidth: 0, maxWidth: 200 }}
                  >
                    <GlobalAcademicSearch />
                  </Box>
                  <AcademicInsights
                    title="Communication Setup Insights"
                    description="Configuration checks for settings you can view."
                    metrics={
                      state && !query.isError
                        ? [
                            {
                              id: 'configured',
                              label: 'Configured',
                              value: configuredCount,
                              icon: GlobalIcons.tick,
                              tone: 'success',
                            },
                            {
                              id: 'pending',
                              label: 'Needs configuration',
                              value: permitted.length - configuredCount,
                              icon: 'mdi:clipboard-alert-outline',
                              tone: 'warning',
                            },
                          ]
                        : []
                    }
                    isLoading={query.isFetching && !state}
                    afterChart={
                      query.isError ? (
                        <Alert severity="error">Configuration checks are unavailable.</Alert>
                      ) : undefined
                    }
                  />
                  <Button
                    startIcon={<Iconify icon={GlobalIcons.refresh} width={18} />}
                    color="inherit"
                    variant="outlined"
                    size="small"
                    disabled={!scope.academicYearId || editorOpen || saving || query.isFetching}
                    onClick={() => refresh()}
                  >
                    {conflict ? 'Reload saved progress' : 'Refresh checks'}
                  </Button>
                  <Button
                    startIcon={<Iconify icon={GlobalIcons.exit} width={18} />}
                    disabled={editorOpen || saving || (query.isFetching && Boolean(state))}
                    color="inherit"
                    variant="outlined"
                    size="small"
                    onClick={() =>
                      state && !query.isError && !conflict
                        ? persist(current, deferred, false, true)
                        : router.push(returnTo)
                    }
                  >
                    Exit setup
                  </Button>
                </Stack>
              }
            />
            {!scope.academicYearId ? (
              <Alert severity="info">Select an academic year to view Communication setup.</Alert>
            ) : query.isError && !state ? (
              <Alert severity="error">
                Communication configuration could not be checked. Refresh checks to retry.
              </Alert>
            ) : !state ? (
              <LoadingManager />
            ) : setting ? (
              <SetupGuideEmbeddingProvider
                onEditorOpenChange={setEditorOpen}
                actionContainer={actionContainer}
              >
                <Stack
                  spacing={1}
                  sx={{
                    flex: tableStage ? { xs: '1 0 auto', sm: 1 } : undefined,
                    minHeight: 0,
                    minWidth: 0,
                  }}
                >
                  <Stack
                    direction={{ xs: 'column', sm: 'row' }}
                    alignItems={{ sm: 'center' }}
                    gap={1}
                    sx={{ flexShrink: 0, minWidth: 0 }}
                  >
                    {stage === 'settings' && (
                      <>
                        <Typography
                          variant="subtitle1"
                          component="h2"
                          sx={{ display: { xs: 'none', md: 'block' }, px: 1, flex: 1, minWidth: 0 }}
                        >
                          {setting.title}
                        </Typography>
                        <CustomTabs
                          value={current}
                          density="compact"
                          variant="scrollable"
                          scrollButtons="auto"
                          aria-label="Communication settings"
                          sx={{ display: { xs: 'flex', md: 'none' }, flex: 1, minWidth: 0 }}
                        >
                          {stageItems.map((item) => (
                            <Tab
                              key={item.key}
                              component="a"
                              href={hrefFor(item.key)}
                              value={item.key}
                              label={item.title}
                              id={`communication-setup-tab-${item.key}`}
                              aria-controls={`communication-setup-panel-${item.key}`}
                              disabled={disabled}
                              onClick={(event) => {
                                if (
                                  event.button !== 0 ||
                                  event.metaKey ||
                                  event.ctrlKey ||
                                  event.shiftKey ||
                                  event.altKey
                                )
                                  return;
                                event.preventDefault();
                                persist(item.key);
                              }}
                            />
                          ))}
                        </CustomTabs>
                      </>
                    )}
                    <Box
                      ref={setActionContainer}
                      inert={saving || conflict}
                      sx={{
                        ml: 'auto',
                        display: 'flex',
                        gap: 1,
                        flexWrap: 'wrap',
                        flexShrink: 0,
                        minWidth: 0,
                        maxWidth: '100%',
                        px: 1,
                        '& > *': { maxWidth: '100%', flexWrap: 'wrap' },
                      }}
                    />
                  </Stack>
                  <Stack
                    direction="row"
                    alignItems="flex-start"
                    justifyContent="space-between"
                    flexWrap="wrap"
                    gap={1}
                    sx={{ px: 1, flexShrink: 0 }}
                  >
                    <Box component="details" key={setting.key} sx={{ flex: 1, minWidth: 0 }}>
                      <Typography
                        component="summary"
                        variant="caption"
                        color="text.secondary"
                        sx={{ cursor: 'pointer', width: 'fit-content' }}
                      >
                        Setup guidance
                      </Typography>
                      <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                        {setting.description}
                      </Typography>
                      <Typography variant="body2" sx={{ mt: 0.5 }}>
                        {setting.guidance}
                      </Typography>
                      {setting.stage === 'settings' && (
                        <Typography variant="caption" color="text.secondary">
                          These settings apply to the school across academic years.
                        </Typography>
                      )}
                    </Box>
                    <Typography variant="caption" color="text.secondary">
                      {checkLabel(setting.key)}
                    </Typography>
                  </Stack>
                  <Box
                    role={stage === 'settings' ? 'tabpanel' : undefined}
                    id={`communication-setup-panel-${setting.key}`}
                    aria-labelledby={
                      stage === 'settings' ? `communication-setup-tab-${setting.key}` : undefined
                    }
                    aria-busy={query.isFetching || undefined}
                    inert={saving || conflict}
                    sx={{
                      flex: tableStage ? { xs: '0 0 480px', sm: '1 1 0' } : undefined,
                      minHeight: 0,
                      minWidth: 0,
                      display: 'flex',
                      flexDirection: 'column',
                      '& > *': { minHeight: 0, minWidth: 0 },
                    }}
                  >
                    <SettingManager key={setting.key} setting={setting} />
                  </Box>
                </Stack>
              </SetupGuideEmbeddingProvider>
            ) : (
              <Stack spacing={2}>
                {!query.isError && (
                  <Alert severity={state.reviewedAt ? 'success' : 'info'}>
                    {state.reviewedAt ? 'Your Communication setup review is saved. ' : ''}
                    {configuredCount === permitted.length
                      ? 'Configuration is available for every visible setting.'
                      : `${permitted.length - configuredCount} visible settings still need configuration.`}
                  </Alert>
                )}
                {stages
                  .filter((item) => item.key !== 'review')
                  .map((item) => (
                    <FormSectionCard key={item.key} title={item.title}>
                      <Stack divider={<Divider />} spacing={1.5}>
                        {permitted
                          .filter((entry) => entry.stage === item.key)
                          .map((entry) => (
                            <Stack
                              key={entry.key}
                              direction={{ xs: 'column', sm: 'row' }}
                              alignItems={{ sm: 'center' }}
                              justifyContent="space-between"
                              gap={1}
                            >
                              <Typography variant="body2">{entry.title}</Typography>
                              <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1}>
                                <Label
                                  color={
                                    !query.isError &&
                                    state.checks.some(
                                      (check) => check.key === entry.key && check.configured
                                    )
                                      ? 'success'
                                      : 'default'
                                  }
                                >
                                  {checkLabel(entry.key)}
                                </Label>
                                <Button
                                  size="small"
                                  color="inherit"
                                  variant="outlined"
                                  disabled={disabled}
                                  startIcon={<Iconify icon={GlobalIcons.eye} width={18} />}
                                  aria-label={`Review ${entry.title}`}
                                  onClick={() => persist(entry.key)}
                                >
                                  Review
                                </Button>
                              </Stack>
                            </Stack>
                          ))}
                      </Stack>
                    </FormSectionCard>
                  ))}
                {permitted.length < communicationSetupSettings.length && (
                  <Alert severity="info">
                    An authorized staff member can review settings outside your view permissions.
                  </Alert>
                )}
              </Stack>
            )}
            {query.isError && state && (
              <Alert severity="error">
                Configuration checks could not be refreshed. Try refreshing again.
              </Alert>
            )}
            {error && <Alert severity={conflict ? 'warning' : 'error'}>{error}</Alert>}
            {confirmation}
          </Stack>
        </SetupFlowShell>
      </TableRefreshIndicatorContext.Provider>
    </CompactHeaderHelpContext.Provider>
  );
}
