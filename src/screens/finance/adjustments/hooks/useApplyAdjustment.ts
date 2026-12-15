import { useMemo, useRef, useState, useEffect, useCallback } from 'react';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import {
  useApplyFeeAdjustmentMutation,
  useLazyGetAdjustmentApplyContextQuery,
} from 'src/redux/finance/adjustments/adjustmentApi';

import { AdjustmentKind } from '../enums/adjustment.enum';

import type { AdjustmentRequest } from '../types/adjustment.types';
import type {
  AdjustmentApplyItem,
  AdjustmentApplySummary,
  ApplyAdjustmentDialogSubmitResult,
} from '../types/adjustmentApply.types';

interface UseApplyAdjustmentArgs {
  open: boolean;
  adjustment: AdjustmentRequest | null;
  approvedBy: string;
}

function allocateInDueOrder(
  items: AdjustmentApplyItem[],
  balance: number
): AdjustmentApplyItem[] {
  let remaining = balance;

  // The apply context is already sorted by year and month. Month number alone wraps in January.
  return items.map((item) => {
    const rowLimit = Math.min(item.pendingAmount, item.adjustableAmount);
    const appliedAmount = Math.round(Math.min(rowLimit, remaining) * 100) / 100;
    remaining = Math.max(Math.round((remaining - appliedAmount) * 100) / 100, 0);
    return {
      ...item,
      appliedAmount,
      isSelected: appliedAmount > 0,
      amountDraft: appliedAmount > 0 ? String(appliedAmount) : '',
      finalPendingAmount: Math.max(item.pendingAmount - appliedAmount, 0),
    };
  });
}

export const useApplyAdjustment = ({ open, adjustment }: UseApplyAdjustmentArgs) => {
  const requestedBalance =
    adjustment?.remainingAdjustmentBalance ?? adjustment?.adjustmentAmount ?? 0;
  const [serverBalance, setServerBalance] = useState<number | null>(null);
  const [kind, setKind] = useState(AdjustmentKind.PaidCredit);
  const isInstallmentReduction = kind === AdjustmentKind.InstallmentReduction;
  const approvedAmount = serverBalance ?? requestedBalance;
  const [items, setItems] = useState<AdjustmentApplyItem[]>([]);
  const [notes, setNotes] = useState('');
  const [errorText, setErrorText] = useState('');
  const [isContextError, setContextError] = useState(false);
  const [loadingContext, setLoadingContext] = useState(Boolean(open && adjustment?.id));
  const [loadAttempt, setLoadAttempt] = useState(0);
  const lastAttempt = useRef<{ fingerprint: string; key: string } | null>(null);

  const [getApplyContext, applyContextResp] = useLazyGetAdjustmentApplyContextQuery();
  const [applyAdjustment, applyResp] = useApplyFeeAdjustmentMutation();

  useEffect(() => {
    let active = true;

    const loadPendingFees = async () => {
      if (!open || !adjustment?.id) {
        if (active) {
          setItems([]);
          setNotes('');
          setErrorText('');
          setKind(AdjustmentKind.PaidCredit);
        }
        return;
      }

      try {
        setLoadingContext(true);
        setContextError(false);
        setErrorText('');
        setItems([]);
        setServerBalance(null);
        const result = await getApplyContext(adjustment.id).unwrap();
        if (!active) return;
        if (result.kind !== AdjustmentKind.PaidCredit &&
            result.kind !== AdjustmentKind.InstallmentReduction) {
          setContextError(true);
          setErrorText('The server returned an outdated adjustment preview. Update the backend and retry.');
          return;
        }
        setServerBalance(result.remainingAmount);
        setKind(result.kind);

        const pendingItems = (result.pendingFees || []).map((fee) => ({
          installmentId: fee.installmentId,
          dueFeeId: fee.dueFeeId,
          installmentLabel: fee.installmentLabel,
          monthOrder: fee.monthOrder,
          feeHeadId: fee.feeHeadId,
          feeHeadName: fee.feeHeadName,
          totalFees: fee.totalFees,
          paidAmount: fee.paidAmount,
          pendingAmount: fee.pendingAmount,
          adjustableAmount: fee.maxApplicableAmount,
          appliedAmount: 0,
          amountDraft: '',
          finalPendingAmount: fee.pendingAmount,
          isSelected: false,
        }));
        setItems(allocateInDueOrder(pendingItems, result.remainingAmount));
      } catch (error) {
        if (active) {
          setItems([]);
          setContextError(true);
          const problem = parseApiProblemDetail(error);
          setErrorText(problem.errorCode === 'Finance:FeeAdjustment:SelectedInstallmentsChanged'
            ? problem.detail
            : 'Could not load pending fees. Please retry before applying the adjustment.');
        }
      } finally {
        if (active) setLoadingContext(false);
      }
    };

    loadPendingFees();

    return () => {
      active = false;
    };
  }, [adjustment?.id, getApplyContext, open, loadAttempt]);

  const totalPendingFees = useMemo(
    () => items.reduce((sum, item) => sum + item.pendingAmount, 0),
    [items]
  );

  const totalAppliedAmount = useMemo(
    () => Math.round(items.reduce((sum, item) => sum + item.appliedAmount, 0) * 100) / 100,
    [items]
  );

  const selectedInstallmentsCount = useMemo(
    () => items.filter((item) => item.isSelected && item.appliedAmount > 0).length,
    [items]
  );

  const remainingAdjustmentBalance = useMemo(
    () => Math.max(Math.round((approvedAmount - totalAppliedAmount) * 100) / 100, 0),
    [approvedAmount, totalAppliedAmount]
  );

  const summary: AdjustmentApplySummary = useMemo(
    () => ({
      approvedAdjustmentAmount: approvedAmount,
      selectedInstallmentsCount,
      totalPendingFees,
      totalAppliedAmount,
      remainingAdjustmentBalance,
    }),
    [
      approvedAmount,
      remainingAdjustmentBalance,
      selectedInstallmentsCount,
      totalAppliedAmount,
      totalPendingFees,
    ]
  );

  const setSelection = useCallback((installmentId: string, checked: boolean) => {
    if (isInstallmentReduction) return;
    setItems((prev) =>
      prev.map((item) => {
        if (item.installmentId !== installmentId) return item;

        if (!checked) {
          return {
            ...item,
            isSelected: false,
            appliedAmount: 0,
            amountDraft: '',
            finalPendingAmount: item.pendingAmount,
          };
        }

        return { ...item, isSelected: true };
      })
    );
  }, [isInstallmentReduction]);

  const setAppliedAmount = useCallback(
    (installmentId: string, value: number | string) => {
      if (isInstallmentReduction) return;
      setItems((prev) => {
        const currentItem = prev.find((item) => item.installmentId === installmentId);
        if (!currentItem || !currentItem.isSelected) return prev;

        const numericValue = Number(value);
        const safeValue = Number.isFinite(numericValue) ? Math.max(numericValue, 0) : 0;
        const sumOthers = prev
          .filter((item) => item.installmentId !== installmentId)
          .reduce((sum, item) => sum + item.appliedAmount, 0);

        const maxAllowedByApproved = Math.max(
          Math.round((approvedAmount - sumOthers) * 100) / 100,
          0
        );
        const rowLimit = Math.min(currentItem.pendingAmount, currentItem.adjustableAmount);
        const cappedValue =
          Math.round(Math.min(safeValue, rowLimit, maxAllowedByApproved) * 100) / 100;

        if (safeValue > maxAllowedByApproved) {
          setErrorText('Total applied amount cannot exceed approved adjustment amount.');
        } else if (safeValue > rowLimit) {
          setErrorText('Applied amount cannot exceed the available amount of the selected row.');
        } else {
          setErrorText('');
        }

        return prev.map((item) =>
          item.installmentId === installmentId
            ? {
                ...item,
                appliedAmount: cappedValue,
                amountDraft: String(value),
                finalPendingAmount: Math.max(item.pendingAmount - cappedValue, 0),
              }
            : item
        );
      });
    },
    [approvedAmount, isInstallmentReduction]
  );

  const autoApply = useCallback(() => {
    setItems((prev) => allocateInDueOrder(prev, approvedAmount));
    setErrorText('');
  }, [approvedAmount]);

  const clearAutoSelection = useCallback(() => {
    if (isInstallmentReduction) return;
    setItems((prev) =>
      prev.map((item) => ({
        ...item,
        isSelected: false,
        appliedAmount: 0,
        amountDraft: '',
        finalPendingAmount: item.pendingAmount,
      }))
    );
    setErrorText('');
  }, [isInstallmentReduction]);

  const selectedLines = useMemo(
    () =>
      items
        .filter((item) => item.isSelected && item.appliedAmount > 0)
        .map((item) => ({
          installmentId: item.installmentId,
          dueFeeId: item.dueFeeId,
          feeHeadId: item.feeHeadId,
          feeHeadName: item.feeHeadName,
          installmentLabel: item.installmentLabel,
          originalPendingAmount: item.pendingAmount,
          appliedAmount: item.appliedAmount,
          finalPendingAmount: item.finalPendingAmount,
        })),
    [items]
  );

  const invalidFixedAllocation = isInstallmentReduction &&
    (remainingAdjustmentBalance > 0 ||
      items.some((item) => item.appliedAmount !== item.adjustableAmount));
  const hasInvalidAmounts = invalidFixedAllocation || items.some((item) => {
    if (!item.isSelected) return false;
    const draft = item.amountDraft ?? String(item.appliedAmount);
    return (
      !/^\d+(\.\d{1,2})?$/.test(draft) ||
      Number(draft) <= 0 ||
      Math.abs(Number(draft) - item.appliedAmount) > 0.00001
    );
  });

  const submit = useCallback(async () => {
    if (!adjustment) throw new Error('No adjustment selected.');
    if (loadingContext || isContextError)
      throw new Error('Load current pending fees before applying the adjustment.');
    if (invalidFixedAllocation)
      throw new Error('The saved adjustments could not be applied in full. Reload the request and check the installment balances.');
    if (hasInvalidAmounts) throw new Error('Review the adjustment amounts before continuing.');

    if (!selectedLines.length) {
      throw new Error('No eligible outstanding fees are available for this adjustment.');
    }

    const body = {
      approvalNotes: notes || undefined,
      allowPartialApply: !isInstallmentReduction,
      lines: selectedLines.map((line) => ({
        dueFeeId: line.dueFeeId!,
        feeHeadId: line.feeHeadId,
        installmentLabel: line.installmentLabel,
        appliedAmount: line.appliedAmount,
      })),
    };
    const fingerprint = JSON.stringify({ id: adjustment.id, body });
    if (lastAttempt.current?.fingerprint !== fingerprint) {
      lastAttempt.current = { fingerprint, key: crypto.randomUUID() };
    }
    const result = await applyAdjustment({
      id: adjustment.id,
      idempotencyKey: lastAttempt.current.key,
      body,
    }).unwrap();

    const mapped: ApplyAdjustmentDialogSubmitResult = {
      totalAppliedAmount: result.totalAppliedAmount,
      remainingAdjustmentBalance: result.remainingAmount,
      selectedInstallmentsCount: result.selectedInstallmentsCount,
      lines: result.lines.map((line) => ({
        installmentId: line.dueFeeId,
        dueFeeId: line.dueFeeId,
        feeHeadId: line.feeHeadId,
        feeHeadName: line.feeHeadName,
        installmentLabel: line.installmentLabel,
        originalPendingAmount: line.originalPendingAmount,
        appliedAmount: line.appliedAmount,
        finalPendingAmount: line.finalPendingAmount,
      })),
    };

    return mapped;
  }, [
    adjustment,
    applyAdjustment,
    notes,
    selectedLines,
    loadingContext,
    isContextError,
    invalidFixedAllocation,
    hasInvalidAmounts,
    isInstallmentReduction,
  ]);

  return {
    items,
    notes,
    setNotes,
    errorText,
    summary,
    isLoadingPendingFees:
      loadingContext || applyContextResp.isLoading || applyContextResp.isFetching,
    isContextError,
    isInstallmentReduction,
    hasInvalidAmounts,
    retryLoad: () => setLoadAttempt((attempt) => attempt + 1),
    isSubmitting: applyResp.isLoading,
    setSelection,
    setAppliedAmount,
    autoApply,
    clearAutoSelection,
    submit,
    selectedLines,
  };
};
