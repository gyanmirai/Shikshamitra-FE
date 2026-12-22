import type {
  PayrollPolicy,
  AttendancePolicy,
  WorkCalendarPolicy,
} from 'src/redux/hr/hr-policy-api';

import { useCallback } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import {
  attendanceNumericRules,
  getNumericPolicyInputError,
  isAttendanceThresholdOrderValid,
  getAttendanceOvertimeValidationError,
} from 'src/screens/hr/policies/hr-policy-ui-utils';
import {
  useClonePayrollPolicyMutation,
  useCreatePayrollPolicyMutation,
  useCloneAttendancePolicyMutation,
  useCreateAttendancePolicyMutation,
  useCloneWorkCalendarPolicyMutation,
  useCreateWorkCalendarPolicyMutation,
  useCreatePayrollPolicyWithTokenMutation,
  useUpdatePayrollPolicyWithTokenMutation,
  useCreateAttendancePolicyWithTokenMutation,
  useUpdateAttendancePolicyWithTokenMutation,
  useUpdateWorkCalendarPolicyWithTokenMutation,
} from 'src/redux/hr/hr-policy-api';

import { usePolicyImpact } from './use-policy-impact';
import { useWorkCalendarDraft } from './use-work-calendar-draft';
import { getCalendarValidationError } from './work-calendar-draft';
import {
  numberOrNull,
  getErrorMessage,
  getAcademicYearMonthRanges,
} from '../hr-policy-workspace-utils';

import type { CalendarYear } from './work-calendar-draft';
import type { usePolicyDrafts } from './use-policy-drafts';
import type { AttendanceNumericField } from '../hr-policy-ui-utils';
import type { DrawerState } from '../types/hr-policy-workspace.types';

type Options = Pick<
  ReturnType<typeof usePolicyImpact>,
  'runPolicyOperation' | 'previewPolicyImpact' | 'runWithImpactConfirmation'
> &
  Pick<ReturnType<typeof useWorkCalendarDraft>, 'calendarForm' | 'openCalendarDrawer'> & {
    drafts: ReturnType<typeof usePolicyDrafts>;
    currentYear?: CalendarYear | null;
    drawer: DrawerState;
    clearDrawer: () => void;
    setFormError: (error: string) => void;
  };
export function usePolicySaveCommands({
  drafts,
  currentYear,
  drawer,
  calendarForm,
  openCalendarDrawer,
  clearDrawer,
  setFormError,
  runPolicyOperation,
  previewPolicyImpact,
  runWithImpactConfirmation,
}: Options) {
  const academicYearId = currentYear?.id;
  const { openPayrollDrawer, openAttendanceDrawer, attendanceForm, payrollForm } = drafts.fields;
  const { calendarPayload, payrollPayload, attendancePayload, manualMonthDaysResult } =
    drafts.payloads;
  const [createWorkCalendarPolicy, createCalendarState] = useCreateWorkCalendarPolicyMutation();
  const [updateWorkCalendarPolicyWithToken, updateCalendarState] =
    useUpdateWorkCalendarPolicyWithTokenMutation();
  const [cloneWorkCalendarPolicy, cloneCalendarState] = useCloneWorkCalendarPolicyMutation();

  const [createPayrollPolicy, createPayrollState] = useCreatePayrollPolicyMutation();
  const [createPayrollPolicyWithToken] = useCreatePayrollPolicyWithTokenMutation();
  const [updatePayrollPolicyWithToken, updatePayrollState] =
    useUpdatePayrollPolicyWithTokenMutation();
  const [clonePayrollPolicy, clonePayrollState] = useClonePayrollPolicyMutation();

  const [createAttendancePolicy, createAttendanceState] = useCreateAttendancePolicyMutation();
  const [createAttendancePolicyWithToken] = useCreateAttendancePolicyWithTokenMutation();
  const [updateAttendancePolicyWithToken, updateAttendanceState] =
    useUpdateAttendancePolicyWithTokenMutation();
  const [cloneAttendancePolicy, cloneAttendanceState] = useCloneAttendancePolicyMutation();

  const clonePolicy = useCallback(
    async (
      type: 'calendar' | 'payroll' | 'attendance',
      item: WorkCalendarPolicy | PayrollPolicy | AttendancePolicy
    ) => {
      await runPolicyOperation(
        {
          key: 'clone-policy',
          title: 'Cloning policy',
          message: 'Preparing a draft copy for editing...',
        },
        async () => {
          try {
            if (type === 'calendar') {
              const cloned = await cloneWorkCalendarPolicy({
                id: item.id,
                name: `${item.name} Copy`,
              }).unwrap();
              openCalendarDrawer(cloned);
            } else if (type === 'payroll') {
              const cloned = await clonePayrollPolicy({
                id: item.id,
                name: `${item.name} Copy`,
              }).unwrap();
              openPayrollDrawer(cloned);
            } else {
              const cloned = await cloneAttendancePolicy({
                id: item.id,
                name: `${item.name} Copy`,
              }).unwrap();
              openAttendanceDrawer(cloned);
            }
            shikshaMitraToast.success({
              message: 'Draft copy created - review and save when ready',
            });
          } catch (error) {
            shikshaMitraToast.error({ message: getErrorMessage(error, 'Could not clone policy.') });
          }
        }
      );
    },
    [
      runPolicyOperation,
      cloneAttendancePolicy,
      clonePayrollPolicy,
      cloneWorkCalendarPolicy,
      openAttendanceDrawer,
      openCalendarDrawer,
      openPayrollDrawer,
    ]
  );

  const saveCalendar = useCallback(async () => {
    const errorMessage = getCalendarValidationError(calendarForm, currentYear);
    if (errorMessage) {
      setFormError(errorMessage);
      return;
    }
    const body = calendarPayload;
    if (!body || !academicYearId) return;

    await runPolicyOperation(
      {
        key: 'save-calendar',
        title: drawer?.mode === 'edit' ? 'Saving work calendar' : 'Creating work calendar',
        message:
          drawer?.mode === 'edit'
            ? 'Checking impact and saving the work calendar...'
            : 'Saving the new work calendar...',
      },
      async () => {
        try {
          if (drawer?.mode === 'edit' && drawer.item?.id) {
            const preview = await previewPolicyImpact({
              policyType: 'work_calendar',
              policyId: drawer.item.id,
              academicYearId,
              action: 'update',
              workCalendarPolicy: body,
            }).unwrap();
            await runWithImpactConfirmation(preview, 'Save work calendar', async (token) => {
              await updateWorkCalendarPolicyWithToken({
                id: drawer.item!.id,
                body,
                token,
              }).unwrap();
              shikshaMitraToast.success({ message: 'Work calendar updated successfully' });
              clearDrawer();
            });
          } else {
            await createWorkCalendarPolicy(body).unwrap();
            shikshaMitraToast.success({ message: 'Work calendar created successfully' });
            clearDrawer();
          }
        } catch (error) {
          setFormError(getErrorMessage(error, 'Could not save work calendar policy.'));
        }
      }
    );
  }, [
    academicYearId,
    setFormError,
    calendarPayload,
    calendarForm,
    clearDrawer,
    currentYear,
    runPolicyOperation,
    createWorkCalendarPolicy,
    drawer,
    previewPolicyImpact,
    runWithImpactConfirmation,
    updateWorkCalendarPolicyWithToken,
  ]);

  const savePayroll = useCallback(async () => {
    if (!academicYearId || !payrollForm.name.trim() || !payrollForm.workCalendarPolicyId) {
      setFormError('Name and active work calendar are required.');
      return;
    }
    const isManualDays = payrollPayload?.dayCalculationType === 'manual-days';
    if (isManualDays) {
      if (getAcademicYearMonthRanges(currentYear?.startDate, currentYear?.endDate).length === 0) {
        setFormError('Manual Days mode requires an academic year with valid start and end dates.');
        return;
      }
      if (manualMonthDaysResult.error) {
        setFormError(manualMonthDaysResult.error);
        return;
      }
    }
    const body = payrollPayload;
    if (!body) return;
    await runPolicyOperation(
      {
        key: 'save-payroll',
        title: drawer?.mode === 'edit' ? 'Saving payroll policy' : 'Creating payroll policy',
        message:
          drawer?.mode === 'edit'
            ? 'Checking impact and saving the payroll policy...'
            : 'Saving the new payroll policy...',
      },
      async () => {
        try {
          if (drawer?.mode === 'edit' && drawer.item?.id) {
            const preview = await previewPolicyImpact({
              policyType: 'payroll',
              policyId: drawer.item.id,
              academicYearId,
              action: 'update',
              payrollPolicy: body,
            }).unwrap();
            await runWithImpactConfirmation(preview, 'Save payroll policy', async (token) => {
              await updatePayrollPolicyWithToken({ id: drawer.item!.id, body, token }).unwrap();
              shikshaMitraToast.success({ message: 'Payroll policy updated successfully' });
              clearDrawer();
            });
          } else if (body.status === 'active' && body.isDefault) {
            const preview = await previewPolicyImpact({
              policyType: 'payroll',
              academicYearId,
              action: 'create-default',
              payrollPolicy: body,
            }).unwrap();
            await runWithImpactConfirmation(preview, 'Create payroll policy', async (token) => {
              await createPayrollPolicyWithToken({ body, token }).unwrap();
              shikshaMitraToast.success({ message: 'Payroll policy created successfully' });
              clearDrawer();
            });
          } else {
            await createPayrollPolicy(body).unwrap();
            shikshaMitraToast.success({ message: 'Payroll policy created successfully' });
            clearDrawer();
          }
        } catch (error) {
          setFormError(getErrorMessage(error, 'Could not save payroll policy.'));
        }
      }
    );
  }, [
    academicYearId,
    runPolicyOperation,
    setFormError,
    payrollPayload,
    manualMonthDaysResult,
    clearDrawer,
    createPayrollPolicy,
    createPayrollPolicyWithToken,
    currentYear,
    drawer,
    payrollForm,
    previewPolicyImpact,
    runWithImpactConfirmation,
    updatePayrollPolicyWithToken,
  ]);

  const saveAttendance = useCallback(async () => {
    const formToSave = attendanceForm;
    const body = attendancePayload;
    const full = Number(formToSave.fullDayThresholdPercentage);
    const half = Number(formToSave.halfDayThresholdPercentage);
    const absent = Number(formToSave.absentThresholdPercentage);
    if (!body?.name || !body.workCalendarPolicyId) {
      setFormError('Name and active work calendar are required.');
      return;
    }
    if (!isAttendanceThresholdOrderValid(full, half, absent)) {
      setFormError('');
      return;
    }
    const overtimeValidationError = getAttendanceOvertimeValidationError({
      overtimeEnabled: formToSave.overtimeEnabled,
      overtimeRate: formToSave.overtimeRate,
      minOvertimeMinutes: formToSave.minOvertimeMinutes,
    });
    if (overtimeValidationError) {
      setFormError(overtimeValidationError);
      return;
    }
    if (
      formToSave.penaltyType === 'salary_deduction' &&
      (!numberOrNull(formToSave.penaltyDeductionAmount) ||
        Number(formToSave.penaltyDeductionAmount) <= 0)
    ) {
      setFormError('Penalty deduction amount is required when penalty action is Salary Deduction.');
      return;
    }
    const invalidRule = (Object.keys(attendanceNumericRules) as AttendanceNumericField[]).find(
      (field) => getNumericPolicyInputError(formToSave[field] || '', attendanceNumericRules[field])
    );
    if (invalidRule) {
      setFormError(
        getNumericPolicyInputError(
          formToSave[invalidRule] || '',
          attendanceNumericRules[invalidRule]
        )
      );
      return;
    }
    await runPolicyOperation(
      {
        key: 'save-attendance',
        title: drawer?.mode === 'edit' ? 'Saving attendance policy' : 'Creating attendance policy',
        message:
          drawer?.mode === 'edit'
            ? 'Checking impact and saving the attendance policy...'
            : 'Saving the new attendance policy...',
      },
      async () => {
        try {
          if (drawer?.mode === 'edit' && drawer.item?.id) {
            const preview = await previewPolicyImpact({
              policyType: 'attendance',
              policyId: drawer.item.id,
              academicYearId,
              action: 'update',
              attendancePolicy: body,
            }).unwrap();
            await runWithImpactConfirmation(preview, 'Save attendance policy', async (token) => {
              await updateAttendancePolicyWithToken({ id: drawer.item!.id, body, token }).unwrap();
              shikshaMitraToast.success({ message: 'Attendance policy updated successfully' });
              clearDrawer();
            });
          } else if (body.status === 'active' && body.isDefault) {
            const preview = await previewPolicyImpact({
              policyType: 'attendance',
              academicYearId,
              action: 'create-default',
              attendancePolicy: body,
            }).unwrap();
            await runWithImpactConfirmation(preview, 'Create attendance policy', async (token) => {
              await createAttendancePolicyWithToken({ body, token }).unwrap();
              shikshaMitraToast.success({ message: 'Attendance policy created successfully' });
              clearDrawer();
            });
          } else {
            await createAttendancePolicy(body).unwrap();
            shikshaMitraToast.success({ message: 'Attendance policy created successfully' });
            clearDrawer();
          }
        } catch (error) {
          setFormError(getErrorMessage(error, 'Could not save attendance policy.'));
        }
      }
    );
  }, [
    academicYearId,
    runPolicyOperation,
    setFormError,
    attendanceForm,
    attendancePayload,
    clearDrawer,
    createAttendancePolicy,
    createAttendancePolicyWithToken,
    drawer,
    previewPolicyImpact,
    runWithImpactConfirmation,
    updateAttendancePolicyWithToken,
  ]);

  return {
    createCalendarState,
    updateCalendarState,
    cloneCalendarState,
    createPayrollState,
    updatePayrollState,
    clonePayrollState,
    createAttendanceState,
    updateAttendanceState,
    cloneAttendanceState,
    saveCalendar,
    savePayroll,
    saveAttendance,
    clonePolicy,
  } as const;
}
