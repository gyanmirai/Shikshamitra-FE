import type { RefObject } from 'react';
import type { PayrollLockRequest, PayrollLockResponse } from 'src/redux/runPayroll/runPayrollApi';

import { shikshaMitraToast } from 'src/components/toast';
import { useRef, useState, useEffect, useCallback } from 'react';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import {
  useMarkPayrollReviewedMutation,
  useLazyGetPayrollLockResultQuery,
  useUnmarkPayrollReviewedMutation,
  useGenerateAndLockPayrollMutation,
  useCreatePayrollAdjustmentMutation,
  useUpdatePayrollAdjustmentMutation,
  useDeletePayrollAdjustmentMutation,
} from 'src/redux/runPayroll/runPayrollApi';

import { getPayrollMutationErrorMessage } from './run-payroll-error-utils';
import { isSystemGeneratedPayrollAdjustment } from './run-payroll-adjustment-utils';

import type { usePayrollPreviewRun } from './use-payroll-preview-run';
import type { PayrollAdjustmentLike } from './run-payroll-adjustment-utils';

export type PayrollAdjustment = PayrollAdjustmentLike & {
  id: string;
  name: string;
  amount: number;
  isEarning: boolean;
  reason: string;
};

type Props = {
  activeRow: { id: string; status: 'PENDING' | 'REVIEWED' | 'SUBMITTED' | 'LOCKED' } | null;
  activeRowIsCurrent: boolean;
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
  canReviewPayroll: boolean;
  canLockPayroll: boolean;
  canAdjustPayroll: boolean;
  directLockAvailable: boolean;
  approvalMode: string | undefined;
  sectionReview: boolean;
  lockableIds: string[];
  hasPendingSectionReview: boolean;
  clearSelection: () => void;
};

export function usePayrollCommands({
  activeRow,
  activeRowIsCurrent,
  academicYearId,
  selectedMonthKey,
  previewContextKey,
  preview,
  previewContext,
  previewMounted,
  mutationPending,
  canReviewPayroll,
  canLockPayroll,
  canAdjustPayroll,
  directLockAvailable,
  approvalMode,
  sectionReview,
  lockableIds,
  hasPendingSectionReview,
  clearSelection,
}: Props) {
  const [pendingLocks, setPendingLocks] = useState<Record<string, PayrollLockRequest | null>>({});
  const [readLockResult, lockResultState] = useLazyGetPayrollLockResultQuery();
  const [lockConfirmOpen, setLockConfirmOpen] = useState(false);
  const [sectionOverrideReason, setSectionOverrideReason] = useState('');
  const [sectionOverrideRequired, setSectionOverrideRequired] = useState(false);
  const [lockFeedback, setLockFeedback] = useState<{
    context: string;
    message: string;
    failed: boolean;
  } | null>(null);
  const [reviewProgress, setReviewProgress] = useState<{
    context: { key: string };
    action: string;
  } | null>(null);
  const [reviewRefreshFailed, setReviewRefreshFailed] = useState(false);
  const [adjustmentDraft, setAdjustmentDraft] = useState({
    name: '',
    amount: '',
    isEarning: 'true',
    reason: '',
  });
  const [editingAdjustmentId, setEditingAdjustmentId] = useState<string | null>(null);
  useEffect(() => {
    setLockConfirmOpen(false);
  }, [approvalMode, previewContextKey]);
  useEffect(() => {
    setReviewRefreshFailed(false);
    setLockFeedback(null);
  }, [previewContextKey]);

  const { loadPreview } = preview;
  const renderedPreviewContext = previewContext.current;
  const reviewAction =
    reviewProgress?.context === renderedPreviewContext ? reviewProgress.action : null;
  const { refreshStatus } = preview;
  const reviewPreviewRunId = useRef(preview.requestedRunId);
  reviewPreviewRunId.current = preview.requestedRunId;
  const actionAccess = useRef({
    canReviewPayroll,
    canLockPayroll,
    canAdjustPayroll,
    directLockAvailable,
  });
  actionAccess.current = {
    canReviewPayroll,
    canLockPayroll,
    canAdjustPayroll,
    directLockAvailable,
  };

  const [markReviewed, { isLoading: markLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useMarkPayrollReviewedMutation,
    popupConfig: { error: false },
  });

  const [unmarkReviewed, { isLoading: unmarkLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUnmarkPayrollReviewedMutation,
    popupConfig: { error: false },
  });

  const [generateAndLockPayroll, { isLoading: lockLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useGenerateAndLockPayrollMutation,
    popupConfig: { error: false },
  });

  const [createAdjustment, { isLoading: createAdjustmentLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useCreatePayrollAdjustmentMutation,
    popupConfig: { error: false },
  });

  const [updateAdjustment, { isLoading: updateAdjustmentLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdatePayrollAdjustmentMutation,
    popupConfig: { error: false },
  });

  const [deleteAdjustment, { isLoading: deleteAdjustmentLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useDeletePayrollAdjustmentMutation,
    popupConfig: { error: false },
  });

  const requiresSectionOverride =
    sectionReview && (sectionOverrideRequired || hasPendingSectionReview);
  const payrollActionBusy =
    Boolean(reviewAction) ||
    markLoading ||
    unmarkLoading ||
    lockLoading ||
    lockResultState.isFetching ||
    createAdjustmentLoading ||
    updateAdjustmentLoading ||
    deleteAdjustmentLoading;
  const activeRowCanAdjust = Boolean(
    activeRowIsCurrent && activeRow?.status === 'REVIEWED' && canAdjustPayroll
  );

  useEffect(() => {
    setAdjustmentDraft({ name: '', amount: '', isEarning: 'true', reason: '' });
    setEditingAdjustmentId(null);
  }, [activeRow?.id]);

  // Retain an operation's exact drawer/draft identity, including an away-and-back selection.
  // A completion may only reset the draft that was submitted, never later user input.
  const adjustmentSession = useRef({
    employeeId: activeRow?.id,
    draft: adjustmentDraft,
    editingId: editingAdjustmentId,
  });
  if (
    adjustmentSession.current.employeeId !== activeRow?.id ||
    adjustmentSession.current.draft !== adjustmentDraft ||
    adjustmentSession.current.editingId !== editingAdjustmentId
  ) {
    adjustmentSession.current = {
      employeeId: activeRow?.id,
      draft: adjustmentDraft,
      editingId: editingAdjustmentId,
    };
  }
  const renderedAdjustmentSession = adjustmentSession.current;

  const runReviewMutation = useCallback(
    async (action: 'mark' | 'unmark', employeeIds: string[]) => {
      if (
        !previewMounted.current ||
        previewContext.current !== renderedPreviewContext ||
        !actionAccess.current.canReviewPayroll ||
        !canReviewPayroll ||
        payrollActionBusy ||
        mutationPending.current ||
        !selectedMonthKey ||
        !academicYearId ||
        employeeIds.length === 0 ||
        !preview.isCurrent
      )
        return;
      mutationPending.current = true;
      const requestedContext = previewContext.current;
      const requestedRun = reviewPreviewRunId.current;
      const isCurrentRequest = () =>
        previewMounted.current &&
        previewContext.current === requestedContext &&
        reviewPreviewRunId.current === requestedRun;
      setReviewRefreshFailed(false);
      setReviewProgress({
        context: requestedContext,
        action: action === 'mark' ? 'Marking staff reviewed' : 'Removing staff reviews',
      });
      try {
        const mutation = action === 'mark' ? markReviewed : unmarkReviewed;
        const res = await mutation({
          month: selectedMonthKey,
          academicYearId,
          employeeIds,
          previewRunId: preview.runId,
          operationId: crypto.randomUUID(),
        }).unwrap();
        if (!isCurrentRequest()) return;
        setReviewProgress({ context: requestedContext, action: 'Loading updated payroll rows' });
        const refreshed = await refreshStatus();
        if (!isCurrentRequest()) return;
        setReviewRefreshFailed(!refreshed);
        if (refreshed)
          shikshaMitraToast.success({
            message:
              res?.message ||
              (action === 'mark' ? 'Marked selected rows reviewed.' : 'Removed selected reviews.'),
          });
      } catch (error: unknown) {
        if (!isCurrentRequest()) return;
        shikshaMitraToast.error({ message: getPayrollMutationErrorMessage(error) });
      } finally {
        mutationPending.current = false;
        if (previewMounted.current)
          setReviewProgress((current) => (current?.context === requestedContext ? null : current));
      }
    },
    [
      academicYearId,
      canReviewPayroll,
      payrollActionBusy,
      markReviewed,
      unmarkReviewed,
      refreshStatus,
      preview.isCurrent,
      preview.runId,
      renderedPreviewContext,
      previewMounted,
      previewContext,
      mutationPending,
      selectedMonthKey,
    ]
  );

  const addPayrollAdjustment = useCallback(async () => {
    if (
      !previewMounted.current ||
      previewContext.current !== renderedPreviewContext ||
      adjustmentSession.current !== renderedAdjustmentSession ||
      !actionAccess.current.canAdjustPayroll
    )
      return;
    if (payrollActionBusy || mutationPending.current) return;
    if (!activeRow || !selectedMonthKey || !academicYearId) return;
    if (!activeRowIsCurrent) return;
    if (!canAdjustPayroll || activeRow.status !== 'REVIEWED') {
      shikshaMitraToast.error({
        message: 'Payroll adjustments are available only for reviewed, unlocked rows.',
      });
      return;
    }
    const amount = Number(adjustmentDraft.amount);
    if (
      !adjustmentDraft.name.trim() ||
      !adjustmentDraft.reason.trim() ||
      !Number.isFinite(amount) ||
      amount <= 0
    ) {
      shikshaMitraToast.error({ message: 'Enter adjustment name, amount, and reason.' });
      return;
    }

    const requestedContext = previewContext.current;
    const requestedSession = adjustmentSession.current;
    const stillCurrent = () =>
      previewMounted.current &&
      previewContext.current === requestedContext &&
      adjustmentSession.current === requestedSession;
    mutationPending.current = true;
    try {
      const payload = {
        month: selectedMonthKey,
        academicYearId,
        employeeId: activeRow.id,
        name: adjustmentDraft.name.trim(),
        amount,
        isEarning: adjustmentDraft.isEarning === 'true',
        reason: adjustmentDraft.reason.trim(),
      };
      if (editingAdjustmentId) {
        await updateAdjustment({ id: editingAdjustmentId, ...payload }).unwrap();
      } else {
        await createAdjustment(payload).unwrap();
      }
      if (!stillCurrent()) return;
      shikshaMitraToast.success({
        message: editingAdjustmentId ? 'Payroll adjustment updated.' : 'Payroll adjustment added.',
      });
      setAdjustmentDraft({ name: '', amount: '', isEarning: 'true', reason: '' });
      setEditingAdjustmentId(null);
      await loadPreview(true);
    } catch (error: any) {
      if (!stillCurrent()) return;
      shikshaMitraToast.error({
        message:
          error?.data?.message ||
          (editingAdjustmentId ? 'Failed to update adjustment.' : 'Failed to add adjustment.'),
      });
    } finally {
      mutationPending.current = false;
    }
  }, [
    activeRow,
    activeRowIsCurrent,
    adjustmentDraft,
    academicYearId,
    canAdjustPayroll,
    createAdjustment,
    editingAdjustmentId,
    loadPreview,
    payrollActionBusy,
    previewMounted,
    previewContext,
    mutationPending,
    renderedAdjustmentSession,
    renderedPreviewContext,
    selectedMonthKey,
    updateAdjustment,
  ]);

  const removePayrollAdjustment = useCallback(
    async (id: string) => {
      if (
        !previewMounted.current ||
        previewContext.current !== renderedPreviewContext ||
        adjustmentSession.current !== renderedAdjustmentSession ||
        !actionAccess.current.canAdjustPayroll
      )
        return;
      if (payrollActionBusy || mutationPending.current) return;
      if (!activeRowCanAdjust) {
        shikshaMitraToast.error({
          message: 'Payroll adjustments are available only for reviewed, unlocked rows.',
        });
        return;
      }
      const requestedContext = previewContext.current;
      const requestedSession = adjustmentSession.current;
      const stillCurrent = () =>
        previewMounted.current &&
        previewContext.current === requestedContext &&
        adjustmentSession.current === requestedSession;
      mutationPending.current = true;
      try {
        await deleteAdjustment(id).unwrap();
        if (!stillCurrent()) return;
        shikshaMitraToast.success({ message: 'Payroll adjustment removed.' });
        if (editingAdjustmentId === id) {
          setAdjustmentDraft({ name: '', amount: '', isEarning: 'true', reason: '' });
          setEditingAdjustmentId(null);
        }
        await loadPreview(true);
      } catch (error: any) {
        if (!stillCurrent()) return;
        shikshaMitraToast.error({
          message: error?.data?.message || 'Failed to remove adjustment.',
        });
      } finally {
        mutationPending.current = false;
      }
    },
    [
      activeRowCanAdjust,
      deleteAdjustment,
      editingAdjustmentId,
      loadPreview,
      payrollActionBusy,
      previewMounted,
      previewContext,
      mutationPending,
      renderedAdjustmentSession,
      renderedPreviewContext,
    ]
  );

  const startEditingAdjustment = useCallback(
    (adjustment: PayrollAdjustment) => {
      if (!activeRowCanAdjust) return;
      if (isSystemGeneratedPayrollAdjustment(adjustment)) {
        shikshaMitraToast.error({
          message: 'System-generated payroll adjustments cannot be edited.',
        });
        return;
      }

      setEditingAdjustmentId(adjustment.id);
      setAdjustmentDraft({
        name: adjustment.name || '',
        amount: String(adjustment.amount ?? ''),
        isEarning: adjustment.isEarning ? 'true' : 'false',
        reason: adjustment.reason || '',
      });
    },
    [activeRowCanAdjust]
  );

  const cancelEditingAdjustment = useCallback(() => {
    setEditingAdjustmentId(null);
    setAdjustmentDraft({ name: '', amount: '', isEarning: 'true', reason: '' });
  }, []);

  const pendingLockHere = pendingLocks[previewContextKey];
  const rememberLock = (request: PayrollLockRequest | null) =>
    setPendingLocks((previous) => ({ ...previous, [previewContextKey]: request }));

  const openLockConfirmation = () => {
    if (!preview.isCurrent || pendingLockHere) return;
    setSectionOverrideRequired(false);
    setSectionOverrideReason('');
    setLockFeedback(null);
    setLockConfirmOpen(true);
  };

  const finishLock = async (result: PayrollLockResponse) => {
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
    await loadPreview();
  };

  const lookupLockResult = async (operationId: string) => {
    try {
      const result = await readLockResult(operationId).unwrap();
      return Number.isInteger(result?.employeesProcessed) ? result : undefined;
    } catch {
      return undefined;
    }
  };

  const checkLockResult = async () => {
    if (!pendingLockHere || !actionAccess.current.canLockPayroll || mutationPending.current) return;
    mutationPending.current = true;
    const context = previewContext.current;
    try {
      const result = await lookupLockResult(pendingLockHere.operationId);
      if (previewMounted.current && previewContext.current === context) {
        if (result) await finishLock(result);
        else await loadPreview();
      }
    } finally {
      mutationPending.current = false;
    }
  };

  const submitLock = async (request: PayrollLockRequest) => {
    mutationPending.current = true;
    const context = previewContext.current;
    setLockFeedback(null);
    try {
      let result: PayrollLockResponse | undefined;
      try {
        result = await generateAndLockPayroll(request).unwrap();
        if (!result || !Number.isInteger(result.employeesProcessed))
          throw Object.assign(new Error('Invalid lock acknowledgement'), {
            status: 'PARSING_ERROR',
          });
      } catch (error: unknown) {
        if (!previewMounted.current) return;
        const status = (error as { status?: unknown })?.status;
        if (
          ['FETCH_ERROR', 'TIMEOUT_ERROR', 'PARSING_ERROR'].includes(String(status)) ||
          Number(status) >= 500
        ) {
          rememberLock(request);
          if (previewContext.current !== context) return;
          setLockConfirmOpen(false);
          result = await lookupLockResult(request.operationId);
          if (!previewMounted.current || previewContext.current !== context) return;
          if (!result) {
            await loadPreview();
            return;
          }
        } else {
          rememberLock(null);
          if (previewContext.current !== context) return;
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
          return;
        }
      }
      if (!previewMounted.current) return;
      if (previewContext.current === context) await finishLock(result);
      else rememberLock(null);
    } finally {
      mutationPending.current = false;
    }
  };

  const retryPendingLock = async () => {
    if (
      !pendingLockHere ||
      !actionAccess.current.canLockPayroll ||
      !actionAccess.current.directLockAvailable ||
      mutationPending.current
    )
      return;
    await submitLock(pendingLockHere);
  };

  const lockPayroll = async () => {
    if (
      !previewMounted.current ||
      previewContext.current !== renderedPreviewContext ||
      !actionAccess.current.canLockPayroll ||
      !actionAccess.current.directLockAvailable ||
      !selectedMonthKey ||
      payrollActionBusy ||
      mutationPending.current ||
      !academicYearId ||
      !lockableIds.length ||
      !canLockPayroll ||
      pendingLockHere ||
      (requiresSectionOverride && !sectionOverrideReason.trim()) ||
      !preview.isCurrent ||
      !preview.runId
    )
      return;

    await submitLock({
      operationId: crypto.randomUUID(),
      month: selectedMonthKey,
      academicYearId,
      employeeIds: lockableIds,
      previewRunId: preview.runId,
      sectionReviewOverrideReason: sectionReview
        ? sectionOverrideReason.trim() || undefined
        : undefined,
    });
  };

  return {
    reviewAction,
    markLoading,
    unmarkLoading,
    runReviewMutation,
    reviewRefreshFailed,
    setReviewRefreshFailed,
    payrollActionBusy,
    lockFeedback,
    pendingLockHere,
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
    adjustments: {
      activeRowCanAdjust,
      adjustmentDraft,
      setAdjustmentDraft,
      editingAdjustmentId,
      createAdjustmentLoading,
      updateAdjustmentLoading,
      deleteAdjustmentLoading,
      addPayrollAdjustment,
      removePayrollAdjustment,
      startEditingAdjustment,
      cancelEditingAdjustment,
    },
  };
}
