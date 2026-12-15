import type {
  HrPolicyAssignment,
  CreateUpdateHrPolicyAssignment,
} from 'src/redux/hr/hr-policy-api';

import { useCallback } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import {
  usePreviewPolicyAssignmentImpactMutation,
  useCreateHrPolicyAssignmentWithTokenMutation,
  useUpdateHrPolicyAssignmentWithTokenMutation,
  useDeleteHrPolicyAssignmentWithTokenMutation,
} from 'src/redux/hr/hr-policy-api';

import {
  getErrorMessage,
  getAssignmentConflict,
  getAssignmentFormValidationError,
  getEffectiveAssignmentLeavePolicyId,
} from '../hr-policy-workspace-utils';

import type {
  DrawerState,
  AssignmentForm,
  RunPolicyOperation,
  HrPolicyImpactPreview,
  HrPolicyAssignmentConflict,
} from '../types/hr-policy-workspace.types';

type Props = {
  academicYearId?: string;
  defaultLeavePolicyId?: string;
  drawer: DrawerState;
  assignmentForm: AssignmentForm;
  clearDrawer: () => void;
  setFormError: (message: string) => void;
  setAssignmentDateError: (message: string) => void;
  setAssignmentConflict: (conflict: HrPolicyAssignmentConflict | null) => void;
  openImpactDrawerLoading: () => void;
  setImpactPreview: (preview: HrPolicyImpactPreview) => void;
  setImpactPreviewError: (message: string) => void;
  runPolicyOperation: RunPolicyOperation;
  runWithImpactConfirmation: (
    preview: HrPolicyImpactPreview,
    label: string,
    run: (token?: string) => Promise<void>
  ) => Promise<void>;
};

function buildAssignmentPayload(
  academicYearId: string,
  assignmentForm: AssignmentForm
): CreateUpdateHrPolicyAssignment {
  return {
    academicYearId,
    targetType: assignmentForm.targetType,
    targetKey: assignmentForm.targetKey.trim(),
    targetDisplayName: assignmentForm.targetDisplayName || null,
    payrollPolicyId: assignmentForm.payrollPolicyId,
    attendancePolicyId: assignmentForm.attendancePolicyId,
    leavePolicyId: assignmentForm.leavePolicyId,
    effectiveFrom: assignmentForm.effectiveFrom,
    effectiveTo: assignmentForm.effectiveTo || null,
    priority: Number(assignmentForm.priority || 0),
    assignmentReason: assignmentForm.assignmentReason || null,
    isActive: assignmentForm.isActive,
  };
}

export function usePolicyAssignmentCommands({
  academicYearId,
  defaultLeavePolicyId,
  drawer,
  assignmentForm,
  clearDrawer,
  setFormError,
  setAssignmentDateError,
  setAssignmentConflict,
  openImpactDrawerLoading,
  setImpactPreview,
  setImpactPreviewError,
  runPolicyOperation,
  runWithImpactConfirmation,
}: Props) {
  const [createHrPolicyAssignmentWithToken, createAssignmentState] =
    useCreateHrPolicyAssignmentWithTokenMutation();
  const [updateHrPolicyAssignmentWithToken, updateAssignmentState] =
    useUpdateHrPolicyAssignmentWithTokenMutation();
  const [deleteHrPolicyAssignmentWithToken, deleteAssignmentState] =
    useDeleteHrPolicyAssignmentWithTokenMutation();

  const [previewPolicyAssignmentImpact, previewPolicyAssignmentImpactState] =
    usePreviewPolicyAssignmentImpactMutation();

  const saveAssignment = useCallback(async () => {
    if (
      !academicYearId ||
      !assignmentForm.targetKey.trim() ||
      !assignmentForm.payrollPolicyId ||
      !assignmentForm.attendancePolicyId ||
      !assignmentForm.leavePolicyId ||
      !assignmentForm.effectiveFrom
    ) {
      setFormError('Target, policies, and effective from are required.');
      if (!assignmentForm.effectiveFrom) setAssignmentDateError('Effective from is required.');
      return;
    }
    const assignmentValidationError = getAssignmentFormValidationError(assignmentForm);
    if (assignmentValidationError) {
      if (assignmentValidationError.toLowerCase().includes('effective')) {
        setAssignmentDateError(assignmentValidationError);
      }
      setFormError(assignmentValidationError);
      return;
    }
    const body = buildAssignmentPayload(academicYearId, assignmentForm);
    await runPolicyOperation(
      {
        key: 'save-assignment',
        title: drawer?.mode === 'edit' ? 'Saving assignment' : 'Creating assignment',
        message: 'Checking assignment impact and applying the policy assignment...',
      },
      async () => {
        try {
          setAssignmentConflict(null);
          const action = drawer?.mode === 'edit' ? 'update' : 'create';
          const assignmentId = drawer?.mode === 'edit' ? drawer.item?.id : undefined;
          const preview = await previewPolicyAssignmentImpact({
            action,
            assignmentId,
            assignment: body,
          }).unwrap();
          if (drawer?.mode === 'edit' && drawer.item?.id) {
            await runWithImpactConfirmation(preview, 'Save policy assignment', async (token) => {
              await updateHrPolicyAssignmentWithToken({
                id: drawer.item!.id,
                body,
                token,
              }).unwrap();
              shikshaMitraToast.success({ message: 'Policy assignment saved' });
              clearDrawer();
            });
          } else {
            await runWithImpactConfirmation(preview, 'Save policy assignment', async (token) => {
              await createHrPolicyAssignmentWithToken({ body, token }).unwrap();
              shikshaMitraToast.success({ message: 'Policy assignment saved' });
              clearDrawer();
            });
          }
        } catch (error) {
          const conflict = getAssignmentConflict(error);
          const message = getErrorMessage(
            error,
            'Assignment overlaps an active rule for the same target and date range.'
          );
          if (conflict) {
            setAssignmentConflict(conflict);
            setAssignmentDateError('This date range overlaps another active assignment.');
          } else if (message.toLowerCase().includes('overlap')) {
            setAssignmentDateError(message);
          } else {
            setFormError(message);
          }
        }
      }
    );
  }, [
    academicYearId,
    assignmentForm,
    clearDrawer,
    createHrPolicyAssignmentWithToken,
    drawer,
    previewPolicyAssignmentImpact,
    runPolicyOperation,
    runWithImpactConfirmation,
    setAssignmentConflict,
    setAssignmentDateError,
    setFormError,
    updateHrPolicyAssignmentWithToken,
  ]);

  const deleteAssignment = useCallback(
    async (item: HrPolicyAssignment) => {
      openImpactDrawerLoading();
      await runPolicyOperation(
        {
          key: 'delete-assignment',
          title: 'Deactivating assignment',
          message: 'Checking impact before deactivating this policy assignment...',
        },
        async () => {
          try {
            const effectiveLeavePolicyId = getEffectiveAssignmentLeavePolicyId(
              item,
              defaultLeavePolicyId
            );
            if (!effectiveLeavePolicyId) {
              setFormError(
                'A single default leave policy is required before previewing impact for this legacy assignment.'
              );
              return;
            }

            const preview = await previewPolicyAssignmentImpact({
              action: 'delete',
              assignmentId: item.id,
              assignment: {
                academicYearId: item.academicYearId,
                targetType: item.targetType,
                targetKey: item.targetKey,
                targetDisplayName: item.targetDisplayName || null,
                payrollPolicyId: item.payrollPolicyId,
                attendancePolicyId: item.attendancePolicyId,
                leavePolicyId: effectiveLeavePolicyId,
                effectiveFrom: item.effectiveFrom,
                effectiveTo: item.effectiveTo || null,
                priority: item.priority,
                assignmentReason: item.assignmentReason || null,
                isActive: false,
              },
            }).unwrap();
            await runWithImpactConfirmation(
              preview,
              'Deactivate policy assignment',
              async (token) => {
                await deleteHrPolicyAssignmentWithToken({ id: item.id, token }).unwrap();
                shikshaMitraToast.success({ message: 'Policy assignment deactivated' });
              }
            );
          } catch (error) {
            setImpactPreviewError(getErrorMessage(error, 'Could not deactivate assignment.'));
          }
        }
      );
    },
    [
      defaultLeavePolicyId,
      deleteHrPolicyAssignmentWithToken,
      openImpactDrawerLoading,
      previewPolicyAssignmentImpact,
      runPolicyOperation,
      runWithImpactConfirmation,
      setFormError,
      setImpactPreviewError,
    ]
  );

  const previewCurrentAssignmentImpact = useCallback(async () => {
    if (
      !academicYearId ||
      !assignmentForm.targetKey.trim() ||
      !assignmentForm.payrollPolicyId ||
      !assignmentForm.attendancePolicyId ||
      !assignmentForm.leavePolicyId ||
      !assignmentForm.effectiveFrom
    ) {
      setFormError('Target, policies, and effective from are required before impact preview.');
      if (!assignmentForm.effectiveFrom) setAssignmentDateError('Effective from is required.');
      return;
    }
    const assignmentValidationError = getAssignmentFormValidationError(assignmentForm);
    if (assignmentValidationError) {
      if (assignmentValidationError.toLowerCase().includes('effective')) {
        setAssignmentDateError(assignmentValidationError);
      }
      setFormError(assignmentValidationError);
      return;
    }
    openImpactDrawerLoading();
    await runPolicyOperation(
      {
        key: 'preview-impact',
        title: 'Checking assignment impact',
        message: 'Finding affected staff and policy conflicts for this assignment...',
      },
      async () => {
        try {
          const response = await previewPolicyAssignmentImpact({
            action: drawer?.mode === 'edit' ? 'update' : 'create',
            assignmentId: drawer?.item?.id,
            assignment: buildAssignmentPayload(academicYearId, assignmentForm),
          }).unwrap();
          setImpactPreview(response);
        } catch (error) {
          const conflict = getAssignmentConflict(error);
          if (conflict) setAssignmentConflict(conflict);
          setImpactPreviewError(getErrorMessage(error, 'Could not preview assignment impact.'));
        }
      }
    );
  }, [
    academicYearId,
    assignmentForm,
    drawer,
    openImpactDrawerLoading,
    previewPolicyAssignmentImpact,
    runPolicyOperation,
    setAssignmentConflict,
    setAssignmentDateError,
    setFormError,
    setImpactPreview,
    setImpactPreviewError,
  ]);

  return {
    saveAssignment,
    deleteAssignment,
    previewCurrentAssignmentImpact,
    createAssignmentState,
    updateAssignmentState,
    deleteAssignmentState,
    previewPolicyAssignmentImpactState,
  };
}
