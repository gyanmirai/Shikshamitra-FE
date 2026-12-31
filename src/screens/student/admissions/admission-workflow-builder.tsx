'use client';

import type { RootState } from 'src/redux/store';
import type {
  AdmissionWorkflowStage,
  AdmissionWorkflowTransition,
} from 'src/redux/student/admissions/admission-workflows-api';

import { Box } from '@mui/material';
import { useSelector } from 'react-redux';
import { useBoolean } from 'src/hooks/use-boolean';
import { useRef, useState, useEffect } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import { studentPaths } from 'src/constants/student-menu';
import { useRouter, useSearchParams } from 'next/navigation';
import { readStageConfiguration } from 'src/redux/student/admissions/admission-assessment-policy';
import { getStudentSetupWorkflowReturnUrl } from 'src/screens/student/setup/embedding/student-setup-return';
import {
  useGetAdmissionFormQuery,
  useGetAdmissionFormsQuery,
} from 'src/redux/student/admissions/admission-forms-api';
import {
  useGetAdmissionWorkflowQuery,
  useGetAdmissionWorkflowVersionsQuery,
  useGetAdmissionWorkflowStageTypesQuery,
} from 'src/redux/student/admissions/admission-workflows-api';

import { findMatchingWorkflowTemplate } from './workflow-template';
import { useAdmissionDraftGuard } from './use-admission-draft-guard';
import { AdmissionWorkflowDialog } from './admission-workflow-dialog';
import { AdmissionPublicationReview } from './admission-publication-review';
import { useAdmissionDefinitionOptions } from './use-admission-definition-options';
import { getWorkflowFinalStageError } from './workflow-builder/workflow-final-stage';
import { WorkflowSidePanel } from './workflow-builder/components/workflow-side-panel';
import { useWorkflowBuilderDraft } from './workflow-builder/hooks/use-workflow-builder-draft';
import { WorkflowBuilderCanvas } from './workflow-builder/components/workflow-builder-canvas';
import { WorkflowSetupProgress } from './workflow-builder/components/workflow-setup-progress';
import { getAdmissionWorkflowAccess, isAdmissionWorkflowPublishable } from './workflow-access';
import { WorkflowBuilderEditors } from './workflow-builder/components/workflow-builder-editors';
import { useWorkflowBuilderCommands } from './workflow-builder/hooks/use-workflow-builder-commands';
import { WorkflowBuilderPageState } from './workflow-builder/components/workflow-builder-page-state';
import { getDefaultStageInsertionSource } from './workflow-builder/components/workflow-stage-position';
import { WorkflowStandardTemplateDialog } from './workflow-builder/components/workflow-standard-template-dialog';
import {
  WorkflowBuilderHeader,
  WorkflowLifecycleActions,
} from './workflow-builder/components/workflow-builder-header';

import type { WorkflowDetails, WorkflowDetailsFormState } from './admission-workflow-dialog';

type Props = { workflowId: string };

export default function AdmissionWorkflowBuilder({ workflowId }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const returnTo =
    getStudentSetupWorkflowReturnUrl(searchParams.get('returnTo')) ??
    studentPaths.enrollment.settings.workflows;
  const standardTemplateDialog = useBoolean();
  const detailsDialog = useBoolean(searchParams.get('step') === 'details');
  const publicationReview = useBoolean();
  const preparingReview = useRef(false);
  const detailsResetRef = useRef<(() => void) | null>(null);
  const [detailsFormState, setDetailsFormState] = useState<WorkflowDetailsFormState>({
    dirty: false,
    busy: false,
  });
  const [detailsInitialValues, setDetailsInitialValues] = useState<WorkflowDetails | null>(null);
  const { fetchInquiryForms, fetchRegistrationForms } = useAdmissionDefinitionOptions(
    standardTemplateDialog.value || detailsDialog.value
  );
  const [pendingRouteSourceId, setPendingRouteSourceId] = useState<string | null>(null);
  const [insertionSourceLocked, setInsertionSourceLocked] = useState(false);
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const workflowAccess = getAdmissionWorkflowAccess(permissions);
  const canEdit = workflowAccess.canManage;
  const canPublish = workflowAccess.canManage;
  const canCreateVersion = workflowAccess.canManage;
  const workflowQuery = useGetAdmissionWorkflowQuery(workflowId);
  const stageTypesQuery = useGetAdmissionWorkflowStageTypesQuery();
  const publishedFormsQuery = useGetAdmissionFormsQuery({ status: 1, maxResultCount: 100 });
  const workflow = workflowQuery.data;
  const draft = useWorkflowBuilderDraft(
    workflow,
    searchParams.get('panel') === 'preview' ? 'preview' : null
  );
  const versionsQuery = useGetAdmissionWorkflowVersionsQuery(workflowId, {
    skip: draft.sidePanel !== 'versions',
  });
  const registrationStageConfigurationJson = [...draft.stages]
    .sort((left, right) => left.displayOrder - right.displayOrder)
    .find((stage) => stage.stageType === 1)?.configurationJson;
  const selectedRegistrationFormDefinitionId = readStageConfiguration(
    registrationStageConfigurationJson
  )?.formDefinitionId;
  const currentRegistrationFormDefinitionId =
    typeof selectedRegistrationFormDefinitionId === 'string'
      ? selectedRegistrationFormDefinitionId
      : null;
  const defaultInquiryFormQuery = useGetAdmissionFormQuery(
    draft.defaultInquiryFormDefinitionId ?? '',
    {
      skip: !standardTemplateDialog.value || !draft.defaultInquiryFormDefinitionId,
    }
  );
  const registrationFormQuery = useGetAdmissionFormQuery(
    currentRegistrationFormDefinitionId ?? '',
    {
      skip:
        (!standardTemplateDialog.value && !detailsDialog.value) ||
        !currentRegistrationFormDefinitionId,
    }
  );
  const commands = useWorkflowBuilderCommands(workflowId, workflow, draft);
  const statusReadOnly = Boolean(workflow && ![0, 3].includes(workflow.status));
  const readOnly = !canEdit || !workflow || statusReadOnly;
  const detailsOpen = detailsDialog.value && !readOnly;
  const lifecycleBusy =
    commands.updateState.isLoading ||
    commands.validateState.isLoading ||
    commands.publishState.isLoading;
  const navigationBusy = lifecycleBusy || (detailsDialog.value && detailsFormState.busy);
  const closeDetails = () => {
    setDetailsFormState({ dirty: false, busy: false });
    detailsDialog.onFalse();
  };
  const leaveGuard = useAdmissionDraftGuard({
    dirty: draft.dirty || (detailsDialog.value && detailsFormState.dirty),
    push: router.push,
    reset: () => {
      draft.resetDraft();
      detailsResetRef.current?.();
    },
    busy: navigationBusy,
  });
  const validatePreviewRef = useRef(commands.validateDraftPreview);
  const cancelPreviewRef = useRef(commands.cancelDraftPreview);
  const publishingRef = useRef(commands.publishState.isLoading);
  publishingRef.current = commands.publishState.isLoading;
  const canPreview =
    !readOnly && !detailsOpen && workflow?.id === workflowId && Boolean(draft.loadedStamp);
  const draftGraphKey = JSON.stringify([
    draft.defaultInquiryFormDefinitionId,
    draft.stages,
    draft.transitions,
  ]);
  validatePreviewRef.current = commands.validateDraftPreview;
  cancelPreviewRef.current = commands.cancelDraftPreview;

  useEffect(() => {
    if (!canPreview) return undefined;
    const timer = window.setTimeout(() => {
      if (!publishingRef.current) validatePreviewRef.current();
    }, 400);
    return () => {
      window.clearTimeout(timer);
      cancelPreviewRef.current();
    };
  }, [canPreview, draftGraphKey, workflowId]);

  if (workflowQuery.isLoading) {
    return <WorkflowBuilderPageState state="loading" />;
  }
  if (workflowQuery.isError || !workflow) {
    return <WorkflowBuilderPageState state="error" onRetry={() => workflowQuery.refetch()} />;
  }
  if (detailsOpen && !draft.loadedStamp) {
    return <WorkflowBuilderPageState state="loading" />;
  }
  const canPublishCurrent = canPublish && isAdmissionWorkflowPublishable(workflow.status);
  const finalStageError = getWorkflowFinalStageError(draft.stages, draft.transitions);
  const requestPublish = async (journeyReady: boolean) => {
    if (!canPublishCurrent || !journeyReady || finalStageError) return;
    if (workflow.version > 1) {
      if (preparingReview.current || publicationReview.value) return;
      preparingReview.current = true;
      commands.cancelDraftPreview();
      try {
        const result = await commands.validateSavedWorkflow(false);
        if (result?.isValid) publicationReview.onTrue();
      } finally {
        preparingReview.current = false;
      }
      return;
    }
    const published = await commands.publish();
    if (published) router.push(returnTo);
  };
  const openAddTransition = (stage: AdmissionWorkflowStage) => {
    if (
      readOnly ||
      stage.isTerminalStage ||
      commands.updateState.isLoading ||
      commands.publishState.isLoading
    )
      return;
    const outgoing = draft.transitions.filter((item) => item.fromStageId === stage.id);
    if (outgoing.some((item) => item.isDefault)) return;
    if (!draft.addStage(stageTypesQuery.data ?? [])) {
      shikshaMitraToast.warning({
        message: 'No selectable stage type is available for the next stage.',
      });
      return;
    }
    setPendingRouteSourceId(stage.id);
    setInsertionSourceLocked(true);
  };
  const openEditTransition = (transition: AdmissionWorkflowTransition) => {
    draft.setEditingTransition(transition);
    draft.setTransitionDrawerOpen(true);
  };
  const openDetails = () => {
    if (readOnly || lifecycleBusy) return;
    const details = commands.getCurrentDetails();
    if (!details) return;
    setDetailsInitialValues({
      name: details.name,
      code: details.code,
      description: details.description,
      registrationFormDefinitionId: currentRegistrationFormDefinitionId,
      defaultInquiryFormDefinitionId: draft.defaultInquiryFormDefinitionId,
    });
    detailsDialog.onTrue();
  };

  return (
    <Box
      sx={{
        minWidth: 0,
        minHeight: 0,
        display: 'flex',
        flexDirection: 'column',
        gap: 1.5,
        height: 1,
      }}
    >
      <WorkflowBuilderHeader
        workflow={workflow}
        detailsOpen={detailsOpen}
        afterBreadcrumb={
          !readOnly && !detailsOpen ? (
            <WorkflowSetupProgress onBackToDetails={openDetails} disabled={lifecycleBusy} />
          ) : undefined
        }
        readOnlyReason={statusReadOnly ? 'status' : !canEdit ? 'permission' : undefined}
        backDisabled={navigationBusy}
        onBack={
          !detailsOpen && !readOnly
            ? openDetails
            : () => leaveGuard.requestNavigation(() => router.push(returnTo))
        }
      >
        {!detailsOpen && (
          <WorkflowBuilderCanvas
            dirty={draft.dirty}
            canUndo={draft.canUndo}
            canRedo={draft.canRedo}
            onUndo={draft.undo}
            onRedo={draft.redo}
            footerActions={(journeyReady) => (
              <WorkflowLifecycleActions
                dirty={draft.dirty}
                readOnly={readOnly}
                canPublish={canPublishCurrent}
                saving={commands.updateState.isLoading && !commands.publishState.isLoading}
                validating={commands.validateState.isLoading}
                publishing={commands.publishState.isLoading}
                finalStageError={finalStageError}
                journeyReady={journeyReady}
                reviewVersion={workflow.version > 1}
                onSave={commands.saveDraft}
                onPublish={() => requestPublish(journeyReady)}
              />
            )}
            stages={draft.stages}
            transitions={draft.transitions}
            readOnly={readOnly || lifecycleBusy}
            loadingStageTypes={stageTypesQuery.isLoading}
            issuesByStage={draft.issuesByStage}
            hasBlockingIssues={draft.validation?.isValid === false}
            validationFailed={
              canPreview && !draft.validation && Boolean(commands.validatePreviewState?.isError)
            }
            onRetryValidation={commands.validateDraftPreview}
            pendingValidation={
              canPreview && !draft.validation && !commands.validatePreviewState?.isError
            }
            workflowIssues={draft.validation?.issues.filter(
              (issue) =>
                issue.severity === 0 &&
                !draft.stages.some((stage) => stage.id === issue.stageId) &&
                !draft.transitions.some((route) => route.id === issue.transitionId)
            )}
            onAddStage={() => {
              if (!draft.addStage(stageTypesQuery.data ?? [])) return;
              setPendingRouteSourceId(
                getDefaultStageInsertionSource(draft.stages, draft.transitions)
              );
              setInsertionSourceLocked(false);
            }}
            onEditStage={(stage) => {
              setPendingRouteSourceId(null);
              setInsertionSourceLocked(false);
              draft.setEditingStage(stage);
              draft.setStageDrawerOpen(true);
            }}
            onFixConnections={draft.fixConnections}
            onDeleteStage={draft.setStageToDelete}
            onAddTransition={openAddTransition}
            onEditTransition={openEditTransition}
          />
        )}
      </WorkflowBuilderHeader>
      <AdmissionWorkflowDialog
        inline
        open={detailsOpen}
        onClose={closeDetails}
        saving={commands.updateState.isLoading}
        resetFormRef={detailsResetRef}
        onFormStateChange={setDetailsFormState}
        currentJourney={{ stages: draft.stages, transitions: draft.transitions }}
        initialRegistrationForm={registrationFormQuery.data}
        fetchRegistrationForms={fetchRegistrationForms}
        title="Edit Workflow Name and Description"
        continueLabel={finalStageError || draft.validation?.isValid !== true ? 'Continue' : undefined}
        initialValues={
          detailsInitialValues ?? {
            name: workflow.name,
            code: workflow.code,
            description: workflow.description,
            registrationFormDefinitionId: currentRegistrationFormDefinitionId,
            defaultInquiryFormDefinitionId: draft.defaultInquiryFormDefinitionId,
          }
        }
        onSave={async (details) => {
          const saved = await commands.saveDetails(details);
          setDetailsInitialValues({
            name: saved.name,
            code: saved.code,
            description: saved.description,
          });
        }}
      />
      <WorkflowStandardTemplateDialog
        open={standardTemplateDialog.value && !readOnly}
        initialTemplateId={findMatchingWorkflowTemplate(draft.stages)}
        initialInquiryFormDefinitionId={draft.defaultInquiryFormDefinitionId}
        initialInquiryForm={defaultInquiryFormQuery.data}
        initialRegistrationFormDefinitionId={currentRegistrationFormDefinitionId}
        initialRegistrationForm={registrationFormQuery.data}
        fetchInquiryForms={fetchInquiryForms}
        fetchRegistrationForms={fetchRegistrationForms}
        onClose={standardTemplateDialog.onFalse}
        onApply={(templateId, formDefinitionId, inquiryFormDefinitionId) => {
          if (!readOnly)
            draft.applyWorkflowTemplate(templateId, formDefinitionId, inquiryFormDefinitionId);
        }}
        onOpenFormBuilder={() =>
          leaveGuard.requestNavigation(() => router.push(studentPaths.enrollment.settings.forms))
        }
      />
      <WorkflowBuilderEditors
        stageOpen={draft.stageDrawerOpen}
        transitionOpen={draft.transitionDrawerOpen}
        editingStage={draft.editingStage}
        editingTransition={draft.editingTransition}
        stageToDelete={draft.stageToDelete}
        stages={draft.stages}
        transitions={draft.transitions}
        stageTypes={stageTypesQuery.data ?? []}
        forms={publishedFormsQuery.data?.items ?? []}
        readOnly={readOnly || lifecycleBusy}
        insertionSourceId={pendingRouteSourceId}
        insertionSourceLocked={insertionSourceLocked}
        onChangeInsertionSource={setPendingRouteSourceId}
        onCloseStage={() => {
          draft.setStageDrawerOpen(false);
          draft.setEditingStage(null);
          setPendingRouteSourceId(null);
          setInsertionSourceLocked(false);
        }}
        onCloseTransition={() => {
          draft.setTransitionDrawerOpen(false);
          draft.setEditingTransition(null);
        }}
        onCloseDelete={() => draft.setStageToDelete(null)}
        onSaveStage={(stage) => {
          const saved = draft.saveStage(
            stage,
            !pendingRouteSourceId,
            pendingRouteSourceId ?? undefined
          );
          if (saved) setPendingRouteSourceId(null);
          return saved;
        }}
        onSaveTransition={draft.saveTransition}
        onDeleteStage={draft.deleteStage}
      />
      <WorkflowSidePanel
        panel={readOnly && draft.sidePanel === 'preview' ? null : draft.sidePanel}
        workflow={workflow}
        stages={draft.stages}
        transitions={draft.transitions}
        stageTypes={stageTypesQuery.data}
        versions={versionsQuery.data}
        versionsLoading={versionsQuery.isFetching}
        versionsError={versionsQuery.isError}
        onRetryVersions={() => versionsQuery.refetch()}
        canCreateVersion={canCreateVersion}
        governanceLoading={false}
        onClose={() => draft.setSidePanel(null)}
      />
      {publicationReview.value && canPublishCurrent && (
        <AdmissionPublicationReview
          kind="workflows"
          draftId={workflow.id}
          name={workflow.name}
          onClose={publicationReview.onFalse}
          onApplied={() => router.push(returnTo)}
        />
      )}
      {leaveGuard.confirmation}
    </Box>
  );
}
