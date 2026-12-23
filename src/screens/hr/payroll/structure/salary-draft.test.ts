import type { SalaryTemplate } from 'src/redux/hr/salary-template-api';

import { it, expect, describe } from 'vitest';

import { buildSalaryDraft } from './salary-draft';
import { salarySaveFailure } from './salary-save-failure';
import { salaryTemplateSelection } from './salary-template-selection';

const draft: Parameters<typeof buildSalaryDraft>[0] = {
  templateChangeAccepted: false,
  statutoryDraft: null,
  templateVersionId: 'version-1',
  salaryBasis: 'GROSS',
  effectiveMonth: '2026-12',
  jurisdictionCode: 'IN-MH',
  monthlyAmount: 23000,
  pfEnrollment: { membership: 'UNKNOWN' },
  pfHandledExternally: true,
  pfApplicable: false,
  pfChoice: null,
  pfRuleId: 'old-rule',
  esiMode: 'EXTERNAL',
  esiPolicyId: '',
  esiReason: '  external provider  ',
  overrides: [],
  customizing: false,
  customizationReason: 'unused',
  calculation: null,
};

describe('salary draft', () => {
  it('binds calculations and revisions to the selected state', () => {
    const first = buildSalaryDraft(draft);
    const second = buildSalaryDraft({ ...draft, jurisdictionCode: 'IN-KA' });
    expect(first.signature).not.toBe(second.signature);
    expect(second.salaryInputs.statutoryProfile).toBe('IN-KA');
    expect(second.reviewedSalary.statutoryProfile).toBe('IN-KA');
  });
  it('retains inactive PF choices for dirty detection without sending a rule', () => {
    const first = buildSalaryDraft(draft);
    const second = buildSalaryDraft({ ...draft, pfRuleId: 'another-rule' });
    expect(first.signature).not.toBe(second.signature);
    expect(first.salaryInputs).toEqual(second.salaryInputs);
    expect(first.salaryInputs).toMatchObject({
      pfRuleId: null,
      effectiveMonth: '2026-12-01T00:00:00.000Z',
      esiExternalReason: 'external provider',
      customizationReason: null,
    });
    expect(first.reviewedSalary).toMatchObject(first.salaryInputs);
  });
  it('tracks explicit overrides in the preview, dirty guard and reviewed salary', () => {
    const adjusted = buildSalaryDraft({
      ...draft,
      customizing: true,
      overrides: [
        { componentId: 'component-1', formulaType: 'FIXED', basisComponentId: null, value: 123 },
      ],
      customizationReason: '  revised amount  ',
    });
    expect(adjusted.signature).not.toBe(buildSalaryDraft(draft).signature);
    expect(adjusted.salaryInputs.customizationReason).toBe('revised amount');
    expect(adjusted.salaryInputs.overrides[0].value).toBe(123);
    expect(adjusted.reviewedSalary).toMatchObject(adjusted.salaryInputs);
  });
  it('distinguishes a missing saved template from the initial school default', () => {
    const schoolDefault: SalaryTemplate = {
      id: 'default',
      name: 'Regular',
      isDefault: true,
      status: 'ACTIVE',
      versionCount: 2,
      updatedAt: '2026-12-01T00:00:00Z',
      concurrencyStamp: 'stamp',
      editableVersion: {
        id: 'v2',
        versionNumber: 2,
        status: 'ACTIVE',
        defaultSalaryBasis: 'GROSS',
        defaultProtectionPolicy: 'PROTECT_GROSS',
        defaultPfApplicable: false,
        rules: [],
      },
    };
    const selection = {
      templates: [schoolDefault],
      selectedTemplateId: '',
      templateChangeAccepted: false,
    };
    expect(salaryTemplateSelection(selection).selectedTemplate).toBe(schoolDefault);
    expect(
      salaryTemplateSelection({ ...selection, selectedTemplateId: 'archived' }).selectedTemplate
    ).toBeUndefined();
    expect(
      salaryTemplateSelection({ ...selection, sourceVersionId: 'v1' }).templateChangeRequired
    ).toBe(true);
    expect(
      salaryTemplateSelection({ ...selection, sourceVersionId: 'v1', templateChangeAccepted: true })
        .templateChangeRequired
    ).toBe(false);
  });
  it.each([
    ['HR:Payroll:CompensationPreviewStale', 'esi'],
    ['HR:Payroll:PfManagementChanged', 'pf'],
  ])('prioritizes the %s policy refresh over a generic revision conflict', (errorCode, refresh) => {
    expect(salarySaveFailure({ status: 409, data: { errorCode } })).toMatchObject({
      refresh,
      conflict: false,
      failure: null,
    });
  });
  it('retains history recovery for an actual revision conflict', () => {
    expect(salarySaveFailure({ status: 409 })).toMatchObject({
      refresh: null,
      conflict: true,
      failure: null,
    });
  });
});
