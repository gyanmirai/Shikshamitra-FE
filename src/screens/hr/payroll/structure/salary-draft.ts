import type { EsiManagementMode } from 'src/redux/hr/esi-policy-api';
import type { StatutoryProfileDraft } from 'src/screens/hr/employee/statutory-profile-editor';
import type {
  SalaryBasis,
  PfEnrollment,
  SalaryRuleOverride,
  SalaryTemplateVersion,
  SalaryTemplateCalculation,
} from 'src/redux/hr/salary-template-api';

export function templateDefaults(version: SalaryTemplateVersion) {
  return {
    salaryBasis: version.defaultSalaryBasis,
    pfRuleId: version.defaultPfRuleId || '',
    esiMode: version.defaultEsiManagementMode || 'IN_PLATFORM',
    esiPolicyId: version.defaultEsiPolicyId || '',
    esiReason: version.defaultEsiExternalReason || '',
  };
}

type SalaryDraft = {
  templateChangeAccepted: boolean;
  statutoryDraft: StatutoryProfileDraft | null;
  templateVersionId?: string;
  salaryBasis: SalaryBasis;
  effectiveMonth: string;
  monthlyAmount: number;
  pfEnrollment: PfEnrollment;
  pfHandledExternally: boolean;
  pfApplicable: boolean;
  pfChoice: 'OPT_IN' | 'OPT_OUT' | null;
  pfRuleId: string;
  esiMode: EsiManagementMode;
  esiPolicyId: string;
  esiReason: string;
  overrides: SalaryRuleOverride[];
  customizing: boolean;
  customizationReason: string;
  calculation: SalaryTemplateCalculation | null;
};

export const monthlyPayload = (month: string) => `${month}-01T00:00:00.000Z`;

// The dirty guard tracks draft choices even when payroll omits them from the wire payload.
export function buildSalaryDraft({
  templateChangeAccepted,
  statutoryDraft,
  templateVersionId,
  salaryBasis,
  effectiveMonth,
  monthlyAmount,
  pfEnrollment,
  pfHandledExternally,
  pfApplicable,
  pfChoice,
  pfRuleId,
  esiMode,
  esiPolicyId,
  esiReason,
  overrides,
  customizing,
  customizationReason,
  calculation,
}: SalaryDraft) {
  const signature = JSON.stringify({
    templateChangeAccepted,
    statutoryProfile: statutoryDraft?.profile,
    statutoryProfileConcurrencyStamp: statutoryDraft?.concurrencyStamp,
    templateVersionId,
    salaryBasis,
    effectiveMonth,
    monthlyAmount,
    pfEnrollment,
    pfHandledExternally,
    pfApplicable,
    pfChoice: statutoryDraft
      ? statutoryDraft.pfChoice == null
        ? null
        : statutoryDraft.pfChoice
          ? 'OPT_IN'
          : 'OPT_OUT'
      : pfChoice,
    pfRuleId,
    esiMode,
    esiPolicyId,
    esiReason,
    overrides: customizing ? overrides : [],
    customizationReason: customizing ? customizationReason.trim() : '',
  });
  // Keep preview, revision save and onboarding on the same salary inputs.
  const salaryInputs = {
    salaryBasis,
    monthlyAmount,
    effectiveMonth: monthlyPayload(effectiveMonth),
    pfEnrollment,
    pfApplicable,
    pfRuleId: pfApplicable ? pfRuleId : null,
    esiManagementMode: esiMode,
    esiPolicyId: esiPolicyId || null,
    esiExternalReason: esiReason.trim() || null,
    overrides: customizing ? overrides : [],
    customizationReason: customizing ? customizationReason.trim() || null : null,
  };
  // Onboarding submits the statutory profile separately during finalization.
  const statutoryOverrides = {
    statutoryProfileOverride: statutoryDraft?.profile,
    statutoryProfileConcurrencyStamp: statutoryDraft?.concurrencyStamp,
    statutoryProfileUpdatePf: statutoryDraft?.updatePf,
    statutoryProfileUpdateEsic: statutoryDraft?.updateEsic,
  };
  const reviewedSalary = {
    ...salaryInputs,
    expectedEsiPolicyVersionId: calculation?.employeeStateInsurance.ruleId || null,
    expectedPfHandledExternally: calculation?.pfEligibility?.status === 'HANDLED_EXTERNALLY',
    statutoryProfile: 'IN-GJ' as const,
  };
  return { signature, salaryInputs, statutoryOverrides, reviewedSalary };
}
