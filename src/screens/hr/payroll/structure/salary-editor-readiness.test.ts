import { it, expect, describe } from 'vitest';

import {
  getSalaryReadiness,
  getSalaryFooterStatus,
  getOnboardingSalaryIssues,
} from './salary-editor-readiness';

type Draft = Parameters<typeof getSalaryReadiness>[0];

const validDraft: Draft = {
  templateLookupReady: true,
  hasVersion: true,
  templateChangeRequired: false,
  jurisdictionCode: 'IN-MH',
  monthlyAmount: 30000,
  effectiveMonth: '2026-07',
  reasonInvalid: false,
  calculation: null,
  calculationCurrent: false,
  hasPreview: false,
  saved: false,
  canManage: true,
  busy: false,
  historyBlocked: false,
  pfChoiceMissing: false,
  pfChoiceUndeclared: false,
  pfConfigurationInvalid: false,
  pfManagementPending: false,
  pfRulesFailed: false,
  pfRuleMissing: false,
  esiInvalid: false,
  esiMode: 'IN_PLATFORM',
};
const idle = {
  operation: null,
  activating: false,
  pfManagementError: false,
  esiPoliciesError: false,
  esiPoliciesFetching: false,
};
const loaded = {
  templatesLoading: false,
  templatesUnavailable: false,
  templatesEmpty: false,
  operationError: '',
};

it.each(['', 'IN-NOT-VALID'])(
  'requires a valid state before salary preview and save: %s',
  (jurisdictionCode) => {
    const ready = getSalaryReadiness({ ...validDraft, jurisdictionCode });
    expect(ready.canPreview).toBe(false);
    expect(ready.canSave).toBe(false);
    expect(ready.canFinalize).toBe(false);
  }
);

describe('Salary editor guidance', () => {
  it.each<[Partial<Draft>, string, string[]]>([
    [{}, 'Preview required', ['salary-preview']],
    [{ hasPreview: true }, 'Preview needs refresh', ['salary-preview']],
    [
      { monthlyAmount: 100000000.01 },
      'Monthly amount must not exceed 100,000,000',
      ['salary-amount-limit'],
    ],
    [
      { monthlyAmount: 1.123, esiInvalid: true },
      'Use up to two decimal places for the monthly amount.',
      ['salary-amount', 'esi-policy'],
    ],
    [
      { effectiveMonth: '2026-13', pfChoiceUndeclared: true, pfChoiceMissing: true },
      'Choose an effective month',
      ['salary-month', 'pf-choice'],
    ],
    [
      { pfRulesFailed: true, pfConfigurationInvalid: true, esiInvalid: true },
      'PF rules could not be loaded',
      ['pf-rule', 'esi-policy'],
    ],
    [
      { esiMode: 'EXTERNAL', esiInvalid: true, reasonInvalid: true },
      'Enter the external ESIC management reason',
      ['esi-policy', 'salary-reason'],
    ],
  ])('keeps the footer and onboarding blockers in order for %o', (patch, message, keys) => {
    const draft = { ...validDraft, ...patch };
    const ready = getSalaryReadiness(draft);
    expect(getSalaryFooterStatus(draft, ready, idle)).toBe(message);
    expect(getOnboardingSalaryIssues(draft, ready, loaded).map((issue) => issue.key)).toEqual(keys);
    expect(ready.canPreview).toBe(keys[0] === 'salary-preview');
    expect(ready.canSave).toBe(false);
  });

  it('ignores in-platform fetch errors when the employer handles ESIC externally', () => {
    const draft: Draft = { ...validDraft, esiMode: 'EXTERNAL' };
    expect(
      getSalaryFooterStatus(draft, getSalaryReadiness(draft), { ...idle, esiPoliciesError: true })
    ).toBe('Preview required');
  });

  it('prioritizes a read-only session over missing setup and failed lookups', () => {
    const draft = { ...validDraft, canManage: false, hasVersion: false };
    const ready = getSalaryReadiness(draft);
    expect(getSalaryFooterStatus(draft, ready, { ...idle, pfManagementError: true })).toBe(
      'View-only salary'
    );
    expect(ready.canPreview).toBe(false);
    expect(ready.canFinalize).toBe(false);
  });
});
