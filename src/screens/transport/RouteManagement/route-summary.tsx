import { Fragment } from 'react';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import CustomTooltip from 'src/components/custom-tooltip';
import { parseWallClockTime } from 'src/utils/time-of-day';
import { Box, Stack, IconButton, Typography } from '@mui/material';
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
    <Typography variant="body2" sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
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
      alignItems="baseline"
      useFlexGap
    >
      {direction && (
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ minWidth: '7ch', flexShrink: 0 }}
        >
          {direction}
        </Typography>
      )}
      <Stack
        direction="row"
        spacing={0.75}
        alignItems="center"
        useFlexGap
        flexWrap="wrap"
        sx={{ minWidth: 0 }}
      >
        <EndpointName endpoint={start} fallback="Start point pending" />
        <Iconify
          icon={GlobalIcons.arrowRight}
          role="img"
          aria-label="to"
          width={16}
          sx={{ color: 'text.secondary', flexShrink: 0 }}
        />
        <EndpointName endpoint={end} fallback="End point pending" />
      </Stack>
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
  const showTimings = Boolean(timingRows.length || onEdit);

  function editAction(section: RouteSummarySection, label: string) {
    return (
      onEdit && (
        <CustomTooltip title={label} describeChild>
          <IconButton
            type="button"
            size="small"
            aria-label={label}
            onClick={() => onEdit(section)}
            sx={{ flexShrink: 0 }}
          >
            <Iconify icon={GlobalIcons.edit} />
          </IconButton>
        </CustomTooltip>
      )
    );
  }

  return (
    <Stack spacing={2} sx={{ minWidth: 0 }}>
      <FormSectionCard
        title="Route Summary"
        aria-label="Route Summary"
        icon={GlobalIcons.transportRoute}
        descriptionTooltip="Review the route identity, service endpoints and saved timings."
        contentSpacing={1.5}
        sx={{ minWidth: 0, containerType: 'inline-size' }}
      >
        <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap">
          <Stack
            direction="row"
            spacing={1}
            alignItems="center"
            useFlexGap
            flexWrap="wrap"
            sx={{ flex: '1 1 200px', minWidth: 0 }}
          >
            <Typography component="h3" variant="h6" sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
              {details.name?.trim() || 'Route name pending'}
            </Typography>
            {details.code?.trim() ? (
              <Label>
                <span>{details.code.trim()}</span>
              </Label>
            ) : (
              <Typography variant="body2" color="text.secondary">
                Route code pending
              </Typography>
            )}
            {farePending && <Label color="warning">Fare pending</Label>}
          </Stack>
          {onEdit && <Box sx={{ ml: 'auto' }}>{editAction('details', 'Edit details')}</Box>}
        </Stack>

        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1fr)',
            gap: 2,
            ...(showTimings && {
              '@container (min-width: 560px)': { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' },
            }),
          }}
        >
          <Stack role="group" aria-label="Routes" spacing={1} sx={{ minWidth: 0 }}>
            <Stack direction="row" alignItems="center" sx={{ minHeight: onEdit ? 30 : undefined }}>
              <Typography component="h4" variant="subtitle2">
                Routes
              </Typography>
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
          </Stack>
          {showTimings && (
            <Stack role="group" aria-label="Timings" spacing={1} sx={{ minWidth: 0 }}>
              <Stack
                direction="row"
                alignItems="center"
                flexWrap="wrap"
                justifyContent="space-between"
                gap={1}
              >
                <Typography component="h4" variant="subtitle2">
                  Timings
                </Typography>
                {editAction('timings', 'Edit timings')}
              </Stack>
              {timingRows.length ? (
                <Box
                  component="dl"
                  sx={{
                    m: 0,
                    display: 'grid',
                    gridTemplateColumns: 'max-content minmax(0, 1fr)',
                    gap: 1,
                    alignItems: 'baseline',
                  }}
                >
                  {timingRows.map(({ direction, value }) => (
                    <Fragment key={direction}>
                      <Typography component="dt" variant="caption" color="text.secondary">
                        {direction} timing
                      </Typography>
                      <Typography
                        component="dd"
                        variant="body2"
                        sx={{ m: 0, overflowWrap: 'anywhere' }}
                      >
                        {value}
                      </Typography>
                    </Fragment>
                  ))}
                </Box>
              ) : (
                <Typography variant="body2" color="text.secondary">
                  Times pending
                </Typography>
              )}
            </Stack>
          )}
        </Box>
        {details.description?.trim() && (
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}
          >
            {details.description.trim()}
          </Typography>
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
          <Box
            component="ol"
            sx={{
              m: 0,
              p: 0,
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 160px), 1fr))',
              rowGap: 1,
              columnGap: 2,
              listStyleType: 'decimal',
              listStylePosition: 'inside',
              overflowWrap: 'anywhere',
            }}
          >
            {stops.map((stop) => (
              <Typography
                key={stop.id}
                component="li"
                variant="body2"
                sx={{
                  minWidth: 0,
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
