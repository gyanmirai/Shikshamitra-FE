import type { WorkCalendarPolicy } from 'src/redux/hr/hr-policy-api';

import { PAYROLL_SATURDAY_POLICY_OPTIONS } from './hr-policy-workspace.constants';
import {
  buildCalendarDaysMap,
  buildPayrollBasisPreviewRows,
  isSaturdayWorkingForCalendar,
  normalizePayrollDayCalculationType,
} from './hr-policy-workspace-utils';

import type { HRPolicyWorkspaceContext } from './hooks/useHRPolicyWorkspace';

export function payrollPolicyPreview(
  payrollForm: HRPolicyWorkspaceContext['payrollForm'],
  currentYear: HRPolicyWorkspaceContext['currentYear'],
  calendar?: WorkCalendarPolicy
) {
  const payrollPreviewMode = normalizePayrollDayCalculationType(payrollForm.dayCalculationType);

  const payrollBasisPreviewRows = buildPayrollBasisPreviewRows({
    academicYearStart: currentYear?.startDate,
    academicYearEnd: currentYear?.endDate,
    calendar,
    dayCalculationType: payrollForm.dayCalculationType,
    saturdayWorkPolicy: payrollForm.saturdayWorkPolicy,
    manualMonthDays: payrollForm.manualMonthDays,
  });

  const payrollPreviewTotalBasis = payrollBasisPreviewRows.reduce(
    (total, row) => total + (row.basisDays ?? 0),
    0
  );

  const payrollPreviewMissingManualDays =
    payrollPreviewMode === 'manual-days' &&
    payrollBasisPreviewRows.some((row) => row.basisDays == null);

  const saturdayPolicyLabel =
    PAYROLL_SATURDAY_POLICY_OPTIONS.find(
      (option) => option.value === payrollForm.saturdayWorkPolicy
    )?.label || 'Full Day';

  const isSaturdayWorking = isSaturdayWorkingForCalendar(calendar);
  const saturdayPreviewLabel = isSaturdayWorking
    ? saturdayPolicyLabel
    : calendar
      ? 'Off in calendar'
      : 'Select calendar';

  const calendarDaysManualMap = buildCalendarDaysMap(currentYear?.startDate, currentYear?.endDate);

  return {
    payrollPreviewMode,
    payrollBasisPreviewRows,
    payrollPreviewTotalBasis,
    payrollPreviewMissingManualDays,
    isSaturdayWorking,
    saturdayPreviewLabel,
    calendarDaysManualMap,
  };
}
