import type {
  SalaryBasis,
  PfEnrollment,
  SalaryTemplateCalculation,
} from 'src/redux/hr/salary-template-api';

import { type StatutoryProfileDraft } from 'src/screens/hr/employee/statutory-profile-editor';

import { pfCoverageCeiling } from './pf-ceiling';

type PfStateInput = {
  effectiveMonth?: string;
  employeeId?: string;
  pfHandledExternally: boolean;
  schoolPfCovered: boolean | null | undefined;
  calculation: SalaryTemplateCalculation | null;
  pfEnrollment: PfEnrollment;
  salaryBasis: SalaryBasis;
  monthlyAmount: number;
  statutoryDraft: Pick<StatutoryProfileDraft, 'profile' | 'valid'> | null;
  pfChoice: 'OPT_IN' | 'OPT_OUT' | null;
};

export function getSalaryPfState({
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
}: PfStateInput) {
  const ceiling = calculation?.pfEligibility?.coverageCeiling ?? pfCoverageCeiling(effectiveMonth);
  const continuingPfMember =
    pfEnrollment.membership === 'EXISTING_MEMBER' ||
    calculation?.pfEligibility?.status === 'CONTINUING_MEMBER';
  const pfNotApplicable =
    pfHandledExternally ||
    (!continuingPfMember && schoolPfCovered === false) ||
    (schoolPfCovered == null && calculation?.pfEligibility?.status === 'NOT_APPLICABLE');
  const pfRequired =
    !pfNotApplicable &&
    (continuingPfMember ||
      (salaryBasis === 'GROSS' && monthlyAmount > 0 && monthlyAmount <= ceiling) ||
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
          ((salaryBasis === 'GROSS' && monthlyAmount > ceiling) ||
            calculation?.pfEligibility?.status === 'VOLUNTARY');
  return { pfRequired, pfApplicable, pfChoiceMissing, continuingPfMember, pfNotApplicable };
}
