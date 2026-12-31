'use client';

import type { GrantedPermission } from 'src/utils/permissions';
import type { SetupFlowTask } from 'src/components/setup-flow';
import type { StudentSetupScope, StudentSetupState } from 'src/redux/student/setup/types';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import CustomSelect from 'src/components/custom-select';
import { SetupFlowShell } from 'src/components/setup-flow';
import { hasGrantedPermission } from 'src/utils/permissions';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { useStudentSetupStateQuery } from 'src/redux/student/setup/api';
import { Box, Stack, Alert, Button, Skeleton, Typography } from '@mui/material';
import GlobalAcademicSearch from 'src/layouts/components/global-academic-search';

import StudentSetupFooter from './StudentSetupFooter';
import StudentSetupChecklist from './StudentSetupChecklist';
import StudentSetupWorkflows from './StudentSetupWorkflows';
import StudentSetupSettingPanel from './StudentSetupSettingPanel';
import { useStudentSetupProgress } from './use-student-setup-progress';
import { studentSetupStages, studentSetupSettings } from './student-setup-catalog';
import { StudentSetupEmbeddingProvider } from './embedding/StudentSetupEmbeddingProvider';
import { StudentSetupLoadingRows } from '../onboarding/student-setup/student-setup-loading';
import { studentSetupStatusLabel, getStudentSetupPosition, nextStudentSetupPosition, getStudentSetupStepStates } from './student-setup-model';

import type { StudentSetupPosition } from './student-setup-catalog';
import type { StudentSetupFormState } from './embedding/StudentSetupEmbeddingProvider';

export default function StudentSetupWorkspace({ scope: baseScope, returnTo, classes, permissions, prerequisite }: {
  scope: StudentSetupScope; returnTo: string; classes: { id: string; name: string }[];
  permissions: GrantedPermission[]; prerequisite: string;
}) {
  const router = useRouter();
  const [standardId, setStandardId] = useState<string>();
  const [form, setForm] = useState<StudentSetupFormState>({ dirty: false, busy: false });
  const [reloading, setReloading] = useState(false);
  const scope = { ...baseScope, standardId };
  const query = useStudentSetupStateQuery(scope, { skip: !scope.academicYearId, refetchOnMountOrArgChange: true });
  const scopeKey = `${scope.tenantCacheKey}:${scope.academicYearId}:${scope.academicMediumId ?? ''}:${standardId ?? ''}`;
  const lastGood = useRef<{ key: string; state: StudentSetupState } | null>(null);
  if (query.currentData?.academicYearId === scope.academicYearId) lastGood.current = { key: scopeKey, state: query.currentData };
  const data = lastGood.current?.key === scopeKey ? lastGood.current.state : undefined;
  const state = data ? { ...data, settings: data.settings.flatMap((status) => {
    const setting = studentSetupSettings.find((item) => item.key === status.key);
    return setting ? [{ ...status, canView: status.canView && hasGrantedPermission(permissions, setting.permission) }] : [];
  }) } : undefined;
  const progress = useStudentSetupProgress(scope, state);
  const { position } = progress;
  const blocked = form.dirty || form.busy;
  const guideBusy = progress.saving || progress.navigating || reloading;
  const disabled = blocked || guideBusy || query.isFetching || query.isError || !state || progress.conflict;
  const tableStage = ['admissions', 'numbering', 'records'].includes(position.stage);
  const fullWidth = Boolean(position.setting);
  const allowed = state?.settings.filter((item) => item.canView).map((item) => item.key) ?? [];
  const activeStep = studentSetupStages.findIndex((item) => item.key === position.stage);
  const stageItems = studentSetupSettings.filter((item) => item.stage === position.stage && allowed.includes(item.key));
  const tasks: SetupFlowTask[] = stageItems.map((item) => {
    const configuration = state?.settings.find((status) => status.key === item.key);
    const status = configuration && query.isError ? { ...configuration, configurationState: 'unavailable' as const } : configuration;
    const deferred = progress.deferred.includes(item.key) && status?.configurationState === 'empty';
    return {
      key: item.key,
      title: item.title,
      state: query.isFetching ? undefined : status?.configurationState === 'configured' ? 'complete' : status?.configurationState === 'unavailable' ? 'unavailable'
        : deferred ? 'deferred' : 'pending',
      statusLabel: query.isFetching ? 'Checking configuration…' : studentSetupStatusLabel(status, deferred),
    };
  });
  const move = (target: StudentSetupPosition) => {
    if (!disabled) progress.move(getStudentSetupPosition(target.stage, target.setting, allowed));
  };
  const next = (defer = false) => {
    if (disabled) return;
    if (position.stage === 'review') { progress.persist(position, progress.deferred, true, returnTo); return; }
    const keys = position.setting ? progress.deferred.filter((key) => key !== position.setting) : progress.deferred;
    progress.persist(nextStudentSetupPosition(position, allowed), defer && position.setting ? [...keys, position.setting] : keys);
  };
  const exit = () => { if (!disabled) progress.persist(position, progress.deferred, false, returnTo); };
  const reload = async () => {
    setReloading(true);
    try { const fresh = await query.refetch(); if (fresh.data) progress.restore(fresh.data); }
    finally { setReloading(false); }
  };
  const scopeActions = (
    <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ xs: 'stretch', sm: 'center' }} gap={1} flexWrap="wrap" sx={{ minWidth: 0 }}>
      <Box inert={blocked || guideBusy} sx={{ flex: '1 1 auto', minWidth: 0 }}><GlobalAcademicSearch /></Box>
      <Button size="small" color="inherit" variant="outlined" disabled={blocked || guideBusy}
        startIcon={<Iconify icon={GlobalIcons.exit} width={18} />} sx={{ alignSelf: { xs: 'flex-start', sm: 'center' } }}
        onClick={() => { if (state && !query.isError && !progress.conflict) exit(); else router.push(returnTo); }}>Exit setup</Button>
    </Stack>
  );
  return <SetupFlowShell steps={studentSetupStages} activeStep={activeStep} furthestStep={studentSetupStages.length - 1}
    density="compact" contentMaxWidth={fullWidth ? 'none' : 1040}
    fillContent={false} stepStates={!query.isFetching && !query.isError && state ? getStudentSetupStepStates(state.settings, progress.deferred, state.reviewedAt) : {}}
    tasks={tasks} activeTaskKey={position.setting} onTask={(key) => {
      const item = stageItems.find((entry) => entry.key === key);
      if (item) move({ stage: item.stage, setting: item.key });
    }}
    disabled={disabled} onStep={(index) => move(getStudentSetupPosition(studentSetupStages[index].key, null, allowed))}
    schoolCode="Student module" sidebarTitle="Student setup" headerLabel="Student setup guide" contextLabel="Progress is saved for the academic year."
    footer={<StudentSetupFooter welcome={position.stage === 'welcome'} review={position.stage === 'review'} hasSetting={Boolean(position.setting)}
      disabled={disabled} blocked={blocked} saving={progress.saving} saveStatus={progress.saving ? 'Saving…' : progress.message && !progress.failed ? 'Saved' : ''}
      onBack={() => move(nextStudentSetupPosition(position, allowed, true))} onSave={() => { progress.persist(); }}
      onExit={exit} onContinue={() => next()} onDefer={() => next(true)} />}>
    <Stack spacing={tableStage ? 1 : 2} useFlexGap sx={{ position: 'relative', minWidth: 0, ...(tableStage && { flex: '1 0 auto', minHeight: 'min-content', '& > *': { flexShrink: 0 } }) }}>
      {tableStage ? <CustomBreadcrumbs
        headingComponent="h1" heading={studentSetupStages[activeStep].title} links={[]}
        description="Configure each item using its usual form. Submit your changes before continuing with the guide."
        sx={{ flexShrink: 0, minHeight: 44, flexWrap: 'wrap' }} slotProps={{ action: { width: { xs: '100%', sm: 'auto' }, maxWidth: '100%', ml: { md: 'auto' } } }}
        action={scopeActions}
      /> : scopeActions}
      {position.stage === 'numbering' && <Box sx={{ maxWidth: 320 }}>
        <CustomSelect label="Numbering status class" value={standardId ?? ''} options={classes.map((item) => ({ value: item.id, label: item.name }))}
          valueKey="value" labelKey="label" size="small" fullWidth disabled={blocked || guideBusy || !scope.academicMediumId}
          onChange={(value) => setStandardId(String(value) || undefined)}
          helperText="Checks apply to this class. Configure every required academic group in the rule’s own form." />
      </Box>}
      {progress.failed && <Alert severity="error" role="status" action={progress.conflict ? <Button color="inherit" size="small"
        disabled={blocked || guideBusy || query.isFetching} startIcon={<Iconify icon={GlobalIcons.refresh} width={18} />} onClick={reload}>Reload</Button> : undefined}>{progress.message}</Alert>}
      {query.isError && <Alert severity="error" action={<Button color="inherit" size="small" disabled={blocked || guideBusy}
        startIcon={<Iconify icon={GlobalIcons.refresh} width={18} />} onClick={() => { query.refetch(); }}>Retry</Button>}>
        Setup status could not be loaded. Your saved settings are unchanged.
      </Alert>}
      {!scope.academicYearId ? <Alert severity="info">Select an academic year, board and medium to begin.</Alert>
        : !state && !query.isError ? <Stack spacing={2}>
          <Box aria-hidden>
            <Skeleton variant="text" width={72} height={20} />
            <Skeleton variant="text" width={280} height={36} sx={{ maxWidth: '100%' }} />
            <Skeleton variant="text" width="80%" height={24} />
          </Box>
          <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 1.5, bgcolor: 'background.paper', px: 2 }}>
            <StudentSetupLoadingRows label="Loading setup" count={6} />
          </Box>
        </Stack>
          : state ? <Box inert={guideBusy} aria-busy={guideBusy || query.isFetching}
            sx={tableStage ? { flex: '1 0 auto', minHeight: 'min-content', display: 'flex', flexDirection: 'column' } : undefined}>
            <StudentSetupEmbeddingProvider onFormStateChange={setForm}>
              {position.stage === 'welcome' || position.stage === 'review' ? <StudentSetupChecklist state={state} deferred={progress.deferred}
                review={position.stage === 'review'} disabled={disabled} onOpen={move} prerequisite={prerequisite} />
                : position.stage === 'workflows' ? <StudentSetupWorkflows permissions={permissions} disabled={disabled} />
                  : <StudentSetupSettingPanel position={position} state={query.isError ? { ...state,
                    settings: state.settings.map((item) => ({ ...item, configurationState: 'unavailable' as const })) } : state}
                    deferred={progress.deferred} disabled={disabled} onOpen={move} taskStatusLabel={tasks.find((item) => item.key === position.setting)?.statusLabel} />}
            </StudentSetupEmbeddingProvider>
          </Box> : null}
      {state && position.stage !== 'welcome' && <Typography variant="caption" color="text.secondary">
        Save progress remembers your place in this guide. Use each setting’s own form to save its values.
      </Typography>}
    </Stack>
  </SetupFlowShell>;
}
