import type { PayrollRegisterRow } from 'src/redux/runPayroll/payroll-preview-run-api';

import { PAYROLL_ISSUE_LABELS as ISSUE_LABELS } from 'src/constants/payroll-issues';

import type { PayrollRow, PayrollStatutoryTrace } from './payroll-register-row';

const parseStatutoryTrace = (value: unknown): PayrollStatutoryTrace | null => {
  if (typeof value !== 'string') return null;
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
};

const resolveIssueSeverity = (codes: string[]): PayrollRow['issueSeverity'] => {
  if (!codes.length) return 'CLEAN';
  if (codes.some((code) => (ISSUE_LABELS[code]?.severity ?? 'INFO') === 'CRITICAL'))
    return 'CRITICAL';
  if (codes.some((code) => (ISSUE_LABELS[code]?.severity ?? 'INFO') === 'WARNING'))
    return 'WARNING';
  return 'INFO';
};

const nullableNumber = (value: unknown) => (value == null ? null : Number(value));
const numberOrZero = (value: unknown) => Number(value || 0);

// Both endpoints send the register identity. Detail fields may be absent on issued rows.
type PayrollPreviewItem = PayrollRegisterRow &
  Partial<Omit<PayrollRow, 'payableDays' | 'id' | 'status' | 'employeeGroup' | 'netSalary'>> & {
    reviewStatus?: PayrollRow['status'];
    isSubmitted?: boolean;
    isTeaching?: boolean;
    isIssuedWithoutRegisterDetails?: boolean;
    esiCalculationDetailsJson?: string | null;
  };

export function toPayrollRow(source: Record<string, unknown>, requiresDetails = false): PayrollRow {
  const item = source as PayrollPreviewItem;
  const totalWorkingDays = numberOrZero(item.totalWorkingDays);
  const payableDays = numberOrZero(item.payableDays);
  const reviewStatus = item.isLocked
    ? 'LOCKED'
    : item.isSubmitted
      ? 'SUBMITTED'
      : item.reviewStatus || 'PENDING';

  const issueCodes = item.issueCodes || [];
  const issueSeverity = resolveIssueSeverity(issueCodes);
  return {
    statutoryTrace: parseStatutoryTrace(item.esiCalculationDetailsJson),
    id: item.employeeId,
    employeeName: item.employeeName,
    employeeIdentifier: item.employeeIdentifier,
    employeeGroup: item.isTeaching ? 'Teaching' : 'Non-Teaching',
    totalWorkingDays,
    payableDays,
    presentDays: numberOrZero(item.presentDays),
    absentDays: Math.max(0, totalWorkingDays - payableDays),
    fullGrossSalary: numberOrZero(item.fullGrossSalary),
    grossSalary: numberOrZero(item.grossSalary),
    additionalEarnings: numberOrZero(item.additionalEarnings),
    totalEarnings: numberOrZero(item.totalEarnings),
    totalDeduction: numberOrZero(item.totalDeduction),
    netSalary: numberOrZero(item.netPay),
    previousMonthNetPay: nullableNumber(item.previousMonthNetPay),
    netPayDelta: nullableNumber(item.netPayDelta),
    netPayDeltaPercent: nullableNumber(item.netPayDeltaPercent),
    status: reviewStatus,
    hasPendingSectionReview: Boolean(item.hasPendingSectionReview),
    issuedWithoutRegisterDetails: Boolean(item.isIssuedWithoutRegisterDetails),
    reviewedAt: item.reviewedAt,
    issueCodes,
    issueSeverity,
    issueFilter:
      issueCodes.length === 0 ? 'CLEAN' : issueSeverity === 'CRITICAL' ? 'CRITICAL' : 'HAS_ISSUES',
    earningComponents: item.earningComponents || [],
    deductionComponents: item.deductionComponents || [],
    employerContributions: item.employerContributions || [],
    employerContributionTotal: numberOrZero(item.employerContributionTotal),
    employerCost: numberOrZero(item.employerCost),
    compensationRevisionId: item.compensationRevisionId,
    compensationRevisionNumber: item.compensationRevisionNumber,
    compensationSalaryBasis: item.compensationSalaryBasis,
    compensationProtectionPolicy: item.compensationProtectionPolicy,
    compensationQuotedAmount: nullableNumber(item.compensationQuotedAmount),
    compensationProtectedAmount: nullableNumber(item.compensationProtectedAmount),
    compensationNormalizedProtectedAmount: nullableNumber(
      item.compensationNormalizedProtectedAmount
    ),
    compensationTargetDifference: nullableNumber(item.compensationTargetDifference),
    payrollAdjustments: item.payrollAdjustments || [],
    requiresDetails,
    // A missing guard on a compact row cannot authorize removing its review.
    hasPayrollAdjustments: requiresDetails
      ? item.hasPayrollAdjustments !== false
      : Boolean(item.payrollAdjustments?.length),
    prorationFactor: numberOrZero(item.prorationFactor),
    dayCalculationMode: item.dayCalculationMode || '-',
    employeeStateInsuranceRuleId: item.employeeStateInsuranceRuleId,
    employeeStateInsuranceRuleVersion: item.employeeStateInsuranceRuleVersion,
    employeeStateInsuranceWages: numberOrZero(item.employeeStateInsuranceWages),
    employeeStateInsuranceCoverageDecision: item.employeeStateInsuranceCoverageDecision,
    employeeStateInsuranceNumber: item.employeeStateInsuranceNumber,
    employeeStateInsuranceContributionPeriodStart:
      item.employeeStateInsuranceContributionPeriodStart,
    employeeStateInsuranceContributionPeriodEnd: item.employeeStateInsuranceContributionPeriodEnd,
    employeeStateInsuranceGovernmentContribution: numberOrZero(
      item.employeeStateInsuranceGovernmentContribution
    ),
  };
}
