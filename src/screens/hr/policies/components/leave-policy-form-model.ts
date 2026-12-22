import type { ILeavePolicy, LeavePaidType, ILeavePolicyRule } from '../leave-policy-types';

export type EntitlementMode = 'Limited' | 'Unlimited';

export const LEAVE_POLICY_FORM_STATUS_OPTIONS = ['Active', 'Draft'] as const;

type LeavePolicyFormStatus = (typeof LEAVE_POLICY_FORM_STATUS_OPTIONS)[number];

export const toLeavePolicyFormStatus = (value?: string | null): LeavePolicyFormStatus =>
  value === 'Draft' ? 'Draft' : 'Active';

export type LeavePolicyRuleFormValue = {
  paidType: LeavePaidType;
  payrollCategory: 'PAID' | 'CL' | 'UNPAID';
  entitlementMode: EntitlementMode;
  accrualPolicyType: 'Monthly' | 'Yearly';
  leaveCount: number | string;
  carryForward: boolean;
  carryForwardLimit: number | string;
  encashmentAllowed: boolean;
  encashmentTiming: '' | 'next_payroll' | 'end_of_year';
  requiresApproval: boolean;
  minNoticeDays: number | string;
  maxDaysPerRequest: number | string;
  allowHalfDay: boolean;
  attachmentRequiredAfterDays: number | string;
  allowNegativeBalance: boolean;
};

export type LeavePolicyFormValues = {
  policyTitle: string;
  status: LeavePolicyFormStatus;
  effectiveFrom: string;
  effectiveTo: string;
  isDefault: boolean;
  description: string;
  paid: LeavePolicyRuleFormValue;
  unpaid: LeavePolicyRuleFormValue;
};

const baseRule = (paidType: LeavePaidType): LeavePolicyRuleFormValue => ({
  paidType,
  payrollCategory: paidType === 'Unpaid' ? 'UNPAID' : 'PAID',
  entitlementMode: paidType === 'Unpaid' ? 'Unlimited' : 'Limited',
  accrualPolicyType: 'Yearly',
  leaveCount: paidType === 'Paid' ? 12 : '',
  carryForward: false,
  carryForwardLimit: '',
  encashmentAllowed: false,
  encashmentTiming: '',
  requiresApproval: true,
  minNoticeDays: 0,
  maxDaysPerRequest: 30,
  allowHalfDay: true,
  attachmentRequiredAfterDays: '',
  allowNegativeBalance: paidType === 'Unpaid',
});

export const toDateInput = (value?: string | Date | null) => {
  if (!value) return '';
  const parsed = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toISOString().slice(0, 10);
};

const toNullableNumber = (value: string | number) => {
  if (value === '' || value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const normalizePaidType = (value: unknown): LeavePaidType =>
  String(value || '').toLowerCase() === 'unpaid' ? 'Unpaid' : 'Paid';

export const buildRuleValue = (
  paidType: LeavePaidType,
  source?: ILeavePolicyRule | null
): LeavePolicyRuleFormValue => {
  const fallback = baseRule(paidType);
  if (!source) {
    return fallback;
  }

  const entitlementMode =
    source.entitlementMode === 'Unlimited' || source.isUnlimited ? 'Unlimited' : 'Limited';

  return {
    paidType,
    payrollCategory:
      paidType === 'Unpaid' ? 'UNPAID' : source.payrollCategory === 'CL' ? 'CL' : 'PAID',
    entitlementMode,
    accrualPolicyType: source.accrualPolicyType === 'Monthly' ? 'Monthly' : 'Yearly',
    leaveCount: entitlementMode === 'Unlimited' ? '' : (source.leaveCount ?? fallback.leaveCount),
    carryForward: paidType === 'Paid' ? Boolean(source.carryForward) : false,
    carryForwardLimit: paidType === 'Paid' ? (source.carryForwardLimit ?? '') : '',
    encashmentAllowed: paidType === 'Paid' ? Boolean(source.encashmentAllowed) : false,
    encashmentTiming:
      paidType === 'Paid' &&
      (source.encashmentTiming === 'next_payroll' || source.encashmentTiming === 'end_of_year')
        ? source.encashmentTiming
        : '',
    requiresApproval: source.requiresApproval ?? true,
    minNoticeDays: source.minNoticeDays ?? 0,
    maxDaysPerRequest: source.maxDaysPerRequest ?? 30,
    allowHalfDay: source.allowHalfDay ?? true,
    attachmentRequiredAfterDays: source.attachmentRequiredAfterDays ?? '',
    allowNegativeBalance: Boolean(source.allowNegativeBalance),
  };
};

export const getRuleFromPolicy = (
  policy: ILeavePolicy | null | undefined,
  paidType: LeavePaidType
) =>
  (policy?.rules || []).find(
    (rule) => rule?.isActive !== false && normalizePaidType(rule?.paidType) === paidType
  );

const validateRule = (rule: LeavePolicyRuleFormValue) => {
  const label = rule.paidType;
  if (rule.entitlementMode === 'Limited' && Number(rule.leaveCount) < 0) {
    return `${label}: leave count cannot be negative.`;
  }
  if (rule.entitlementMode === 'Limited' && toNullableNumber(rule.leaveCount) === null) {
    return `${label}: leave count is required.`;
  }
  if (Number(rule.maxDaysPerRequest) <= 0) {
    return `${label}: max days per request must be greater than zero.`;
  }
  if (Number(rule.minNoticeDays) < 0) {
    return `${label}: minimum notice days cannot be negative.`;
  }
  if (rule.encashmentAllowed && !rule.encashmentTiming) {
    return `${label}: select encashment timing.`;
  }
  return null;
};

export const validatePolicy = (values: LeavePolicyFormValues, hasAcademicYear: boolean) => {
  if (!hasAcademicYear) return 'Select an academic year before saving a leave policy.';
  if (!values.policyTitle.trim()) return 'Policy name is required.';
  if (!values.effectiveFrom) return 'Effective from date is required.';
  if (values.effectiveTo && values.effectiveTo < values.effectiveFrom) {
    return 'Effective to cannot be before effective from.';
  }

  return validateRule(values.paid) || validateRule(values.unpaid);
};

export const toRulePayload = (rule: LeavePolicyRuleFormValue) => {
  const isUnlimited = rule.paidType === 'Unpaid' && rule.entitlementMode === 'Unlimited';
  const paidOnly = rule.paidType === 'Paid';

  return {
    paidType: rule.paidType,
    payrollCategory: rule.payrollCategory,
    entitlementMode: paidOnly ? 'Limited' : rule.entitlementMode,
    accrualPolicyType: rule.accrualPolicyType,
    leaveCount: isUnlimited ? null : Number(rule.leaveCount) || 0,
    carryForward: paidOnly ? rule.carryForward : false,
    carryForwardLimit:
      paidOnly && rule.carryForward ? toNullableNumber(rule.carryForwardLimit) : null,
    encashmentAllowed: paidOnly ? rule.encashmentAllowed : false,
    encashmentTiming: paidOnly && rule.encashmentAllowed ? rule.encashmentTiming : null,
    requiresApproval: rule.requiresApproval,
    minNoticeDays: Number(rule.minNoticeDays) || 0,
    maxDaysPerRequest: Number(rule.maxDaysPerRequest) || 1,
    allowHalfDay: rule.allowHalfDay,
    attachmentRequiredAfterDays: toNullableNumber(rule.attachmentRequiredAfterDays),
    allowNegativeBalance: rule.allowNegativeBalance,
    isActive: true,
  };
};
