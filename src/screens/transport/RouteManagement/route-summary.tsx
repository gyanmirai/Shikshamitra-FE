import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { parseWallClockTime } from 'src/utils/time-of-day';
import { Box, Stack, Button, Typography } from '@mui/material';
import { FormSectionCard } from 'src/components/form-section-card';

import { operatingDays } from './route-timing-fields';
import { routeEndpointPairs } from './route-endpoints-model';
import { useRouteEndpointLabel } from './route-endpoint-label';
import { setupDirections, getSetupDirections } from './route-setup-model';

import type { StoredSetupRoute } from './route-setup-model';
import type { RouteEndpoint, RouteEndpoints } from './route-endpoints-model';
import type { ScheduledTrip, RouteServiceDirection } from './route-planning-model';

export type RouteSummarySection = 'details' | 'stops' | 'timings';

type RouteTiming = Pick<ScheduledTrip, 'startTime' | 'endTime'>;

interface RouteSummaryProps {
  details: {
    name?: string | null;
    code?: string | null;
    startPoint?: string | null;
    endPoint?: string | null;
    description?: string | null;
    routeEndpoints?: RouteEndpoints | null;
    serviceDirection?: RouteServiceDirection | null;
  } & Pick<StoredSetupRoute, 'pickupSchedule' | 'dropoffSchedule'>;
  stops: readonly { id: string; name: string }[];
  trips: readonly (RouteTiming & Pick<ScheduledTrip, 'direction'>)[];
  farePending?: boolean;
  onEdit?: (section: RouteSummarySection) => void;
}

export function formatScheduleTimes({ startTime, endTime }: RouteTiming, format = 'HH:mm') {
  const start = parseWallClockTime(startTime)?.format(format);
  const end = parseWallClockTime(endTime)?.format(format);
  if (start && end) return `${start}–${end}`;
  if (start) return `Starts ${start}`;
  if (end) return `Ends ${end}`;
  return 'Times pending';
}

export function formatOperatingDays(days: readonly number[] | null | undefined) {
  const selected = operatingDays.flatMap((_, index) => (days?.includes(index) ? [index] : []));
  if (!selected.length) return 'Days pending';

  const first = selected[0];
  const last = selected[selected.length - 1];
  if (selected.length >= 3 && selected.length === last - first + 1) {
    return `${operatingDays[first]}–${operatingDays[last]}`;
  }

  return selected.map((day) => operatingDays[day]).join(', ');
}

function EndpointName({
  endpoint,
  fallback,
}: {
  endpoint?: RouteEndpoint | null;
  fallback: string;
}) {
  const label = useRouteEndpointLabel(endpoint);
  return (
    <Typography variant="body2">
      {label || fallback}
      {endpoint?.source === 'Map' && label && label !== 'Google Maps location' && (
        <Typography
          component="span"
          variant="caption"
          color="text.secondary"
          sx={{ ml: 0.75 }}
          translate="no"
        >
          Google Maps
        </Typography>
      )}
    </Typography>
  );
}

function EndpointSummary({
  start,
  end,
  direction,
}: {
  start?: RouteEndpoint | null;
  end?: RouteEndpoint | null;
  direction?: string;
}) {
  return (
    <Stack
      role={direction ? 'group' : undefined}
      aria-label={direction ? `${direction} endpoints` : undefined}
      direction="row"
      spacing={0.75}
      alignItems="center"
      useFlexGap
      flexWrap="wrap"
    >
      {direction && <Typography variant="subtitle2">{direction}</Typography>}
      <EndpointName endpoint={start} fallback="Start point pending" />
      <Iconify
        icon={GlobalIcons.arrowRight}
        role="img"
        aria-label="to"
        width={16}
        sx={{ color: 'text.secondary' }}
      />
      <EndpointName endpoint={end} fallback="End point pending" />
    </Stack>
  );
}

export function RouteSummary({ details, stops, trips, farePending, onEdit }: RouteSummaryProps) {
  const timingRows = (
    details.serviceDirection ? getSetupDirections(details.serviceDirection) : setupDirections
  ).flatMap((direction) => {
    const saved = trips.filter((trip) => trip.direction === direction);
    const legacy = direction === 'Pickup' ? details.pickupSchedule : details.dropoffSchedule;
    if (!details.serviceDirection && !saved.length && !legacy) return [];
    return [
      {
        direction,
        value:
          saved.length > 1
            ? 'Multiple timings saved · Review required'
            : formatScheduleTimes(
                saved[0] ?? legacy ?? { startTime: null, endTime: null },
                'h:mm A'
              ),
      },
    ];
  });

  function editAction(section: RouteSummarySection, label: string) {
    return (
      onEdit && (
        <Button
          type="button"
          size="small"
          variant="outlined"
          color="inherit"
          onClick={() => onEdit(section)}
        >
          {label}
        </Button>
      )
    );
  }

  return (
    <Stack spacing={2} sx={{ minWidth: 0 }}>
      <FormSectionCard
        title="Route Summary"
        icon={GlobalIcons.transportRoute}
        descriptionTooltip="Review the route identity and the start and end points for its services."
        action={editAction('details', 'Edit details')}
        contentSpacing={1.5}
      >
        <Stack spacing={0.75} sx={{ overflowWrap: 'anywhere' }}>
          <Typography component="h3" variant="h6">
            {details.name?.trim() || 'Route name pending'}
          </Typography>
          <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
            <Typography variant="body2" color="text.secondary">
              {details.code?.trim() || 'Route code pending'}
            </Typography>
            {farePending && <Label color="warning">Fare pending</Label>}
          </Stack>
          {details.routeEndpoints && details.serviceDirection ? (
            getSetupDirections(details.serviceDirection).map((direction) => {
              const [start, end] = routeEndpointPairs[direction];
              return (
                <EndpointSummary
                  key={direction}
                  direction={direction}
                  start={details.routeEndpoints?.[start]}
                  end={details.routeEndpoints?.[end]}
                />
              );
            })
          ) : (
            <EndpointSummary
              start={{ source: 'Legacy', label: details.startPoint }}
              end={{ source: 'Legacy', label: details.endPoint }}
            />
          )}
          {details.description?.trim() && (
            <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'pre-line' }}>
              {details.description.trim()}
            </Typography>
          )}
        </Stack>
        {(timingRows.length > 0 || onEdit) && (
          <Stack
            direction="row"
            alignItems="baseline"
            justifyContent="space-between"
            flexWrap="wrap"
            gap={1.5}
          >
            <Stack direction="row" flexWrap="wrap" gap={2} component="dl" sx={{ m: 0 }}>
              {timingRows.map(({ direction, value }) => (
                <Box key={direction}>
                  <Typography component="dt" variant="caption" color="text.secondary">
                    {direction} timing
                  </Typography>
                  <Typography component="dd" variant="body2" sx={{ m: 0 }}>
                    {value}
                  </Typography>
                </Box>
              ))}
            </Stack>
            {editAction('timings', 'Edit timings')}
          </Stack>
        )}
      </FormSectionCard>

      <FormSectionCard
        title="Assigned Stops"
        aria-label="Assigned Stops"
        icon={GlobalIcons.transportStops}
        descriptionTooltip="Stops are listed in the order saved for this route."
        action={editAction('stops', 'Edit stops')}
        contentSpacing={1}
      >
        {stops.length ? (
          <Box component="ol" sx={{ my: 0, pl: 3, overflowWrap: 'anywhere' }}>
            {stops.map((stop) => (
              <Typography
                key={stop.id}
                component="li"
                variant="body2"
                sx={{
                  py: 0.75,
                  pl: 1,
                  '&:not(:last-child)': { borderBottom: 1, borderColor: 'divider' },
                  '&::marker': { color: 'text.secondary' },
                }}
              >
                {stop.name}
              </Typography>
            ))}
          </Box>
        ) : (
          <Typography variant="body2" color="text.secondary">
            No stops assigned.
          </Typography>
        )}
      </FormSectionCard>
    </Stack>
  );
}

export default RouteSummary;
