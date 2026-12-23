'use client';

import type { Ref } from 'react';
import type { RootState } from 'src/redux/store';

import { api } from 'src/redux/service';
import { createPortal } from 'react-dom';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { fDateTime } from 'src/utils/format-time';
import { Scrollbar } from 'src/components/scrollbar';
import { useRef, useState, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { financeModuleType } from 'src/redux/tagTypes';
import { shikshaMitraToast } from 'src/components/toast';
import CustomTooltip from 'src/components/custom-tooltip';
import { EmptyContent } from 'src/components/empty-content';
import { hasGrantedPermission } from 'src/utils/permissions';
import { StudentFeedback } from 'src/components/student-feedback';
import { DetailGrid, DetailField } from 'src/components/detail-view';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { FormSectionCard, FormSectionHeader } from 'src/components/form-section-card';
import { Box, Stack, Button, Divider, Skeleton, IconButton, Typography } from '@mui/material';
import {
  useGetAdmissionFeeSelectionQuery,
  useConfirmAdmissionFeeSelectionOnboardingMutation,
} from 'src/redux/student/admissions/admission-fee-selection-api';

import { AdmissionDialogTitle } from '../admission-dialog-title';
import { restoreAdmissionAssignmentDraft } from './admission-assignment-editor';
import { useAdmissionPaymentDraft } from './admission-payment-drafts';
import { AdmissionFeeHeads } from './admission-fee-selection-summary';
import { ADMISSION_DATE_TIME_FORMAT } from '../admission-date-formats';
import AdmissionFeeCollectionPanel from './admission-fee-collection-panel';
import { AdmissionFeeSelectionEditor } from './admission-fee-selection-editor';
import { AdmissionFormToolbarIcon } from '../form-print/admission-form-toolbar-icon';
import { AdmissionConfirmedFeeStructure } from './admission-confirmed-fee-structure';
import { getAdmissionFeeCollectionAccess } from './admission-fee-collection-permissions';
import { ADMISSION_APPLICATION_PERMISSIONS } from '../admission-application-permissions';
import { useApplicationStageReadiness } from '../application-detail/application-stage-readiness';

import type { ConfirmedAdmissionAssignmentDraft } from './admission-assignment-editor';
import type { AdmissionFeeSelectionEditorState } from './admission-fee-selection-editor';
import type { ApplicationStageReadinessHandler } from '../application-detail/application-stage-readiness';

type Props = {
  applicationId: string;
  mode?: 'admissions' | 'onboarding';
  canConfirm?: boolean;
  outlined?: boolean;
  canContinue?: boolean;
  completionStageId?: string;
  completionReason?: string | null;
  currentStageName?: string;
  continuing?: boolean;
  onContinue?: () => void;
  onCollectLater?: () => void;
  saveJoiningDateBeforeDeferralRef?: Ref<() => Promise<void>>;
  onCollectionOpenChange?: (open: boolean) => void;
  editorBlocked?: boolean;
  onEditorStateChange?: (state: AdmissionFeeSelectionEditorState) => void;
  compact?: boolean;
  showStageTitle?: boolean;
  headerActions?: HTMLElement | null;
  stageHeadingActions?: HTMLElement | null;
  readOnly?: boolean;
  onReadinessChange?: ApplicationStageReadinessHandler;
};
const readPermissions = [
  'Students.Admissions.Applicants.View',
  ADMISSION_APPLICATION_PERMISSIONS.view,
  'Students.Onboarding.View',
];

const paymentScrollProps = {
  fillContent: true,
  slotProps: { contentWrapper: { overscrollBehaviorY: 'contain' } },
  sx: { flex: '1 1 0', border: 1, borderColor: 'divider', borderRadius: 1.5 },
} as const;

export function useFeeSelectionEditorState(
  onStateChange?: (state: AdmissionFeeSelectionEditorState) => void
) {
  const [state, setState] = useState<AdmissionFeeSelectionEditorState>({
    dirty: false,
    busy: false,
  });
  const update = useCallback(
    (next: AdmissionFeeSelectionEditorState) => {
      setState(next);
      onStateChange?.(next);
    },
    [onStateChange]
  );
  return { state, update, blocked: state.dirty || state.busy };
}

export default function AdmissionFeeSelectionPanel({
  applicationId,
  mode = 'admissions',
  canConfirm = true,
  outlined = false,
  canContinue = false,
  completionStageId,
  completionReason,
  currentStageName,
  continuing = false,
  onContinue,
  onCollectLater,
  saveJoiningDateBeforeDeferralRef,
  onCollectionOpenChange,
  editorBlocked = false,
  onEditorStateChange,
  compact = false,
  showStageTitle = true,
  headerActions,
  stageHeadingActions,
  readOnly = false,
  onReadinessChange,
}: Props) {
  const dispatch = useDispatch();
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const workspaceLayout = compact && mode === 'admissions';
  const paymentStage = workspaceLayout || Boolean(completionStageId);
  const historicalPayment = mode === 'admissions' && paymentStage && readOnly;
  const draftScope = completionStageId
    ? JSON.stringify([applicationId, completionStageId])
    : undefined;
  const scrollElement = useRef<HTMLDivElement>(null);
  const collectionNoticeShown = useRef<string | null>(null);
  const structureToggle = useRef<HTMLButtonElement>(null);
  const [expandedStructure, setExpandedStructure] = useState<string>();
  const [structureActionsElement, setStructureActionsElement] = useState<HTMLDivElement | null>(
    null
  );
  const [collectionActionsElement, setCollectionActionsElement] = useState<HTMLDivElement | null>(
    null
  );
  const [inlineAmountsElement, setInlineAmountsElement] = useState<HTMLDivElement | null>(null);
  const canRead = hasGrantedPermission(permissions, readPermissions);
  const query = useGetAdmissionFeeSelectionQuery(applicationId, {
    skip: !applicationId || !canRead,
  });
  const [editing, setEditing] = useState<boolean>();
  const [confirmedDraft, setConfirmedDraft] = useState<ConfirmedAdmissionAssignmentDraft>();
  const [confirmedAssignment, setConfirmedAssignment] = useAdmissionPaymentDraft(
    draftScope,
    'confirmedAssignment'
  );
  const [collectionOpen, setCollectionOpen] = useState(false);
  const collectionOpenChanged = useCallback(
    (open: boolean) => {
      setCollectionOpen(open);
      onCollectionOpenChange?.(open);
    },
    [onCollectionOpenChange]
  );
  const [confirm, confirmState] = useConfirmAdmissionFeeSelectionOnboardingMutation();
  const [confirmationError, setConfirmationError] = useState<string>();
  const state = query.currentData;
  const canEdit =
    !readOnly &&
    mode === 'admissions' &&
    state?.canEdit &&
    hasGrantedPermission(permissions, ADMISSION_APPLICATION_PERMISSIONS.manage);
  const openByDefault =
    canEdit &&
    state?.available &&
    !state.selection &&
    !query.isError &&
    completionStageId !== undefined &&
    completionStageId === state.ownerStageId;
  // Keep the draft open through later query updates and respect an explicit close.
  if (editing === undefined && openByDefault) setEditing(true);
  const showEditor = canEdit && (editing ?? openByDefault);

  useApplicationStageReadiness(onReadinessChange, {
    stageId: completionStageId ?? '',
    canComplete: Boolean(
      canRead &&
      !readOnly &&
      !showEditor &&
      state?.selection &&
      (mode !== 'admissions' || state.paymentCompletion?.canComplete === true) &&
      !collectionOpen &&
      !query.isError &&
      (!completionStageId || state.currentStageId === completionStageId)
    ),
    // The inline editor must stay interactive; editing blocks completion, not the workspace.
    busy: query.isFetching || continuing,
    concurrencyStamp: state?.concurrencyStamp,
  });

  if (!canRead || !applicationId) return null;
  if (query.isLoading || (!state && query.isFetching))
    return mode === 'onboarding' ? (
      <Stack role="status" aria-label="Loading Fee Structure" spacing={0.5}>
        <Skeleton variant="text" width={148} height={28} />
        <Skeleton variant="text" width="60%" height={22} />
        <Skeleton variant="text" width="42%" height={18} />
        <Skeleton variant="rounded" height={44} sx={{ mt: 1 }} />
      </Stack>
    ) : workspaceLayout ? (
      <Stack role="status" aria-label="Loading Fee Structure" spacing={1.5} sx={{ flex: 1 }}>
        {showStageTitle && <Typography variant="subtitle1">Payment</Typography>}
        <Stack
          spacing={1.5}
          sx={{ p: 2, flex: 1, border: 1, borderColor: 'divider', borderRadius: 1.5 }}
        >
          <Skeleton variant="text" width="30%" />
          <Skeleton variant="rounded" height={80} />
        </Stack>
      </Stack>
    ) : (
      <Box aria-label="Loading Fee Structure">
        <Skeleton height={90} />
      </Box>
    );
  if (!state)
    return (
      <Stack spacing={1.5} sx={{ flex: workspaceLayout ? 1 : undefined }}>
        {workspaceLayout && showStageTitle && <Typography variant="subtitle1">Payment</Typography>}
        <StudentFeedback
          notificationKey="STU-0349"
          presentation="toast"
          severity="error"
          toastAction={
            <Button size="small" onClick={() => query.refetch()}>
              Retry
            </Button>
          }
        >
          Fee structure details could not be loaded.
        </StudentFeedback>
      </Stack>
    );
  if (
    (mode === 'onboarding' && !state.selection) ||
    (!historicalPayment && !state.available && !state.selection)
  )
    return null;

  const canConfirmSelection =
    !readOnly &&
    mode === 'onboarding' &&
    canConfirm &&
    state.canConfirmOnboarding &&
    hasGrantedPermission(permissions, 'Students.Onboarding.Add');
  const { selection } = state;
  const structureKey = selection
    ? JSON.stringify([
        applicationId,
        selection.structureId,
        selection.revisionNumber,
        selection.savedAt,
      ])
    : undefined;
  const initialDraft =
    confirmedDraft?.applicationId === applicationId && confirmedDraft.savedAt === selection?.savedAt
      ? confirmedDraft
      : confirmedAssignment && confirmedAssignment.savedAt === selection?.savedAt
        ? { ...confirmedAssignment, applicationId, date: {} }
        : restoreAdmissionAssignmentDraft(applicationId, selection);
  const showVariableAmounts = () => {
    setExpandedStructure(structureKey);
    if (scrollElement.current) scrollElement.current.scrollTop = 0;
    structureToggle.current?.focus({ preventScroll: true });
  };
  const financeAccess = getAdmissionFeeCollectionAccess(permissions);
  const hideCollection = paymentStage && showEditor;
  const changeEditing = (next: boolean) => {
    setEditing(next);
    if (scrollElement.current) scrollElement.current.scrollTop = 0;
  };
  const showCollection =
    mode === 'admissions' &&
    !readOnly &&
    (!paymentStage || Boolean(selection)) &&
    financeAccess.canView;
  const refreshInHeader =
    workspaceLayout && readOnly && !showStageTitle && headerActions !== undefined;
  const refreshInStageHeading =
    workspaceLayout && !readOnly && !showStageTitle && stageHeadingActions !== undefined;
  const refreshDisabled = query.isFetching || continuing || showEditor || collectionOpen;
  const refreshPayment = () => {
    query.refetch();
    if (showCollection) {
      dispatch(
        api.util.invalidateTags([{ type: financeModuleType.feeCollection, id: applicationId }])
      );
    }
  };
  const selectionAction = canEdit && !showEditor && (
    <Button
      size="small"
      variant={!selection ? 'contained' : 'outlined'}
      startIcon={<Iconify icon="mdi:file-document-outline" width={16} />}
      disabled={query.isFetching || query.isError || continuing || collectionOpen}
      onClick={() => changeEditing(true)}
    >
      {selection ? 'Change Fee Structure' : 'Select Fee Structure'}
    </Button>
  );
  const deferralAction = onCollectLater &&
    mode === 'admissions' &&
    !readOnly &&
    state.paymentCompletion?.canDeferCollection === true && (
      <Button
        size="small"
        variant="outlined"
        startIcon={<Iconify icon="mdi:clock-outline" width={16} />}
        disabled={
          query.isFetching || query.isError || continuing || editorBlocked || collectionOpen
        }
        onClick={onCollectLater}
        sx={{ flexShrink: 0 }}
      >
        Collect in Onboarding
      </Button>
    );
  const completionBlocker =
    mode === 'admissions' && !readOnly && !showEditor ? state.paymentCompletion?.blocker : null;
  const showCompletionBlocker =
    completionBlocker &&
    completionBlocker !== 'Record a confirmed fee payment in Finance before continuing.';
  const deferral =
    !historicalPayment || !completionStageId ||
    state.feeCollectionDeferral?.stageId === completionStageId
      ? state.feeCollectionDeferral
      : null;
  const completionNote =
    completionReason?.trim() === deferral?.reason.trim() ? undefined : completionReason?.trim();
  const paymentOutcome = (
    <>
      {historicalPayment && (deferral || completionNote) && (
        <>
          <Divider />
          <FormSectionCard
            title={deferral ? 'Deferral details' : 'Payment details'}
            titleTypographyProps={{ component: 'h4', variant: 'subtitle2' }}
            collapsible
            defaultExpanded={false}
            contentSpacing={1}
            sx={{ p: 0, border: 0, borderRadius: 0, bgcolor: 'transparent', boxShadow: 'none' }}
          >
            {deferral && (
              <DetailField label="Reason" value={deferral.reason} labelAppearance="standard" />
            )}
            {completionNote && (
              <DetailField
                label="Stage completion note"
                value={completionNote}
                labelAppearance="standard"
              />
            )}
          </FormSectionCard>
        </>
      )}
      {!historicalPayment && deferral && (
        <StudentFeedback notificationKey="STU-0352" presentation="inline" severity="info">
          <Stack spacing={0.5}>
            <Typography variant="subtitle2">Collection Deferred to Onboarding</Typography>
            <Typography variant="body2" sx={{ overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>
              {deferral.reason}
            </Typography>
            <Typography variant="caption">
              {fDateTime(deferral.deferredAt, ADMISSION_DATE_TIME_FORMAT)}
            </Typography>
          </Stack>
        </StudentFeedback>
      )}
      {mode === 'admissions' && state.paymentCompletion?.status === 'financeCleared' && (
        <StudentFeedback notificationKey="STU-0353" presentation="inline" severity="success">
          Finance confirms no outstanding amount. No further payment is required.
        </StudentFeedback>
      )}
    </>
  );

  return (
    <Box
      component="section"
      aria-label={workspaceLayout ? 'Payment' : 'Fee Structure'}
      sx={{
        minWidth: 0,
        ...(workspaceLayout && { display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }),
        ...(outlined &&
          !compact && { p: 2.5, mb: 2, border: 1, borderColor: 'divider', borderRadius: 2 }),
      }}
    >
      {refreshInHeader &&
        headerActions &&
        createPortal(
          <AdmissionFormToolbarIcon
            label="Refresh payment"
            icon={GlobalIcons.refresh}
            disabled={refreshDisabled}
            loading={query.isFetching}
            onClick={refreshPayment}
          />,
          headerActions
        )}
      {refreshInStageHeading &&
        stageHeadingActions &&
        createPortal(
          <Stack
            role="group"
            aria-label="Payment stage actions"
            direction="row"
            alignItems="center"
            spacing={1}
          >
            <CustomTooltip title="You can continue after a confirmed payment or when Finance verifies there is no amount due. If available, you can defer collection to Onboarding by providing a reason.">
              <IconButton
                size="small"
                color="info"
                aria-label="Fee Structure Information"
                sx={{ width: { xs: 44, sm: 30 }, height: { xs: 44, sm: 30 } }}
              >
                <Iconify icon="mdi:information-outline" width={16} />
              </IconButton>
            </CustomTooltip>
            <Button
              size="small"
              variant="outlined"
              startIcon={<Iconify icon={GlobalIcons.refresh} width={16} />}
              disabled={refreshDisabled}
              onClick={refreshPayment}
            >
              Refresh
            </Button>
          </Stack>,
          stageHeadingActions
        )}
      <Stack
        spacing={compact ? 1 : 1.5}
        useFlexGap
        sx={{ flex: workspaceLayout ? 1 : undefined, minHeight: 0 }}
      >
        {!refreshInHeader && !refreshInStageHeading && (
          <Stack
            direction={workspaceLayout ? 'row' : { xs: 'column', sm: 'row' }}
            alignItems={workspaceLayout ? 'center' : undefined}
            justifyContent={showStageTitle ? 'space-between' : 'flex-end'}
            spacing={1}
            sx={workspaceLayout ? { flexShrink: 0 } : undefined}
          >
            <Stack direction="row" spacing={0.5} alignItems="center">
              {showStageTitle && (
                <Typography variant="subtitle1">
                  {workspaceLayout ? 'Payment' : 'Fee Structure'}
                </Typography>
              )}
              {mode === 'admissions' && (
                <CustomTooltip title="You can continue after a confirmed payment or when Finance verifies there is no amount due. If available, you can defer collection to Onboarding by providing a reason.">
                  <IconButton
                    size="small"
                    color="info"
                    aria-label="Fee Structure Information"
                    sx={{ width: { xs: 44, sm: 30 }, height: { xs: 44, sm: 30 } }}
                  >
                    <Iconify icon="mdi:information-outline" width={16} />
                  </IconButton>
                </CustomTooltip>
              )}
            </Stack>
            <Stack direction="row" spacing={1}>
              {mode === 'admissions' && (
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<Iconify icon="mdi:refresh" width={16} />}
                  disabled={refreshDisabled}
                  onClick={refreshPayment}
                >
                  Refresh
                </Button>
              )}
              {!workspaceLayout && selectionAction}
            </Stack>
          </Stack>
        )}
        {query.isError && (
          <StudentFeedback
            notificationKey="STU-0350"
            presentation="toast"
            severity="error"
            toastAction={
              <Button size="small" onClick={() => query.refetch()}>
                Retry
              </Button>
            }
          >
            Fee structure details could not be refreshed. Your unsaved selection is preserved. Retry
            before saving or confirming.
          </StudentFeedback>
        )}
        <Box
          component={workspaceLayout ? Scrollbar : 'div'}
          {...(workspaceLayout && paymentScrollProps)}
          {...(workspaceLayout && { ariaLabel: 'Scroll Payment', ref: scrollElement })}
          sx={
            workspaceLayout
              ? {
                  ...paymentScrollProps.sx,
                  ...(historicalPayment && { flex: '0 1 auto' }),
                  ...(showEditor && { border: 0 }),
                }
              : { display: 'flex', flexDirection: 'column', gap: 1.5 }
          }
        >
          <Stack
            component={workspaceLayout ? 'section' : 'div'}
            aria-label={workspaceLayout && (!selection || showEditor) ? 'Fee Structure' : undefined}
            spacing={1.5}
            useFlexGap
            sx={
              workspaceLayout
                ? {
                    p: historicalPayment ? { xs: 1.5, sm: 2 } : 2,
                    minWidth: 0,
                    ...(historicalPayment
                      ? { containerType: 'inline-size' }
                      : !selection && !showEditor && { flex: 1 }),
                  }
                : undefined
            }
          >
            {workspaceLayout && !showEditor && !selection && (
              <FormSectionHeader
                icon="mdi:file-document-outline"
                title="Fee Structure"
                titleTypographyProps={{ component: 'h3' }}
                descriptionTooltip="The fee structure determines which charges apply to this applicant."
                descriptionTooltipLabel="Fee Structure Card Information"
              />
            )}
            {showEditor ? (
              <AdmissionFeeSelectionEditor
                key={applicationId}
                state={state}
                disabled={query.isError || query.isFetching || continuing}
                continuing={continuing}
                onClose={() => changeEditing(false)}
                onEditorStateChange={onEditorStateChange}
                compact={compact}
                actionsElement={structureActionsElement}
                canViewFinance={workspaceLayout && financeAccess.canView}
                canEditFinance={financeAccess.canCollect}
                canOverridePolicies={financeAccess.canOverridePolicies}
                onDraftConfirmed={(draft) => {
                  setConfirmedDraft(draft);
                  if (draftScope && financeAccess.canCollect) {
                    setConfirmedAssignment({ savedAt: draft.savedAt, request: draft.request });
                  }
                }}
              />
            ) : query.isFetching ? (
              <Stack role="status" aria-label="Refreshing Fee Structure" aria-busy spacing={1.5}>
                <Skeleton variant="text" width="60%" height={24} />
                <Skeleton variant="text" width="75%" height={20} />
                <Stack
                  spacing={1.5}
                  sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: 1.5 }}
                >
                  <Skeleton variant="text" width={160} height={24} />
                  {[0, 1, 2].map((row) => (
                    <Stack key={row} direction="row" justifyContent="space-between" spacing={2}>
                      <Skeleton variant="text" width="60%" height={40} />
                      <Skeleton variant="text" width="20%" height={40} />
                    </Stack>
                  ))}
                </Stack>
                {workspaceLayout && (
                  <Stack
                    spacing={1.5}
                    sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: 1.5 }}
                  >
                    <Skeleton variant="text" width={148} height={24} />
                    {[0, 1, 2, 3, 4].map((row) => (
                      <Stack key={row} direction="row" justifyContent="space-between" spacing={2}>
                        <Skeleton variant="text" width="35%" height={22} />
                        <Skeleton variant="text" width="40%" height={22} />
                      </Stack>
                    ))}
                  </Stack>
                )}
              </Stack>
            ) : selection ? (
              workspaceLayout ? (
                <AdmissionConfirmedFeeStructure
                  key={`${applicationId}:${selection.savedAt}`}
                  selection={selection}
                  ownerStageName={state.ownerStageName}
                  isLocked={state.isLocked}
                  action={selectionAction}
                  expanded={expandedStructure === structureKey}
                  onExpandedChange={(expanded) =>
                    setExpandedStructure(expanded ? structureKey : undefined)
                  }
                  toggleRef={structureToggle}
                >
                  {showCollection && (
                    <Box ref={setInlineAmountsElement} sx={{ '&:empty': { display: 'none' } }} />
                  )}
                </AdmissionConfirmedFeeStructure>
              ) : (
                <>
                  <Typography variant="body2" fontWeight={600} sx={{ overflowWrap: 'anywhere' }}>
                    <AdmissionDialogTitle
                      title={`${selection.structureName} · Revision ${selection.revisionNumber}`}
                      helpLabel="Fee Selection Details"
                      helpText={`Fee structure confirmed ${fDateTime(selection.savedAt, ADMISSION_DATE_TIME_FORMAT)}${state.ownerStageName ? ` in ${state.ownerStageName}` : ''}.${state.isLocked ? ' Payment has been recorded. This fee selection is locked; ask Finance to review any adjustment or refund.' : ''}`}
                    />
                  </Typography>
                  <AdmissionFeeHeads heads={selection.heads} currency={selection.currency} />
                </>
              )
            ) : historicalPayment ? null : workspaceLayout ? (
              <EmptyContent
                title="No Fee Structure Selected"
                description={
                  readOnly
                    ? 'No fee structure was selected in this step.'
                    : completionBlocker ||
                      (canEdit
                        ? 'Select and confirm a fee structure before collecting fees.'
                        : 'An authorized admissions user must confirm a fee structure.')
                }
                sx={{ flex: 1, height: 'auto', py: 3, minWidth: 0 }}
                slotProps={{
                  img: { maxWidth: { xs: 88, sm: 192 } },
                  title: { color: 'text.primary' },
                  description: { typography: 'body2', color: 'text.secondary' },
                }}
              />
            ) : (
              <Typography variant="body2" color="text.secondary">
                {readOnly
                  ? 'No Fee Structure Was Selected in This Step.'
                  : 'Select a Fee Structure to Collect Fees Now, or Continue with a Reason to Collect Later in Onboarding.'}
              </Typography>
            )}
            {historicalPayment && !query.isFetching && (!selection || deferral) && (
              <DetailGrid desktopColumns={2} desktopMinWidth={680}>
                {!selection && (
                  <DetailField
                    label="Selected structure"
                    value="Not selected"
                    labelAppearance="standard"
                  />
                )}
                {deferral && (
                  <DetailField
                    label="Fee collection"
                    value={<Label>Deferred to Onboarding</Label>}
                    labelAppearance="standard"
                  />
                )}
              </DetailGrid>
            )}
            {workspaceLayout && selection && showCompletionBlocker && !query.isFetching && (
              <Typography variant="body2" color="text.secondary">
                {completionBlocker}
              </Typography>
            )}
            {workspaceLayout && paymentOutcome}
          </Stack>
          {showCollection && (
            <Box
              hidden={hideCollection}
              sx={workspaceLayout ? { borderTop: 1, borderColor: 'divider' } : undefined}
            >
              <AdmissionFeeCollectionPanel
                key={`${applicationId}:${selection?.savedAt ?? ''}`}
                applicationId={applicationId}
                refreshing={query.isFetching}
                disabled={
                  query.isError || query.isFetching || editorBlocked || continuing || showEditor
                }
                onOpenChange={collectionOpenChanged}
                closeOnSuccess={mode === 'admissions'}
                stretch={workspaceLayout}
                currentStageName={currentStageName}
                collectionNoticeShown={collectionNoticeShown}
                hidePastDueDateNotice={workspaceLayout}
                defaultJoiningDateToToday
                autoSaveEarlyDate
                saveJoiningDateBeforeDeferralRef={saveJoiningDateBeforeDeferralRef}
                footerAction={workspaceLayout ? deferralAction : undefined}
                actionsElement={collectionActionsElement}
                inlineAmountsElement={workspaceLayout ? inlineAmountsElement : undefined}
                expectedStructureId={selection?.structureId}
                draftScope={draftScope}
                onShowVariableAmounts={workspaceLayout ? showVariableAmounts : undefined}
                initialDraft={financeAccess.canCollect ? initialDraft : undefined}
                feeStructureKey={structureKey}
              />
            </Box>
          )}
        </Box>
        {workspaceLayout &&
          (showCollection || showEditor || (!selection && selectionAction) || deferralAction) && (
            <Box
              component="footer"
              aria-label="Payment Actions"
              sx={{
                flexShrink: 0,
                px: 1.5,
                pt: 1.5,
                pb: 1,
                borderTop: 1,
                borderColor: 'divider',
                bgcolor: 'background.paper',
              }}
            >
              <Stack
                ref={setStructureActionsElement}
                direction="row"
                spacing={1}
                useFlexGap
                flexWrap="wrap"
                justifyContent="flex-end"
                sx={{ '&:empty': { display: 'none' } }}
              >
                {!showCollection && (!showEditor || !selection) && deferralAction}
                {!selection && !showEditor && selectionAction}
              </Stack>
              {showCollection && <Box ref={setCollectionActionsElement} hidden={hideCollection} />}
            </Box>
          )}
        {!workspaceLayout && (!hideCollection || !selection) && deferralAction && (
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            justifyContent="space-between"
            alignItems={{ sm: 'center' }}
            spacing={1}
          >
            <Typography variant="body2" color="text.secondary">
              {state.hasRecordedFeePayment
                ? 'Any Unpaid Balance Remains Available for Collection in Onboarding.'
                : 'Collection Is Optional at This Stage. A Reason Is Required to Collect Later.'}
            </Typography>
            {deferralAction}
          </Stack>
        )}
        {!workspaceLayout && showCompletionBlocker && (
          <StudentFeedback notificationKey="STU-0353" presentation="inline" severity="info">
            {completionBlocker}
          </StudentFeedback>
        )}
        {!workspaceLayout && paymentOutcome}
        {onContinue && !readOnly && mode === 'admissions' && (
          <Stack spacing={1}>
            {selection && !workspaceLayout && (
              <StudentFeedback notificationKey="STU-0353" presentation="inline" severity="success">
                Fee structure confirmed.
              </StudentFeedback>
            )}
            <Button
              size="small"
              variant="contained"
              sx={{
                alignSelf: 'flex-end',
              }}
              disabled={
                !canContinue ||
                continuing ||
                showEditor ||
                !selection ||
                state.paymentCompletion?.canComplete !== true ||
                collectionOpen ||
                query.isFetching ||
                query.isError ||
                (Boolean(completionStageId) && state.currentStageId !== completionStageId)
              }
              onClick={onContinue}
            >
              {continuing ? 'Continuing...' : 'Continue'}
            </Button>
          </Stack>
        )}
        {!historicalPayment && !canEdit && !state.isLocked && mode === 'admissions' && state.ownerStageName && (
          <Typography variant="caption" color="text.secondary">
            Fee Structure Selection Is Managed In {state.ownerStageName} by authorized admissions
            staff.
          </Typography>
        )}
        {mode === 'onboarding' && selection && (
          <>
            <StudentFeedback
              notificationKey="STU-0355"
              presentation="inline"
              severity={state.onboardingConfirmed && !state.onboardingBlocker ? 'success' : 'info'}
            >
              {state.onboardingConfirmed
                ? 'The Admission Fee Selection Has Been Confirmed for Onboarding.'
                : 'Review and Confirm the Saved Admission Fee Selection Before Completing Onboarding.'}
            </StudentFeedback>
            {state.onboardingBlocker && (
              <StudentFeedback
                notificationKey="STU-0356"
                presentation="persistent"
                severity="warning"
              >
                {state.onboardingBlocker}
              </StudentFeedback>
            )}
            {confirmationError && (
              <StudentFeedback
                notificationKey="STU-0357"
                presentation="persistent"
                severity="error"
              >
                {confirmationError}
              </StudentFeedback>
            )}
            {canConfirmSelection && (
              <Button
                size="small"
                variant="contained"
                disabled={confirmState.isLoading || query.isFetching || query.isError}
                sx={{ alignSelf: 'flex-start' }}
                onClick={async () => {
                  setConfirmationError(undefined);
                  try {
                    await confirm({
                      applicationId,
                      concurrencyStamp: state.concurrencyStamp,
                    }).unwrap();
                    shikshaMitraToast.success({
                      message: 'Admission fee selection confirmed for Onboarding.',
                    });
                  } catch (error) {
                    setConfirmationError(
                      parseApiProblemDetail(error).detail ||
                        'The selection could not be confirmed. Reload and try again.'
                    );
                  }
                }}
              >
                {confirmState.isLoading ? 'Confirming…' : 'Confirm Admission Fee Selection'}
              </Button>
            )}
            {!state.onboardingConfirmed && !canConfirmSelection && !state.onboardingBlocker && (
              <Typography variant="caption" color="text.secondary">
                An authorized Student Onboarding user must confirm the saved selection.
              </Typography>
            )}
          </>
        )}
      </Stack>
    </Box>
  );
}

export { AdmissionFeeHeads } from './admission-fee-selection-summary';
