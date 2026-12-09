'use client';

import type { FormikProps } from 'formik';

import { Grid } from '@mui/material';

import CustomSelect from 'src/components/custom-select';
import ShakingTextField from 'src/components/shaking-text-field';
import NumericFormatCustom from 'src/components/custom-numeric-format';

import { ConcessionSectionCard } from './ConcessionCommon';
import { CONCESSION_METHODS, CONCESSION_VALUE_SOURCES } from './concessionPresentation';

import type { IConcessionPolicyFormValues } from '../../types/finance-policy.types';

export default function ConcessionCalculationSection({
  formik,
  disabled,
}: {
  formik: FormikProps<IConcessionPolicyFormValues>;
  disabled: boolean;
}) {
  const method = formik.values.calculationMethod;
  const isRequestEntered = formik.values.valueSource === 'RequestEnteredWithinLimits';
  const isPercentage = method === 'Percentage';
  const isFullWaiver = method === 'FullWaiver';
  const valueField = isPercentage
    ? isRequestEntered
      ? 'maximumPercentage'
      : 'percentageValue'
    : isRequestEntered
      ? 'maximumFixedAmount'
      : 'fixedAmount';
  const error = (field: keyof IConcessionPolicyFormValues) =>
    Boolean(formik.touched[field] && formik.errors[field]);
  const helper = (field: keyof IConcessionPolicyFormValues, text: string) =>
    (formik.touched[field] && formik.errors[field]) || text;

  return (
    <ConcessionSectionCard
      subtitle={
        disabled
          ? 'Calculation rules are locked after the policy is created.'
          : isFullWaiver
          ? 'Full waiver covers 100% of the eligible balance. No value is required.'
          : 'Choose how the value is entered and set the concession or maximum limit.'
      }
      title="Calculation Rules"

      icon="solar:calculator-linear"
    >
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 6 }}>
          <ShakingTextField error={error('valueSource')}>
            <CustomSelect
              optionDescriptionKey="caption"
              fullWidth
              size="small"
              label="Value source *"
              name="valueSource"
              options={CONCESSION_VALUE_SOURCES}
              disabled={disabled}
              value={formik.values.valueSource}
              onChange={(value) => {
                formik.setFieldValue('valueSource', value);
                if (value === 'RequestEnteredWithinLimits' && isFullWaiver) {
                  formik.setFieldValue('calculationMethod', 'Percentage');
                }
              }}
              onBlur={() => formik.setFieldTouched('valueSource', true)}
              error={error('valueSource')}
              helperText={helper('valueSource', '')}
            />
          </ShakingTextField>
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <ShakingTextField error={error('calculationMethod')}>
            <CustomSelect
              optionDescriptionKey="caption"
              fullWidth
              size="small"
              label="Calculation method *"
              name="calculationMethod"
              options={CONCESSION_METHODS}
              disabled={disabled}
              value={method}
              onChange={(value) => formik.setFieldValue('calculationMethod', value)}
              onBlur={() => formik.setFieldTouched('calculationMethod', true)}
              disabledValues={isRequestEntered ? ['FullWaiver'] : []}
              disabledLabel="Requires a fixed policy value"
              error={error('calculationMethod')}
              helperText={helper('calculationMethod', '')}
            />
          </ShakingTextField>
        </Grid>
        {!isFullWaiver && (
          <Grid size={{ xs: 12, sm: 6 }}>
            <ShakingTextField error={error(valueField)}>
              {isPercentage ? (
                <NumericFormatCustom
                  fullWidth
                  size="small"
                  label={isRequestEntered ? 'Maximum percentage *' : 'Concession percentage *'}
                  name={valueField}
                  disabled={disabled}
                  value={formik.values[valueField] ?? ''}
                  onValueChange={({ value }, source) => {
                    if (source.source === 'event') formik.setFieldValue(valueField, value);
                  }}
                  onBlur={formik.handleBlur}
                  error={error(valueField)}
                  helperText={helper(valueField, '')}
                  prefix=""
                  suffix="%"
                  roundToWholeRupees={false}
                  decimalScale={2}
                  isAllowed={({ floatValue }) => floatValue === undefined || floatValue <= 100}
                />
              ) : (
                <NumericFormatCustom
                  fullWidth
                  size="small"
                  label={isRequestEntered ? 'Maximum amount *' : 'Concession amount *'}
                  name={valueField}
                  disabled={disabled}
                  value={formik.values[valueField] ?? ''}
                  onValueChange={({ floatValue }, source) => {
                    if (source.source === 'event') formik.setFieldValue(valueField, floatValue ?? null);
                  }}
                  onBlur={formik.handleBlur}
                  error={error(valueField)}
                  helperText={helper(valueField, '')}
                  decimalScale={0}
                />
              )}
            </ShakingTextField>
          </Grid>
        )}
      </Grid>
    </ConcessionSectionCard>
  );
}
