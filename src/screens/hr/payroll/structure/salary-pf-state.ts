import type {
  SalaryBasis,
  PfEnrollment,
  SalaryTemplateCalculation,
} from 'src/redux/hr/salary-template-api';

import { type StatutoryProfileDraft } from 'src/screens/hr/employee/statutory-profile-editor';

type PfStateInput = {
  employeeId?: string;
  pfHandledExternally: boolean;
  calculation: SalaryTemplateCalculation | null;
  pfEnrollment: PfEnrollment;
  salaryBasis: SalaryBasis;
  monthlyAmount: number;
  statutoryDraft: Pick<StatutoryProfileDraft, 'profile' | 'valid'> | null;
  pfChoice: 'OPT_IN' | 'OPT_OUT' | null;
};

export function getSalaryPfState({
  employeeId,
  pfHandledExternally,
  calculation,
  pfEnrollment,
  salaryBasis,
  monthlyAmount,
  statutoryDraft,
  pfChoice,
}: PfStateInput) {
  const pfNotApplicable =
    pfHandledExternally || calculation?.pfEligibility?.status === 'NOT_APPLICABLE';
  const continuingPfMember =
    pfEnrollment.membership === 'EXISTING_MEMBER' ||
    calculation?.pfEligibility?.status === 'CONTINUING_MEMBER';
  const pfRequired =
    !pfNotApplicable &&
    (continuingPfMember ||
      (salaryBasis === 'GROSS' && monthlyAmount > 0 && monthlyAmount <= 25000) ||
      calculation?.pfEligibility?.enrollmentRequired === true);
  const pfApplicable =
    !pfNotApplicable &&
    (statutoryDraft ? statutoryDraft.profile.applyPf : pfRequired || pfChoice === 'OPT_IN');
  const pfChoiceMissing =
    employeeId && !statutoryDraft
      ? true
      : statutoryDraft
        ? !statutoryDraft.valid
        : !pfRequired &&
          !pfNotApplicable &&
          pfChoice === null &&
          ((salaryBasis === 'GROSS' && monthlyAmount > 25000) ||
            calculation?.pfEligibility?.status === 'VOLUNTARY');
  return { pfRequired, pfApplicable, pfChoiceMissing, continuingPfMember };
}
