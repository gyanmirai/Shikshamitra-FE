import { Box, Alert, Button, Typography } from '@mui/material';
import { FormSectionCard } from 'src/components/form-section-card';
import { StatutoryProfileFields } from 'src/screens/hr/employee/statutory-profile-fields';
import { StatutoryProfileEditor } from 'src/screens/hr/employee/statutory-profile-editor';

import { SalaryPfSettings } from './salary-pf-settings';
import { EsiPolicyFields } from '../setting/esi-policy-fields';

import type { SalaryEditorDraft, SalaryStructureProps } from './use-salary-editor-draft';

type Props = {
  draft: SalaryEditorDraft;
  props: Pick<SalaryStructureProps, 'employeeId' | 'initialMonth' | 'dateOfJoining' | 'onboarding'>;
  hidden: boolean;
  busy: boolean;
  pfChoiceUndeclared: boolean;
  statutoryFields: React.RefObject<HTMLDivElement | null>;
};
export function SalaryStatutorySection({
  draft: salaryDraft,
  props,
  hidden,
  busy,
  pfChoiceUndeclared,
  statutoryFields,
}: Props) {
  const { employeeId, initialMonth, dateOfJoining, onboarding } = props;
  const {
    canManage,
    salaryBasis,
    effectiveMonth,
    acceptSuggestedMonth,
    monthlyAmount,
    pfEnrollment,
    setPfEnrollment,
    setPfChoice,
    pfRuleId,
    setPfRuleId,
    esiMode,
    setEsiMode,
    esiPolicyId,
    setEsiPolicyId,
    esiReason,
    setEsiReason,
    savedStatutoryProfile,
    calculation,
    setCalculation,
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
    continuingPfMember,
    pfOptions,
    suggestedMonthRef,
    currentRevision,
  } = salaryDraft;
  const pfSettings = (
    <SalaryPfSettings
      pfApplicable={pfApplicable}
      effectiveMonth={effectiveMonth}
      pfRuleId={pfRuleId}
      pfOptions={pfOptions}
      ruleDisabled={pfChoiceUndeclared && !continuingPfMember}
      busy={busy}
      canManage={canManage}
      pfRequired={pfRequired}
      pfEnrollment={pfEnrollment}
      calculation={calculation}
      onRuleChange={(id) => {
        setPfRuleId(id);
        setCalculation(null);
      }}
      onEnrollmentChange={(updates) => {
        setPfEnrollment((value) => ({ ...value, ...updates }));
        setCalculation(null);
      }}
    />
  );
  return (
    <FormSectionCard
      icon="solar:shield-check-bold"
      title="Statutory Setup"
      descriptionTooltip="School settings supply calculation rules. Template defaults and staff declarations determine applicability. Employee deductions and employer contributions are shown separately in the preview."
      sx={{ display: hidden ? 'none' : undefined }}
    >
      <Box
        ref={statutoryFields}
        data-salary-statutory
        tabIndex={-1}
        role="group"
        aria-label="Statutory deductions"
        sx={{ display: 'grid', gap: 1.5 }}
      >
        {pfManagementError && (
          <Alert
            severity="error"
            action={<Button onClick={() => refetchPfManagement()}>Retry</Button>}
          >
            School PF settings could not be loaded.
          </Alert>
        )}
        {pfManagementPending && !pfManagementError && (
          <Alert severity="info">Checking school PF coverage for this salary month.</Alert>
        )}
        <EsiPolicyFields
          mode={esiMode}
          policyId={esiPolicyId}
          reason={esiReason}
          month={effectiveMonth}
          disabled={!canManage || busy}
          onChange={({ mode, policyId, reason }) => {
            setEsiMode(mode);
            setEsiPolicyId(policyId);
            setEsiReason(reason);
            setCalculation(null);
          }}
        />
        <Box sx={{ gridColumn: '1 / -1' }}>
          {onboarding ? (
            <StatutoryProfileFields
              form={onboarding.statutoryForm}
              disabled={!canManage || busy}
              grossSalary={salaryBasis === 'GROSS' ? monthlyAmount : calculation?.grossSalary}
              pfSettings={pfSettings}
              pfHandledExternally={pfHandledExternally}
              pfCoverageNotApplicable={pfCoverageNotApplicable}
              pfCoveragePending={pfManagementPending}
              pfChoiceRequired={onboardingPfChoiceRequired}
              pfChoice={statutoryDraft?.pfChoice}
              onPfChoice={(apply) => {
                setPfChoice(apply ? 'OPT_IN' : 'OPT_OUT');
                onboarding.statutoryForm.setFieldValue('applyPf', apply);
              }}
            />
          ) : (
            <StatutoryProfileEditor
              key={effectiveMonth}
              employeeId={employeeId || ''}
              month={initialMonth || suggestedMonthRef.current ? effectiveMonth : undefined}
              savedProfile={savedStatutoryProfile}
              draftMode
              pfSettings={pfSettings}
              pfHandledExternally={pfHandledExternally}
              pfCoverageNotApplicable={pfCoverageNotApplicable}
              pfCoveragePending={pfManagementPending}
              pfEnrollmentRecorded={Boolean(currentRevision || calculation?.pfEligibility?.enrollmentRequired)}
              disabled={!canManage || busy}
              grossSalary={salaryBasis === 'GROSS' ? monthlyAmount : calculation?.grossSalary}
              onDraftChange={(draft) => {
                if (draft && !initialMonth && !suggestedMonthRef.current) {
                  suggestedMonthRef.current = [
                    draft.effectiveMonth,
                    dateOfJoining?.slice(0, 7) || '',
                  ]
                    .sort()
                    .at(-1)!;
                  acceptSuggestedMonth(suggestedMonthRef.current);
                }
                setStatutoryDraft(draft);
                if (draft)
                  setPfChoice(
                    draft.pfChoice == null ? null : draft.pfChoice ? 'OPT_IN' : 'OPT_OUT'
                  );
              }}
            />
          )}
        </Box>
      </Box>
      <Typography variant="caption" color="text.secondary">
        School settings own contribution rules. The template supplies defaults; staff declarations
        record applicability and exceptions. Professional tax is applied automatically using the
        effective salary slab.
      </Typography>
    </FormSectionCard>
  );
}
