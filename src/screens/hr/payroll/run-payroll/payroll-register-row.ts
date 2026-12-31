import type { PayrollAdjustment } from './use-payroll-commands';

export type PayrollStatutoryTrace = {
  CalculationSettings?: {
    EligibilityBasis?: string;
    CalculationBasis?: string;
    WageBasis?: string;
    OverrideReason?: string;
    EvidenceReference?: string;
  };
  EligibilityWages?: number;
  EmployeePercentage?: number;
  EmployerPercentage?: number;
};
export type PayrollLine = { name: string; amount: number; semanticType?: string };

export type PayrollRow = {
  isOwnPayroll?: boolean;
  statutoryTrace: PayrollStatutoryTrace | null;
  id: string;
  employeeName: string;
  employeeIdentifier: string;
  employeeGroup: string;
  totalWorkingDays: number;
  payableDays: number;
  presentDays: number;
  absentDays: number;
  fullGrossSalary: number;
  grossSalary: number;
  additionalEarnings: number;
  totalEarnings: number;
  totalDeduction: number;
  netSalary: number;
  previousMonthNetPay: number | null;
  netPayDelta: number | null;
  netPayDeltaPercent: number | null;
  status: 'PENDING' | 'REVIEWED' | 'SUBMITTED' | 'LOCKED';
  hasPendingSectionReview: boolean;
  issuedWithoutRegisterDetails: boolean;
  reviewedAt?: string | null;
  issueCodes: string[];
  issueSeverity: 'CLEAN' | 'INFO' | 'WARNING' | 'CRITICAL';
  issueFilter: 'CLEAN' | 'HAS_ISSUES' | 'CRITICAL';
  earningComponents: PayrollLine[];
  deductionComponents: PayrollLine[];
  employerContributions: PayrollLine[];
  employerContributionTotal: number;
  employerCost: number;
  compensationRevisionId?: string | null;
  compensationRevisionNumber?: number | null;
  compensationSalaryBasis?: string | null;
  compensationProtectionPolicy?: string | null;
  compensationQuotedAmount?: number | null;
  compensationProtectedAmount?: number | null;
  compensationNormalizedProtectedAmount?: number | null;
  compensationTargetDifference?: number | null;
  payrollAdjustments: PayrollAdjustment[];
  hasPayrollAdjustments: boolean;
  requiresDetails: boolean;
  prorationFactor: number;
  dayCalculationMode: string;
  employeeStateInsuranceRuleId?: string | null;
  employeeStateInsuranceRuleVersion?: number | null;
  employeeStateInsuranceWages: number;
  employeeStateInsuranceCoverageDecision?: string | null;
  employeeStateInsuranceNumber?: string | null;
  employeeStateInsuranceContributionPeriodStart?: string | null;
  employeeStateInsuranceContributionPeriodEnd?: string | null;
  employeeStateInsuranceGovernmentContribution: number;
};

export const statusColor = {
  PENDING: 'warning',
  REVIEWED: 'info',
  SUBMITTED: 'primary',
  LOCKED: 'success',
} as const;

export function isPayrollReviewBlocked(row: Pick<PayrollRow, 'status' | 'issueCodes'>) {
  return (
    row.status === 'PENDING' &&
    (row.issueCodes.includes('ESI_POLICY_REQUIRED') ||
      row.issueCodes.includes('NO_ATTENDANCE') ||
      row.issueCodes.includes('PAYROLL_DAY_COVERAGE_REQUIRED'))
  );
}
