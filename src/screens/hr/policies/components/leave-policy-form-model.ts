import type { FormikErrors } from 'formik';

import { parseDateOnly } from 'src/utils/date-only';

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

export const toDateInput = (value?: string | Date | null) =>
  parseDateOnly(value)?.format('YYYY-MM-DD') ?? '';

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

const validDays = (value: string | number, minimum = 0) => {
  const days = toNullableNumber(value);
  return days !== null && Number.isInteger(days) && days >= minimum && days <= 2147483647;
};

const validateRule = (rule: LeavePolicyRuleFormValue) => {
  const errors: FormikErrors<LeavePolicyRuleFormValue> = {};
  if (rule.entitlementMode === 'Limited' && !validDays(rule.leaveCount)) {
    errors.leaveCount =
      rule.leaveCount === '' ? 'Days are required.' : 'Enter a whole number of days, zero or more.';
  } else if (
    rule.entitlementMode === 'Limited' &&
    !rule.allowNegativeBalance &&
    Number(rule.leaveCount) > 365
  ) {
    errors.leaveCount = 'Enter 365 days or fewer when negative balances are disabled.';
  }
  if (!validDays(rule.maxDaysPerRequest, 1)) {
    errors.maxDaysPerRequest = 'Enter at least one whole day.';
  }
  if (rule.minNoticeDays !== '' && !validDays(rule.minNoticeDays)) {
    errors.minNoticeDays = 'Enter a whole number of days, zero or more.';
  }
  if (rule.attachmentRequiredAfterDays !== '' && !validDays(rule.attachmentRequiredAfterDays)) {
    errors.attachmentRequiredAfterDays = 'Enter a whole number of days, zero or more.';
  }
  if (rule.carryForward && rule.carryForwardLimit !== '' && !validDays(rule.carryForwardLimit)) {
    errors.carryForwardLimit = 'Enter a whole number of days, zero or more.';
  }
  if (rule.encashmentAllowed && !rule.encashmentTiming) {
    errors.encashmentTiming = 'Select encashment timing.';
  }
  return errors;
};

export const validatePolicy = (values: LeavePolicyFormValues) => {
  const errors: FormikErrors<LeavePolicyFormValues> = {};
  if (!values.policyTitle.trim()) errors.policyTitle = 'Policy name is required.';
  if (values.policyTitle.trim().length > 200) errors.policyTitle = 'Use 200 characters or fewer.';
  if (!values.effectiveFrom) errors.effectiveFrom = 'Effective from date is required.';
  if (values.effectiveTo && values.effectiveTo < values.effectiveFrom) {
    errors.effectiveTo = 'Effective to cannot be before effective from.';
  }
  if (values.isDefault && values.status !== 'Active')
    errors.status = 'A default policy must be active.';
  if (values.description.trim().length > 500) errors.description = 'Use 500 characters or fewer.';
  const paid = validateRule(values.paid);
  const unpaid = validateRule(values.unpaid);
  if (Object.keys(paid).length) errors.paid = paid;
  if (Object.keys(unpaid).length) errors.unpaid = unpaid;
  return errors;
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
