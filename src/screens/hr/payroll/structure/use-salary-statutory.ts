import type { FormikProps } from 'formik';
import type { EsiManagementMode } from 'src/redux/hr/esi-policy-api';
import type { StaffStatutoryProfile } from 'src/redux/hr/statutory-profile-api';
import type { StatutoryProfileDraft } from 'src/screens/hr/employee/statutory-profile-editor';
import type {
  SalaryBasis,
  PfEnrollment,
  SalaryTemplateCalculation,
} from 'src/redux/hr/salary-template-api';

import { useMemo, useState } from 'react';
import { useGetSchoolPfManagementQuery } from 'src/redux/hr/pf-coverage-api';
import { statutoryProfileSchema } from 'src/screens/hr/employee/statutory-profile-fields';
import {
  effectiveEsiPolicyVersion,
  useGetEsiPolicyOptionsQuery,
} from 'src/redux/hr/esi-policy-api';

import { monthlyPayload } from './salary-draft';
import { pfCoverageCeiling } from './pf-ceiling';
import { getSalaryPfState } from './salary-pf-state';
import { usePfRuleOptions } from '../setting/pf-rule-picker';

type Inputs = {
  employeeId?: string;
  canManage: boolean;
  effectiveMonth: string;
  onboardingForm?: FormikProps<StaffStatutoryProfile>;
  calculation: SalaryTemplateCalculation | null;
  monthlyAmount: number;
  salaryBasis: SalaryBasis;
  pfRuleId: string;
  pfEnrollment: PfEnrollment;
  pfChoice: 'OPT_IN' | 'OPT_OUT' | null;
  esiMode: EsiManagementMode;
  esiPolicyId: string;
  esiReason: string;
};

export function useSalaryStatutory({
  employeeId,
  canManage,
  effectiveMonth,
  onboardingForm,
  calculation,
  monthlyAmount,
  salaryBasis,
  pfRuleId,
  pfEnrollment,
  pfChoice,
  esiMode,
  esiPolicyId,
  esiReason,
}: Inputs) {
  const {
    currentData: schoolPfManagement,
    isError: pfManagementError,
    isFetching: pfManagementFetching,
    refetch: refetchPfManagement,
  } = useGetSchoolPfManagementQuery(monthlyPayload(effectiveMonth), {
    skip: !canManage || !/^\d{4}-(0[1-9]|1[0-2])$/.test(effectiveMonth),
    refetchOnMountOrArgChange: true,
  });
  const pfHandledExternally = schoolPfManagement?.isHandledExternally === true;
  const schoolPfCovered = schoolPfManagement?.isCovered;
  const pfCoverageNotApplicable =
    schoolPfCovered === false &&
    pfEnrollment.membership !== 'EXISTING_MEMBER' &&
    calculation?.pfEligibility?.status !== 'CONTINUING_MEMBER';
  const pfManagementUnavailable = canManage && (!schoolPfManagement || pfManagementError);
  const pfManagementPending = pfManagementUnavailable || pfManagementFetching;
  const esiInvalid = esiMode === 'IN_PLATFORM' ? !esiPolicyId : !esiReason.trim();
  const [existingStatutoryDraft, setStatutoryDraft] = useState<StatutoryProfileDraft | null>(null);
  const onboardingGross = salaryBasis === 'GROSS' ? monthlyAmount : calculation?.grossSalary;
  const onboardingPfChoiceRequired =
    Boolean(onboardingForm) &&
    !pfHandledExternally &&
    !pfCoverageNotApplicable &&
    onboardingGross != null &&
    onboardingGross > pfCoverageCeiling(effectiveMonth) && !calculation?.pfEligibility?.enrollmentRequired;
  const statutoryDraft = useMemo<StatutoryProfileDraft | null>(
    () =>
      onboardingForm
        ? {
            profile: onboardingForm.values,
            valid:
              statutoryProfileSchema.isValidSync(onboardingForm.values) &&
              (!onboardingPfChoiceRequired || pfChoice !== null),
            dirty: onboardingForm.dirty,
            effectiveMonth,
            concurrencyStamp: null,
            updatePf: true,
            updateEsic: true,
            pfChoice: onboardingPfChoiceRequired
              ? pfChoice === null
                ? null
                : pfChoice === 'OPT_IN'
              : onboardingForm.values.applyPf,
          }
        : existingStatutoryDraft,
    [onboardingForm, effectiveMonth, existingStatutoryDraft, onboardingPfChoiceRequired, pfChoice]
  );
  const { pfRequired, pfApplicable, pfChoiceMissing, continuingPfMember } = getSalaryPfState({
    employeeId,
    effectiveMonth,
    pfHandledExternally,
    schoolPfCovered,
    calculation,
    pfEnrollment,
    salaryBasis,
    monthlyAmount,
    statutoryDraft,
    pfChoice,
  });
  const pfOptions = usePfRuleOptions(effectiveMonth, pfRuleId, pfApplicable && !pfManagementPending);
  const {
    data: esiPolicies,
    isError: esiPoliciesError,
    isFetching: esiPoliciesFetching,
    refetch: refetchEsiPolicies,
  } = useGetEsiPolicyOptionsQuery();
  const effectiveEsiVersion = effectiveEsiPolicyVersion(
    esiPolicies?.find((policy) => policy.id === esiPolicyId),
    effectiveMonth
  );
  const pfRulesFailed = pfApplicable && (pfOptions.failed || pfOptions.selectedFailed);
  const pfConfigurationInvalid = Boolean(
    pfManagementUnavailable ||
    pfManagementFetching ||
    pfRulesFailed ||
    (pfApplicable && (pfOptions.pending || !pfOptions.valid))
  );
  const esiConfigurationInvalid = Boolean(
    esiMode === 'IN_PLATFORM' && (!effectiveEsiVersion || esiPoliciesError || esiPoliciesFetching)
  );
  const calculationPolicyCurrent = Boolean(
    calculation &&
    !pfManagementPending &&
    (pfHandledExternally || schoolPfCovered == null ||
      (calculation.pfEligibility?.status === 'NOT_APPLICABLE') === pfCoverageNotApplicable) &&
    (esiMode === 'EXTERNAL' ||
      (calculation.employeeStateInsurance.ruleId &&
        calculation.employeeStateInsurance.ruleId === effectiveEsiVersion?.id))
  );
  return {
    pfManagementError,
    pfManagementPending,
    pfHandledExternally,
    pfCoverageNotApplicable,
    refetchPfManagement,
    statutoryDraft,
    setStatutoryDraft,
    onboardingPfChoiceRequired,
    pfRequired,
    pfApplicable,
    pfChoiceMissing,
    continuingPfMember,
    pfOptions,
    esiPoliciesError,
    esiPoliciesFetching,
    refetchEsiPolicies,
    pfRulesFailed,
    pfConfigurationInvalid,
    esiInvalid: esiInvalid || esiConfigurationInvalid,
    calculationPolicyCurrent,
  };
}
