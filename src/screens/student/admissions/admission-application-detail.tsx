'use client';

import type { ReactNode } from 'react';
import type { RootState } from 'src/redux/store';

import { createPortal } from 'react-dom';
import { useSelector } from 'react-redux';
import { Label } from 'src/components/label';
import { useRouter } from 'src/routes/hooks';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { fDateTime } from 'src/utils/format-time';
import { useBoolean } from 'src/hooks/use-boolean';
import { Snackbar } from 'src/components/snackbar';
import { Scrollbar } from 'src/components/scrollbar';
import { FormSlider } from 'src/components/form-slider';
import { hasGrantedPermission } from 'src/utils/permissions';
import { LoadingButton } from 'src/components/loading-button';
import { FormBusyRegion } from 'src/components/form-busy-region';
import { StudentFeedback } from 'src/components/student-feedback';
import { skeletonReducedMotionSx } from 'src/theme/styles/skeleton';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import { useParams, usePathname, useSearchParams } from 'next/navigation';
import { studentPaths, studentPermissions } from 'src/constants/student-menu';
import StudentPhotoAvatar from 'src/screens/student/components/student-photo-avatar';
import { Box, Stack, Paper, Button, Drawer, Skeleton, Typography } from '@mui/material';
import { useStudentDrawerExit } from 'src/screens/student/components/use-student-drawer-exit';
import { useId, useRef, Suspense, useState, useEffect, useCallback, useLayoutEffect } from 'react';
import { useGetAdmissionInquiryQuery } from 'src/redux/student/admissions/admission-inquiries-api';
import { useGetAdmissionOfferingQuery } from 'src/redux/student/admissions/admission-offerings-api';
import { admissionParentRegistrationApi } from 'src/redux/student/admissions/admission-parent-registration-api';

import { AdmissionQueryError } from './admission-query-error';
import { formatAdmissionReference } from './admission-reference';
import { getAdmissionPhotoError } from './admission-profile-photo';
import { ADMISSION_DATE_TIME_FORMAT } from './admission-date-formats';
import { readAdmissionFormValue } from './admission-visibility-rules';
import { useApplicationDetail } from './application-detail/use-application-detail';
import { ApplicationHistoryView } from './application-detail/application-history-view';
import { ADMISSION_APPLICATION_PERMISSIONS } from './admission-application-permissions';
import { ApplicationManagedStages } from './application-detail/application-managed-stages';
import { ApplicationResumeJourney } from './application-detail/application-resume-journey';
import { ApplicationJourneySidebar } from './application-detail/application-journey-sidebar';
import { ApplicationActivityDrawer } from './application-detail/application-activity-drawer';
import { documentOnboardingReminder } from './document-verification/document-stage-guidance';
import { ApplicationWorkspaceActions } from './application-detail/application-workspace-actions';
import { ApplicationFinalizedActions } from './application-detail/application-finalized-summary';
import { requiresStageCompletionDetails } from './application-detail/admission-stage-completion';
import { ApplicationAdmissionsReview } from './application-detail/application-admissions-review';
import { AdmissionWorkflowRuntimeActionDialog } from './admission-workflow-runtime-action-dialog';
import { ApplicationEndJourneyDialog } from './application-detail/application-end-journey-dialog';
import { ApplicationAdmissionOverview } from './application-detail/application-admission-summary';
import { canCorrectApplicationForm } from './application-detail/application-form-correction-model';
import { ApplicationWorkspaceSkeleton } from './application-detail/application-workspace-skeleton';
import { isAdmissionApplicationNotFound } from './application-detail/application-detail-query-state';
import { AdmissionStageCompletionDialog } from './application-detail/admission-stage-completion-dialog';
import { ParentRegistrationPanel } from './application-detail/parent-registration/parent-registration-panel';
import {
  getAdmissionApplicationStatusColor,
  getAdmissionApplicationStatusLabel,
} from './application-status';
import {
  ApplicationStageHeader,
  ApplicationStageStatus,
} from './application-detail/application-stage-header';
import {
  getApplicationReturnUrl,
  getApplicationWorkspaceUrl,
  getApplicationPhaseReturnUrl,
} from './application-detail/application-return-url';
import {
  ApplicationRuntimeForm,
  ApplicationDecisionCard,
  loadApplicationRuntimeForm,
  ApplicationFormCorrectionEditor,
} from './application-detail/application-workspace-panels';
import {
  isFormStage,
  getStageGuidance,
  isAdmissionDecisionStage,
  hasManagedStageWorkspace,
  canRetrySubmittedFormHandoff,
  canCompleteStageFromProgress,
} from './application-detail/application-progress-model';

import type { ApplicationStageReadiness } from './application-detail/application-managed-stages';
import type { AdmissionFeeSelectionEditorState } from './fee-selection/admission-fee-selection-editor';

type WorkspaceView = { view: 'journey'; stageId?: string } | { view: 'history' };
type Navigation = WorkspaceView | { view: 'close' };
const cleanCorrectionDraft = { dirty: false, busy: false, unconfirmed: false };

export default function AdmissionApplicationDetailScreen({
  applicationId,
  onClose,
  presentation = 'page',
  drawerOpen = true,
  initialView = 'journey',
  onDrawerExited,
  returnTo,
}: {
  applicationId?: string;
  onClose?: () => void;
  presentation?: 'page' | 'drawer';
  drawerOpen?: boolean;
  initialView?: WorkspaceView['view'];
  onDrawerExited?: () => void;
  returnTo?: string;
} = {}) {
  const isDrawer = presentation === 'drawer';
  const { closing: drawerClosing, closeAfterExit, onExited } = useStudentDrawerExit();
  const drawerPaper = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const focusMode = useBoolean();
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const requestedReturnUrl =
    returnTo ??
    searchParams.get('returnTo') ??
    (isDrawer ? studentPaths.enrollment.pipeline : null);
  const [workspace, setWorkspace] = useState<WorkspaceView>({ view: initialView });
  const detail = useApplicationDetail(
    applicationId ?? params.id,
    workspace.view === 'journey' ? workspace.stageId : undefined,
    workspace.view
  );
  const completionDialog = useBoolean();
  const endJourneyDialog = useBoolean();
  const resumeJourneyDialog = useBoolean();
  const [resumeBusy, setResumeBusy] = useState(false);
  const [retryingFormHandoff, setRetryingFormHandoff] = useState(false);
  const activityDrawer = useBoolean();
  const [correctionDraft, setCorrectionDraft] = useState(cleanCorrectionDraft);
  const [correctionRevision, setCorrectionRevision] = useState(0);
  const [refreshingCorrection, setRefreshingCorrection] = useState(false);
  const [finalizationOpen, setFinalizationOpen] = useState(false);
  const [decisionFooter, setDecisionFooter] = useState<HTMLElement | null>(null);
  const [registrationToolbar, setRegistrationToolbar] = useState<HTMLDivElement | null>(null);
  const [registrationStatus, setRegistrationStatus] = useState<HTMLDivElement | null>(null);
  const [stageHeaderActions, setStageHeaderActions] = useState<HTMLFieldSetElement | null>(null);
  const [paymentStageActions, setPaymentStageActions] = useState<HTMLDivElement | null>(null);
  const registrationAnswers = useRef<HTMLDivElement>(null);
  const [reviewedHandIn, setReviewedHandIn] = useState<string | null>(null);
  const [decisionDraftDirty, setDecisionDraftDirty] = useState(false);
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const staffId = useSelector((state: RootState) => state.auth.user?.sub as string | undefined);
  const tenantId = useSelector(
    (state: RootState) => state.auth.user?.tenantid as string | undefined
  );
  const canViewApplicantNotes = hasGrantedPermission(
    permissions,
    'Students.Admissions.Applicants.View'
  );
  const [feeEditorState, setFeeEditorState] = useState<AdmissionFeeSelectionEditorState>({
    dirty: false,
    busy: false,
  });
  const [stageReadiness, setStageReadiness] = useState<ApplicationStageReadiness | null>(null);
  const onStageReadinessChange = useCallback((readiness: ApplicationStageReadiness) => {
    setStageReadiness((previous) =>
      previous?.stageId === readiness.stageId &&
      previous.canComplete === readiness.canComplete &&
      previous.busy === readiness.busy &&
      previous.dirty === readiness.dirty &&
      previous.documentsDeferred === readiness.documentsDeferred &&
      previous.concurrencyStamp === readiness.concurrencyStamp
        ? previous
        : readiness
    );
  }, []);
  const [panelBusy, setPanelBusy] = useState({
    decision: false,
    notes: false,
    validation: false,
    parentRegistration: false,
  });
  const onValidationBusyChange = useCallback((busy: boolean) => {
    setPanelBusy((state) => (state.validation === busy ? state : { ...state, validation: busy }));
  }, []);
  const onParentRegistrationBusyChange = useCallback((busy: boolean) => {
    setPanelBusy((state) =>
      state.parentRegistration === busy ? state : { ...state, parentRegistration: busy }
    );
  }, []);
  const onDecisionBusyChange = useCallback((busy: boolean) => {
    setPanelBusy((state) => (state.decision === busy ? state : { ...state, decision: busy }));
  }, []);
  const onNotesBusyChange = useCallback((busy: boolean) => {
    setPanelBusy((state) => (state.notes === busy ? state : { ...state, notes: busy }));
  }, []);
  const { applicationQuery, formQuery, workflowQuery } = detail;
  const isLoading = applicationQuery.isLoading || workflowQuery.isLoading;
  const refetchApplication = applicationQuery.refetch;
  const refetchForm = formQuery.refetch;
  const formUninitialized = formQuery.isUninitialized;
  const onParentRegistrationProgressChange = useCallback(() => {
    refetchApplication();
    if (!formUninitialized) refetchForm();
  }, [refetchApplication, refetchForm, formUninitialized]);
  const closedWorkspace = useRef(false);
  const openedInCurrentPhase = useRef<string | null>(null);
  useEffect(() => {
    closedWorkspace.current = false;
    openedInCurrentPhase.current = null;
    setCorrectionDraft(cleanCorrectionDraft);
  }, [applicationId, params.id]);
  const application = applicationQuery.data;
  const sourceInquiryId = application?.inquiryId ?? '';
  const canReadInquiryPhoto =
    Boolean(sourceInquiryId) &&
    !application?.studentId &&
    hasGrantedPermission(permissions, studentPermissions.enrollment.inquiries);
  const { currentData: sourceInquiry } = useGetAdmissionInquiryQuery(sourceInquiryId, {
    skip: !canReadInquiryPhoto,
  });
  const inquiryPhotoField = sourceInquiry?.formDefinition?.sections
    .flatMap((section) => section.fields)
    .find(
      (field) =>
        field.bindingType === 0 && /^Applicant\.ProfilePhoto$/i.test(field.bindingKey ?? '')
    );
  const inquiryPhoto = readAdmissionFormValue(
    sourceInquiry?.formValues?.find((answer) => answer.fieldCode === inquiryPhotoField?.code)
      ?.valueJson
  );
  const applicantPhoto =
    canReadInquiryPhoto &&
    sourceInquiry?.id === sourceInquiryId &&
    inquiryPhoto &&
    !getAdmissionPhotoError(inquiryPhoto)
      ? inquiryPhoto
      : undefined;
  const canReadOfferingContext =
    Boolean(application?.admissionOfferingId) &&
    hasGrantedPermission(permissions, studentPermissions.enrollment.settings.offerings);
  // Read the application's own Offering, never infer its academic identity from list filters.
  const offeringContext = useGetAdmissionOfferingQuery(application?.admissionOfferingId ?? '', {
    skip: !canReadOfferingContext,
  });
  const academicOffering = canReadOfferingContext ? offeringContext.currentData : undefined;
  const academicContext = [
    academicOffering?.boardName,
    academicOffering?.mediumName,
    application?.standardName || academicOffering?.standardName,
  ].filter((value): value is string => Boolean(value?.trim()));
  // Withdrawn cases belong to Applications history even when no decision stage was entered.
  const decisionWorkspace = application?.hasReachedDecision === true || application?.status === 2;
  const workspaceKnown = application?.hasReachedDecision != null || application?.status === 2;
  const returnUrl = workspaceKnown
    ? getApplicationPhaseReturnUrl(requestedReturnUrl, decisionWorkspace)
    : getApplicationReturnUrl(requestedReturnUrl);
  const form = formQuery.data;
  const workflow = workflowQuery.data;
  const currentStage = workflow?.stages.find(
    (stage) => stage.id === workflow.currentStageInstanceId
  );
  const selectedStage =
    workspace.view === 'journey'
      ? (workflow?.stages.find((stage) => stage.id === workspace.stageId) ??
        currentStage ??
        (application?.status === 3
          ? [...(workflow?.stages ?? [])].reverse().find((stage) => isAdmissionDecisionStage(stage))
          : undefined) ??
        [...(workflow?.stages ?? [])].reverse().find((stage) => stage.status >= 2))
      : undefined;
  const stageIndex = workflow?.stages.findIndex((stage) => stage.id === selectedStage?.id) ?? -1;
  const displayedApplicationId = application?.id;
  const displayedStageId = selectedStage?.id;
  const displayedStageOrder = selectedStage?.displayOrder;
  const previousStage = useRef<
    { applicationId: string; stageId: string; order: number } | undefined
  >(undefined);
  const previous = previousStage.current;
  const stageChanged =
    previous?.applicationId === displayedApplicationId && previous?.stageId !== displayedStageId;
  useLayoutEffect(() => {
    previousStage.current =
      displayedApplicationId && displayedStageId && displayedStageOrder !== undefined
        ? {
            applicationId: displayedApplicationId,
            stageId: displayedStageId,
            order: displayedStageOrder,
          }
        : undefined;
  }, [displayedApplicationId, displayedStageId, displayedStageOrder]);
  const historical = Boolean(selectedStage && selectedStage.status >= 2);
  const selectedCurrentStage = selectedStage?.id === currentStage?.id;
  const admissionsReview = selectedStage?.isAdmissionsReview === true;
  const pendingPrincipalDecision =
    workflow?.principalFinalizationRequired === true &&
    workflow.status === 0 &&
    currentStage?.stageType === 7 &&
    currentStage.isTerminalStage === true &&
    [1, 4, 6].includes(application?.status ?? -1);
  const decisionPrerequisite =
    workflow?.status === 0 &&
    !selectedCurrentStage &&
    selectedStage?.stageType === 7 &&
    selectedStage.status === 0
      ? currentStage
      : undefined;
  const decisionToasterId =
    isDrawer && decisionPrerequisite ? `${titleId}-decision-toast` : undefined;
  const showDecisionReview =
    !isLoading &&
    workspace.view === 'journey' &&
    !admissionsReview &&
    !decisionPrerequisite &&
    ((!historical && selectedStage?.stageType === 7 && selectedStage.isTerminalStage === true) ||
      (workflow?.status === 1 &&
        (!selectedStage ||
          isAdmissionDecisionStage(selectedStage) ||
          (!workspace.stageId && [3, 6, 11].includes(application?.status ?? -1)))));
  const showJourneyFooter =
    workspace.view === 'journey' &&
    !finalizationOpen &&
    !showDecisionReview &&
    !admissionsReview &&
    !decisionPrerequisite;
  const showReviewFooter =
    workspace.view === 'journey' && admissionsReview && selectedCurrentStage && !historical;
  const paymentWorkspace =
    !showDecisionReview && selectedStage?.stageType === 4 && !isFormStage(selectedStage);
  const completedPaymentStage =
    workspace.view === 'journey' && paymentWorkspace && selectedStage?.status === 2;
  const stageDraftDirty = Boolean(
    stageReadiness?.stageId === selectedStage?.id && stageReadiness?.dirty
  );
  const requiresForm = workspace.view === 'journey' && isFormStage(selectedStage);
  const registrationWorkspace = requiresForm && !showDecisionReview;
  const assessmentWorkspace =
    !showDecisionReview && !requiresForm && !historical && selectedStage?.assessmentEnabled;
  const completedFormStage = registrationWorkspace && selectedStage?.status === 2;
  const documentStageWorkspace =
    workspace.view === 'journey' &&
    !showDecisionReview &&
    !requiresForm &&
    selectedStage?.documentVerificationEnabled;
  const boundedStageWorkspace = !isLoading && (paymentWorkspace || registrationWorkspace);
  const parentRegistrationQuery =
    admissionParentRegistrationApi.endpoints.getParentRegistration.useQueryState(
      application?.id ?? '',
      { skip: !application || !requiresForm || !selectedCurrentStage || historical }
    );
  const parentRequest = parentRegistrationQuery.isError
    ? undefined
    : parentRegistrationQuery.currentData?.request;
  const parentHandIn =
    requiresForm &&
    selectedCurrentStage &&
    !historical &&
    application?.status === 0 &&
    parentRequest?.purpose === 'initial' &&
    parentRequest.status === 'ReadyForReview' &&
    parentRequest.handedInAt
      ? parentRequest
      : null;
  const parentReviewPending = Boolean(parentHandIn && reviewedHandIn !== parentHandIn.id);
  useEffect(() => {
    // Start the selected renderer alongside form data, not after that read completes.
    // The rendered dynamic panel retains the framework's chunk-error recovery.
    if (requiresForm) loadApplicationRuntimeForm().catch(() => undefined);
  }, [requiresForm]);
  const refreshingDetails = !isLoading && (applicationQuery.isFetching || workflowQuery.isFetching);
  const formLoading = requiresForm && !formQuery.isError && (formQuery.isLoading || !form);
  const applicationNotFound = isAdmissionApplicationNotFound(applicationQuery.error);
  const isError =
    applicationQuery.isError ||
    workflowQuery.isError ||
    (!isLoading && (!application || !workflow));
  // Reveal the drawer identity with its workflow so an early response cannot move the body.
  const headerPending = isDrawer && isLoading && !isError;
  const headerApplication = headerPending ? undefined : application;
  const academicContextPending =
    isDrawer && canReadOfferingContext && !academicOffering && offeringContext.isFetching;
  const workspaceBusy =
    resumeBusy ||
    correctionDraft.busy ||
    refreshingCorrection ||
    panelBusy.decision ||
    panelBusy.notes ||
    panelBusy.validation ||
    panelBusy.parentRegistration ||
    feeEditorState.busy ||
    detail.updateState.isLoading ||
    detail.submitState.isLoading ||
    detail.advanceState.isLoading ||
    detail.reopenState.isLoading ||
    detail.endJourneyState.isLoading ||
    (stageReadiness?.stageId === selectedStage?.id && Boolean(stageReadiness?.busy));
  const navigationLocked = workspaceBusy || finalizationOpen || resumeJourneyDialog.value;
  useEffect(() => {
    if (
      closedWorkspace.current ||
      (isDrawer && !drawerOpen) ||
      ((applicationId || onClose) && !isDrawer) ||
      !application ||
      !workspaceKnown ||
      navigationLocked ||
      applicationQuery.isFetching ||
      workflowQuery.isFetching ||
      isError ||
      feeEditorState.dirty ||
      decisionDraftDirty ||
      correctionDraft.dirty ||
      stageDraftDirty ||
      detail.hasUnsavedAnswers ||
      (workflow &&
        application.currentStageInstanceId !== undefined &&
        application.currentStageInstanceId !== workflow.currentStageInstanceId)
    )
      return;
    if (isDrawer) {
      const { applications, pipeline } = studentPaths.enrollment;
      if (pathname !== applications && pathname !== pipeline) return;
      if (decisionWorkspace === (pathname === applications)) {
        openedInCurrentPhase.current = application.id;
        return;
      }
      // Keep a running admission journey open through the decision handoff.
      // An application initially opened from the wrong worklist still redirects.
      if (openedInCurrentPhase.current === application.id) return;
    }
    const destination = getApplicationWorkspaceUrl(
      application.id,
      requestedReturnUrl,
      decisionWorkspace
    );
    const currentUrl = `${pathname}${searchParams.size ? `?${searchParams}` : ''}`;
    if (currentUrl !== destination) {
      if (isDrawer && drawerPaper.current) {
        closedWorkspace.current = true;
        closeAfterExit(() => router.replace(destination, { scroll: false }));
      } else {
        router.replace(destination, { scroll: false });
      }
    }
  }, [
    applicationId,
    isDrawer,
    drawerOpen,
    closeAfterExit,
    onClose,
    application,
    workspaceKnown,
    decisionWorkspace,
    navigationLocked,
    applicationQuery.isFetching,
    workflowQuery.isFetching,
    isError,
    feeEditorState.dirty,
    decisionDraftDirty,
    correctionDraft.dirty,
    stageDraftDirty,
    detail.hasUnsavedAnswers,
    workflow,
    requestedReturnUrl,
    pathname,
    searchParams,
    router,
  ]);
  const canLeaveFeeEditor =
    !feeEditorState.dirty && !stageDraftDirty && !correctionDraft.dirty && !workspaceBusy;
  const active = workflow?.status === 0 && Boolean(currentStage);
  const canSkip = Boolean(
    detail.canSkip &&
    canLeaveFeeEditor &&
    currentStage?.stageType !== 4 &&
    !currentStage?.seatStageEnabled
  );
  const refreshRegistration = () =>
    Promise.allSettled([
      applicationQuery.refetch(),
      workflowQuery.refetch(),
      formQuery.isUninitialized ? undefined : formQuery.refetch(),
    ]);
  const resetCorrection = () => {
    setCorrectionDraft(cleanCorrectionDraft);
    setCorrectionRevision((revision) => revision + 1);
  };
  const reloadCorrection = async () => {
    setRefreshingCorrection(true);
    try {
      await refreshRegistration();
      resetCorrection();
    } finally {
      setRefreshingCorrection(false);
    }
  };
  const leaveGuard = useUnsavedNavigation(
    Boolean(
      feeEditorState.dirty ||
      decisionDraftDirty ||
      stageDraftDirty ||
      correctionDraft.dirty ||
      detail.hasUnsavedAnswers
    ),
    {
      push: router.push,
      blockNavigation: navigationLocked,
      guardContextChanges: true,
      onNavigationApproved: correctionDraft.unconfirmed ? refreshRegistration : undefined,
      title: feeEditorState.dirty
        ? 'Discard Unsaved Fee Selection?'
        : 'Discard Unsaved Application Changes?',
      description:
        'Your unsaved changes will be discarded. Saved application information remains available.',
    }
  );

  const navigate = (target: Navigation) => {
    setFeeEditorState({ dirty: false, busy: false });
    setDecisionDraftDirty(false);
    setStageReadiness(null);
    setCorrectionDraft(cleanCorrectionDraft);
    if (target.view === 'close') {
      closedWorkspace.current = true;
      if (onClose) onClose();
      else router.push(returnUrl);
    } else setWorkspace(target);
  };
  const requestNavigation = (target: Navigation) => {
    if (navigationLocked) return;
    if (
      target.view === 'journey' &&
      workspace.view === 'journey' &&
      (target.stageId ?? currentStage?.id) === selectedStage?.id
    )
      return;
    leaveGuard.requestNavigation(() => {
      const proceed = () => {
        if (detail.hasUnsavedAnswers) detail.discardUnsavedAnswers();
        navigate(target);
      };
      if (isDrawer && target.view === 'close') {
        closedWorkspace.current = true;
        closeAfterExit(proceed);
      } else {
        proceed();
      }
    });
  };
  const closeDetail = () => requestNavigation({ view: 'close' });
  const stageHandler = `Handled By: ${selectedStage?.completedByName || 'Staff Name Not Recorded'}`;
  const renderRuntimeForm = (historicalReview = false) => {
    if (!application || !form) return null;
    const readOnly = historicalReview || !detail.canEdit || parentReviewPending;
    const canView = hasGrantedPermission(permissions, ADMISSION_APPLICATION_PERMISSIONS.view);
    const canManageCorrections = detail.canEdit && canView;
    const canCorrect = canManageCorrections && canCorrectApplicationForm(application, form);
    const correcting = canCorrect || correctionDraft.dirty;
    const sectionActions =
      workspace.view === 'journey' && isFormStage(selectedStage)
        ? renderManagedStages()
        : undefined;
    const resumeStepKey =
      requiresForm &&
      selectedStage &&
      (selectedCurrentStage || correcting) &&
      tenantId &&
      staffId &&
      form.formInstanceId
        ? `admission-registration-step:${JSON.stringify([
            tenantId,
            staffId,
            application.id,
            selectedStage.id,
            form.formInstanceId,
            form.formVersion,
          ])}`
        : undefined;
    const renderToolbar = (formActions: { print: ReactNode; refresh: ReactNode }) =>
      completedFormStage ? (
        stageHeaderActions &&
        createPortal(
          <>
            {formActions.print}
            {formActions.refresh}
          </>,
          stageHeaderActions
        )
      ) : registrationToolbar && !historicalReview ? (
        createPortal(
          <ParentRegistrationPanel
            placement="header"
            statusElement={registrationStatus}
            completionStatus={
              parentHandIn && (
                <Stack
                  role="status"
                  aria-label="Parent registration status"
                  direction="row"
                  spacing={1}
                  alignItems="center"
                  useFlexGap
                  flexWrap="wrap"
                >
                  <Iconify
                    icon={GlobalIcons.info}
                    width={18}
                    aria-hidden="true"
                    sx={{ color: 'info.main', flexShrink: 0 }}
                  />
                  <Typography variant="subtitle2">Completed by parent</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {fDateTime(parentHandIn.handedInAt, ADMISSION_DATE_TIME_FORMAT)}
                  </Typography>
                  <Label color="success">Ready for review</Label>
                </Stack>
              )
            }
            applicationId={application.id}
            canView={canView}
            canManage={detail.canEdit}
            disabled={navigationLocked}
            dirty={detail.hasUnsavedAnswers || correctionDraft.dirty}
            currentValues={detail.currentValues}
            onBusyChange={onParentRegistrationBusyChange}
            onProgressChange={onParentRegistrationProgressChange}
            formActions={formActions}
          />,
          registrationToolbar
        )
      ) : (
        <Stack
          role="group"
          aria-label="Registration form actions"
          direction="row"
          spacing={1}
          alignItems="center"
          justifyContent="space-between"
          useFlexGap
          flexWrap="wrap"
          sx={{ pb: 1, borderBottom: 1, borderColor: 'divider' }}
        >
          {selectedStage?.completedAt && (
            <Typography variant="body2" color="text.secondary">
              {stageHandler}
            </Typography>
          )}
          <Stack direction="row" spacing={1} sx={{ ml: 'auto' }}>
            {formActions.print}
            {formActions.refresh}
          </Stack>
        </Stack>
      );
    const runtime = correcting ? (
      <Suspense
        fallback={<ApplicationWorkspaceSkeleton layout="form" label="Loading application editor" />}
      >
        <ApplicationFormCorrectionEditor
          key={`${application.id}:${selectedStage?.id}:${correctionRevision}`}
          inline
          fixedActionFooter
          refreshing={refreshingCorrection}
          application={application}
          form={form}
          allowed={canCorrect}
          canRetry={canManageCorrections}
          blockedReason={form.correctionBlockedReason}
          resumeStepKey={resumeStepKey}
          renderToolbarActions={renderToolbar}
          sectionActions={sectionActions}
          reopen={
            !historicalReview && !selectedStage?.formStageEnabled && detail.canReopen
              ? { loading: detail.reopenState.isLoading, run: detail.reopenApplication }
              : undefined
          }
          onDraftStateChange={setCorrectionDraft}
          onClose={resetCorrection}
          onSaved={reloadCorrection}
          onRefresh={reloadCorrection}
        />
      </Suspense>
    ) : (
      <ApplicationRuntimeForm
        academicMediumId={academicOffering?.mediumId}
        compact
        fixedActionFooter
        readOnly={readOnly}
        resumeStepKey={resumeStepKey}
        application={application}
        form={form}
        values={detail.currentValues}
        errors={readOnly ? [] : detail.errors}
        fieldErrors={readOnly ? {} : detail.fieldErrors}
        saving={detail.updateState.isLoading}
        submitting={detail.submitState.isLoading}
        onChange={detail.setFieldValue}
        onBlur={detail.setFieldTouched}
        onValidateStep={detail.validateStep}
        onValidationBusyChange={onValidationBusyChange}
        onSave={detail.save}
        onRefresh={refreshRegistration}
        renderToolbarActions={renderToolbar}
        onSubmit={detail.submitApplication}
        submitLabel={parentHandIn ? 'Submit application' : undefined}
        reviewAction={
          parentHandIn &&
          parentReviewPending && (
            <Button
              type="button"
              size="small"
              variant="contained"
              color="inherit"
              startIcon={<Iconify icon={GlobalIcons.eye} width={16} />}
              disabled={navigationLocked || formQuery.isFetching}
              onClick={() => {
                setReviewedHandIn(parentHandIn.id);
                registrationAnswers.current?.focus();
              }}
            >
              Start review
            </Button>
          )
        }
        showSaveDraft={
          (detail.formStageQuery.currentData?.policy?.allowSaveAndResume ?? true) &&
          (!parentReviewPending || detail.canEdit)
        }
        canSubmitForm={
          selectedCurrentStage &&
          !parentReviewPending &&
          (detail.formStageQuery.currentData?.canSubmit ?? application.status === 0)
        }
        managedFormStage={Boolean(selectedStage?.formStageEnabled)}
        sectionActions={sectionActions}
        canReopen={detail.canReopen}
        reopening={detail.reopenState.isLoading}
        onReopen={detail.reopenApplication}
      />
    );
    return (
      <Stack
        ref={registrationAnswers}
        role={parentHandIn ? 'region' : undefined}
        aria-label={parentHandIn ? 'Registration answers' : undefined}
        tabIndex={parentHandIn ? -1 : undefined}
        sx={parentHandIn ? { flex: 1, minWidth: 0, minHeight: 0 } : { display: 'contents' }}
      >
        {runtime}
      </Stack>
    );
  };
  const canComplete =
    application &&
    canCompleteStageFromProgress(
      currentStage,
      application.status,
      detail.canAdvance && canLeaveFeeEditor
    );
  const canRetryFormHandoff = Boolean(
    selectedCurrentStage &&
    canRetrySubmittedFormHandoff(currentStage, application?.status ?? 0) &&
    canLeaveFeeEditor &&
    detail.canAdvance
  );
  const managedCanComplete = Boolean(
    selectedCurrentStage &&
    !historical &&
    detail.canAdvance &&
    canLeaveFeeEditor &&
    stageReadiness?.stageId === selectedStage?.id &&
    stageReadiness?.canComplete
  );
  const showDocumentHandover = Boolean(
    documentStageWorkspace && active && managedCanComplete && stageReadiness?.documentsDeferred
  );
  const documentHandoverId = `${titleId}-document-handover`;
  const continueAdmission = async () => {
    if (
      !canLeaveFeeEditor ||
      decisionDraftDirty ||
      detail.hasUnsavedAnswers ||
      !selectedCurrentStage ||
      !currentStage
    )
      return;
    if (canRetryFormHandoff) {
      setRetryingFormHandoff(true);
      try {
        await detail.submitApplication();
      } finally {
        setRetryingFormHandoff(false);
      }
    } else if (managedCanComplete)
      detail.advance(
        stageReadiness?.concurrencyStamp
          ? { concurrencyStamp: stageReadiness.concurrencyStamp }
          : undefined
      );
    else if (canComplete) {
      if (requiresStageCompletionDetails(currentStage)) completionDialog.onTrue();
      else detail.advance();
    }
  };
  const assessmentStageWorkspace =
    workspace.view === 'journey' && selectedStage?.assessmentEnabled && selectedStage.status < 2;
  const renderManagedStages = () =>
    application && (
      <ApplicationManagedStages
        compact
        application={application}
        workflow={workflow}
        selectedStage={selectedStage}
        documentHeaderActions={documentStageWorkspace ? stageHeaderActions : undefined}
        assessmentHeaderActions={assessmentStageWorkspace ? stageHeaderActions : undefined}
        paymentHeaderActions={completedPaymentStage ? stageHeaderActions : undefined}
        paymentStageActions={
          paymentWorkspace && !completedPaymentStage ? paymentStageActions : undefined
        }
        showStageTitle={false}
        canAdvance={detail.canAdvance && canLeaveFeeEditor && !historical && selectedCurrentStage}
        advancing={detail.advanceState.isLoading}
        showCompletionAction={false}
        onReadinessChange={onStageReadinessChange}
        onOpenAssessments={(url) => leaveGuard.requestNavigation(() => router.push(url))}
        onFeeSelectionStateChange={setFeeEditorState}
        onDeferFeeCollection={async (reason) => {
          if (!canLeaveFeeEditor || historical || !selectedCurrentStage || !detail.canAdvance)
            return false;
          return detail.advance({ reason, deferFeeCollection: true });
        }}
        onComplete={(stamp) => {
          if (canLeaveFeeEditor && !historical && selectedCurrentStage)
            detail.advance(stamp ? { concurrencyStamp: stamp } : undefined);
        }}
      />
    );
  const renderLoadedContent = () => {
    if (!application) return null;
    if (workspace.view === 'history') {
      const historyQuery = detail.formHistoryQuery;
      const formHistory = historyQuery.currentData;
      return (
        <ApplicationHistoryView
          application={application}
          workflow={workflow}
          currentStage={currentStage}
          formHistory={formHistory ?? []}
          formHistoryLoading={historyQuery.isLoading || (historyQuery.isFetching && !formHistory)}
          retryFormHistory={historyQuery.isError ? historyQuery.refetch : undefined}
          onReturnToJourney={() => requestNavigation({ view: 'journey' })}
        />
      );
    }
    const panel = {
      id: selectedStage ? `application-stage-panel-${selectedStage.id}` : undefined,
      role: 'region',
      'aria-label': selectedStage?.name ?? 'Admission Stage',
    };
    if (decisionPrerequisite) {
      const paymentPrerequisite = decisionPrerequisite.stageType === 4;
      const stepName = paymentPrerequisite ? 'Payment' : decisionPrerequisite.name;
      return (
        <Stack {...panel} spacing={1.5}>
          <ApplicationStageHeader title="Admission Decision" status={<Label>Upcoming</Label>} />
          <StudentFeedback
            notificationKey="admission-upcoming-decision"
            scopeKey={application.id}
            presentation="toast"
            severity="warning"
            toasterId={decisionToasterId}
            toastAction={
              <Button
                size="small"
                variant="outlined"
                color="inherit"
                endIcon={<Iconify icon="mdi:arrow-right" />}
                disabled={navigationLocked}
                onClick={() => requestNavigation({ view: 'journey' })}
                sx={{ flexShrink: 0, whiteSpace: 'nowrap', borderColor: 'currentColor' }}
              >
                Redirect
              </Button>
            }
          >
            {`Complete the ${stepName} step before making an admission decision.`}
          </StudentFeedback>
          <ApplicationAdmissionOverview
            application={application}
            contact={
              application.contactPhone || application.contactEmail
                ? { mobile: application.contactPhone, email: application.contactEmail }
                : undefined
            }
          />
        </Stack>
      );
    }
    const stageIsForm = isFormStage(selectedStage);
    const showStageHandler =
      !completedFormStage && Boolean(selectedStage?.completedAt) && (!stageIsForm || !form);
    const stageHeader = !showDecisionReview && selectedStage && (
      <ApplicationStageHeader
        title={
          admissionsReview
            ? 'Admissions Review'
            : completedFormStage
              ? stageHandler
              : selectedStage.name
        }
        details={
          showStageHandler && (
            <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
              {stageHandler}
            </Typography>
          )
        }
        status={
          <>
            <ApplicationStageStatus status={selectedStage.status} />
            {historical && selectedStage.completedAt && (
              <Typography variant="caption" color="text.secondary">
                {fDateTime(selectedStage.completedAt, ADMISSION_DATE_TIME_FORMAT)}
              </Typography>
            )}
          </>
        }
        actions={
          paymentWorkspace && !completedPaymentStage ? (
            <Stack
              ref={setPaymentStageActions}
              direction="row"
              alignItems="center"
              spacing={1}
              sx={{ minWidth: 0, '&:empty': { display: 'none' } }}
            />
          ) : undefined
        }
      >
        {historical && !stageIsForm && !completedPaymentStage && selectedStage.completionReason && (
          <Typography variant="body2" color="text.secondary">
            {selectedStage.completionReason}
          </Typography>
        )}
      </ApplicationStageHeader>
    );
    if (formLoading)
      return (
        <Stack {...panel} spacing={1.5}>
          {stageHeader}
          <Stack spacing={1.5} role="status" aria-label="Loading Admission Form">
            <Skeleton height={40} />
            <Skeleton variant="rounded" height={200} />
            <Skeleton variant="rounded" height={200} />
          </Stack>
        </Stack>
      );
    if (requiresForm && formQuery.isError)
      return (
        <Stack {...panel} spacing={1.5}>
          {stageHeader}
          <AdmissionQueryError onRetry={formQuery.refetch} />
        </Stack>
      );
    return (
      <Stack
        {...panel}
        spacing={1.5}
        sx={
          showDecisionReview ||
          selectedStage?.stageType === 4 ||
          isFormStage(selectedStage) ||
          assessmentWorkspace ||
          selectedStage?.documentVerificationEnabled
            ? { flex: 1, minWidth: 0, minHeight: 0 }
            : undefined
        }
      >
        {stageHeader}
        {!showDecisionReview && isFormStage(selectedStage) && renderRuntimeForm(historical)}
        {admissionsReview && selectedStage && workflow && (
          <ApplicationAdmissionsReview
            key={selectedStage.id}
            application={application}
            stage={selectedStage}
            workflow={workflow}
            canManage={detail.canAdvance}
            disabled={workspaceBusy || applicationQuery.isFetching || workflowQuery.isFetching}
            canContinue={Boolean(canComplete)}
            advancing={detail.advanceState.isLoading}
            footerElement={decisionFooter}
            onBusyChange={onDecisionBusyChange}
            onDirtyChange={setDecisionDraftDirty}
            onContinue={async () => {
              if (await detail.advance()) setWorkspace({ view: 'journey' });
            }}
            onSelectStage={(stageId) => requestNavigation({ view: 'journey', stageId })}
          />
        )}
        {!admissionsReview &&
          (showDecisionReview ||
            (!historical && isAdmissionDecisionStage(selectedStage)) ||
            (workflow?.status === 1 &&
              (!selectedStage || isAdmissionDecisionStage(selectedStage)))) && (
            <ApplicationDecisionCard
              compact
              simplified={showDecisionReview}
              stageStatus={
                isAdmissionDecisionStage(selectedStage) ? selectedStage?.status : undefined
              }
              showStageTitle={!stageHeader}
              hideFinalizedActions
              footerElement={decisionFooter}
              disabled={
                workspaceBusy ||
                detail.hasUnsavedAnswers ||
                feeEditorState.dirty ||
                stageDraftDirty ||
                (!selectedCurrentStage && workflow?.status !== 1)
              }
              navigationDisabled={navigationLocked}
              onBusyChange={onDecisionBusyChange}
              onDirtyChange={setDecisionDraftDirty}
              application={application}
              journeyCompleted={workflow?.status === 1}
              workflow={workflow}
              onSelectStage={(stageId) => requestNavigation({ view: 'journey', stageId })}
              onFinalizationOpenChange={setFinalizationOpen}
              onPrepareFinalization={
                !showDecisionReview &&
                selectedCurrentStage &&
                currentStage &&
                isAdmissionDecisionStage(currentStage) &&
                !requiresStageCompletionDetails(currentStage) &&
                detail.canAdvance &&
                canLeaveFeeEditor &&
                !detail.hasUnsavedAnswers
                  ? () => detail.advance()
                  : undefined
              }
              onFinalized={(result) => {
                if (
                  hasGrantedPermission(permissions, studentPermissions.onboarding.setup) &&
                  result.onboardingCaseId
                ) {
                  router.push(
                    `${studentPaths.onboarding.setup}?case=${encodeURIComponent(result.onboardingCaseId)}`
                  );
                  return true;
                }
                return false;
              }}
            />
          )}
        {!showDecisionReview && !isFormStage(selectedStage) && renderManagedStages()}
        {!showDecisionReview &&
          selectedStage &&
          !hasManagedStageWorkspace(selectedStage) &&
          !isFormStage(selectedStage) &&
          !isAdmissionDecisionStage(selectedStage) && (
            <StudentFeedback notificationKey="STU-0016" presentation="persistent" severity="info">
              <Typography variant="body2">
                {historical
                  ? 'The Recorded Outcome for This Step Is Available in Application History.'
                  : getStageGuidance(
                      selectedStage,
                      application.status,
                      workflow?.nextRequiredAction
                    )}
              </Typography>
            </StudentFeedback>
          )}
        {!currentStage && workflow?.status !== 1 && (
          <StudentFeedback notificationKey="STU-0017" presentation="inline" severity="info">
            No current admission task is available.
          </StudentFeedback>
        )}
        {!showDecisionReview && !historical && workflow?.status === 1 && (
          <StudentFeedback notificationKey="STU-0018" presentation="inline" severity="success">
            Admission workflow completed. The decision and full audit history remain available.
          </StudentFeedback>
        )}
      </Stack>
    );
  };
  const content = (
    <Box
      data-testid="admission-application-workspace"
      sx={{
        display: 'flex',
        flexDirection: 'column',
        flex: 1,
        height: 1,
        minHeight: 0,
        minWidth: 0,
        gap: isDrawer ? 0 : 1,
      }}
    >
      {!isDrawer && (
        <CustomBreadcrumbs
          heading={decisionWorkspace ? 'Applications' : 'Pipeline'}
          description="Review or prepare any admission stage. Continue advances the current stage when its requirements are complete."
          isBack
          onBack={closeDetail}
          backDisabled={navigationLocked}
          links={[
            { name: 'Students', href: studentPaths.dashboard },
            { name: 'Admissions', href: studentPaths.enrollment.root },
            { name: decisionWorkspace ? 'Applications' : 'Pipeline' },
          ]}
        />
      )}
      <Paper
        variant="outlined"
        data-testid="admission-connected-workspace"
        sx={{
          display: 'flex',
          flexDirection: 'column',
          flex: 1,
          minHeight: 0,
          minWidth: 0,
          overflow: 'hidden',
          ...(isDrawer && { border: 0, borderRadius: 0 }),
        }}
      >
        <Box
          component="header"
          sx={{
            display: 'grid',
            gridTemplateColumns: {
              xs: 'minmax(0, 1fr)',
              md: 'minmax(0, 1fr) minmax(0, auto)',
            },
            alignItems: isDrawer ? 'start' : 'center',
            gap: 1,
            p: { xs: 1.5, sm: 2 },
            borderBottom: 1,
            borderColor: 'divider',
            flexShrink: 0,
            bgcolor: 'background.paper',
            ...skeletonReducedMotionSx,
          }}
        >
          <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
            {headerPending ? (
              <Skeleton
                aria-hidden
                variant="circular"
                sx={{ width: { xs: 44, sm: 52 }, height: { xs: 44, sm: 52 }, flexShrink: 0 }}
              />
            ) : headerApplication ? (
              <StudentPhotoAvatar
                studentId={headerApplication.studentId}
                fallbackSrc={applicantPhoto}
                alt=""
                sx={{
                  width: { xs: 44, sm: 52 },
                  height: { xs: 44, sm: 52 },
                  flexShrink: 0,
                  bgcolor: 'background.neutral',
                  color: 'text.secondary',
                  fontSize: { xs: 14, sm: 18 },
                  fontWeight: 700,
                }}
              >
                {headerApplication.applicantName
                  ?.trim()
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((part) => part[0])
                  .join('')
                  .toUpperCase()}
              </StudentPhotoAvatar>
            ) : null}
            <Stack spacing={0.75} sx={{ minWidth: 0 }}>
              <Stack direction="row" spacing={1.5} alignItems="center" useFlexGap flexWrap="wrap">
                <Typography
                  id={titleId}
                  component="h2"
                  variant={isDrawer ? 'h6' : 'h4'}
                  sx={{ lineHeight: 1.2, overflowWrap: 'anywhere' }}
                >
                  {headerApplication?.applicantName ?? 'Application Details'}
                </Typography>
                {headerPending && (
                  <Skeleton
                    aria-hidden
                    variant="rounded"
                    width={80}
                    height={24}
                    sx={{ flexShrink: 0 }}
                  />
                )}
                {headerApplication &&
                  (refreshingDetails ? (
                    <Skeleton
                      variant="rounded"
                      width={80}
                      height={24}
                      role="status"
                      aria-label="Refreshing Application Status"
                      sx={{ flexShrink: 0 }}
                    />
                  ) : (
                    <Label
                      color={
                        pendingPrincipalDecision
                          ? 'warning'
                          : getAdmissionApplicationStatusColor(headerApplication.status)
                      }
                      sx={{ flexShrink: 0 }}
                    >
                      {pendingPrincipalDecision
                        ? 'Pending Principal Decision'
                        : getAdmissionApplicationStatusLabel(headerApplication.status)}
                    </Label>
                  ))}
              </Stack>
              {(headerPending || headerApplication) && (
                <Stack
                  direction={{ xs: 'column', sm: 'row' }}
                  useFlexGap
                  flexWrap={isDrawer ? 'nowrap' : 'wrap'}
                  alignItems={{ xs: 'flex-start', sm: 'center' }}
                  sx={{ minWidth: 0, columnGap: 2, rowGap: 0.25 }}
                >
                  {headerPending ? (
                    <Skeleton
                      aria-hidden
                      variant="text"
                      width={124}
                      height="1.125rem"
                      sx={{ maxWidth: 1 }}
                    />
                  ) : headerApplication ? (
                    <Stack
                      role="group"
                      aria-label="Application Reference"
                      direction="row"
                      spacing={0.5}
                      alignItems="baseline"
                      sx={{ minWidth: 0, maxWidth: 1 }}
                    >
                      <Typography variant="caption" color="text.secondary">
                        Application
                      </Typography>
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        noWrap={isDrawer}
                        title={
                          isDrawer
                            ? formatAdmissionReference(headerApplication.applicationNumber)
                            : undefined
                        }
                        sx={isDrawer ? undefined : { overflowWrap: 'anywhere' }}
                      >
                        {formatAdmissionReference(headerApplication.applicationNumber)}
                      </Typography>
                    </Stack>
                  ) : null}
                  {headerPending || academicContextPending ? (
                    <Skeleton
                      aria-hidden
                      variant="text"
                      width={144}
                      height="1.375rem"
                      sx={{ maxWidth: 1 }}
                    />
                  ) : academicContext.length > 0 ? (
                    <Stack
                      role="group"
                      aria-label="Application Academic Context"
                      direction="row"
                      spacing={0.75}
                      useFlexGap
                      flexWrap={isDrawer ? 'nowrap' : 'wrap'}
                      sx={(theme) => ({
                        minWidth: 0,
                        maxWidth: 1,
                        color: 'text.secondary',
                        '& > span + span::before': {
                          content: '"·"',
                          marginInlineEnd: theme.spacing(0.75),
                        },
                      })}
                    >
                      {academicContext.map((value, index) => (
                        <Typography
                          key={`${index}-${value}`}
                          variant="body2"
                          component="span"
                          noWrap={isDrawer}
                          title={isDrawer ? value : undefined}
                          sx={isDrawer ? undefined : { overflowWrap: 'anywhere' }}
                        >
                          {value}
                        </Typography>
                      ))}
                    </Stack>
                  ) : null}
                </Stack>
              )}
            </Stack>
          </Stack>
          <Stack
            direction="row"
            spacing={1}
            alignItems="center"
            justifyContent="flex-end"
            useFlexGap
            flexWrap="wrap"
            sx={{ minWidth: 0, maxWidth: 1, justifySelf: { xs: 'stretch', md: 'end' } }}
          >
            <Box ref={setRegistrationStatus} sx={{ '&:empty': { display: 'none' } }} />
            <ApplicationWorkspaceActions
              disabled={navigationLocked || isError || !headerApplication}
              closeDisabled={navigationLocked}
              canViewActivity={Boolean(
                !isError &&
                headerApplication &&
                ((canViewApplicantNotes && headerApplication.applicantId) ||
                  (headerApplication.inquiryId &&
                    hasGrantedPermission(permissions, 'Students.Admissions.Applications.View')))
              )}
              historySelected={workspace.view === 'history'}
              leadingActions={
                (completedFormStage ||
                  documentStageWorkspace ||
                  completedPaymentStage ||
                  assessmentStageWorkspace) && (
                  <Stack
                    component="fieldset"
                    ref={setStageHeaderActions}
                    disabled={navigationLocked}
                    direction="row"
                    spacing={0.75}
                    alignItems="center"
                    useFlexGap
                    sx={{ m: 0, p: 0, border: 0, minWidth: 0, '&:empty': { display: 'none' } }}
                  />
                )
              }
              onActivity={activityDrawer.onTrue}
              onHistory={() => requestNavigation({ view: 'history' })}
              focused={focusMode.value}
              onFocus={isDrawer ? focusMode.onToggle : undefined}
              onClose={closeDetail}
            />
          </Stack>
          <Box
            ref={setRegistrationToolbar}
            inert={workspaceBusy || undefined}
            sx={{
              gridColumn: '1 / -1',
              minWidth: 0,
              borderTop: 1,
              borderBottom: 1,
              borderColor: 'divider',
              py: 1,
              '&:empty': { display: 'none' },
            }}
          />
        </Box>
        <Box sx={{ display: 'flex', flex: 1, minHeight: 0, minWidth: 0, overflow: 'hidden' }}>
          <ApplicationJourneySidebar
            stages={isError ? [] : (workflow?.stages ?? [])}
            selectedStageId={selectedStage?.id}
            currentStageId={workflow?.currentStageInstanceId}
            loading={isLoading}
            busy={navigationLocked || isError || !application}
            onChange={(stageId) =>
              requestNavigation({
                view: 'journey',
                stageId: stageId === currentStage?.id ? undefined : stageId,
              })
            }
          />
          <Box
            component={boundedStageWorkspace ? 'div' : Scrollbar}
            {...(!boundedStageWorkspace && { fillContent: true })}
            sx={{
              flex: '1 1 auto',
              minHeight: 0,
              minWidth: 0,
              width: 0,
              ...(boundedStageWorkspace && { display: 'flex', flexDirection: 'column' }),
              ...(registrationWorkspace && { overflow: 'auto' }),
            }}
          >
            <Box
              sx={{
                minWidth: 0,
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                ...(registrationWorkspace && { minHeight: 0 }),
              }}
            >
              {isLoading && (
                <Box sx={{ p: { xs: 1.5, sm: 2 } }}>
                  <ApplicationWorkspaceSkeleton label="Loading Application Details" />
                </Box>
              )}
              {applicationNotFound && (
                <StudentFeedback
                  notificationKey="STU-0020"
                  presentation="persistent"
                  severity="warning"
                  action={
                    <Button color="inherit" size="small" onClick={closeDetail}>
                      {returnUrl.startsWith(studentPaths.enrollment.pipeline)
                        ? 'Back to Pipeline'
                        : returnUrl.startsWith(studentPaths.enrollment.assessments)
                          ? 'Back to Assessments'
                          : 'Back to Applications'}
                    </Button>
                  }
                >
                  This application is no longer available. It may have been removed, or the link may
                  be outdated.
                </StudentFeedback>
              )}
              {isError && !applicationNotFound && (
                <AdmissionQueryError
                  onRetry={() => {
                    applicationQuery.refetch();
                    if (requiresForm && !formQuery.isUninitialized) formQuery.refetch();
                    workflowQuery.refetch();
                  }}
                />
              )}
              {!isLoading && !isError && !applicationNotFound && (
                <Box
                  sx={{
                    flex: 1,
                    display: 'flex',
                    minWidth: 0,
                    ...(registrationWorkspace && { minHeight: 0 }),
                  }}
                >
                  <FormBusyRegion
                    fillContent
                    flattenFieldset={
                      showDecisionReview || boundedStageWorkspace || assessmentWorkspace
                    }
                    busy={workspaceBusy}
                    showOverlay={panelBusy.validation}
                    label={
                      panelBusy.validation
                        ? 'Checking form…'
                        : detail.advanceState.isLoading
                          ? 'Moving to the next admission stage…'
                          : detail.submitState.isLoading
                            ? 'Submitting application…'
                            : detail.updateState.isLoading
                              ? 'Saving registration…'
                              : 'Updating admission details…'
                    }
                  >
                    <Box
                      sx={{
                        flex: 1,
                        minWidth: 0,
                        ...(boundedStageWorkspace
                          ? {
                              px: { xs: 1.5, sm: 2 },
                              pt: { xs: 1.5, sm: 2 },
                              ...(registrationWorkspace && { minHeight: 0 }),
                            }
                          : { p: { xs: 1.5, sm: 2 } }),
                        display: 'flex',
                        flexDirection: 'column',
                      }}
                    >
                      {workflow && selectedStage && stageIndex >= 0 ? (
                        <FormSlider
                          step={stageIndex}
                          stepKey={selectedStage.id}
                          steps={workflow.stages}
                          appear={stageChanged}
                          isBackClick={Boolean(
                            previous && selectedStage.displayOrder < previous.order
                          )}
                          containerProps={{
                            sx: {
                              p: 0,
                              minWidth: 0,
                              minHeight: 0,
                              flex: 1,
                              display: 'flex',
                              flexDirection: 'column',
                              overflowX: 'clip',
                            },
                          }}
                        >
                          <Box
                            sx={{
                              flex: 1,
                              minWidth: 0,
                              minHeight: 0,
                              display: 'flex',
                              flexDirection: 'column',
                            }}
                          >
                            {renderLoadedContent()}
                          </Box>
                        </FormSlider>
                      ) : (
                        renderLoadedContent()
                      )}
                    </Box>
                  </FormBusyRegion>
                </Box>
              )}
            </Box>
          </Box>
        </Box>
        {(showDecisionReview || showReviewFooter) && (
          <Box
            ref={setDecisionFooter}
            component="footer"
            sx={{
              p: 1.5,
              ...(isDrawer &&
                application?.status === 11 && {
                  minHeight: (theme) => `calc(31px + ${theme.spacing(3)})`,
                }),
              borderTop: 1,
              borderColor: 'divider',
              bgcolor: 'background.paper',
              flexShrink: 0,
              minWidth: 0,
            }}
          />
        )}
        {showJourneyFooter && (
          <Stack
            component="footer"
            direction="row"
            spacing={1}
            justifyContent="flex-end"
            alignItems="center"
            useFlexGap
            flexWrap="wrap"
            sx={{
              px: 1.5,
              py: registrationWorkspace && !headerPending ? 1 : 1.5,
              borderTop: 1,
              borderColor: 'divider',
              bgcolor: 'background.paper',
              flexShrink: 0,
            }}
          >
            {headerPending && (
              <Skeleton aria-hidden animation={false} variant="rounded" width={100} height={30} />
            )}
            {!isLoading &&
              !isError &&
              application &&
              (application.status === 11 ? (
                <ApplicationFinalizedActions
                  application={application}
                  disabled={navigationLocked}
                />
              ) : (
                <>
                  {showDocumentHandover && (
                    <Typography
                      id={documentHandoverId}
                      variant="body2"
                      color="text.secondary"
                      sx={{ flex: '1 1 auto', minWidth: { xs: '100%', sm: 0 } }}
                    >
                      {documentOnboardingReminder}
                    </Typography>
                  )}
                  {detail.canEndJourney && (
                    <Button
                      size="small"
                      variant="outlined"
                      color="error"
                      startIcon={<Iconify icon="mdi:stop-circle-outline" />}
                      disabled={
                        workspaceBusy ||
                        feeEditorState.dirty ||
                        stageDraftDirty ||
                        detail.hasUnsavedAnswers
                      }
                      onClick={() => leaveGuard.requestNavigation(endJourneyDialog.onTrue)}
                    >
                      End Journey
                    </Button>
                  )}
                  {active && canSkip && currentStage?.allowManualSkip && (
                    <Button
                      size="small"
                      variant="outlined"
                      color="inherit"
                      disabled={navigationLocked}
                      startIcon={<Iconify icon="mdi:skip-next-outline" />}
                      onClick={() =>
                        leaveGuard.requestNavigation(() => detail.setRuntimeAction('skip'))
                      }
                    >
                      Skip Current Step
                    </Button>
                  )}
                  {application.status === 2 ? (
                    detail.canEdit && (
                      <Button
                        size="small"
                        variant="contained"
                        startIcon={<Iconify icon={GlobalIcons.retrunIcon} />}
                        disabled={
                          workspaceBusy ||
                          detail.hasUnsavedAnswers ||
                          feeEditorState.dirty ||
                          stageDraftDirty
                        }
                        onClick={resumeJourneyDialog.onTrue}
                      >
                        Resume Admission
                      </Button>
                    )
                  ) : !parentHandIn ? (
                    <LoadingButton
                      size="small"
                      variant="contained"
                      endIcon={<Iconify icon="mdi:arrow-right" />}
                      loading={detail.advanceState.isLoading || retryingFormHandoff}
                      loadingPosition="end"
                      aria-describedby={showDocumentHandover ? documentHandoverId : undefined}
                      disabled={
                        workspaceBusy ||
                        decisionDraftDirty ||
                        detail.hasUnsavedAnswers ||
                        !active ||
                        !selectedCurrentStage ||
                        historical ||
                        !(canComplete || managedCanComplete || canRetryFormHandoff)
                      }
                      onClick={continueAdmission}
                    >
                      {detail.advanceState.isLoading
                        ? 'Moving to next stage…'
                        : retryingFormHandoff
                          ? 'Continuing…'
                          : 'Continue'}
                    </LoadingButton>
                  ) : null}
                </>
              ))}
          </Stack>
        )}
      </Paper>
    </Box>
  );
  return (
    <>
      {isDrawer ? (
        <Drawer
          anchor="right"
          open={drawerOpen && !drawerClosing}
          onClose={closeDetail}
          onTransitionExited={() => {
            onExited();
            onDrawerExited?.();
          }}
          slotProps={{
            paper: {
              ref: drawerPaper,
              role: 'dialog',
              'aria-modal': true,
              'aria-labelledby': titleId,
              inert: !drawerOpen || drawerClosing || undefined,
              sx: {
                width: { xs: '100%', md: focusMode.value ? '100%' : 'min(1600px, 84vw)' },
                maxWidth: '100%',
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden',
                borderTopLeftRadius: focusMode.value ? 0 : { xs: 0, md: 2 },
                borderBottomLeftRadius: focusMode.value ? 0 : { xs: 0, md: 2 },
              },
            },
          }}
        >
          {decisionToasterId && <Snackbar id={decisionToasterId} />}
          {content}
        </Drawer>
      ) : (
        content
      )}
      {endJourneyDialog.value && application && (
        <ApplicationEndJourneyDialog
          open
          applicantName={application.applicantName}
          loading={detail.endJourneyState.isLoading}
          onClose={endJourneyDialog.onFalse}
          onSubmit={detail.endJourney}
        />
      )}
      {resumeJourneyDialog.value && application?.status === 2 && detail.canEdit && (
        <ApplicationResumeJourney
          id={application.id}
          applicationNumber={application.applicationNumber}
          applicantName={application.applicantName}
          onBusyChange={setResumeBusy}
          onClose={resumeJourneyDialog.onFalse}
          onResumed={() => {
            resumeJourneyDialog.onFalse();
            setWorkspace({ view: 'journey' });
            applicationQuery.refetch();
            workflowQuery.refetch();
          }}
        />
      )}
      {leaveGuard.confirmation}
      {application && (
        <ApplicationActivityDrawer
          open={activityDrawer.value}
          application={application}
          onClose={activityDrawer.onFalse}
          onBusyChange={onNotesBusyChange}
        />
      )}
      {completionDialog.value && currentStage && (
        <AdmissionStageCompletionDialog
          open
          stage={currentStage}
          loading={detail.advanceState.isLoading}
          onClose={completionDialog.onFalse}
          onSubmit={(reason) => detail.advance({ reason })}
        />
      )}
      {detail.runtimeAction === 'skip' && workflow && (
        <AdmissionWorkflowRuntimeActionDialog
          open
          action="skip"
          transitions={workflow.availableTransitions}
          loading={detail.advanceState.isLoading}
          onClose={() => detail.setRuntimeAction(null)}
          onSubmit={async (value) => {
            await detail.advance({ ...value, skipCurrentStage: true });
          }}
        />
      )}
    </>
  );
}
