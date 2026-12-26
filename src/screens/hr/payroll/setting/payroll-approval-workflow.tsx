'use client';

import type { RootState } from 'src/redux/store';
import type {
  PayrollWorkflow,
  PayrollWorkflowMode,
  PayrollSectionRoute,
  PayrollApprovalSettings,
} from 'src/redux/runPayroll/payroll-approval-api';

import { useState } from 'react';
import { useSelector } from 'react-redux';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { RouterLink } from 'src/routes/components';
import { shikshaMitraToast } from 'src/components/toast';
import { useRouter, useSearchParams } from 'next/navigation';
import { hasGrantedPermission } from 'src/utils/permissions';
import { HrNotice } from 'src/screens/hr/components/hr-notice';
import { hrPaths, hrPermissions } from 'src/constants/hr-menus';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormBusyRegion } from 'src/components/form-busy-region';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import { normalizeHrFailure } from 'src/screens/hr/recovery/hr-failure';
import { Box, Alert, Stack, Paper, Button, Skeleton, TextField, Typography } from '@mui/material';
import { useReleaseWorkspaceReads } from 'src/components/auth-route-layout/initial-workspace-reads';
import {
  approvalSettingsFreshSeconds,
  usePayrollSectionOptionsQuery,
  usePayrollApprovalSettingsQuery,
  useConfigurePayrollWorkflowMutation,
  useChangePayrollApprovalModeMutation,
} from 'src/redux/runPayroll/payroll-approval-api';

import { PayrollFinalApprovers } from './payroll-final-approvers';
import { PayrollSectionReviewSettings } from './payroll-section-review-settings';
import { needsSections, needsPrincipal, PayrollWorkflowChoice } from './payroll-workflow-choice';

import type { ApproverSelection } from './payroll-final-approvers';

type Draft = ApproverSelection & {
  version: number;
  mode: PayrollWorkflowMode;
  sectionRoutes: PayrollSectionRoute[];
  reason: string;
};

const messages: Record<string, string> = {
  PAYROLL_WORKFLOW_BATCHES_PENDING:
    'Resolve or withdraw pending payroll batches before changing the workflow.',
  PAYROLL_WORKFLOW_PAUSED: 'Resume payroll before selecting a different workflow.',
  PAYROLL_SECTION_ROUTE_INVALID: 'Choose one available review role for each section.',
  PAYROLL_ALTERNATE_APPROVER_INVALID: 'Select a different alternate approver.',
  PAYROLL_APPROVER_REQUIRED: 'Select a final approver.',
};

function toDraft(settings: PayrollApprovalSettings): Draft {
  return {
    mode: settings.mode === 'Paused' ? 'Active' : settings.mode,
    version: settings.version,
    approver: settings.approverId
      ? { id: settings.approverId, name: settings.approverName ?? '' }
      : null,
    alternate: settings.alternateApproverId
      ? { id: settings.alternateApproverId, name: settings.alternateApproverName ?? '' }
      : null,
    sectionRoutes: settings.sectionRoutes ?? [],
    allowSelfFinalization: settings.allowSelfFinalization,
    reason: '',
  };
}

function workflow(draft: Draft): PayrollWorkflow {
  const principal = needsPrincipal(draft.mode);
  return {
    mode: draft.mode,
    approverId: principal ? (draft.approver?.id ?? null) : null,
    alternateApproverId: principal ? (draft.alternate?.id ?? null) : null,
    sectionRoutes: needsSections(draft.mode) ? draft.sectionRoutes : [],
    allowSelfFinalization: draft.mode === 'Active' && draft.allowSelfFinalization,
  };
}

function WorkflowForm({
  settings,
  reload,
  refreshing,
  settingsUnavailable,
}: {
  settings: PayrollApprovalSettings;
  reload: () => Promise<unknown>;
  refreshing: boolean;
  settingsUnavailable: boolean;
}) {
  const router = useRouter();
  const [configure, configureState] = useConfigurePayrollWorkflowMutation();
  const [changeMode, modeState] = useChangePayrollApprovalModeMutation();
  const [lastSaved, setLastSaved] = useState<PayrollApprovalSettings>();
  const [draft, setDraft] = useState<Draft>();
  const [rejectedVersion, setRejectedVersion] = useState<number>();
  const saved = lastSaved && lastSaved.version > settings.version ? lastSaved : settings;
  const paused = saved.mode === 'Paused' || Boolean(saved.paused);
  const initial = toDraft(saved);
  const current = draft ?? initial;
  const choice = workflow(current);
  const changed = JSON.stringify(choice) !== JSON.stringify(workflow(initial));
  const reason = current.reason.trim();
  const dirty = changed || Boolean(reason);
  const needsRefresh = rejectedVersion === saved.version;
  const conflict = needsRefresh || Boolean(draft && draft.version !== saved.version);
  const busy = configureState.isLoading || modeState.isLoading;
  const disabled = busy || conflict || settingsUnavailable;
  const section = needsSections(choice.mode);
  const principal = needsPrincipal(choice.mode);
  const options = usePayrollSectionOptionsQuery(undefined, {
    skip: !section,
    refetchOnMountOrArgChange: true,
  });
  const routesValid =
    !section ||
    (!options.isError &&
      choice.sectionRoutes.length > 0 &&
      choice.sectionRoutes.every(
        (route) =>
          options.currentData?.stages.some((stage) => stage.id === route.stageId) &&
          options.currentData.roles.some((role) => role.id === route.roleId)
      ));
  const canSave = changed && routesValid && (!principal || Boolean(choice.approverId));
  const canPauseOrResume = needsPrincipal(initial.mode) && !changed;
  const navigation = useUnsavedNavigation(dirty, { push: router.push, blockNavigation: busy });
  const update = (patch: Partial<Draft>) => setDraft({ ...current, ...patch });

  const save = async (changeStatus: boolean) => {
    if (disabled || !reason || !(changeStatus ? canPauseOrResume : canSave)) return;
    const command = { expectedVersion: current.version, reason };
    try {
      const result = changeStatus
        ? await changeMode({ ...command, action: paused ? 'resume' : 'pause' }).unwrap()
        : await configure({ ...command, ...choice }).unwrap();
      setLastSaved(result);
      setDraft(undefined);
      shikshaMitraToast.success({
        message: 'Approval workflow updated.',
        avoidBottomActions: true,
      });
    } catch (error) {
      const code = parseApiProblemDetail(error).errorCode;
      if (code === 'PAYROLL_SETTINGS_VERSION_CONFLICT') {
        setRejectedVersion(current.version);
        await reload();
        return;
      }
      shikshaMitraToast.error({
        message: (code && messages[code]) || normalizeHrFailure(error).message,
        avoidBottomActions: true,
      });
    }
  };

  return (
    <Paper
      component="form"
      variant="outlined"
      noValidate
      onSubmit={async (event) => {
        event.preventDefault();
        await save(false);
      }}
      sx={{
        width: '100%',
        minHeight: 0,
        display: 'flex',
        flexDirection: 'column',
        borderRadius: 2,
        containerType: 'inline-size',
      }}
    >
      <FormBusyRegion busy={busy} showOverlay={false} fillContent>
        <Stack
          spacing={2}
          sx={{ overflowY: 'auto', p: { xs: 1.5, sm: 2 }, '& > *': { flexShrink: 0 } }}
        >
          {paused && (
            <Alert severity="warning">
              Submissions and finalization are paused. Pending batches can still be returned or
              withdrawn. Resume the workflow before switching to a different approval process.
            </Alert>
          )}
          <PayrollWorkflowChoice
            value={choice.mode}
            saved={initial.mode}
            paused={paused}
            disabled={disabled}
            selfFinalize={choice.allowSelfFinalization}
            onChange={(mode) => update({ mode })}
          />
          {(principal || section) && (
            <Box
              sx={{
                display: 'grid',
                gap: 2,
                gridTemplateColumns: 'minmax(0, 1fr)',
                '@container (min-width: 1160px)': {
                  gridTemplateColumns:
                    choice.mode === 'Combined' ? 'minmax(0, 3fr) minmax(0, 2fr)' : 'minmax(0, 1fr)',
                },
              }}
            >
              {section && (
                <PayrollSectionReviewSettings
                  options={options.currentData}
                  routes={choice.sectionRoutes}
                  finalApproverId={choice.approverId}
                  hasAlternate={Boolean(choice.alternateApproverId)}
                  retry={options.isError ? () => options.refetch() : undefined}
                  disabled={disabled}
                  onChange={(sectionRoutes) => update({ sectionRoutes })}
                />
              )}
              {principal && (
                <PayrollFinalApprovers
                  value={current}
                  disabled={disabled}
                  combined={choice.mode === 'Combined'}
                  onChange={update}
                />
              )}
            </Box>
          )}
          {changed && initial.mode !== 'Legacy' && (
            <Typography variant="body2" color="text.secondary">
              Resolve or withdraw pending batches before changing the workflow.
            </Typography>
          )}
          {(dirty || canPauseOrResume) && (
            <ShakingTextField>
              <TextField
                required
                size="small"
                fullWidth
                label="Reason for change"
                value={current.reason}
                disabled={disabled}
                slotProps={{ htmlInput: { maxLength: 500 } }}
                onChange={(event) => update({ reason: event.target.value })}
              />
            </ShakingTextField>
          )}
        </Stack>
      </FormBusyRegion>
      {needsRefresh && !settingsUnavailable && (
        <Alert
          severity="warning"
          action={
            <Button loading={refreshing} onClick={reload}>
              Reload settings
            </Button>
          }
        >
          Approval settings changed. Reload the latest settings before continuing.
        </Alert>
      )}
      {conflict && !needsRefresh && (
        <Alert
          severity="warning"
          action={<Button onClick={() => setDraft(undefined)}>Discard draft</Button>}
        >
          Approval settings changed while you were editing. Discard the draft to use the latest
          settings.
        </Alert>
      )}
      <Stack
        direction="row"
        justifyContent="flex-end"
        spacing={1}
        useFlexGap
        flexWrap="wrap"
        sx={{ p: { xs: 1.5, sm: 2 }, borderTop: 1, borderColor: 'divider' }}
      >
        {canPauseOrResume && (
          <Button
            size="small"
            variant="outlined"
            color={paused ? 'primary' : 'warning'}
            onClick={() => save(true)}
            loading={modeState.isLoading}
            disabled={disabled || !reason}
            sx={{ mr: 'auto' }}
          >
            {paused ? 'Resume workflow' : 'Pause workflow'}
          </Button>
        )}
        <Button
          size="small"
          color="inherit"
          variant="outlined"
          disabled={!dirty || busy || needsRefresh}
          startIcon={<Iconify icon={GlobalIcons.cancel} />}
          onClick={() => navigation.requestNavigation(() => setDraft(undefined))}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          size="small"
          color="inherit"
          variant="contained"
          startIcon={<Iconify icon={GlobalIcons.submit} />}
          loading={configureState.isLoading}
          disabled={disabled || !canSave || !reason}
        >
          Save workflow
        </Button>
      </Stack>
      {navigation.confirmation}
    </Paper>
  );
}

export default function PayrollApprovalWorkflow() {
  const auth = useSelector((state: RootState) => state.auth);
  const month = useSearchParams().get('returnMonth');
  const returnMonth = month && /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? month : null;
  const ready = auth.permissionsInitialized && !auth.loading;
  const canManage =
    hasGrantedPermission(auth.permissions, hrPermissions.payroll.runPayrollManageWorkflow) &&
    hasGrantedPermission(auth.permissions, `${hrPermissions.payroll.runPayroll}.View`);
  const query = usePayrollApprovalSettingsQuery(undefined, {
    skip: !ready || !canManage,
    refetchOnMountOrArgChange: approvalSettingsFreshSeconds,
  });
  useReleaseWorkspaceReads(ready && (!canManage || Boolean(query.currentData) || query.isError));
  return (
    <Stack
      spacing={{ xs: 1.5, md: 0 }}
      sx={{ width: '100%', minWidth: 0, minHeight: 0, pb: 1, overflowY: 'auto' }}
    >
      <CustomBreadcrumbs
        heading="Approval Workflow"
        sx={{ flexShrink: 0 }}
        description="Manage how payroll is reviewed before it is finalized."
        links={[
          { name: 'Payroll Management', href: hrPaths.payroll.root },
          { name: 'Settings', href: hrPaths.payroll.settings.root },
          { name: 'Approval Workflow' },
        ]}
        action={
          returnMonth &&
          canManage && (
            <Button
              component={RouterLink}
              variant="outlined"
              href={`${hrPaths.payroll.runPayroll}?month=${returnMonth}`}
            >
              Back to Run Payroll
            </Button>
          )
        }
      />
      {!ready ? (
        <Skeleton variant="rounded" height={220} aria-label="Loading approval workflow" />
      ) : !canManage ? (
        <HrNotice severity="info">
          You do not have access to manage the payroll approval workflow.
        </HrNotice>
      ) : query.isError && !query.currentData ? (
        <Alert severity="error" action={<Button onClick={() => query.refetch()}>Retry</Button>}>
          Approval settings could not be loaded.
        </Alert>
      ) : query.currentData && !query.currentData.canManage ? (
        <HrNotice severity="info">
          Managing the approval workflow requires school-wide payroll access.
        </HrNotice>
      ) : query.currentData ? (
        <>
          {query.isError && (
            <Alert severity="error" action={<Button onClick={() => query.refetch()}>Retry</Button>}>
              The latest approval settings could not be loaded. Retry to check the saved settings.
            </Alert>
          )}
          <WorkflowForm
            key={`${auth.user?.profile?.tenantid}:${auth.user?.profile?.sub}`}
            settings={query.currentData}
            reload={() => query.refetch()}
            refreshing={query.isFetching}
            settingsUnavailable={query.isError}
          />
        </>
      ) : (
        <Skeleton variant="rounded" height={220} aria-label="Loading approval workflow" />
      )}
    </Stack>
  );
}
