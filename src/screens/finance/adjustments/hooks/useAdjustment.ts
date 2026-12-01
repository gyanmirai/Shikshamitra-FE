import type { RootState } from 'src/redux/store';
import { useRef } from 'react';
import { useSelector } from 'react-redux';
import { financePermissions } from 'src/constants/finance-menu';
import {
  useCreateFeeAdjustmentMutation,
  useUpdateFeeAdjustmentMutation,
  useDeleteFeeAdjustmentMutation,
  useRejectFeeAdjustmentMutation,
} from 'src/redux/finance/adjustments/adjustmentApi';
import type { IAdjustmentFullFormValues } from '../types/adjustmentFormValues';
import { buildAdjustmentApiPayload } from '../types/adjustmentFormValues';
import { useFinancePermissions } from '../../hooks/useFinancePermissions';

/** Writes invalidate the owning list/detail tags; the visible worklist owns its scoped counts. */
export function useAdjustment() {
  const access = useFinancePermissions(financePermissions.fees.adjustment);
  const currentYear = useSelector((state: RootState) => state.globalState.currentYear);
  const [createFeeAdjustment, createState] = useCreateFeeAdjustmentMutation();
  const [updateFeeAdjustment, updateState] = useUpdateFeeAdjustmentMutation();
  const [deleteFeeAdjustment, deleteState] = useDeleteFeeAdjustmentMutation();
  const [rejectFeeAdjustment, rejectState] = useRejectFeeAdjustmentMutation();
  const createAttempt = useRef<{ fingerprint: string; key: string } | null>(null);
  const createAdjustment = async (values: IAdjustmentFullFormValues, replacingAdjustmentId?: string) => {
    if (!access.canAdd) throw new Error('You do not have permission to create adjustments.');
    if (!currentYear?.id) throw new Error('Academic year is required.');
    const draft = buildAdjustmentApiPayload(values);
    const fingerprint = JSON.stringify({ academicYearId: currentYear.id, replacingAdjustmentId, draft });
    const key =
      createAttempt.current?.fingerprint === fingerprint
        ? createAttempt.current.key
        : crypto.randomUUID();
    createAttempt.current = { fingerprint, key };
    const request = {
      academicYearId: currentYear.id,
      body: { ...draft, idempotencyKey: key },
    };
    return replacingAdjustmentId
      ? updateFeeAdjustment({ ...request, id: replacingAdjustmentId }).unwrap()
      : createFeeAdjustment(request).unwrap();
  };
  const deleteAdjustment = async (id: string) => {
    if (!access.canDelete) throw new Error('You do not have permission to delete adjustments.');
    await deleteFeeAdjustment(id).unwrap();
  };
  const rejectAdjustment = async (id: string, _rejectedBy: string, rejectionReason: string) => {
    if (!access.canReject) throw new Error('You do not have permission to reject adjustments.');
    await rejectFeeAdjustment({ id, body: { message: rejectionReason } }).unwrap();
  };
  return {
    createAdjustment,
    deleteAdjustment,
    rejectAdjustment,
    isCreating: createState.isLoading || updateState.isLoading,
    isDeleting: deleteState.isLoading,
    isRejecting: rejectState.isLoading,
  };
}
