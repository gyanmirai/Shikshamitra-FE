import dayjs from 'dayjs';
import { Stack, Typography } from '@mui/material';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import ShakingTextField from 'src/components/shaking-text-field';
import NumericFormatCustom from 'src/components/custom-numeric-format';

import { formatMoney } from '../settings/PricingModel/pricing-model-form';
import { firstStopFareDate, getStopFareDraftError } from './route-setup-model';

import type { PlanningStop } from './route-planning-model';
import type { RouteStopPricing } from './route-setup-model';

type Props = {
  stop: PlanningStop;
  pricing: RouteStopPricing;
  onChange: (draft: PlanningStop['stopFareDraft']) => void;
};

export function RouteStopFareFields({ stop, pricing, onChange }: Props) {
  if (stop.sharedStopFare || pricing.canEdit === false) {
    const effectiveFrom = stop.stopFareEffectiveFrom;
    const dateLabel =
      effectiveFrom &&
      `${effectiveFrom > pricing.today ? 'Scheduled from' : 'Effective from'} ${dayjs(effectiveFrom).format('DD MMM YYYY')}.`;
    return (
      <Stack spacing={0.25} sx={{ px: 1, pb: 1 }}>
        <Typography variant="caption" color="text.secondary">
          {pricing.feePeriod} fare
        </Typography>
        <Typography variant="body2">
          {stop.stopFare == null ? 'Fare pending' : formatMoney(stop.stopFare)}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {[
            stop.sharedStopFare
              ? 'Set in Stops. Applies to every route using this stop.'
              : 'A pricing manager can change this route fare.',
            dateLabel,
          ]
            .filter(Boolean)
            .join(' ')}
        </Typography>
      </Stack>
    );
  }

  const defaultDate = firstStopFareDate(stop, pricing);
  const savedAmount = stop.stopFare == null ? '' : String(stop.stopFare);
  const draft = stop.stopFareDraft;
  const errors = getStopFareDraftError(stop, pricing);
  const canChange = defaultDate <= pricing.end;
  const savedDate = stop.stopFareEffectiveFrom;
  const isScheduled = savedDate && savedDate > pricing.today;
  const fareHelper =
    savedAmount === '' && !isScheduled
      ? 'Optional. Leave blank to keep the fare pending.'
      : savedDate
        ? `${savedAmount === '' ? 'Pending from' : 'Effective from'} ${dayjs(savedDate).format('DD/MM/YYYY')}.`
        : undefined;

  return (
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      spacing={1}
      sx={{ width: 1, px: 1, pb: 1, '& > *': { flex: 1, minWidth: 0 } }}
    >
      <ShakingTextField error={Boolean(errors.amount)}>
        <NumericFormatCustom
          name={`stopFare-${stop.stopId}`}
          label={`${pricing.feePeriod} fare (₹)`}
          size="small"
          fullWidth
          value={draft?.amount ?? savedAmount}
          valueIsNumericString
          roundToWholeRupees={false}
          allowNegative={false}
          decimalScale={2}
          isAllowed={({ floatValue }) => floatValue == null || floatValue <= 99_999_999.99}
          disabled={!canChange}
          error={Boolean(errors.amount)}
          helperText={
            errors.amount ||
            (canChange ? fareHelper : 'This academic year has no remaining effective dates.')
          }
          onValueChange={({ value }, { source }) => {
            if (source !== 'event') return;
            const sameAmount =
              value === savedAmount ||
              (value !== '' && savedAmount !== '' && Number(value) === Number(savedAmount));
            onChange(
              sameAmount
                ? undefined
                : { amount: value, effectiveFrom: draft?.effectiveFrom ?? defaultDate }
            );
          }}
        />
      </ShakingTextField>
      {draft && (
        <ShakingTextField error={Boolean(errors.effectiveFrom)}>
          <DatePicker
            label="Effective from"
            value={draft.effectiveFrom ? dayjs(draft.effectiveFrom) : null}
            minDate={dayjs(defaultDate)}
            maxDate={dayjs(pricing.end)}
            format="DD/MM/YYYY"
            onChange={(date) =>
              onChange({
                ...draft,
                effectiveFrom: date?.isValid() ? date.format('YYYY-MM-DD') : '',
              })
            }
            slotProps={{
              textField: {
                size: 'small',
                fullWidth: true,
                required: true,
                error: Boolean(errors.effectiveFrom),
                helperText: errors.effectiveFrom,
              },
            }}
          />
        </ShakingTextField>
      )}
    </Stack>
  );
}
