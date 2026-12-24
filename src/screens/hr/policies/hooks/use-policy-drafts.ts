import type {
  PayrollPolicy,
  AttendancePolicy,
  WorkCalendarPolicy,
  EditablePolicyStatus,
  CreateUpdatePayrollPolicy,
  CreateUpdateAttendancePolicy,
} from 'src/redux/hr/hr-policy-api';

import { useMemo, useState, useCallback } from 'react';
import {
  DEFAULT_OVERTIME_RATE,
  isPayrollPolicyUnchanged,
  isAttendancePolicyUnchanged,
  isWorkCalendarPolicyUnchanged,
} from 'src/screens/hr/policies/hr-policy-change-utils';
import {
  attendanceNumericRules,
  clampNumericPolicyInput,
  normalizeEditableDefault,
  getNumericPolicyInputError,
  sanitizeNumericPolicyInput,
  isAttendanceThresholdOrderValid,
} from 'src/screens/hr/policies/hr-policy-ui-utils';

import { buildCalendarPayload } from './work-calendar-draft';
import {
  defaultPayrollForm,
  defaultAttendanceForm,
  ATTENDANCE_ADVANCED_KEYS,
} from '../hr-policy-workspace.constants';
import {
  numberOrNull,
  buildManualMonthDaysMap,
  buildManualMonthDaysPayload,
  payrollManualMonthDaysToMap,
  normalizePayrollDayCalculationType,
} from '../hr-policy-workspace-utils';

import type { CalendarYear } from './work-calendar-draft';
import type { AttendanceNumericField } from '../hr-policy-ui-utils';
import type { DrawerState , PayrollForm, AttendanceForm, WorkCalendarForm } from '../types/hr-policy-workspace.types';

function hasCustomAttendanceAdvancedSettings(form: AttendanceForm): boolean {
  const defaults = defaultAttendanceForm(form.workCalendarPolicyId);
  return ATTENDANCE_ADVANCED_KEYS.some((key) => form[key] !== defaults[key]);
}

function toEditablePolicyStatus(status?: string): EditablePolicyStatus {
  return status === 'active' ? 'active' : 'draft';
}

export function usePolicyDrafts({
  currentYear,
  activeCalendars,
  drawer,
  setDrawer,
  setFormError,
  calendarForm,
}: {
  currentYear?: CalendarYear | null;
  activeCalendars: WorkCalendarPolicy[];
  drawer: DrawerState;
  setDrawer: (drawer: DrawerState) => void;
  setFormError: (error: string) => void;
  calendarForm: WorkCalendarForm;
}) {
  const academicYearId = currentYear?.id;
  const [payrollForm, setPayrollForm] = useState<PayrollForm>(defaultPayrollForm());

  const [attendanceForm, setAttendanceForm] = useState<AttendanceForm>(defaultAttendanceForm());
  const [attendanceAdvancedMode, setAttendanceAdvancedMode] = useState(false);

  const attendanceCalendarId =
    attendanceForm.workCalendarPolicyId ||
    (drawer?.kind === 'attendance' && drawer.mode === 'create' ? activeCalendars[0]?.id || '' : '');
  const manualMonthDaysResult = useMemo(
    () =>
      buildManualMonthDaysPayload({
        academicYearStart: currentYear?.startDate,
        academicYearEnd: currentYear?.endDate,
        manualMonthDays: payrollForm.manualMonthDays,
      }),
    [currentYear?.startDate, currentYear?.endDate, payrollForm.manualMonthDays]
  );
  const payrollPayload = useMemo((): CreateUpdatePayrollPolicy | null => {
    if (!academicYearId) return null;
    const dayCalculationType = normalizePayrollDayCalculationType(payrollForm.dayCalculationType);
    return {
      academicYearId,
      workCalendarPolicyId: payrollForm.workCalendarPolicyId,
      name: payrollForm.name.trim(),
      status: payrollForm.status,
      isDefault: normalizeEditableDefault(payrollForm.status, payrollForm.isDefault),
      dayCalculationType,
      manualDays: null,
      manualMonthDays: dayCalculationType === 'manual-days' ? manualMonthDaysResult.items : [],
      saturdayWorkPolicy: payrollForm.saturdayWorkPolicy,
      holidayOverrides: (drawer?.item as PayrollPolicy | undefined)?.holidayOverrides || [],
    };
  }, [academicYearId, manualMonthDaysResult, drawer?.item, payrollForm]);

  const attendancePayload = useMemo((): CreateUpdateAttendancePolicy | null => {
    if (!academicYearId) return null;
    const formToSave = attendanceForm;
    const penaltyDeductionAmount =
      formToSave.penaltyType === 'salary_deduction'
        ? numberOrNull(formToSave.penaltyDeductionAmount)
        : null;
    return {
      academicYearId,
      workCalendarPolicyId: attendanceCalendarId,
      name: formToSave.name.trim(),
      status: formToSave.status,
      isDefault: normalizeEditableDefault(formToSave.status, formToSave.isDefault),
      captureMode: formToSave.captureMode,
      fullDayThresholdPercentage: Number(formToSave.fullDayThresholdPercentage),
      halfDayThresholdPercentage: Number(formToSave.halfDayThresholdPercentage),
      absentThresholdPercentage: Number(formToSave.absentThresholdPercentage),
      missingPunchBehavior: formToSave.missingPunchBehavior,
      manualCorrectionAllowed: formToSave.manualCorrectionAllowed,
      graceTime: Number(formToSave.graceTime || 0),
      maxLateAllowedPerMonth: Number(formToSave.maxLateAllowedPerMonth || 0),
      penaltyType: formToSave.penaltyType,
      penaltyCountThreshold: Number(formToSave.penaltyCountThreshold || 0),
      penaltyDeductionAmount,
      earlyExitEnabled: formToSave.earlyExitEnabled,
      earlyExitGraceTime: Number(formToSave.earlyExitGraceTime || 0),
      overtimeEnabled: formToSave.overtimeEnabled,
      overtimeRate: formToSave.overtimeEnabled ? formToSave.overtimeRate || DEFAULT_OVERTIME_RATE : null,
      minOvertimeMinutes: numberOrNull(formToSave.minOvertimeMinutes),
      holidayWorkBehavior: formToSave.holidayWorkBehavior,
      payrollPreviewEnabled: formToSave.payrollPreviewEnabled,
    };
  }, [academicYearId, attendanceCalendarId, attendanceForm]);

  // --- Diff checks ----------------------------------------------------------
  // Memoization Justification: avoid mapping every holiday when unrelated drawers change.
  const calendarPayload = useMemo(
    () => buildCalendarPayload(calendarForm, academicYearId),
    [calendarForm, academicYearId]
  );

  const currentCalendarUnchanged = Boolean(
    drawer?.kind === 'calendar' &&
    drawer.mode === 'edit' &&
    drawer.item &&
    calendarPayload &&
    isWorkCalendarPolicyUnchanged(drawer.item as WorkCalendarPolicy, calendarPayload)
  );
  const currentPayrollUnchanged = Boolean(
    drawer?.kind === 'payroll' &&
    drawer.mode === 'edit' &&
    drawer.item &&
    payrollPayload &&
    isPayrollPolicyUnchanged(drawer.item as PayrollPolicy, payrollPayload)
  );
  const currentAttendanceUnchanged = Boolean(
    drawer?.kind === 'attendance' &&
    drawer.mode === 'edit' &&
    drawer.item &&
    attendancePayload &&
    isAttendancePolicyUnchanged(drawer.item as AttendancePolicy, attendancePayload)
  );

  const openPayrollDrawer = useCallback(
    (item?: PayrollPolicy) => {
      setFormError('');
      const existingManualMonthDays = item
        ? buildManualMonthDaysMap({
            academicYearStart: currentYear?.startDate,
            academicYearEnd: currentYear?.endDate,
            existing: payrollManualMonthDaysToMap(item.manualMonthDays || []),
            fallbackDays: item.manualDays,
          })
        : {};
      setPayrollForm(
        item
          ? {
              name: item.name,
              status: toEditablePolicyStatus(item.status),
              workCalendarPolicyId: item.workCalendarPolicyId,
              isDefault: item.isDefault,
              dayCalculationType: normalizePayrollDayCalculationType(item.dayCalculationType),
              manualMonthDays: existingManualMonthDays,
              saturdayWorkPolicy: item.saturdayWorkPolicy,
            }
          : defaultPayrollForm(activeCalendars[0]?.id || '')
      );
      setDrawer({ kind: 'payroll', mode: item ? 'edit' : 'create', item });
    },
    [activeCalendars, currentYear, setDrawer, setFormError]
  );

  const openAttendanceDrawer = useCallback(
    (item?: AttendancePolicy) => {
      setFormError('');
      const nextForm = item
        ? {
            name: item.name,
            status: toEditablePolicyStatus(item.status),
            workCalendarPolicyId: item.workCalendarPolicyId,
            isDefault: item.isDefault,
            captureMode: item.captureMode || 'integrated',
            fullDayThresholdPercentage: String(item.fullDayThresholdPercentage),
            halfDayThresholdPercentage: String(item.halfDayThresholdPercentage),
            absentThresholdPercentage: String(item.absentThresholdPercentage),
            missingPunchBehavior: item.missingPunchBehavior,
            manualCorrectionAllowed: item.manualCorrectionAllowed,
            graceTime: String(item.graceTime),
            maxLateAllowedPerMonth: String(item.maxLateAllowedPerMonth),
            penaltyType: item.penaltyType,
            penaltyCountThreshold: String(item.penaltyCountThreshold),
            penaltyDeductionAmount:
              item.penaltyDeductionAmount == null ? '' : String(item.penaltyDeductionAmount),
            earlyExitEnabled: item.earlyExitEnabled,
            earlyExitGraceTime: String(item.earlyExitGraceTime),
            overtimeEnabled: item.overtimeEnabled,
            overtimeRate: item.overtimeRate || '',
            minOvertimeMinutes:
              item.minOvertimeMinutes == null ? '' : String(item.minOvertimeMinutes),
            holidayWorkBehavior: item.holidayWorkBehavior,
            payrollPreviewEnabled: item.payrollPreviewEnabled,
          }
        : defaultAttendanceForm('');
      setAttendanceForm(nextForm);
      setAttendanceAdvancedMode(item ? hasCustomAttendanceAdvancedSettings(nextForm) : false);
      setDrawer({ kind: 'attendance', mode: item ? 'edit' : 'create', item });
    },
    [setDrawer, setFormError]
  );

  const getAttendanceNumericFieldProps = useCallback(
    (field: AttendanceNumericField) => {
      const rule = attendanceNumericRules[field];
      const value = attendanceForm[field] || '';
      const baseError = getNumericPolicyInputError(value, rule);

      let helperText = baseError || `Allowed range: ${rule.min}-${rule.max}`;
      let hasError = Boolean(baseError);

      if (
        !baseError &&
        (field === 'fullDayThresholdPercentage' ||
          field === 'halfDayThresholdPercentage' ||
          field === 'absentThresholdPercentage')
      ) {
        const full = Number(attendanceForm.fullDayThresholdPercentage || 0);
        const half = Number(attendanceForm.halfDayThresholdPercentage || 0);
        const absent = Number(attendanceForm.absentThresholdPercentage || 0);

        if (!isAttendanceThresholdOrderValid(full, half, absent)) {
          if (field === 'fullDayThresholdPercentage' && full <= half) {
            hasError = true;
            helperText = `Must be greater than half day threshold (${half}%)`;
          } else if (field === 'halfDayThresholdPercentage') {
            if (half >= full) {
              hasError = true;
              helperText = `Must be less than full day threshold (${full}%)`;
            } else if (half < absent) {
              hasError = true;
              helperText = `Must be \u2265 absent threshold (${absent}%)`;
            }
          } else if (field === 'absentThresholdPercentage' && absent > half) {
            hasError = true;
            helperText = `Must be \u2264 half day threshold (${half}%)`;
          }
        }
      }

      return {
        fullWidth: true,
        size: 'small' as const,
        value,
        error: hasError,
        helperText,
        inputProps: { inputMode: 'numeric' as const, maxLength: rule.maxLength },
        onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
          const nextValue = sanitizeNumericPolicyInput(event.target.value, rule);
          setAttendanceForm((current) => ({ ...current, [field]: nextValue }));
        },
        onBlur: () => {
          setAttendanceForm((current) => ({
            ...current,
            [field]: clampNumericPolicyInput(current[field] || '', rule),
          }));
        },
      };
    },
    [attendanceForm]
  );

  return {
    payloads: { manualMonthDaysResult, calendarPayload, payrollPayload, attendancePayload },
    fields: {
      openPayrollDrawer,
      openAttendanceDrawer,
      payrollForm,
      setPayrollForm,
      attendanceForm,
      setAttendanceForm,
      attendanceCalendarId,
      attendanceAdvancedMode,
      setAttendanceAdvancedMode,
      getAttendanceNumericFieldProps,
      currentCalendarUnchanged,
      currentPayrollUnchanged,
      currentAttendanceUnchanged,
    },
  };
}
