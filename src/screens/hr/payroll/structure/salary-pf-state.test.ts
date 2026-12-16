import { it, expect, describe } from 'vitest';

import { getSalaryPfState } from './salary-pf-state';

const profile = {
  pfHandledExternally: false,
  calculation: null,
  pfEnrollment: { membership: 'NOT_MEMBER' },
  salaryBasis: 'GROSS',
  monthlyAmount: 25000,
  statutoryDraft: null,
  pfChoice: null,
} as const;

describe('Salary PF readiness', () => {
  it('distinguishes the exact gross threshold from voluntary enrollment', () => {
    expect(getSalaryPfState(profile)).toMatchObject({
      pfRequired: true,
      pfApplicable: true,
      pfChoiceMissing: false,
    });
    expect(getSalaryPfState({ ...profile, monthlyAmount: 25001 })).toMatchObject({
      pfRequired: false,
      pfApplicable: false,
      pfChoiceMissing: true,
    });
    expect(
      getSalaryPfState({ ...profile, monthlyAmount: 25001, pfChoice: 'OPT_IN' })
    ).toMatchObject({ pfRequired: false, pfApplicable: true, pfChoiceMissing: false });
  });
  it('preserves continuing membership and suppresses managed rules for external handling', () => {
    const member = {
      ...profile,
      monthlyAmount: 26000,
      pfEnrollment: { membership: 'EXISTING_MEMBER' },
    } as const;
    expect(getSalaryPfState(member)).toMatchObject({
      continuingPfMember: true,
      pfRequired: true,
      pfApplicable: true,
    });
    expect(getSalaryPfState({ ...member, pfHandledExternally: true })).toMatchObject({
      pfRequired: false,
      pfApplicable: false,
      pfChoiceMissing: false,
    });
  });
  it('blocks an existing employee whose statutory draft is still missing', () => {
    expect(getSalaryPfState({ ...profile, employeeId: 'employee' }).pfChoiceMissing).toBe(true);
  });
});
