import type { PricingModel, PricingVersion } from 'src/redux/transport/pricing-model-api';

import dayjs from 'dayjs';
import { GlobalIcons } from 'src/utils/icons';
import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { RouterLink } from 'src/routes/components';
import { transportPaths } from 'src/constants/transport-menu';
import { Box, Stack, Button, Typography } from '@mui/material';
import { FormSectionCard, FormSectionHeader } from 'src/components/form-section-card';

import { pricingIcons } from './pricing-model-fields';
import { formatMoney, periodLabels, type PricingFormValues } from './pricing-model-form';

export function OpenRoutesButton() {
  return (
    <Button
      component={RouterLink}
      href={transportPaths.routeManagement}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Open Routes (opens in a new tab)"
      size="small"
      variant="outlined"
      endIcon={<Iconify icon={GlobalIcons.openInNew} />}
      sx={{ flexShrink: 0 }}
    >
      Open Routes
    </Button>
  );
}

export function StopPriceInstructions({ canOpenRoutes = false }: { canOpenRoutes?: boolean }) {
  return (
    <Stack direction="row" spacing={1} useFlexGap alignItems="center">
      <Typography variant="body2" color="text.secondary" sx={{ flex: 1, minWidth: 0 }}>
        Enter the amount for each stop in the route’s Assign Stops step.
      </Typography>
      {canOpenRoutes && <OpenRoutesButton />}
    </Stack>
  );
}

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

function VersionRow({ version, scheduled }: { version: PricingVersion; scheduled: boolean }) {
  const period = periodLabels[version.feePeriod];
  let price = 'Set in Assign Stops';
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
      <Label color={scheduled ? 'info' : 'success'}>{scheduled ? 'Scheduled' : 'In Effect'}</Label>
    </Stack>
  );
}

export function SavedPrices({ config }: { config: PricingModel }) {
  return (
    <FormSectionCard title="Current and Scheduled Pricing" icon={pricingIcons.schedule}>
      {!config.current && (
        <Typography variant="body2" color="text.secondary">
          No price is in effect yet.
        </Typography>
      )}
      <Box
        component="ul"
        sx={{ m: 0, p: 0, listStyle: 'none', '& li:last-child': { borderBottom: 0 } }}
      >
        {config.current && <VersionRow version={config.current} scheduled={false} />}
        {config.scheduled.map((version) => (
          <VersionRow key={version.effectiveFrom} version={version} scheduled />
        ))}
      </Box>
    </FormSectionCard>
  );
}
