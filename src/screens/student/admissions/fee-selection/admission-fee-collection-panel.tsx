'use client';

import type { Dayjs } from 'dayjs';
import type { RootState } from 'src/redux/store';
import type { Ref, ReactNode, RefObject } from 'react';
import type { AdmissionCollectionReceipt } from 'src/redux/student/admissions/admission-fee-collection-types';
import type { FeeCollectionAdapter } from 'src/screens/finance/FeeCollection/FeeCollectionComponent/FeeCollectionForm';

import { createPortal } from 'react-dom';
import { useSelector } from 'react-redux';
import { useRouter } from 'next/navigation';
import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { toDateOnly } from 'src/utils/date-only';
import { fDateTime } from 'src/utils/format-time';
import { useBoolean } from 'src/hooks/use-boolean';
import { fCurrency } from 'src/utils/format-number';
import CustomDialog from 'src/components/customDialog';
import { shikshaMitraToast } from 'src/components/toast';
import { StudentFeedback } from 'src/components/student-feedback';
import CustomizableTable from 'src/components/customizabaleTable';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import { Box, Stack, Button, Divider, Skeleton, Typography } from '@mui/material';
import { DetailGrid, DetailField, DetailSection } from 'src/components/detail-view';
import { FormSectionCard, FormSectionHeader } from 'src/components/form-section-card';
import { useDownloadReceiptPdfMutation } from 'src/redux/feeCollection/feeCollection';
import { useRef, useState, useEffect, useCallback, useImperativeHandle } from 'react';
import { renderUnsavedConfirmation } from 'src/components/confirm-dialog/render-unsaved-confirmation';
import FeeProrationResult from 'src/screens/finance/FeeCollection/FeeCollectionComponent/FeeProrationResult';
import FeeCollectComponentForm from 'src/screens/finance/FeeCollection/FeeCollectionComponent/FeeCollectionForm';
import { AssignmentProrationSection } from 'src/screens/finance/FeeStructureAssign/Components/AssignmentFeesAndDatesSection';
import {
  useCollectAdmissionFeeMutation,
  useGetAdmissionFeeCollectFormQuery,
  useGetAdmissionFeeReceiptPageQuery,
  useGetAdmissionFeeCollectionSummaryQuery,
  usePrepareAdmissionFeeCollectionMutation,
} from 'src/redux/student/admissions/admission-fee-collection-api';

import { useAdmissionPaymentDraft } from './admission-payment-drafts';
import { useAdmissionJoiningDate } from './use-admission-joining-date';
import { ADMISSION_DATE_TIME_FORMAT } from '../admission-date-formats';
import { AdmissionProrationFields } from './admission-proration-fields';
import { AdmissionPaymentActionRow } from './admission-payment-action-row';
import { AdmissionPaymentDisclosure } from './admission-payment-disclosure';
import StudentSetupFeeDetails from './student-setup-fee-details';
import { AdmissionFeeAmounts, useAdmissionFeeAmounts } from './admission-fee-amounts';
import { getAdmissionFeeCollectionAccess } from './admission-fee-collection-permissions';
import { AdmissionPaymentTotals, getAdmissionFeeBalance } from './admission-payment-totals';
import {
  AdmissionAssignmentEditor,
  useAdmissionAssignmentEditor,
} from './admission-assignment-editor';

import type { ConfirmedAdmissionAssignmentDraft } from './admission-assignment-editor';

type Props = {
  applicationId: string;
  disabled?: boolean;
  refreshing?: boolean;
  onOpenChange?: (open: boolean) => void;
  stretch?: boolean;
  studentSetupLayout?: boolean;
  showStageNotices?: boolean;
  showInlineHelp?: boolean;
  hidePastDueDateNotice?: boolean;
  currentStageName?: string;
  collectionNoticeShown?: RefObject<string | null>;
  defaultJoiningDateToToday?: boolean;
  autoSaveEarlyDate?: boolean;
  saveJoiningDateBeforeDeferralRef?: Ref<() => Promise<void>>;
  footerAction?: ReactNode;
  actionsElement?: HTMLElement | null;
  feeSummaryElement?: HTMLElement | null;
  inlineAmountsElement?: HTMLElement | null;
  feeStructureKey?: string;
  draftScope?: string;
  onShowVariableAmounts?: () => void;
  expectedStructureId?: string;
  initialDraft?: ConfirmedAdmissionAssignmentDraft;
  closeOnSuccess?: boolean;
};

const REGISTRATION_JOINING_DATE_BLOCKER =
  'Complete the actual joining date in the registration form before preparing fees.';
const JOINING_DATE_UNAVAILABLE_AT_STAGE = 'Joining date changes are unavailable at this stage.';
const RECEIPTS_PER_PAGE = 10;

function PaymentCollectionSection({
  framed,
  title,
  icon,
  help,
  children,
}: {
  framed: boolean;
  title: string;
  icon: string;
  help?: string;
  children: ReactNode;
}) {
  if (!framed) return <>{children}</>;

  return (
    <FormSectionCard
      aria-label={title}
      title={title}
      titleTypographyProps={{ component: 'h4' }}
      icon={icon}
      iconSize={16}
      iconContainerSize={28}
      descriptionTooltip={help}
      contentSpacing={1}
      sx={{ minWidth: 0, boxShadow: 'none' }}
    >
      {children}
    </FormSectionCard>
  );
}

const collectionGuardError = (status: number, detail: string) =>
  Object.assign(new Error(detail), { status, data: { detail } });

function FeeCollectionSkeleton({ refreshing = false }: { refreshing?: boolean }) {
  return (
    <Stack
      role="status"
      aria-label={refreshing ? 'Refreshing Fee Collection' : 'Loading Fee Collection'}
      aria-busy
      spacing={2}
      sx={{ flex: 1, minWidth: 0 }}
    >
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, minmax(0, 1fr))' },
          gap: 1.5,
        }}
      >
        {[0, 1, 2].map((column) => (
          <Stack key={column} spacing={0.5}>
            <Skeleton variant="text" width="70%" height={18} />
            <Skeleton variant="text" width="55%" height={28} />
          </Stack>
        ))}
      </Box>
      <Stack spacing={1.5}>
        <Skeleton variant="text" width={120} height={24} />
        {[0, 1, 2].map((row) => (
          <Stack key={row} direction="row" spacing={2} justifyContent="space-between">
            <Skeleton variant="text" width="45%" height={40} />
            <Skeleton variant="text" width="25%" height={40} />
          </Stack>
        ))}
      </Stack>
    </Stack>
  );
}

export default function AdmissionFeeCollectionPanel({
  applicationId,
  disabled = false,
  refreshing = false,
  onOpenChange,
  stretch = false,
  studentSetupLayout = false,
  showStageNotices = stretch,
  showInlineHelp = true,
  hidePastDueDateNotice,
  currentStageName,
  collectionNoticeShown,
  defaultJoiningDateToToday = false,
  autoSaveEarlyDate = false,
  saveJoiningDateBeforeDeferralRef,
  footerAction,
  actionsElement,
  feeSummaryElement,
  inlineAmountsElement,
  feeStructureKey,
  draftScope,
  onShowVariableAmounts,
  expectedStructureId,
  initialDraft,
  closeOnSuccess,
}: Props) {
  const router = useRouter();
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const access = getAdmissionFeeCollectionAccess(permissions);
  const summary = useGetAdmissionFeeCollectionSummaryQuery(applicationId, {
    skip: !applicationId || !access.canView,
  });
  const dialog = useBoolean();
  const [prepare, preparing] = usePrepareAdmissionFeeCollectionMutation();
  const [collect, collecting] = useCollectAdmissionFeeMutation();
  const [downloadReceipt] = useDownloadReceiptPdfMutation();
  const [formBusy, setFormBusy] = useState(false);
  const [formDirty, setFormDirty] = useState(false);
  const [openingError, setOpeningError] = useState<string>();
  const [receiptBusy, setReceiptBusy] = useState<string>();
  const [receiptHistory, setReceiptHistory] = useState<{
    applicationId: string;
    page: number;
    totalCount?: number;
  }>();
  const activeReceiptHistory =
    receiptHistory?.applicationId === applicationId ? receiptHistory : undefined;
  const receiptPage = activeReceiptHistory?.page ?? 0;
  const showingAllReceipts =
    Boolean(activeReceiptHistory) && access.canView && access.canViewReceipts;
  const receiptPageQuery = useGetAdmissionFeeReceiptPageQuery(
    {
      applicationId,
      skipCount: receiptPage * RECEIPTS_PER_PAGE,
      maxResultCount: RECEIPTS_PER_PAGE,
    },
    { skip: !applicationId || !showingAllReceipts, refetchOnMountOrArgChange: true }
  );
  const opening = useRef(false);
  const attemptedPayments = useRef(new Set<string>());
  const openChange = useRef(onOpenChange);
  openChange.current = onOpenChange;
  const form = useGetAdmissionFeeCollectFormQuery(applicationId, {
    skip: !dialog.value || !access.canCollect,
    refetchOnMountOrArgChange: true,
  });
  const close = useCallback(
    (submitted = false) => {
      if (!submitted && (formBusy || collecting.isLoading)) return;
      dialog.onFalse();
      setFormBusy(false);
      setFormDirty(false);
      onOpenChange?.(false);
    },
    [collecting.isLoading, dialog, formBusy, onOpenChange]
  );
  const closeGuard = useUnsavedNavigation(dialog.value && formDirty, {
    push: router.push,
    blockNavigation: dialog.value && (formBusy || collecting.isLoading),
    guardContextChanges: dialog.value,
    renderConfirmation: (keepEditing, discard) =>
      renderUnsavedConfirmation(keepEditing, discard, { busy: formBusy || collecting.isLoading }),
  });
  const requestClose = () => closeGuard.requestNavigation(close);
  useEffect(() => {
    if (dialog.value && !access.canCollect) {
      dialog.onFalse();
      setFormDirty(false);
      setFormBusy(false);
      onOpenChange?.(false);
    }
  }, [access.canCollect, dialog, onOpenChange]);
  useEffect(() => () => openChange.current?.(false), []);
  const state = summary.currentData;
  const refreshingCollection = refreshing || summary.isFetching;
  const variableHeads = state?.variableFeeHeads ?? [];
  const requiresVariableAmounts = variableHeads.length > 0;
  const editableDraftScope = access.canCollect ? draftScope : undefined;
  const [, setConfirmedAssignment] = useAdmissionPaymentDraft(
    editableDraftScope,
    'confirmedAssignment'
  );
  const feeAmounts = useAdmissionFeeAmounts(
    variableHeads,
    feeStructureKey ??
      JSON.stringify([applicationId, state?.structureName, state?.structureRevision]),
    editableDraftScope
  );
  const assignment = useAdmissionAssignmentEditor(
    state,
    applicationId,
    feeStructureKey,
    expectedStructureId,
    initialDraft?.request,
    editableDraftScope
  );
  const assignmentReady = assignment?.ready ?? (!state?.assignmentEditor && feeAmounts.ready);
  const variableAmountsReady = assignment?.variableAmountsReady ?? feeAmounts.ready;
  const variableFeeHeads = assignment?.variableFeeHeads ?? feeAmounts.values;
  const joiningDate = useAdmissionJoiningDate(applicationId, {
    enabled: access.canView,
    requiresVariableAmounts,
    variableFeeHeads: assignmentReady && access.canCollect ? variableFeeHeads : undefined,
    assignmentInputsReady: assignmentReady && !refreshingCollection && !summary.isError,
    assignmentConfiguration: assignment?.configuration,
    defaultToToday: defaultJoiningDateToToday,
    initialDraft: initialDraft?.date,
  });
  const [savingJoiningDate, setSavingJoiningDate] = useState(false);
  const [joiningDateSaveError, setJoiningDateSaveError] = useState<string>();
  const [lastSavedDate, setLastSavedDate] = useState<string>();
  const [collectionNotice, setCollectionNotice] = useState<string>();
  const localNoticeShown = useRef<string | null>(null);
  const noticeShown = collectionNoticeShown ?? localNoticeShown;
  const earlyDateEntry =
    autoSaveEarlyDate &&
    access.canCollect &&
    joiningDate.state?.canEdit &&
    !joiningDate.state.canPreview;
  const saveEarlyDate = useCallback(
    async (candidate: Dayjs | null) => {
      if (
        !earlyDateEntry ||
        disabled ||
        refreshingCollection ||
        opening.current ||
        !joiningDate.canSaveValue(candidate)
      )
        return;
      opening.current = true;
      setSavingJoiningDate(true);
      setJoiningDateSaveError(undefined);
      onOpenChange?.(true);
      try {
        await joiningDate.saveDate(candidate);
        if (stretch) {
          setCollectionNotice(undefined);
          shikshaMitraToast.success({ message: 'Joining date saved.' });
        } else {
          setLastSavedDate(toDateOnly(candidate));
        }
      } catch (error) {
        setJoiningDateSaveError(
          parseApiProblemDetail(error).detail ||
            'Could not save the actual joining date. Try again.'
        );
      } finally {
        opening.current = false;
        setSavingJoiningDate(false);
        onOpenChange?.(false);
      }
    },
    [disabled, earlyDateEntry, joiningDate, onOpenChange, refreshingCollection, stretch]
  );
  const savedInitialDate = useRef(false);
  useEffect(() => {
    if (
      savedInitialDate.current ||
      !initialDraft?.date.joiningDate ||
      !earlyDateEntry ||
      !joiningDate.canSaveDate ||
      disabled ||
      refreshingCollection
    )
      return;
    savedInitialDate.current = true;
    saveEarlyDate(joiningDate.value);
  }, [disabled, earlyDateEntry, initialDraft, joiningDate, refreshingCollection, saveEarlyDate]);
  useImperativeHandle(saveJoiningDateBeforeDeferralRef, () => async () => {
    if (!joiningDate.hasUnsavedDateEdit) return;
    try {
      if (!access.canCollect) throw new Error('Joining date editing is unavailable.');
      await joiningDate.saveDate();
    } catch (error) {
      throw new Error(
        parseApiProblemDetail(error).detail ||
          (error instanceof Error
            ? error.message
            : 'Could not save the actual joining date. Try again.')
      );
    }
  });
  const earlyDateNeedsSave =
    joiningDate.state?.canEdit && !joiningDate.state.canPreview && joiningDate.canSaveDate;
  const canPrepare =
    !earlyDateNeedsSave &&
    assignmentReady &&
    Boolean(state?.canCollect || joiningDate.state?.canPreview);
  const showingDatePreview = Boolean(joiningDate.state?.canPreview);
  const dateState = joiningDate.state;
  const noticeReady =
    showStageNotices &&
    Boolean(state && dateState) &&
    !refreshingCollection &&
    !summary.isError &&
    !joiningDate.query.isFetching &&
    !joiningDate.query.isError &&
    !joiningDate.stale &&
    !disabled &&
    !savingJoiningDate &&
    !joiningDate.saving &&
    !preparing.isLoading;
  let noticeMessage: string | undefined;
  if (
    noticeReady &&
    dateState &&
    !state?.isSettled &&
    access.canCollect &&
    !dialog.value &&
    (!canPrepare || joiningDate.blocked)
  ) {
    if (
      dateState.canEdit &&
      !dateState.isLocked &&
      !joiningDate.error &&
      (earlyDateNeedsSave ||
        (!joiningDate.date &&
          (showingDatePreview || state?.blocker === REGISTRATION_JOINING_DATE_BLOCKER)))
    ) {
      noticeMessage = 'Select the actual joining date to calculate fees.';
    } else if (
      currentStageName &&
      !joiningDate.date &&
      dateState.lockReason === JOINING_DATE_UNAVAILABLE_AT_STAGE
    ) {
      noticeMessage = `Complete ${currentStageName} before collecting fees.`;
    } else if (requiresVariableAmounts && !variableAmountsReady) {
      noticeMessage = 'Enter the required variable fee amounts.';
    }
  }
  useEffect(() => {
    if (!noticeReady) return;
    if (collectionNotice && collectionNotice !== noticeMessage) setCollectionNotice(undefined);
    if (!noticeMessage || noticeShown.current === applicationId) return;
    noticeShown.current = applicationId;
    setCollectionNotice(noticeMessage);
  }, [applicationId, collectionNotice, noticeMessage, noticeReady, noticeShown]);
  const activePreview = showingDatePreview ? joiningDate.preview : undefined;
  const prorationResult = showingDatePreview ? activePreview?.proration : state?.proration;
  const prorationPolicy = showingDatePreview
    ? activePreview?.prorationPolicy
    : state?.prorationPolicy;
  const feeCalculationReady = showingDatePreview
    ? Boolean(activePreview)
    : state?.totalAmount != null;
  const fullChargeNotice =
    !prorationResult && !prorationPolicy && feeCalculationReady
      ? joiningDate.date &&
        joiningDate.state?.academicYearStartDate &&
        !joiningDate.prorationPolicyEligible
        ? 'The joining date is on or before the school start date.'
        : 'No active default proration policy is configured for this academic year. Fees follow the applicable service dates and published payment terms.'
      : undefined;
  const prorationPolicyNote = feeCalculationReady
    ? 'No joining-date reduction applies to this fee calculation.'
    : 'Finance uses this default when preparing fees; its effect depends on the joining date and fee-head schedule.';
  const prepareAndOpen = async () => {
    await joiningDate.confirm();
    const prepared = await prepare({
      applicationId,
      variableFeeHeads,
      ...assignment?.configuration,
      ...(joiningDate.state?.canSelectProrationPolicy &&
        joiningDate.prorationPolicyEligible && {
          prorationPolicyVersionId: joiningDate.selectedPolicyVersionId,
        }),
    }).unwrap();
    feeAmounts.clear();
    assignment?.clear();
    setConfirmedAssignment(undefined);
    if (prepared.isSettled) {
      onOpenChange?.(false);
      await summary.refetch();
      return;
    }
    dialog.onTrue();
  };
  const open = async () => {
    if (
      opening.current ||
      preparing.isLoading ||
      disabled ||
      refreshingCollection ||
      !access.canCollect ||
      !state ||
      state?.isSettled ||
      !canPrepare ||
      joiningDate.blocked ||
      summary.isError
    )
      return;
    opening.current = true;
    setOpeningError(undefined);
    setJoiningDateSaveError(undefined);
    onOpenChange?.(true);
    try {
      await prepareAndOpen();
    } catch (error) {
      setOpeningError(
        parseApiProblemDetail(error).detail ||
          'Fees could not be prepared. Retry after refreshing the fee structure.'
      );
      onOpenChange?.(false);
    } finally {
      opening.current = false;
    }
  };
  const download = async (receipt: AdmissionCollectionReceipt) => {
    if (!access.canViewReceipts || receiptBusy) return;
    setReceiptBusy(receipt.id);
    try {
      const blob = await downloadReceipt({
        receiptId: receipt.id,
        receiptType: receipt.scope ?? 'fee',
      }).unwrap();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      try {
        anchor.href = url;
        anchor.download = `${receipt.receiptNumber.replace(/[\\/]/g, '-')}.pdf`;
        document.body.appendChild(anchor);
        anchor.click();
      } finally {
        anchor.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    } catch (error) {
      shikshaMitraToast.error({
        message:
          parseApiProblemDetail(error).detail || 'The receipt could not be downloaded. Retry.',
      });
    } finally {
      setReceiptBusy(undefined);
    }
  };
  const adapter: FeeCollectionAdapter = {
    contextKey: applicationId,
    data: form.currentData,
    isLoading: form.isLoading,
    isFetching: form.isFetching,
    error: form.error,
    refetch: form.refetch,
    collect: (input) => {
      if (!access.canCollect)
        return Promise.reject(collectionGuardError(403, 'Fee collection access is unavailable.'));
      if (
        (disabled || state?.isSettled) &&
        (!input.idempotencyKey || !attemptedPayments.current.has(input.idempotencyKey))
      )
        return Promise.reject(
          collectionGuardError(
            409,
            'Fee details must be refreshed before recording another payment.'
          )
        );
      // A lost response may already be committed. Replaying the same Finance command
      // stays safe even when the parent read needs recovery; a new payment remains blocked.
      if (input.idempotencyKey) attemptedPayments.current.add(input.idempotencyKey);
      return collect({ applicationId, input }).unwrap();
    },
    isCollecting: collecting.isLoading,
    canViewReceipts: access.canViewReceipts,
    downloadReceiptPdf: (receiptId, receiptType) => {
      if (!access.canViewReceipts)
        return Promise.reject(new Error('Receipt access is unavailable.'));
      return downloadReceipt({ receiptId, receiptType }).unwrap();
    },
  };

  if (!applicationId || !access.canView) return null;
  const panelSx = {
    p: studentSetupLayout ? { xs: 0.5, sm: 1 } : 2,
    minWidth: 0,
    ...(stretch ? { flex: 1 } : { border: 1, borderColor: 'divider', borderRadius: 1.5 }),
  };
  const header = (
    <FormSectionHeader
      icon={stretch ? 'mdi:receipt-text-outline' : undefined}
      title={
        stretch && activePreview ? (
          <Stack
            component="span"
            direction="row"
            alignItems="center"
            spacing={1}
            useFlexGap
            flexWrap="wrap"
          >
            <span>Fee Collection</span>
            <Divider orientation="vertical" flexItem aria-hidden />
            <Typography component="span" variant="caption" color="text.secondary">
              Fee preview
            </Typography>
          </Stack>
        ) : (
          'Fee Collection'
        )
      }
      titleTypographyProps={{ component: 'h3', variant: stretch ? 'subtitle1' : 'subtitle2' }}
      descriptionTooltip={
        <Box sx={{ maxWidth: '11rem' }}>
          Partial payments are allowed. The collection form lists charges and late fees separately.
          Collecting later requires a reason.
          {!showInlineHelp && fullChargeNotice && <Box sx={{ mt: 1 }}>{fullChargeNotice}</Box>}
        </Box>
      }
      descriptionTooltipLabel="Fee Collection Information"
    />
  );
  const renderActions = (
    action?: ReactNode,
    selectedTotal?: number | null,
    totalLabel?: string
  ) => {
    if (!footerAction && !action) return null;
    const actions = (
      <AdmissionPaymentActionRow selectedTotal={selectedTotal} totalLabel={totalLabel}>
        {footerAction}
        {action}
      </AdmissionPaymentActionRow>
    );
    return actionsElement ? createPortal(actions, actionsElement) : actions;
  };
  if (summary.isLoading || (!state && summary.isFetching))
    return (
      <Stack spacing={1.5} useFlexGap sx={panelSx}>
        {header}
        <FeeCollectionSkeleton />
        {renderActions()}
      </Stack>
    );
  if (!state)
    return (
      <Stack component="section" aria-label="Fee Collection" spacing={1.5} useFlexGap sx={panelSx}>
        {header}
        <StudentFeedback notificationKey="STU-0332" presentation="toast" severity="error">
          Fee collection details could not be loaded.
        </StudentFeedback>
        <Button
          size="small"
          variant="outlined"
          onClick={() => summary.refetch()}
          sx={{ alignSelf: 'flex-start' }}
        >
          Retry
        </Button>
        {renderActions()}
      </Stack>
    );
  const amount = (value: number) => fCurrency(value, { currency: state.currency });
  const selectedTotal = showingDatePreview ? activePreview?.totalAmount : state.totalAmount;
  const pinSelectedTotal = Boolean(stretch && actionsElement);
  const feeBalance = getAdmissionFeeBalance(
    state,
    activePreview,
    showingDatePreview,
    variableAmountsReady
  );
  const receipts =
    access.canViewReceipts && state.receipts.length > 0 ? (
      <Stack spacing={1.5}>
        {(state.hasMoreReceipts || showingAllReceipts) && (
          <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between">
            <Typography variant="body2" color="text.secondary">
              {showingAllReceipts ? 'Receipt history' : `Latest ${RECEIPTS_PER_PAGE} receipts`}
            </Typography>
            <Button
              size="small"
              color="inherit"
              variant="outlined"
              onClick={() =>
                setReceiptHistory(showingAllReceipts ? undefined : { applicationId, page: 0 })
              }
            >
              {showingAllReceipts ? 'Show latest receipts' : 'View all receipts'}
            </Button>
          </Stack>
        )}
        <CustomizableTable
          tableId="admission-fee-collection-receipts"
          tableTitle="Receipts"
          data={showingAllReceipts ? (receiptPageQuery.currentData?.items ?? []) : state.receipts}
          isLoading={
            showingAllReceipts && receiptPageQuery.isFetching && !receiptPageQuery.currentData
          }
          isRefreshing={
            showingAllReceipts &&
            receiptPageQuery.isFetching &&
            Boolean(receiptPageQuery.currentData)
          }
          error={showingAllReceipts ? receiptPageQuery.error : undefined}
          onRetry={showingAllReceipts ? receiptPageQuery.refetch : undefined}
          isSearch={false}
          isFilter={false}
          isPagination={showingAllReceipts}
          serverSidePagination={showingAllReceipts}
          totalCount={
            showingAllReceipts
              ? (receiptPageQuery.currentData?.totalCount ?? activeReceiptHistory?.totalCount)
              : undefined
          }
          page={receiptPage}
          rowsPerPage={RECEIPTS_PER_PAGE}
          rowsPerPageOptions={[RECEIPTS_PER_PAGE]}
          paginationDisabled={showingAllReceipts && receiptPageQuery.isFetching}
          onServerPagination={
            showingAllReceipts
              ? (page) =>
                  setReceiptHistory({
                    applicationId,
                    page,
                    totalCount: receiptPageQuery.currentData?.totalCount,
                  })
              : undefined
          }
          isShowedDense={false}
          showToolbar={false}
          wrapperProps={{ sx: { minWidth: 0, minHeight: 0 } }}
          tableContainerProps={{ sx: { minWidth: 0 }, 'aria-label': 'Fee Receipts' }}
          columns={[
            {
              id: 'receiptNumber',
              label: 'Receipt',
              filterType: 'string' as const,
              isFilter: true,
              isSort: false,
              minWidth: 140,
            },
            {
              id: 'collectedAt',
              label: 'Collected',
              filterType: 'date' as const,
              isFilter: true,
              isSort: false,
              minWidth: 160,
              render: (value) => fDateTime(value, ADMISSION_DATE_TIME_FORMAT),
            },
            {
              id: 'amount',
              label: 'Amount',
              filterType: 'number' as const,
              align: 'right',
              isFilter: true,
              isSort: false,
              render: (value) => amount(Number(value)),
            },
            {
              id: 'status',
              label: 'Status',
              filterType: 'string' as const,
              isFilter: true,
              isSort: false,
              render: (value) => (
                <Label
                  color={
                    value === 'confirmed' ? 'success' : value === 'reversed' ? 'default' : 'warning'
                  }
                >
                  {value === 'confirmed'
                    ? 'Confirmed'
                    : value === 'reversed'
                      ? 'Reversed'
                      : 'Awaiting Verification'}
                </Label>
              ),
            },
            {
              id: 'actions',
              label: 'Receipt',
              isFilter: false,
              isSort: false,
              excludeFromExport: true,
              sticky: true,
              render: (_, row) => (
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<Iconify icon="mdi:download" width={16} />}
                  disabled={Boolean(receiptBusy)}
                  loading={receiptBusy === row.id}
                  aria-label={`Download Receipt ${row.receiptNumber}`}
                  onClick={() => download(row as AdmissionCollectionReceipt)}
                >
                  Download
                </Button>
              ),
            },
          ]}
        />
      </Stack>
    ) : null;
  const editorDisabled =
    disabled ||
    refreshingCollection ||
    preparing.isLoading ||
    savingJoiningDate ||
    joiningDate.saving ||
    summary.isError ||
    dialog.value;
  const inlineEditor = assignment ? (
    <AdmissionAssignmentEditor
      controller={assignment}
      disabled={editorDisabled}
      canCollect={access.canCollect}
      total={selectedTotal}
      joiningDate={joiningDate.date}
      preview={activePreview}
      previewPending={joiningDate.previewPending}
      showFullYear={false}
      showSelectedFees={false}
    />
  ) : (
    !state.assignmentEditor &&
    requiresVariableAmounts &&
    access.canCollect && (
      <AdmissionFeeAmounts
        heads={variableHeads}
        controller={feeAmounts}
        disabled={editorDisabled}
      />
    )
  );
  const collectionBlocker =
    showStageNotices &&
    (state.blocker === 'Confirm a published fee structure before collecting fees.' ||
      state.blocker === REGISTRATION_JOINING_DATE_BLOCKER)
      ? null
      : state.blocker;
  const collectAction = state.isSettled ? (
    <Label color="success">Settled</Label>
  ) : (
    <Button
      type="button"
      size="small"
      variant="contained"
      startIcon={<Iconify icon="mdi:cash-plus" width={16} />}
      loading={preparing.isLoading || (joiningDate.saving && !savingJoiningDate)}
      disabled={
        disabled ||
        refreshingCollection ||
        savingJoiningDate ||
        !access.canCollect ||
        !canPrepare ||
        joiningDate.blocked ||
        summary.isError ||
        dialog.value
      }
      onClick={open}
      sx={{ flexShrink: 0 }}
    >
      {state.totalAmount === 0 && state.outstandingAmount === 0 && !requiresVariableAmounts
        ? 'Confirm No Payment Due'
        : 'Collect Fees'}
    </Button>
  );
  const dateInputs = (
    <>
      <Stack spacing={1.5} useFlexGap sx={{ width: 1, maxWidth: stretch ? undefined : '15rem' }}>
        <AdmissionProrationFields
          controller={joiningDate}
          compact={stretch}
          sideBySide={stretch && Boolean(assignment)}
          hidePastDueDateNotice={hidePastDueDateNotice}
          showInlineHelp={showInlineHelp}
          canOverridePolicies={access.canOverridePolicies}
          onDateCommit={earlyDateEntry ? saveEarlyDate : undefined}
          policyDisabled={disabled || preparing.isLoading || dialog.value}
          disabled={
            disabled ||
            refreshingCollection ||
            dialog.value ||
            preparing.isLoading ||
            savingJoiningDate
          }
        />
      </Stack>
      {(savingJoiningDate || (lastSavedDate && lastSavedDate === joiningDate.date)) &&
        !joiningDateSaveError && (
          <Typography variant="caption" color="text.secondary" role="status">
            {savingJoiningDate ? 'Saving joining date…' : 'Joining date saved.'}
          </Typography>
        )}
      {joiningDateSaveError && (
        <StudentFeedback
          notificationKey="admission-joining-date-save"
          presentation="persistent"
          severity="error"
        >
          {joiningDateSaveError}
          {earlyDateEntry && joiningDate.canSaveDate && !disabled && (
            <Button size="small" onClick={() => saveEarlyDate(joiningDate.value)}>
              Retry
            </Button>
          )}
        </StudentFeedback>
      )}
    </>
  );
  const dateSection = assignment ? (
    <AssignmentProrationSection>{dateInputs}</AssignmentProrationSection>
  ) : (
    <PaymentCollectionSection framed={stretch} title="Payment Details" icon="mdi:calendar-range">
      {dateInputs}
    </PaymentCollectionSection>
  );
  const placeAssignmentInStructure = Boolean(assignment && inlineAmountsElement);
  const feeBreakdown = (
    <>
      <Box sx={stretch ? { containerType: 'inline-size', minWidth: 0 } : { display: 'contents' }}>
        <Box
          sx={
            stretch
              ? {
                  display: 'grid',
                  gridTemplateColumns: 'minmax(0, 1fr)',
                  gap: 1.5,
                  ...(!studentSetupLayout && prorationResult && {
                    '@container (min-width: 760px)': {
                      gridTemplateColumns: 'minmax(0, 57fr) minmax(0, 43fr)',
                    },
                  }),
                }
              : { display: 'contents' }
          }
        >
          <PaymentCollectionSection
            framed={stretch && !studentSetupLayout}
            title="Fee Breakdown"
            icon="mdi:cash-multiple"
            help="Shows the full-year fees, reductions, credits, payments, refunds, and remaining fee balance."
          >
            <AdmissionPaymentTotals
              summary={state}
              preview={activePreview}
              usesDatePreview={showingDatePreview}
              canEnterVariableAmounts={access.canCollect}
              variableAmountsReady={variableAmountsReady}
              feeStructureExpandable={placeAssignmentInStructure}
              showBreakdown={stretch}
              compactSummary={studentSetupLayout}
              calculationDetails={studentSetupLayout && prorationResult && (
                <FeeProrationResult result={prorationResult} detailsOnly />
              )}
              onShowVariableAmounts={editorDisabled ? undefined : onShowVariableAmounts}
            />
          </PaymentCollectionSection>
          {stretch && !studentSetupLayout && prorationResult && (
            <PaymentCollectionSection
              framed
              title="Proration Details"
              icon="mdi:calendar-range"
              help={
                prorationResult.explanations.join(' ') ||
                'Shows the Finance policy, joining date, and charge period used for this calculation.'
              }
            >
              <FeeProrationResult result={prorationResult} detailsOnly />
            </PaymentCollectionSection>
          )}
        </Box>
      </Box>
      {state.pendingVerificationAmount > 0 && (
        <StudentFeedback notificationKey="STU-0334" presentation="persistent" severity="warning">
          {amount(state.pendingVerificationAmount)} is awaiting Finance verification. It is shown
          separately from confirmed payments.
        </StudentFeedback>
      )}
    </>
  );
  const paymentHistory = studentSetupLayout ? (
    <StudentSetupFeeDetails
      key={applicationId}
      summary={state}
      showingDatePreview={showingDatePreview}
      canViewReceipts={access.canViewReceipts}
      receipts={receipts}
    />
  ) : (
    <>
      {!showingDatePreview && state.feeHeads.length > 0 && (
        <DetailSection
          title={stretch ? 'Fee Breakdown by Head' : 'Fee Breakdown'}
          icon="mdi:format-list-bulleted"
          helpText="Shows how fees, payments, refunds, and balances are split across each fee head."
          collapsible
          defaultExpanded={false}
        >
          <DetailGrid>
            {state.feeHeads.map((head) => (
              <DetailField
                key={head.feeHeadId}
                label={head.feeHeadName}
                labelAppearance="standard"
                value={amount(head.totalAmount)}
                secondary={
                  head.refundedAmount
                    ? `Retained ${amount(head.paidAmount)} · Refunded ${amount(head.refundedAmount)} · Balance ${amount(head.outstandingAmount)}`
                    : `${head.refundedAmount == null ? 'Net confirmed' : 'Confirmed'} ${amount(head.paidAmount)} · Balance ${amount(head.outstandingAmount)}`
                }
              />
            ))}
          </DetailGrid>
        </DetailSection>
      )}
      {stretch && receipts ? (
        <AdmissionPaymentDisclosure
          title="Receipts"
          icon="mdi:receipt-text-outline"
          help="View or download receipts for recorded fees."
        >
          {receipts}
        </AdmissionPaymentDisclosure>
      ) : (
        receipts
      )}
    </>
  );
  return (
    <Stack
      component="section"
      aria-label="Fee Collection"
      aria-busy={refreshingCollection}
      spacing={1.5}
      useFlexGap
      sx={panelSx}
    >
      {collectionNotice && (
        <StudentFeedback
          notificationKey="admission-collection-prerequisite"
          scopeKey={applicationId}
          severity="warning"
        >
          {collectionNotice}
        </StudentFeedback>
      )}
      {(!studentSetupLayout || !state.isSettled || activePreview) && (
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={1}
          justifyContent="space-between"
          alignItems={{ sm: 'center' }}
        >
          {header}
          {!stretch && collectAction}
        </Stack>
      )}
      {refreshingCollection && <FeeCollectionSkeleton refreshing />}
      {inlineAmountsElement
        ? createPortal(
            placeAssignmentInStructure ? (
              <Stack spacing={2}>
                {dateSection}
                {inlineEditor}
              </Stack>
            ) : (
              inlineEditor
            ),
            inlineAmountsElement
          )
        : null}
      <Stack
        spacing={1.5}
        useFlexGap
        sx={{
          flex: stretch ? 1 : undefined,
          minWidth: 0,
          display: refreshingCollection ? 'none' : 'flex',
        }}
      >
        {summary.isError && (
          <Stack alignItems="flex-start" spacing={1}>
            <StudentFeedback notificationKey="STU-0333" presentation="toast" severity="error">
              Fee collection details could not be refreshed. Retry before collecting fees.
            </StudentFeedback>
            <Button size="small" variant="outlined" onClick={() => summary.refetch()}>
              Retry
            </Button>
          </Stack>
        )}
        {assignment && !placeAssignmentInStructure && dateSection}
        {(inlineAmountsElement === undefined || (assignment && !placeAssignmentInStructure)) &&
          inlineEditor}
        {feeSummaryElement === undefined && feeBreakdown}
        {!assignment && dateSection}
        {!stretch &&
          joiningDate.preview &&
          (joiningDate.preview.proration || joiningDate.preview.prorationPolicy) && (
            <Label sx={{ alignSelf: 'flex-end' }}>Preview</Label>
          )}
        {!stretch && prorationResult && (
          <FeeProrationResult
            result={prorationResult}
            title={assignment ? 'Proration Calculation' : undefined}
          />
        )}
        {!stretch &&
          feeCalculationReady &&
          prorationResult &&
          prorationPolicy?.source === 'FinanceDefault' && (
            <Typography variant="caption" color="text.secondary">
              Finance default for {state?.academicYear?.name ?? 'this academic year'}.
            </Typography>
          )}
        {!prorationResult && prorationPolicy ? (
          <DetailSection
            title="Proration policy"
            icon="mdi:calendar-range"
            helpText={
              showInlineHelp
                ? 'Finance applies the active academic-year default. The policy and version shown here are the ones used for this fee calculation.'
                : prorationPolicyNote
            }
          >
            <DetailGrid>
              <DetailField
                label={
                  prorationPolicy.source === 'FinanceDefault' ? 'Finance default' : 'Policy used'
                }
                value={`${prorationPolicy.policyName} · v${prorationPolicy.policyVersion}`}
                secondary={
                  prorationPolicy.source === 'FinanceDefault' && !stretch
                    ? `Default for ${state?.academicYear?.name ?? 'this academic year'}`
                    : undefined
                }
              />
            </DetailGrid>
            {showInlineHelp && (feeCalculationReady || !stretch) && (
              <Typography variant="caption" color="text.secondary">
                {prorationPolicyNote}
              </Typography>
            )}
          </DetailSection>
        ) : showInlineHelp && fullChargeNotice ? (
          <StudentFeedback notificationKey="STU-0340" presentation="inline" severity="info">
            {fullChargeNotice}
          </StudentFeedback>
        ) : null}
        {collectionBlocker &&
          !joiningDate.state?.canPreview &&
          (stretch ? (
            <Stack direction="row" spacing={1} alignItems="flex-start" role="status">
              <Iconify
                icon="mdi:information-outline"
                width={18}
                sx={{ color: 'info.main', flexShrink: 0 }}
              />
              <Typography variant="body2" color="text.secondary">
                {collectionBlocker}
              </Typography>
            </Stack>
          ) : (
            <StudentFeedback notificationKey="STU-0336" presentation="persistent" severity="info">
              {collectionBlocker}
            </StudentFeedback>
          ))}
        {!access.canCollect && !state.isSettled && (
          <Typography variant="caption" color="text.secondary">
            An authorized fee collection user can record payments here.
          </Typography>
        )}
        {openingError && (
          <StudentFeedback notificationKey="STU-0337" presentation="persistent" severity="error">
            {openingError}
          </StudentFeedback>
        )}
        {feeSummaryElement === undefined && paymentHistory}
        {!stretch && !state.hasPaymentEvidence && (
          <Typography variant="caption" color="text.secondary">
            No payments recorded yet.
          </Typography>
        )}
      </Stack>
      {stretch &&
        renderActions(
          collectAction,
          pinSelectedTotal ? (feeBalance.value ?? null) : undefined,
          feeBalance.label
        )}
      {feeSummaryElement &&
        createPortal(
          <Stack
            spacing={1.5}
            useFlexGap
            sx={{ minWidth: 0, display: refreshingCollection ? 'none' : 'flex' }}
          >
            {feeBreakdown}
            {paymentHistory}
          </Stack>,
          feeSummaryElement
        )}
      <CustomDialog
        open={dialog.value}
        title={`Collect Fees · ${state.applicantName}`}
        titleInfo="Review the applicant's current dues and payment details before recording collection through Finance."
        fullScreen
        hasForm={false}
        transitionDuration={{ enter: 0, exit: 0 }}
        handleClose={requestClose}
        disableClose={formBusy || collecting.isLoading}
        guardUnsavedChanges={false}
      >
        {dialog.value && (
          <FeeCollectComponentForm
            student={null}
            academicYear={state.academicYear}
            collectionAdapter={adapter}
            closeOnSuccess={closeOnSuccess}
            onBusyChange={setFormBusy}
            onDirtyChange={setFormDirty}
            onCancel={(_event, submitted) => (submitted ? close(true) : requestClose())}
          />
        )}
      </CustomDialog>
      {closeGuard.confirmation}
    </Stack>
  );
}
