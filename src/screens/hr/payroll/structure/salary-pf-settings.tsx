import type { PfEnrollment, SalaryTemplateCalculation } from 'src/redux/hr/salary-template-api';

import { useId } from 'react';
import { HrNotice } from 'src/screens/hr/components/hr-notice';
import { Stack, MenuItem, TextField } from '@mui/material';
import { formatPayrollCurrency } from 'src/utils/payroll-currency';
import { HrSetupLink } from 'src/screens/hr/recovery/hr-setup-controls';

import { PfRulePicker } from '../setting/pf-rule-picker';
import { SalaryPfRuleRecovery } from './salary-pf-rule-recovery';
import { contractLabel } from './salary-structure-builder-utils';

import type { usePfRuleOptions } from '../setting/pf-rule-picker';

type Props = {
  pfApplicable: boolean;
  effectiveMonth: string;
  pfRuleId: string;
  pfOptions: ReturnType<typeof usePfRuleOptions>;
  ruleDisabled: boolean;
  busy: boolean;
  canManage: boolean;
  pfRequired: boolean;
  pfEnrollment: PfEnrollment;
  calculation: SalaryTemplateCalculation | null;
  onRuleChange: (id: string) => void;
  onEnrollmentChange: (updates: Partial<PfEnrollment>) => void;
};

export function SalaryPfSettings({
  pfApplicable,
  effectiveMonth,
  pfRuleId,
  pfOptions,
  ruleDisabled,
  busy,
  canManage,
  pfRequired,
  pfEnrollment,
  calculation,
  onRuleChange,
  onEnrollmentChange,
}: Props) {
  const pfRuleLabelId = useId();
  return (
    <Stack spacing={1.5}>
      {pfApplicable && (
        <>
          <PfRulePicker
            id={pfRuleLabelId}
            label="PF rule"
            month={effectiveMonth}
            value={pfRuleId}
            options={pfOptions}
            disabled={!canManage || busy || ruleDisabled}
            onChange={onRuleChange}
          />
          <SalaryPfRuleRecovery
            effectiveMonth={effectiveMonth}
            missingRules={!pfOptions.pending && !pfOptions.failed && !pfOptions.items.length}
            disabled={busy || !canManage}
            onRuleCreated={onRuleChange}
          />
        </>
      )}
      <TextField
        select
        size="small"
        fullWidth
        label="Previous PF membership"
        value={pfEnrollment.membership}
        disabled={!canManage || busy}
        onChange={(event) =>
          onEnrollmentChange({ membership: event.target.value as PfEnrollment['membership'] })
        }
      >
        <MenuItem value="UNKNOWN">Needs review</MenuItem>
        <MenuItem value="EXISTING_MEMBER">Existing PF member</MenuItem>
        <MenuItem value="NOT_MEMBER">Not previously enrolled</MenuItem>
      </TextField>
      {pfApplicable && !pfRequired && pfEnrollment.membership === 'NOT_MEMBER' && (
        <TextField
          size="small"
          fullWidth
          label="Employee consent reference"
          value={pfEnrollment.consentReference ?? ''}
          disabled={!canManage || busy}
          helperText="Required for voluntary enrollment above the coverage ceiling."
          onChange={(event) => onEnrollmentChange({ consentReference: event.target.value })}
        />
      )}
      {calculation?.pfEligibility && (
        <HrNotice severity={calculation.pfEligibility.canSave ? 'info' : 'warning'}>
          PF: {contractLabel(calculation.pfEligibility.status)}. Gross salary:{' '}
          {formatPayrollCurrency(calculation.pfEligibility.grossSalary ?? calculation.grossSalary)}.
          PF calculation wages: {formatPayrollCurrency(calculation.pfEligibility.wages)}. Coverage
          ceiling: {formatPayrollCurrency(calculation.pfEligibility.coverageCeiling)}.
          {calculation.pfEligibility.issueCode
            ? ` ${contractLabel(calculation.pfEligibility.issueCode)}. Review school PF coverage in PF settings and the employee enrollment above.`
            : ''}
          {!calculation.pfEligibility.canSave && <HrSetupLink setup="pf" disabled={busy} />}
        </HrNotice>
      )}
    </Stack>
  );
}
