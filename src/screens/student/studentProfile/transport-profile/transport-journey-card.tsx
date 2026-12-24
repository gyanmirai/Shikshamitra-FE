
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Box, Stack, Divider, Typography } from '@mui/material';
import { FormSectionCard } from 'src/components/form-section-card';

import { TransportFields, TransportStatus } from './transport-detail-fields';

import type { StudentTransportJourneyView } from './types';

function JourneyPoint({
  name,
  time,
  end = false,
}: {
  name: string;
  time?: string | null;
  end?: boolean;
}) {
  return (
    <Stack alignItems={end ? 'flex-end' : 'flex-start'} sx={{ minWidth: 0 }} spacing={0.5}>
      <Typography
        variant="body2"
        color="text.primary"
        sx={{ overflowWrap: 'anywhere', textAlign: end ? 'right' : 'left' }}
      >
        {name}
      </Typography>
      <Typography
        variant="caption"
        color="text.secondary"
        sx={{ textAlign: end ? 'right' : 'left' }}
      >
        {time ? `Planned ${time}` : 'Time not configured'}
      </Typography>
    </Stack>
  );
}

/** Directional summary of the configured journey. The connector is not a tracking indicator. */
export function TransportJourneyCard({ journey }: { journey: StudentTransportJourneyView }) {
  const pickup = journey.direction === 'pickup';
  return (
    <FormSectionCard
      title={pickup ? 'Pickup Journey' : 'Drop Journey'}
      icon={pickup ? GlobalIcons.transportPickup : GlobalIcons.transportDrop}
      descriptionTooltip="The configured route direction and planned times. Actual attendance is displayed only when it has been recorded."
      action={journey.status ? <TransportStatus status={journey.status} /> : undefined}
      sx={{ minWidth: 0, containerType: 'inline-size' }}
    >
      <Stack spacing={1}>
        <Stack
          direction="row"
          alignItems="center"
          spacing={0.5}
          aria-hidden="true"
          sx={{ px: 0.5, color: 'text.secondary' }}
        >
          <Box
            sx={{
              width: 12,
              height: 12,
              borderRadius: '50%',
              border: 2,
              borderColor: 'currentColor',
              flexShrink: 0,
            }}
          />
          <Box sx={{ flex: 1, borderTop: 1, borderColor: 'divider' }} />
          <Iconify icon={GlobalIcons.arrowRight} width={16} />
          <Box
            sx={{
              width: 12,
              height: 12,
              borderRadius: '50%',
              border: 2,
              borderColor: 'currentColor',
              flexShrink: 0,
            }}
          />
        </Stack>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1.5 }}>
          <JourneyPoint name={journey.from} time={journey.departureTime} />
          <JourneyPoint name={journey.to} time={journey.arrivalTime} end />
        </Box>
        {journey.actualDetail && (
          <Typography variant="body2" color="text.secondary">
            {journey.actualDetail}
          </Typography>
        )}
      </Stack>
      <Divider />
      <TransportFields
        fields={[
          { label: 'Vehicle', value: journey.vehicle },
          { label: 'Seat', value: journey.seat },
          { label: 'Driver', value: journey.driver },
          { label: 'Conductor', value: journey.conductor },
        ]}
      />
    </FormSectionCard>
  );
}
