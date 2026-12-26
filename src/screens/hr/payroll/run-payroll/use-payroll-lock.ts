import type { RefObject } from 'react';
import type { RootState } from 'src/redux/store';
import type { PayrollLockRequest, PayrollLockResponse } from 'src/redux/runPayroll/runPayrollApi';

import { useSelector } from 'react-redux';
import { shikshaMitraToast } from 'src/components/toast';
import { useRef, useMemo, useState, useEffect } from 'react';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import {
  useLazyGetPayrollLockResultQuery,
  useGenerateAndLockPayrollMutation,
} from 'src/redux/runPayroll/runPayrollApi';

import { getPayrollMutationErrorMessage } from './run-payroll-error-utils';
import { receiptKey, receiptFor, readReceiptKey, saveReceiptKey } from './payroll-lock-receipt';

import { usePayrollFunding } from './payroll-funding';

import type { LockReceipt } from './payroll-lock-receipt';
import type { usePayrollPreviewRun } from './use-payroll-preview-run';

export type PayrollLockOptions = {
  academicYearId: string;
  selectedMonthKey: string;
  previewContextKey: string;
  preview: Pick<
    ReturnType<typeof usePayrollPreviewRun>,
    'requestedRunId' | 'runId' | 'isCurrent' | 'loadPreview' | 'refreshStatus'
  >;
  previewContext: RefObject<{ key: string }>;
  previewMounted: RefObject<boolean>;
  mutationPending: RefObject<boolean>;
  canLockPayroll: boolean;
  directLockAvailable: boolean;
  approvalMode: string | undefined;
  sectionReview: boolean;
  lockableIds: string[];
  netPay: number;
  hasPendingSectionReview: boolean;
  clearSelection: () => void;
};

function completeResult(result: PayrollLockResponse | undefined, receipt: LockReceipt) {
  if (!result) return undefined;
  const { employeesProcessed: processed, employeesFailed: failed, employeesSkipped: skipped = 0 } = result;
  if (![processed, failed, skipped].every((count) => Number.isSafeInteger(count) && count >= 0))
    return undefined;
  return processed + failed + skipped === receipt.count ? result : undefined;
}

function uncertainResponse(error: unknown) {
  const status = (error as { status?: unknown })?.status;
  return (
    ['FETCH_ERROR', 'TIMEOUT_ERROR', 'PARSING_ERROR'].includes(String(status)) ||
    Number(status) >= 500
  );
}

export function usePayrollLock({
  academicYearId,
  selectedMonthKey,
  previewContextKey,
  preview,
  previewContext,
  previewMounted,
  mutationPending,
  canLockPayroll,
  directLockAvailable,
  approvalMode,
  sectionReview,
  lockableIds,
  netPay,
  hasPendingSectionReview,
  clearSelection,
  otherActionBusy,
}: PayrollLockOptions & { otherActionBusy: boolean }) {
  const [pendingLocks, setPendingLocks] = useState<Record<string, PayrollLockRequest | null>>({});
  const key = useSelector(({ auth }: RootState) => {
    const profile = auth.user?.profile ?? auth.user;
    const tenant = auth.sessionContext?.tenantId;
    if (tenant && profile?.tenantid && tenant !== profile.tenantid) return '';
    return receiptKey(profile?.sub || profile?.id, tenant || profile?.tenantid, academicYearId, selectedMonthKey);
  });
  const restored = useMemo(() => readReceiptKey(key), [key]);
  const [checkedMissing, setCheckedMissing] = useState<string | null>(null);
  const [readLockResult] = useLazyGetPayrollLockResultQuery();
  const [lockConfirmOpen, setLockConfirmOpen] = useState(false);
  const funding = usePayrollFunding(academicYearId, netPay, lockConfirmOpen);
  const [sectionOverrideReason, setSectionOverrideReason] = useState('');
  const [sectionOverrideRequired, setSectionOverrideRequired] = useState(false);
  const [lockFeedback, setLockFeedback] = useState<{
    context: string;
    message: string;
    failed: boolean;
  } | null>(null);
  const [lockLoading, setLockLoading] = useState(false);
  useEffect(() => {
    setLockConfirmOpen(false);
  }, [approvalMode, previewContextKey]);
  useEffect(() => setLockFeedback(null), [previewContextKey]);
  const [generateAndLockPayroll] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useGenerateAndLockPayrollMutation,
    popupConfig: { error: false },
  });
  const requiresSectionOverride =
    sectionReview && (sectionOverrideRequired || hasPendingSectionReview);

  const renderedContext = previewContext.current;
  const access = useRef({ canLockPayroll, directLockAvailable });
  access.current = { canLockPayroll, directLockAvailable };
  const inScope = () =>
    previewMounted.current &&
    previewContext.current === renderedContext &&
    access.current.canLockPayroll;
  const canStart = () => inScope() && !otherActionBusy && !mutationPending.current;
  const { loadPreview, refreshStatus } = preview;
  const pendingLockHere = pendingLocks[previewContextKey];
  const receipt = pendingLockHere === undefined
    ? restored
    : pendingLockHere && receiptFor(pendingLockHere);
  const rememberLock = (request: PayrollLockRequest | null) => {
    saveReceiptKey(key, request);
    setPendingLocks((previous) => ({ ...previous, [previewContextKey]: request }));
  };

  const busy = otherActionBusy || lockLoading;
  const canOpen = Boolean(
    !busy &&
    !receipt &&
    canLockPayroll &&
    directLockAvailable &&
    selectedMonthKey &&
    academicYearId &&
    lockableIds.length &&
    preview.isCurrent &&
    preview.runId
  );
  const canConfirm =
    lockConfirmOpen &&
    canOpen &&
    funding.canConfirm &&
    (!requiresSectionOverride || Boolean(sectionOverrideReason.trim()));

  const openLockConfirmation = () => {
    if (!canOpen) return;
    setSectionOverrideRequired(false);
    setSectionOverrideReason('');
    setLockFeedback(null);
    setLockConfirmOpen(true);
  };

  const finishLock = (result: PayrollLockResponse) => {
    const hasFailures = result.employeesFailed > 0;
    if (hasFailures) {
      setLockFeedback({
        context: previewContextKey,
        failed: true,
        message: `${result.employeesProcessed} staff payrolls locked; ${result.employeesFailed} could not be locked. Review the remaining rows and retry.`,
      });
    } else {
      setLockFeedback(null);
      shikshaMitraToast.success({
        message: result.message || 'Payroll locked. Issued payslips are available.',
      });
      clearSelection();
    }
    rememberLock(null);
    setLockConfirmOpen(false);
  };

  const reconcile = async (request: LockReceipt) => {
    let result: PayrollLockResponse | undefined;
    let missing = false;
    setCheckedMissing(null);
    try {
      result = completeResult(await readLockResult(request.operationId).unwrap(), request);
    } catch (error) {
      missing = (error as { status?: unknown })?.status === 404;
    }
    if (!inScope()) return;
    if (result) finishLock(result);
    const refreshed = await refreshStatus();
    if (missing && refreshed && inScope()) setCheckedMissing(request.operationId);
  };

  const checkLockResult = async () => {
    if (!receipt || !canStart()) return;
    mutationPending.current = true;
    setLockLoading(true);
    try {
      await reconcile(receipt);
    } finally {
      mutationPending.current = false;
      if (previewMounted.current) setLockLoading(false);
    }
  };

  const handleRejection = (error: unknown) => {
    rememberLock(null);
    if (!inScope()) return;
    if (parseApiProblemDetail(error).errorCode === 'Finance:PayrollInsufficientBalance') void funding.refetch();
    if (
      sectionReview &&
      parseApiProblemDetail(error).errorCode === 'PAYROLL_SECTION_REVIEW_OVERRIDE_REQUIRED'
    ) {
      setSectionOverrideRequired(true);
      return;
    }
    setLockFeedback({
      context: previewContextKey,
      failed: false,
      message: getPayrollMutationErrorMessage(error),
    });
  };

  const submitLock = async (request: PayrollLockRequest) => {
    if (!canStart() || !access.current.directLockAvailable) return;
    mutationPending.current = true;
    setLockLoading(true);
    setLockFeedback(null);
    try {
      let result: PayrollLockResponse | undefined;
      try {
        saveReceiptKey(key, request);
        result = completeResult(await generateAndLockPayroll(request).unwrap(), receiptFor(request));
      } catch (error: unknown) {
        if (!previewMounted.current) return;
        if (!uncertainResponse(error)) {
          handleRejection(error);
          return;
        }
      }
      if (!previewMounted.current) return;
      if (result) {
        if (inScope()) {
          finishLock(result);
          await loadPreview();
        } else rememberLock(null);
        return;
      }
      rememberLock(request);
      if (!inScope()) return;
      setLockConfirmOpen(false);
      await reconcile(receiptFor(request));
    } finally {
      mutationPending.current = false;
      if (previewMounted.current) setLockLoading(false);
    }
  };

  const retryPendingLock = async () => {
    if (pendingLockHere) await submitLock(pendingLockHere);
  };

  const canDismiss = !pendingLockHere && receipt?.operationId === checkedMissing && preview.isCurrent;
  const dismissReminder = () => {
    if (!canDismiss || !canStart()) return;
    clearSelection();
    rememberLock(null);
  };

  const lockPayroll = async () => {
    if (!canConfirm || !preview.runId) return;

    await submitLock({
      operationId: crypto.randomUUID(),
      month: selectedMonthKey,
      academicYearId,
      employeeIds: lockableIds,
      bankAccountId: funding.selectedId,
      previewRunId: preview.runId,
      sectionReviewOverrideReason: sectionReview
        ? sectionOverrideReason.trim() || undefined
        : undefined,
    });
  };

  return {
    lockFeedback: lockFeedback?.context === previewContextKey ? lockFeedback : null,
    busy,
    pending: Boolean(receipt && canLockPayroll),
    canRetry: Boolean(pendingLockHere && directLockAvailable),
    canDismiss,
    dismissReminder,
    sectionReview,
    count: lockableIds.length,
    lockableIds,
    previewRunId: preview.runId,
    funding,
    canOpen,
    canConfirm,
    checkLockResult,
    retryPendingLock,
    lockConfirmOpen,
    setLockConfirmOpen,
    openLockConfirmation,
    requiresSectionOverride,
    sectionOverrideReason,
    setSectionOverrideReason,
    lockLoading,
    lockPayroll,
  };
}
