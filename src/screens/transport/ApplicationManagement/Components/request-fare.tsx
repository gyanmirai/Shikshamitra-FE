import type { RequestRouteOption } from 'src/redux/transport/vehicle-management/routeStopApi';

import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { formatNumber } from 'src/utils/formate_number';
import { RouteType, routeTypeOptions } from 'src/enums/route-type-options';
import { Box, Stack, Divider, Skeleton, Typography, LinearProgress } from '@mui/material';

export type RequestRoute = RequestRouteOption;

const periodLabels: Record<string, string> = {
  '0': 'month',
  '1': 'quarter',
  '2': 'year',
  monthly: 'month',
  quarterly: 'quarter',
  yearly: 'year',
};

const pricingLabels: Record<string, string> = {
  '0': 'School Fixed',
  '1': 'Stop-Based',
  '2': 'Distance-Based',
  schoolfixed: 'School Fixed',
  stopbased: 'Stop-Based',
  distancebased: 'Distance-Based',
};

export const serviceLabel = (service: RouteType) =>
  service === RouteType.both
    ? 'Pickup and drop'
    : routeTypeOptions.find(({ value }) => service === value)?.label;

export const formatFare = (amount: number) =>
  formatNumber(amount, 'INR', { fractionDigits: Number.isInteger(amount) ? 0 : 2 });

export const getFarePeriod = (period: RequestRoute['feePeriod']) =>
  periodLabels[String(period).toLowerCase()];

export function RequestFare({
  route,
  service,
  loading,
  separateStops,
  failed,
  summary = false,
}: {
  route?: RequestRoute;
  service: RouteType;
  loading?: boolean;
  separateStops?: boolean;
  failed?: boolean;
  summary?: boolean;
}) {
  if (loading)
    return (
      <Stack aria-busy="true" aria-label="Loading estimated fare" spacing={0.75}>
        <Skeleton width="70%" />
        {summary && <Skeleton width="90%" />}
      </Stack>
    );
  if (failed)
    return (
      <Typography variant="body2" color="text.secondary">
        Fare is unavailable until routes load.
      </Typography>
    );
  if (!route) {
    if (summary)
      return (
        <Stack spacing={0.5} role="status">
          <Typography variant="subtitle2">Route needed</Typography>
          <Typography variant="body2" color="text.secondary">
            Choose a route to see the fare and available seats.
          </Typography>
        </Stack>
      );
    return (
      <Typography variant="body2" color="text.secondary">
        Select a route to see the estimated fare.
      </Typography>
    );
  }

  const { estimatedFeeAmount, feePeriod, pricingModel, capacity, remainingSeats } = route;
  const period = getFarePeriod(feePeriod);
  const model = pricingLabels[String(pricingModel).replace(/[\s-]/g, '').toLowerCase()];
  const fare =
    estimatedFeeAmount == null
      ? null
      : [formatFare(estimatedFeeAmount), period].filter(Boolean).join(' / ');
  const averagingHint =
    separateStops && estimatedFeeAmount != null
      ? model === 'Stop-Based'
        ? 'The fare is the average of the two configured stop amounts.'
        : model === 'Distance-Based'
          ? 'The rate is applied to the average of the two one-way distances.'
          : null
      : null;

  if (summary) {
    const pendingHint =
      model === 'Stop-Based'
        ? separateStops
          ? 'Set the fares for the selected stops to see an estimate.'
          : 'Set the fare for this stop to see an estimate.'
        : 'Complete the transport pricing setup to see an estimate.';

    return (
      <Stack spacing={1.5} aria-live="polite">
        {fare == null ? (
          <Stack spacing={0.5}>
            <Typography variant="subtitle2">Fare pending</Typography>
            <Typography variant="body2" color="text.secondary">
              {pendingHint}
            </Typography>
          </Stack>
        ) : (
          <Typography variant="h5">{fare}</Typography>
        )}
        <Box
          component="dl"
          sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1, m: 0 }}
        >
          {model && (
            <Box>
              <Typography component="dt" variant="caption" color="text.secondary">
                Pricing model
              </Typography>
              <Typography component="dd" variant="subtitle2" sx={{ m: 0 }}>
                {model}
              </Typography>
            </Box>
          )}
          <Box>
            <Typography component="dt" variant="caption" color="text.secondary">
              Service
            </Typography>
            <Typography component="dd" variant="subtitle2" sx={{ m: 0 }}>
              {serviceLabel(service)}
            </Typography>
          </Box>
        </Box>
        {averagingHint && (
          <Typography variant="body2" color="text.secondary">
            {averagingHint}
          </Typography>
        )}
        {capacity > 0 && (
          <>
            <Divider />
            <Stack spacing={0.75}>
              <Stack direction="row" alignItems="center" spacing={0.75}>
                <Iconify
                  icon={GlobalIcons.transportVehicle}
                  width={18}
                  sx={{ color: 'text.secondary' }}
                />
                <Typography
                  variant="body2"
                  sx={{ flex: 1 }}
                  color={remainingSeats > 0 ? 'text.secondary' : 'warning.dark'}
                >
                  {remainingSeats > 0 ? 'Seats available' : 'No seats available'}
                </Typography>
                <Typography variant="subtitle2">
                  {remainingSeats} / {capacity}
                </Typography>
              </Stack>
              <LinearProgress
                aria-label="Seat availability"
                color="success"
                variant="determinate"
                value={Math.max(0, Math.min(100, (remainingSeats / capacity) * 100))}
                sx={{ height: 6, borderRadius: 1 }}
              />
            </Stack>
          </>
        )}
      </Stack>
    );
  }

  return (
    <Stack spacing={0.75}>
      <Typography variant="h6">{fare ?? 'Fare pending'}</Typography>
      <Typography variant="body2" color="text.secondary">
        {[model, serviceLabel(service)].filter(Boolean).join(' · ')}
      </Typography>
      {averagingHint && (
        <Typography variant="body2" color="text.secondary">
          {averagingHint}
        </Typography>
      )}
      {estimatedFeeAmount == null && (
        <Typography variant="body2" color="text.secondary">
          The fare can be applied once the school completes the pricing setup.
        </Typography>
      )}
      {capacity > 0 && remainingSeats > 0 && (
        <Typography variant="body2" color="text.secondary">
          {remainingSeats} of {capacity} seats available
        </Typography>
      )}
      {capacity > 0 && remainingSeats <= 0 && (
        <Typography variant="body2" color="text.secondary">
          This route currently has no seats available.
        </Typography>
      )}
    </Stack>
  );
}
