import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { FormSectionCard } from 'src/components/form-section-card';
import { Stack, Button, Divider, Skeleton, Typography } from '@mui/material';

import { formatScheduleTimes, formatOperatingDays } from './route-summary';

import type { ScheduledTrip } from './route-planning-model';

export function RouteEditingSchedules({
  trips,
  canEdit,
  canPublish,
  loading,
  onEdit,
}: {
  trips: readonly ScheduledTrip[];
  canEdit: boolean;
  canPublish: boolean;
  loading: boolean;
  onEdit: (trip: ScheduledTrip) => void;
}) {
  return (
    <FormSectionCard
      title="Scheduled Trips"
      icon={GlobalIcons.transportServiceDirection}
      descriptionTooltip="Edit each saved pickup or drop schedule individually."
    >
      {loading ? (
        <Skeleton variant="rounded" height={70} />
      ) : trips.length ? (
        <Stack
          component="ul"
          divider={<Divider />}
          spacing={1.5}
          sx={{ p: 0, m: 0, listStyle: 'none' }}
        >
          {trips.map((trip) => (
            <Stack
              key={trip.id}
              component="li"
              direction="row"
              useFlexGap
              gap={1.5}
              justifyContent="space-between"
              alignItems="center"
              flexWrap="wrap"
            >
              <Stack spacing={0.5} sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap">
                  <Typography variant="subtitle2">{trip.name}</Typography>
                  {trip.needsReview && <Label color="warning">Needs review</Label>}
                </Stack>
                <Typography variant="body2" color="text.secondary">
                  {trip.direction} · {formatScheduleTimes(trip)} ·{' '}
                  {formatOperatingDays(trip.operatingDays)}
                </Typography>
              </Stack>
              {canEdit && (!trip.publishedAt || canPublish) && (
                <Button
                  type="button"
                  variant="outlined"
                  size="small"
                  aria-label={`Edit schedule for ${trip.name}`}
                  startIcon={<Iconify icon={GlobalIcons.edit} />}
                  onClick={() => onEdit(trip)}
                >
                  Edit schedule
                </Button>
              )}
            </Stack>
          ))}
        </Stack>
      ) : (
        <Typography variant="body2" color="text.secondary">
          No scheduled trips for this route.
        </Typography>
      )}
    </FormSectionCard>
  );
}
