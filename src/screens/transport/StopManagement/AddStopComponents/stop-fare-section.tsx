import type { FormikProps } from 'formik';
import type { StopPricingContext } from 'src/redux/transport/vehicle-management/stop-management-api';

import { fDate } from 'src/utils/format-time';
import { GlobalIcons } from 'src/utils/icons';
import { Box, Alert, Button, Skeleton } from '@mui/material';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormSectionCard } from 'src/components/form-section-card';
import NumericFormatCustom from 'src/components/custom-numeric-format';

import { hasStopLocation } from '../Components/stop-google-place-draft';

import type { IStopPayload } from '../Components/type';

type Props = {
  form: FormikProps<IStopPayload>;
  pricing: { currentData?: StopPricingContext; isError: boolean; refetch: () => unknown };
  locationLoading?: boolean;
};

export function StopFareSection({ form, pricing, locationLoading }: Props) {
  const { currentData: context, isError, refetch } = pricing;
  if (context && !context.stopBased && !isError) return null;

  const locationSelected = !locationLoading && hasStopLocation(form.values);
  const canEnterFare = Boolean(context?.canEdit && context.effectiveFrom && locationSelected);
  const entered = form.values.stopFare;
  const value = entered === undefined ? String(context?.stopFare ?? '') : (entered ?? '');
  const error =
    canEnterFare && (form.touched.stopFare || form.submitCount > 0) && form.errors.stopFare;
  const date =
    context?.effectiveFrom &&
    (context.stopFare == null || (entered && Number(entered) !== context.stopFare))
      ? context.effectiveFrom
      : context?.stopFareEffectiveFrom;
  const helperText = !context?.canEdit
    ? 'You need permission to set stop fares.'
    : !context.effectiveFrom
      ? 'This academic year has no available pricing dates.'
      : !locationSelected
        ? locationLoading
          ? 'Loading the stop location…'
          : 'Select a stop location to enter the fare.'
        : date
          ? `Effective from ${fDate(date)}.`
          : 'Fee period from Pricing Model.';

  return (
    <FormSectionCard
      title="Stop Fare"
      icon={GlobalIcons.transportFare}
      descriptionTooltip="This fare applies to every route that uses the stop. The fee period comes from Pricing Model."
    >
      {isError ? (
        <Alert
          severity="error"
          variant="outlined"
          action={
            <Button size="small" color="inherit" onClick={refetch}>
              Retry
            </Button>
          }
        >
          Could not load stop pricing.
        </Alert>
      ) : !context ? (
        <Skeleton variant="rounded" height={40} aria-label="Loading stop pricing" />
      ) : (
        <Box sx={{ width: { xs: 1, sm: 1 / 2 } }}>
          <ShakingTextField error={Boolean(error)}>
            <NumericFormatCustom
              name="stopFare"
              label={`${context.feePeriod} fare (₹)`}
              size="small"
              fullWidth
              required={canEnterFare}
              disabled={form.isSubmitting || !canEnterFare}
              value={value}
              valueIsNumericString
              decimalScale={2}
              roundToWholeRupees={false}
              isAllowed={({ floatValue }) => floatValue == null || floatValue <= 99_999_999.99}
              error={Boolean(error)}
              helperText={error || helperText}
              onBlur={() => form.setFieldTouched('stopFare')}
              onValueChange={({ value: amount }, { source }) => {
                if (source === 'event') form.setFieldValue('stopFare', amount || null);
              }}
            />
          </ShakingTextField>
        </Box>
      )}
    </FormSectionCard>
  );
}
