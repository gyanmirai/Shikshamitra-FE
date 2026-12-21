'use client';

import type {
  PayrollPolicy,
  AttendancePolicy,
  WorkCalendarPolicy,
} from 'src/redux/hr/hr-policy-api';

import { useRef, useState, useCallback } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import { usePreviewPolicyImpactMutation } from 'src/redux/hr/hr-policy-api';

import { getErrorMessage } from '../hr-policy-workspace-utils';

import type {
  PendingImpactAction,
  PolicyOperationState,
  HrPolicyImpactPreview,
} from '../types/hr-policy-workspace.types';

export function usePolicyImpact() {
  const [impactDrawerOpen, setImpactDrawerOpen] = useState(false);
  const [impactPreview, setImpactPreview] = useState<HrPolicyImpactPreview | null>(null);
  const [impactPreviewError, setImpactPreviewError] = useState('');
  const [pendingImpactAction, setPendingImpactAction] = useState<PendingImpactAction>(null);

  const [activePolicyOperation, setActivePolicyOperation] = useState<PolicyOperationState>(null);

  const [previewPolicyImpact, previewPolicyImpactState] = usePreviewPolicyImpactMutation();

  const isPolicyOperationActive = Boolean(activePolicyOperation);

  // An event can repeat before React has rendered the disabled controls.
  const inFlight = useRef(false);
  const runPolicyOperation = useCallback(
    async <T>(
      operation: Exclude<PolicyOperationState, null>,
      task: () => Promise<T>
    ): Promise<T | undefined> => {
      if (inFlight.current) return undefined;
      inFlight.current = true;
      setActivePolicyOperation(operation);
      try {
        return await task();
      } finally {
        inFlight.current = false;
        setActivePolicyOperation(null);
      }
    },
    []
  );

  const clearImpactDrawer = useCallback(() => {
    setImpactDrawerOpen(false);
    setImpactPreview(null);
    setImpactPreviewError('');
    setPendingImpactAction(null);
  }, []);

  const closeImpactDrawer = useCallback(() => {
    if (isPolicyOperationActive) return;
    clearImpactDrawer();
  }, [clearImpactDrawer, isPolicyOperationActive]);

  const openImpactDrawerLoading = useCallback(() => {
    setImpactDrawerOpen(true);
    setImpactPreview(null);
    setImpactPreviewError('');
    setPendingImpactAction(null);
  }, []);

  const runWithImpactConfirmation = useCallback(
    async (
      preview: HrPolicyImpactPreview,
      label: string,
      run: (token?: string) => Promise<void>
    ) => {
      setImpactPreviewError('');
      if (preview.blockingWarnings?.length || preview.requiresConfirmation) {
        setImpactDrawerOpen(true);
        setImpactPreview(preview);
        setPendingImpactAction({ label, run });
        return;
      }
      setPendingImpactAction(null);
      await run();
      clearImpactDrawer();
    },
    [clearImpactDrawer]
  );

  const confirmPendingImpactAction = useCallback(async () => {
    if (!pendingImpactAction || !impactPreview) return;
    if (impactPreview.blockingWarnings?.length) return;
    await runPolicyOperation(
      {
        key: 'confirm-impact',
        title: pendingImpactAction.label,
        message: 'Applying the confirmed policy change...',
      },
      async () => {
        try {
          await pendingImpactAction.run(impactPreview.confirmationToken || undefined);
          clearImpactDrawer();
        } catch (error) {
          shikshaMitraToast.error({
            message: getErrorMessage(error, 'Could not complete confirmed policy action.'),
          });
        }
      }
    );
  }, [clearImpactDrawer, impactPreview, pendingImpactAction, runPolicyOperation]);

  const previewPolicyRowImpact = useCallback(
    async (
      policyType: 'work_calendar' | 'payroll' | 'attendance',
      item: WorkCalendarPolicy | PayrollPolicy | AttendancePolicy,
      action = 'update'
    ) => {
      openImpactDrawerLoading();
      await runPolicyOperation(
        {
          key: 'preview-impact',
          title: 'Checking impact',
          message:
            'Finding staff, assignments, and locked payroll periods affected by this action...',
        },
        async () => {
          try {
            const response = await previewPolicyImpact({
              policyType,
              policyId: item.id,
              academicYearId: item.academicYearId,
              action,
            }).unwrap();
            setImpactPreview(response);
          } catch (error) {
            setImpactPreviewError(getErrorMessage(error, 'Could not preview policy impact.'));
          }
        }
      );
    },
    [openImpactDrawerLoading, previewPolicyImpact, runPolicyOperation]
  );

  return {
    activePolicyOperation,
    isPolicyOperationActive,
    runPolicyOperation,
    impactDrawerOpen,
    impactPreview,
    impactPreviewError,
    pendingImpactAction,
    previewPolicyImpact,
    previewPolicyImpactState,
    openImpactDrawerLoading,
    closeImpactDrawer,
    confirmPendingImpactAction,
    previewPolicyRowImpact,
    runWithImpactConfirmation,
    setImpactPreview,
    setImpactPreviewError,
  };
}
