import type { Dayjs } from 'dayjs';

import { Box } from '@mui/material';
import CustomSelect from 'src/components/custom-select';

import { AdmissionJoiningDateField } from './admission-joining-date-field';

import type { useAdmissionJoiningDate } from './use-admission-joining-date';

const NO_POLICY = '__no_proration_policy__';

function AdmissionProrationPolicySelect({
  controller,
  disabled,
  compact,
}: {
  controller: ReturnType<typeof useAdmissionJoiningDate>;
  disabled: boolean;
  compact: boolean;
}) {
  const { state, prorationPolicyEligible } = controller;
  if (!state?.canSelectProrationPolicy || !prorationPolicyEligible) return null;

  const policies = state.prorationPolicies ?? [];
  return (
    <CustomSelect<'value' | 'label', false>
      label="Proration policy"
      fullWidth
      size="small"
      value={controller.selectedPolicyVersionId ?? NO_POLICY}
      options={[
        ...(!state.defaultProrationPolicyVersionId
          ? [{ value: NO_POLICY, label: 'No policy · Full charge' }]
          : []),
        ...policies.map((policy) => ({
          value: policy.policyVersionId,
          label: `${policy.policyName} · v${policy.policyVersion}${policy.isDefault ? ' · Default' : ''}`,
        })),
      ]}
      disabled={disabled || state.isLocked}
      isLoading={controller.query.isFetching}
      isSearch={policies.length > 6}
      noOptionsMessage="No active proration policies are available for this academic year."
      onChange={(value) =>
        controller.changePolicy(value === NO_POLICY ? null : String(value) || null)
      }
      helperText={compact ? undefined : 'Used to calculate fees from the actual joining date.'}
    />
  );
}

export function AdmissionProrationFields({
  controller,
  compact,
  sideBySide = false,
  hidePastDueDateNotice,
  showInlineHelp,
  canOverridePolicies,
  disabled,
  policyDisabled = disabled,
  onDateCommit,
}: {
  controller: ReturnType<typeof useAdmissionJoiningDate>;
  compact: boolean;
  sideBySide?: boolean;
  hidePastDueDateNotice?: boolean;
  showInlineHelp?: boolean;
  canOverridePolicies: boolean;
  disabled: boolean;
  policyDisabled?: boolean;
  onDateCommit?: (value: Dayjs | null) => void;
}) {
  return (
    <Box
      role="group"
      aria-label="Proration fields"
      sx={{
        display: 'grid',
        gridTemplateColumns: sideBySide
          ? { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' }
          : 'minmax(0, 1fr)',
        gap: 1.5,
        alignItems: 'start',
      }}
    >
      <AdmissionJoiningDateField
        controller={controller}
        compact={compact}
        floatingLabel={sideBySide}
        hidePastDueDateNotice={hidePastDueDateNotice}
        showInlineHelp={showInlineHelp}
        disabled={disabled}
        onDateCommit={onDateCommit}
      />
      {canOverridePolicies && (
        <AdmissionProrationPolicySelect
          controller={controller}
          compact={compact}
          disabled={policyDisabled}
        />
      )}
    </Box>
  );
}
