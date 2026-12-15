import type {
  PayrollPolicy,
  AttendancePolicy,
  WorkCalendarPolicy,
} from 'src/redux/hr/hr-policy-api';

import { useCallback } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import {
  usePreviewPolicyImpactMutation,
  useUnarchivePayrollPolicyMutation,
  useUnarchiveAttendancePolicyMutation,
  useUnarchiveWorkCalendarPolicyMutation,
  useDeletePayrollPolicyWithTokenMutation,
  useDeleteAttendancePolicyWithTokenMutation,
  useSetDefaultPayrollPolicyWithTokenMutation,
  useDeleteWorkCalendarPolicyWithTokenMutation,
  useSetDefaultAttendancePolicyWithTokenMutation,
} from 'src/redux/hr/hr-policy-api';

import { getErrorMessage } from '../hr-policy-workspace-utils';

import type {
  PolicyOperationState,
  HrPolicyImpactPreview,
} from '../types/hr-policy-workspace.types';

export function usePolicyLifecycleCommands({
  openImpactDrawerLoading,
  previewPolicyImpact,
  runPolicyOperation,
  runWithImpactConfirmation,
  setImpactPreviewError,
}: {
  openImpactDrawerLoading: () => void;
  previewPolicyImpact: ReturnType<typeof usePreviewPolicyImpactMutation>[0];
  runPolicyOperation: <T>(
    operation: Exclude<PolicyOperationState, null>,
    task: () => Promise<T>
  ) => Promise<T | undefined>;
  runWithImpactConfirmation: (
    preview: HrPolicyImpactPreview,
    label: string,
    run: (token?: string) => Promise<void>
  ) => Promise<void>;
  setImpactPreviewError: (error: string) => void;
}) {
  const [unarchivePayrollPolicy, unarchivePayrollState] = useUnarchivePayrollPolicyMutation();
  const [unarchiveAttendancePolicy, unarchiveAttendanceState] =
    useUnarchiveAttendancePolicyMutation();
  const [unarchiveWorkCalendarPolicy, unarchiveCalendarState] =
    useUnarchiveWorkCalendarPolicyMutation();
  const [deletePayrollPolicyWithToken, deletePayrollState] =
    useDeletePayrollPolicyWithTokenMutation();
  const [deleteAttendancePolicyWithToken, deleteAttendanceState] =
    useDeleteAttendancePolicyWithTokenMutation();
  const [setDefaultPayrollPolicyWithToken, payrollDefaultState] =
    useSetDefaultPayrollPolicyWithTokenMutation();
  const [deleteWorkCalendarPolicyWithToken, deleteCalendarState] =
    useDeleteWorkCalendarPolicyWithTokenMutation();
  const [setDefaultAttendancePolicyWithToken, attendanceDefaultState] =
    useSetDefaultAttendancePolicyWithTokenMutation();

  const archivePolicy = useCallback(
    async (
      type: 'payroll' | 'attendance' | 'calendar',
      item: PayrollPolicy | AttendancePolicy | WorkCalendarPolicy
    ) => {
      openImpactDrawerLoading();
      await runPolicyOperation(
        {
          key: 'archive-policy',
          title: 'Archiving policy',
          message: 'Checking impact before archiving this policy...',
        },
        async () => {
          try {
            const policyType = type === 'calendar' ? 'work_calendar' : type;
            const preview = await previewPolicyImpact({
              policyType,
              policyId: item.id,
              academicYearId: item.academicYearId,
              action: 'archive',
            }).unwrap();
            await runWithImpactConfirmation(preview, 'Archive policy', async (token) => {
              if (type === 'payroll')
                await deletePayrollPolicyWithToken({ id: item.id, token }).unwrap();
              else if (type === 'attendance')
                await deleteAttendancePolicyWithToken({ id: item.id, token }).unwrap();
              else await deleteWorkCalendarPolicyWithToken({ id: item.id, token }).unwrap();
              shikshaMitraToast.success({ message: 'Policy archived successfully' });
            });
          } catch (error) {
            setImpactPreviewError(getErrorMessage(error, 'Could not archive policy.'));
          }
        }
      );
    },
    [
      deleteAttendancePolicyWithToken,
      deletePayrollPolicyWithToken,
      deleteWorkCalendarPolicyWithToken,
      openImpactDrawerLoading,
      previewPolicyImpact,
      runPolicyOperation,
      runWithImpactConfirmation,
      setImpactPreviewError,
    ]
  );

  const unarchivePolicy = useCallback(
    async (
      type: 'payroll' | 'attendance' | 'calendar',
      item: PayrollPolicy | AttendancePolicy | WorkCalendarPolicy
    ) => {
      await runPolicyOperation(
        {
          key: 'unarchive-policy',
          title: 'Unarchiving policy',
          message: 'Restoring this policy as a draft...',
        },
        async () => {
          try {
            if (type === 'payroll') await unarchivePayrollPolicy(item.id).unwrap();
            else if (type === 'attendance') await unarchiveAttendancePolicy(item.id).unwrap();
            else await unarchiveWorkCalendarPolicy(item.id).unwrap();
            shikshaMitraToast.success({ message: 'Policy restored as draft' });
          } catch (error) {
            shikshaMitraToast.error({
              message: getErrorMessage(error, 'Could not unarchive policy.'),
            });
          }
        }
      );
    },
    [
      runPolicyOperation,
      unarchiveAttendancePolicy,
      unarchivePayrollPolicy,
      unarchiveWorkCalendarPolicy,
    ]
  );

  const setDefaultWithImpact = useCallback(
    async (type: 'payroll' | 'attendance', item: PayrollPolicy | AttendancePolicy) => {
      openImpactDrawerLoading();
      await runPolicyOperation(
        {
          key: 'set-default',
          title: 'Setting default policy',
          message: 'Checking impact before changing the default policy...',
        },
        async () => {
          try {
            const preview = await previewPolicyImpact({
              policyType: type,
              policyId: item.id,
              academicYearId: item.academicYearId,
              action: 'set-default',
            }).unwrap();
            await runWithImpactConfirmation(preview, 'Set default policy', async (token) => {
              if (type === 'payroll')
                await setDefaultPayrollPolicyWithToken({ id: item.id, token }).unwrap();
              else await setDefaultAttendancePolicyWithToken({ id: item.id, token }).unwrap();
              shikshaMitraToast.success({ message: 'Default policy updated successfully' });
            });
          } catch (error) {
            setImpactPreviewError(getErrorMessage(error, 'Could not set default policy.'));
          }
        }
      );
    },
    [
      openImpactDrawerLoading,
      previewPolicyImpact,
      runPolicyOperation,
      runWithImpactConfirmation,
      setImpactPreviewError,
      setDefaultAttendancePolicyWithToken,
      setDefaultPayrollPolicyWithToken,
    ]
  );

  return {
    deleteCalendarState,
    unarchiveCalendarState,
    deletePayrollState,
    unarchivePayrollState,
    deleteAttendanceState,
    unarchiveAttendanceState,
    payrollDefaultState,
    attendanceDefaultState,
    archivePolicy,
    unarchivePolicy,
    setDefaultWithImpact,
  };
}
