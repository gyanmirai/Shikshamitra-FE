import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { fNumber } from 'src/utils/format-number';
import { parseWallClockTime } from 'src/utils/time-of-day';
import { Box, Stack, Button, Typography } from '@mui/material';
import { FormSectionCard } from 'src/components/form-section-card';

import { operatingDays } from './scheduled-trip-drawer';
import { getSetupDirections } from './route-setup-model';
import { routeEndpointPairs } from './route-endpoints-model';
import { useRouteEndpointLabel } from './route-endpoint-label';

import type { RouteServiceDirection } from './route-planning-model';
import type { RouteEndpoint, RouteEndpoints } from './route-endpoints-model';

export type RouteSummarySection = 'details' | 'stops' | 'schedules';

type RouteSummaryTrip = {
  id: string;
  name?: string | null;
  direction?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  operatingDays?: readonly number[] | null;
  seatCapacity?: number | null;
  vehicleName?: string | null;
  vehicleNumber?: string | null;
  vehicleAssigned?: boolean;
  needsReview?: boolean;
};

interface RouteSummaryProps {
  details: {
    name?: string | null;
    code?: string | null;
    startPoint?: string | null;
    endPoint?: string | null;
    description?: string | null;
    routeEndpoints?: RouteEndpoints | null;
    serviceDirection?: RouteServiceDirection | null;
  };
  stops: readonly { id: string; name: string }[];
  trips: readonly RouteSummaryTrip[];
  farePending?: boolean;
  onEdit?: (section: RouteSummarySection) => void;
}

export function formatScheduleTimes(
  { startTime, endTime }: Pick<RouteSummaryTrip, 'startTime' | 'endTime'>,
  format = 'HH:mm'
) {
  const start = parseWallClockTime(startTime)?.format(format);
  const end = parseWallClockTime(endTime)?.format(format);
  if (start && end) return `${start}–${end}`;
  if (start) return `Starts ${start}`;
  if (end) return `Ends ${end}`;
  return 'Times pending';
}

export function formatOperatingDays(days: RouteSummaryTrip['operatingDays']) {
  const selected = operatingDays.flatMap((_, index) => (days?.includes(index) ? [index] : []));
  if (!selected.length) return 'Days pending';

  const first = selected[0];
  const last = selected[selected.length - 1];
  if (selected.length >= 3 && selected.length === last - first + 1) {
    return `${operatingDays[first]}–${operatingDays[last]}`;
  }

  return selected.map((day) => operatingDays[day]).join(', ');
}

function formatVehicle({ vehicleName, vehicleNumber, vehicleAssigned }: RouteSummaryTrip) {
  const name = vehicleName?.trim();
  const number = vehicleNumber?.trim();
  if (name && number && name !== number) return `${name} (${number})`;
  return name || number || (vehicleAssigned ? 'Vehicle assigned' : 'Vehicle unassigned');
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

      <FormSectionCard
        title="Pickup / Drop Schedules"
        icon={GlobalIcons.transportSchedules}
        descriptionTooltip="Review each scheduled trip’s operating days, times, vehicle and capacity."
        action={editAction('schedules', 'Edit schedule')}
        contentSpacing={1.5}
      >
        {trips.length ? (
          <Box
            component="ul"
            role="list"
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
              gap: 2,
              listStyle: 'none',
              m: 0,
              p: 0,
            }}
          >
            {trips.map((trip) => (
              <Stack
                key={trip.id}
                component="li"
                spacing={0.5}
                sx={{
                  minWidth: 0,
                  overflowWrap: 'anywhere',
                  '&:nth-of-type(even)': {
                    borderInlineStart: { sm: '1px solid' },
                    borderColor: 'divider',
                    paddingInlineStart: { sm: 2 },
                  },
                }}
              >
                <Stack
                  direction="row"
                  spacing={0.75}
                  alignItems="baseline"
                  useFlexGap
                  flexWrap="wrap"
                >
                  <Typography component="h3" variant="subtitle2">
                    {trip.name?.trim() || 'Trip name pending'}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {trip.direction?.trim() || 'Direction pending'}
                  </Typography>
                  {trip.needsReview && <Label color="warning">Needs review</Label>}
                </Stack>
                <Typography variant="body2" color="text.secondary">
                  {formatScheduleTimes(trip)} · {formatOperatingDays(trip.operatingDays)}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {formatVehicle(trip)} ·{' '}
                  {trip.seatCapacity == null
                    ? 'Capacity pending'
                    : `${fNumber(trip.seatCapacity)} seats`}
                </Typography>
              </Stack>
            ))}
          </Box>
        ) : (
          <Typography variant="body2" color="text.secondary">
            No schedules added.
          </Typography>
        )}
      </FormSectionCard>
    </Stack>
  );
}

export default RouteSummary;
