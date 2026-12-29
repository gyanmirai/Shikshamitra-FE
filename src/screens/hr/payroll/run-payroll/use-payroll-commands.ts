import { shikshaMitraToast } from 'src/components/toast';
import { useRef, useState, useEffect, useCallback } from 'react';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import {
  useHasSalaryTdsRulesQuery,
  useMarkPayrollReviewedMutation,
  useUnmarkPayrollReviewedMutation,
  useCreatePayrollAdjustmentMutation,
  useUpdatePayrollAdjustmentMutation,
  useDeletePayrollAdjustmentMutation,
} from 'src/redux/runPayroll/runPayrollApi';

import { useSalaryTds } from './use-salary-tds';
import { usePayrollLock } from './use-payroll-lock';
import { useTdsDecision } from './use-tds-decision';
import { normalizeHrFailure } from '../../recovery/hr-failure';
import { getPayrollMutationErrorMessage } from './run-payroll-error-utils';
import { emptyTdsDraft, isSalaryTdsName, reservedTdsName } from './salary-tds';
import {
  newAdjustment,
  adjustmentType,
  getAdjustmentAmountError,
  isSystemGeneratedPayrollAdjustment,
} from './run-payroll-adjustment-utils';

import type { PayrollLockOptions } from './use-payroll-lock';
import type { PayrollAdjustmentLike } from './run-payroll-adjustment-utils';

const emptyAdjustment = newAdjustment();

export type PayrollAdjustment = PayrollAdjustmentLike & {
  earningComponentId?: string | null;
  id: string;
  name: string;
  amount: number;
  isEarning: boolean;
  reason: string;
};

type Props = PayrollLockOptions & {
  finishReview: (ids: string[]) => void;
  activeRow: { id: string; status: 'PENDING' | 'REVIEWED' | 'SUBMITTED' | 'LOCKED' } | null;
  activeRowIsCurrent: boolean;
  canReviewPayroll: boolean;
  canAdjustPayroll: boolean;
};

export function usePayrollCommands(options: Props) {
  const {
    finishReview,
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
    canAdjustPayroll,
  } = options;
  const [reviewProgress, setReviewProgress] = useState<{
    context: { key: string };
    action: string;
  } | null>(null);
  const [reviewRefreshFailed, setReviewRefreshFailed] = useState(false);
  const [adjustmentDraft, setAdjustmentDraft] = useState(emptyAdjustment);
  const [amountTouched, setAmountTouched] = useState(false);
  const nameError =
    adjustmentDraft.type === 'deduction' && isSalaryTdsName(adjustmentDraft.name)
      ? reservedTdsName
      : '';
  const rules = useHasSalaryTdsRulesQuery(selectedMonthKey, {
    skip: !canAdjustPayroll || !activeRowIsCurrent || activeRow?.status !== 'REVIEWED',
  });
  const supportsTdsCalculation = rules.currentData === true && !rules.isError;
  const tds = useSalaryTds(selectedMonthKey, adjustmentDraft.type === 'tds' ? adjustmentDraft.tds : undefined);
  const amountError = tds
    ? tds.error ||
      (!tds.input?.confirmedResidentSalaryOnly
        ? 'Confirm the tax case.'
        : !tds.amount
          ? 'No deduction due.'
          : '')
    : getAdjustmentAmountError(adjustmentDraft.amount);
  const [editingAdjustmentId, setEditingAdjustmentId] = useState<string | null>(null);
  useEffect(() => {
    setReviewRefreshFailed(false);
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
    canAdjustPayroll,
  });
  actionAccess.current = {
    canReviewPayroll,
    canAdjustPayroll: canAdjustPayroll && activeRowIsCurrent,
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

  const isCurrentContext = useCallback(
    () => previewMounted.current && previewContext.current === renderedPreviewContext,
    [previewMounted, previewContext, renderedPreviewContext]
  );
  const reloadPreview = useCallback(() => loadPreview(true), [loadPreview]);
  const tdsDecision = useTdsDecision({
    employeeId: activeRow?.id,
    month: selectedMonthKey,
    academicYearId,
    allowed: Boolean(
      activeRowIsCurrent &&
      canAdjustPayroll &&
      (activeRow?.status === 'PENDING' || activeRow?.status === 'REVIEWED')
    ),
    mutationPending,
    isCurrentContext,
    reload: reloadPreview,
  });

  const otherActionBusy =
    Boolean(reviewAction) ||
    markLoading ||
    unmarkLoading ||
    createAdjustmentLoading ||
    updateAdjustmentLoading ||
    deleteAdjustmentLoading ||
    tdsDecision.loading;
  const lock = usePayrollLock({ ...options, otherActionBusy });
  const payrollActionBusy = otherActionBusy || lock.lockLoading;
  const activeRowCanAdjust = Boolean(
    activeRowIsCurrent && activeRow?.status === 'REVIEWED' && canAdjustPayroll
  );

  useEffect(() => {
    setAmountTouched(false);
    setAdjustmentDraft(emptyAdjustment);
    setEditingAdjustmentId(null);
  }, [activeRow?.id, selectedMonthKey, academicYearId]);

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
        reviewPreviewRunId.current !== preview.requestedRunId ||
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
        if (action === 'mark') finishReview(employeeIds);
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
      finishReview,
      refreshStatus,
      preview.isCurrent,
      preview.requestedRunId,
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
    setAmountTouched(true);
    if (amountError || nameError) return;
    if (!adjustmentDraft.name.trim() || !adjustmentDraft.reason.trim()) {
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
        amount: tds?.amount ?? Number(adjustmentDraft.amount),
        ...(tds?.input ? { salaryTds: tds.input } : {}),
        ...(adjustmentDraft.type === 'manualTds' && { isManualSalaryTds: true }),
        isEarning: adjustmentDraft.type === 'earning',
        ...(adjustmentDraft.type === 'earning' && adjustmentDraft.earningComponentId
          ? { earningComponentId: adjustmentDraft.earningComponentId }
          : {}),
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
      setAmountTouched(false);
      setAdjustmentDraft(emptyAdjustment);
      setEditingAdjustmentId(null);
      await loadPreview(true);
    } catch (error) {
      if (!stillCurrent()) return;
      shikshaMitraToast.error({
        message: normalizeHrFailure(error).message,
      });
    } finally {
      mutationPending.current = false;
    }
  }, [
    activeRow,
    activeRowIsCurrent,
    adjustmentDraft,
    amountError,
    nameError,
    tds,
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
          setAmountTouched(false);
          setAdjustmentDraft(emptyAdjustment);
          setEditingAdjustmentId(null);
        }
        await loadPreview(true);
      } catch (error) {
        if (!stillCurrent()) return;
        shikshaMitraToast.error({
          message: normalizeHrFailure(error).message,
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
        earningComponentId: adjustment.earningComponentId || '',
        name: adjustment.name || '',
        amount: String(adjustment.amount ?? ''),
        type: adjustmentType(adjustment),
        tds: emptyTdsDraft,
        reason: adjustment.reason || '',
      });
    },
    [activeRowCanAdjust]
  );

  const cancelEditingAdjustment = useCallback(() => {
    setEditingAdjustmentId(null);
    setAmountTouched(false);
    setAdjustmentDraft(emptyAdjustment);
  }, []);

  return {
    reviewAction,
    markLoading,
    unmarkLoading,
    runReviewMutation,
    reviewRefreshFailed,
    setReviewRefreshFailed,
    payrollActionBusy,
    lock,
    tdsDecision,
    adjustments: {
      tds,
      supportsTdsCalculation,
      activeRowCanAdjust,
      adjustmentDraft,
      amountError: amountTouched ? amountError : '',
      nameError,
      setAmountTouched,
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
