'use client';

import type { FormikProps } from 'formik';

import { Stack, Switch, Typography, FormControlLabel } from '@mui/material';

import CustomSelect from 'src/components/custom-select';
import ShakingTextField from 'src/components/shaking-text-field';

import { ConcessionSectionCard } from './ConcessionCommon';
import { CONCESSION_SCOPES } from './concessionPresentation';

import type { IConcessionPolicyFormValues } from '../../types/finance-policy.types';

export default function ConcessionApplicationSection({
  formik,
  disabled,
}: {
  formik: FormikProps<IConcessionPolicyFormValues>;
  disabled: boolean;
}) {
  const error = Boolean(formik.touched.applyOn && formik.errors.applyOn);
  const includesPaid = formik.values.applyOn === 'AllFees';
  return (
    <ConcessionSectionCard
      subtitle={
        disabled
          ? 'Application scope and automatic refund settings are locked after the policy is created.'
          : includesPaid
          ? 'Paid collections remain in history. The paid concession is refundable through an automatically or manually created refund request.'
          : 'Choose eligible installments. Only unpaid balances are recalculated; paid collections remain in history.'
      }
      title="Application Scope"

      icon="solar:layers-linear"
    >
      <ShakingTextField error={error}>
        <CustomSelect
          optionDescriptionKey="caption"
          fullWidth
          size="small"
          label="Apply concession on *"
          name="applyOn"
          options={CONCESSION_SCOPES}
          disabled={disabled}
          value={formik.values.applyOn}
          onChange={(value) => {
            formik.setFieldValue('applyOn', value);
            formik.setFieldValue('autoCreateRefund', value === 'AllFees');
          }}
          onBlur={() => formik.setFieldTouched('applyOn', true)}
          error={error}
          helperText={(formik.touched.applyOn && formik.errors.applyOn) || undefined}
        />
      </ShakingTextField>
      {includesPaid && (
        <Stack spacing={0.5} sx={{ mt: 2 }}>
          <FormControlLabel
            control={
              <Switch
                name="autoCreateRefund"
                disabled={disabled}
                checked={Boolean(formik.values.autoCreateRefund)}
                onChange={(_, checked) => formik.setFieldValue('autoCreateRefund', checked)}
              />
            }
            label="Automatically create refund requests on concession approval"
          />
          <Typography variant="caption" color="text.secondary">
            {formik.values.autoCreateRefund
              ? 'Approving the concession creates approved refunds for the paid amount. Staff record the payout in Refunds.'
              : 'The paid concession remains refundable. Create the linked refund requests manually after approval.'}
          </Typography>
        </Stack>
      )}
    </ConcessionSectionCard>
  );
}
