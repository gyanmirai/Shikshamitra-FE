import { it, expect, describe } from 'vitest';

import {
  toDateInput,
  toRulePayload,
  buildRuleValue,
  validatePolicy,
  type LeavePolicyFormValues,
} from './leave-policy-form-model';

function validPolicy(): LeavePolicyFormValues {
  return {
    policyTitle: 'Staff leave',
    description: '',
    effectiveFrom: '2026-04-01',
    effectiveTo: '2027-03-31',
    status: 'Draft',
    isDefault: false,
    paid: buildRuleValue('Paid'),
    unpaid: buildRuleValue('Unpaid'),
  };
}

describe('Leave policy form rules', () => {
  it('keeps the school calendar date when editing a policy from an offset-aware server', () => {
    expect(toDateInput('2026-04-01T00:00:00+05:30')).toBe('2026-04-01');
    expect(toDateInput('2027-03-31T23:59:59-05:00')).toBe('2027-03-31');
    expect(toDateInput('invalid')).toBe('');
  });

  it('keeps a zero paid allowance distinct from unlimited unpaid leave', () => {
    const policy = validPolicy();
    policy.paid.leaveCount = '0';
    expect(validatePolicy(policy, true)).toBeNull();
    expect(toRulePayload(policy.paid)).toMatchObject({ entitlementMode: 'Limited', leaveCount: 0 });
    expect(toRulePayload(policy.unpaid)).toMatchObject({
      entitlementMode: 'Unlimited',
      leaveCount: null,
    });
  });

  it('omits stale paid-only fields from the unpaid payroll rule', () => {
    expect(
      toRulePayload({
        ...validPolicy().unpaid,
        carryForward: true,
        carryForwardLimit: '9',
        encashmentAllowed: true,
        encashmentTiming: 'next_payroll',
      })
    ).toMatchObject({
      carryForward: false,
      carryForwardLimit: null,
      encashmentAllowed: false,
      encashmentTiming: null,
    });
  });

  it('requires the academic year, valid date range and explicit encashment timing', () => {
    const policy = validPolicy();
    expect(validatePolicy(policy, false)).toMatch(/academic year/);
    expect(validatePolicy({ ...policy, effectiveTo: '2026-03-31' }, true)).toMatch(/before/);
    policy.paid.encashmentAllowed = true;
    expect(validatePolicy(policy, true)).toMatch(/encashment timing/);
    policy.paid.encashmentTiming = 'end_of_year';
    expect(validatePolicy(policy, true)).toBeNull();
    expect(toRulePayload(policy.paid).encashmentTiming).toBe('end_of_year');
  });
});
