import type { PricingVersion } from 'src/redux/transport/pricing-model-api';

import dayjs from 'dayjs';
import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { Box, Stack, Typography } from '@mui/material';
import { DetailField } from 'src/components/detail-view';
import { FormSectionCard, FormSectionHeader } from 'src/components/form-section-card';

import { pricingIcons } from './pricing-model-fields';
import { formatMoney, periodLabels, type PricingFormValues } from './pricing-model-form';

export function FarePreview({ values }: { values: PricingFormValues }) {
  const { model, feePeriod, amount, ratePerKm } = values;
  const period = feePeriod && periodLabels[feePeriod];
  const exampleKm = 5;
  const price = model === 'SchoolFixed' ? amount : ratePerKm;
  const hasPrice = price !== '' && Number.isFinite(Number(price));

  return (
    <Stack spacing={1}>
      <FormSectionHeader title="Fare Preview" icon={pricingIcons.preview} />
      {model === 'StopBased' ? (
        <Typography variant="body2">Fare uses the assigned route stop.</Typography>
      ) : (
        <Stack spacing={0.5} aria-live="polite">
          {hasPrice ? (
            <Typography variant="h5" component="p">
              <span>
                {formatMoney(Number(price) * (model === 'DistanceBased' ? exampleKm : 1))}
              </span>
              {period && (
                <Typography
                  component="span"
                  variant="body2"
                  color="text.secondary"
                >{` / ${period}`}</Typography>
              )}
            </Typography>
          ) : (
            <Typography variant="body2" color="text.secondary">
              {model === 'SchoolFixed'
                ? 'Enter a fixed amount to preview the fare.'
                : 'Enter a rate for a 5 km fare preview.'}
            </Typography>
          )}
          {model === 'DistanceBased' && hasPrice && (
            <Typography
              variant="body2"
              color="text.secondary"
            >{`${exampleKm} km one way × ${formatMoney(Number(ratePerKm))}/km`}</Typography>
          )}
        </Stack>
      )}
      <Stack direction="row" spacing={0.75} alignItems="center">
        <Iconify icon="mdi:bus" width={18} aria-hidden />
        <Typography variant="body2">Includes Pickup + Drop</Typography>
      </Stack>
    </Stack>
  );
}

export function SavedModelDetails({ version }: { version: PricingVersion }) {
  return (
    <>
      <DetailField label="Fee period" value={version.feePeriod} labelAppearance="standard" />
      <DetailField
        label="Effective from"
        value={dayjs(version.effectiveFrom).format('DD/MM/YYYY')}
        labelAppearance="standard"
      />
      {version.model === 'SchoolFixed' && version.amount != null && (
        <DetailField
          label="Fixed amount"
          value={formatMoney(version.amount)}
          labelAppearance="standard"
        />
      )}
      {version.model === 'DistanceBased' && version.ratePerKm != null && (
        <DetailField
          label="Rate per km"
          value={`${formatMoney(version.ratePerKm)}/km`}
          labelAppearance="standard"
        />
      )}
      <DetailField label="Service" value="Pickup + Drop" labelAppearance="standard" />
    </>
  );
}

function ScheduledPriceRow({ version }: { version: PricingVersion }) {
  const period = periodLabels[version.feePeriod];
  let price = 'Set in Stops';
  if (version.amount != null) price = `${formatMoney(version.amount)} / ${period}`;
  if (version.ratePerKm != null) price = `${formatMoney(version.ratePerKm)} per km / ${period}`;

  return (
    <Stack
      component="li"
      direction="row"
      spacing={1}
      useFlexGap
      flexWrap="wrap"
      alignItems="center"
      justifyContent="space-between"
      sx={{ py: 1, borderBottom: 1, borderColor: 'divider' }}
    >
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="subtitle2">{price}</Typography>
        <Typography variant="body2" color="text.secondary">
          Effective {dayjs(version.effectiveFrom).format('DD MMM YYYY')}
        </Typography>
      </Box>
      <Label color="info">Scheduled</Label>
    </Stack>
  );
}

export function ScheduledPrices({ versions }: { versions: PricingVersion[] }) {
  return (
    <FormSectionCard
      title="Scheduled Pricing"
      icon={pricingIcons.schedule}
      descriptionTooltip="Additional prices that are saved for a future effective date."
    >
      <Box
        component="ul"
        sx={{ m: 0, p: 0, listStyle: 'none', '& li:last-child': { borderBottom: 0 } }}
      >
        {versions.map((version) => (
          <ScheduledPriceRow key={version.effectiveFrom} version={version} />
        ))}
      </Box>
    </FormSectionCard>
  );
}
