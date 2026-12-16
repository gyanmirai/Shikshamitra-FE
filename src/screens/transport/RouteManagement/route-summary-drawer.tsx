import Link from 'next/link';
import { useEffect } from 'react';
import { Label } from 'src/components/label';
import { useSearchParams } from 'next/navigation';
import { Stack, Button, Skeleton } from '@mui/material';
import { shikshaMitraToast } from 'src/components/toast';
import { useGetRoutePlanQuery } from 'src/redux/transport/vehicle-management/route-planning-api';
import { useGetRouteByIdQuery } from 'src/redux/transport/vehicle-management/route-management-api';

import { RouteSummary } from './route-summary';
import { RouteMapPreview } from './route-map-preview';
import { canResumeRouteSetup } from './route-setup-model';
import { getPlanningError } from './route-planning-model';
import { routeWorkspaceHref } from './route-planning-paths';
import { useTripVehicleOptions } from './scheduled-trip-drawer';
import { TransportDrawer } from '../components/transport-form-drawer';

import type { PlanningStop } from './route-planning-model';

export function RouteSummaryDrawer({
  routeId,
  academicMediumId,
  canEdit,
  canEditLegacy,
  canManage,
  onClose,
  onEdit,
  onManage,
}: {
  routeId: string;
  academicMediumId: string;
  canEdit: boolean;
  canEditLegacy: boolean;
  canManage: boolean;
  onClose: () => void;
  onEdit: () => void;
  onManage: () => void;
}) {
  const scope = { routeId, academicMediumId };
  const query = useSearchParams().toString();
  const detail = useGetRouteByIdQuery(scope);
  const plan = useGetRoutePlanQuery(scope);
  const route = detail.currentData;
  const planning = plan.currentData;
  const error = detail.error || plan.error;
  const trips = planning?.scheduledTrips ?? [];
  const vehicles = useTripVehicleOptions(
    academicMediumId,
    trips.some((trip) => Boolean(trip.vehicleId))
  );

  useEffect(() => {
    if (error) {
      shikshaMitraToast.error({
        message: getPlanningError(error, 'Unable to load the route summary. Try again.'),
        dedupeKey: 'transport-route-summary',
      });
    }
  }, [error]);

  function retry() {
    if (detail.isError) detail.refetch();
    if (plan.isError) plan.refetch();
  }

  const publication = planning?.publicationStatus;
  const canResume = canEdit && canResumeRouteSetup(planning);
  const canEditRoute = canEdit || (canEditLegacy && publication === 'Legacy');
  const stops: PlanningStop[] = route?.stopData ?? [];

  return (
    <TransportDrawer
      wide
      title="View Route"
      description="Review the route, its ordered stops and scheduled services."
      onClose={onClose}
    >
      <Stack sx={{ p: { xs: 2, sm: 3 }, flex: 1, minHeight: 0, overflow: 'auto' }} spacing={2}>
        {error ? (
          <Button
            variant="outlined"
            size="small"
            sx={{ alignSelf: 'flex-start' }}
            onClick={() => retry()}
          >
            Retry loading route
          </Button>
        ) : !route || !planning ? (
          <Stack spacing={2} role="status" aria-label="Loading route summary">
            <Skeleton variant="rounded" height={124} />
            <Skeleton variant="rounded" height={96} />
            <Skeleton variant="rounded" height={124} />
          </Stack>
        ) : (
          <>
            <Stack
              direction="row"
              justifyContent="space-between"
              alignItems="center"
              flexWrap="wrap"
              gap={1}
            >
              <Label color={publication === 'Draft' ? 'warning' : 'default'}>
                {publication === 'Legacy' ? 'Existing route' : publication}
              </Label>
              <Stack direction="row" flexWrap="wrap" gap={1}>
                {canManage || planning.canPublish ? (
                  <Button size="small" variant="outlined" onClick={onManage}>
                    Manage route
                  </Button>
                ) : trips.length > 0 ? (
                  <Button
                    component={Link}
                    href={routeWorkspaceHref(routeId, 'trips', query)}
                    scroll={false}
                    size="small"
                  >
                    View schedules
                  </Button>
                ) : null}
                {canEditRoute && (
                  <Button size="small" variant="contained" onClick={onEdit}>
                    {canResume ? 'Resume setup' : 'Edit route'}
                  </Button>
                )}
              </Stack>
            </Stack>
            <RouteSummary
              details={{
                name: route.routeName,
                code: route.routeCode,
                startPoint: route.startPoint,
                endPoint: route.endPoint,
                routeEndpoints: route.routeEndpoints,
                serviceDirection: route.serviceDirection,
                description: route.description,
              }}
              stops={[...stops]
                .sort((first, second) => first.order - second.order)
                .map(({ stopId, stopName }) => ({ id: stopId, name: stopName }))}
              trips={trips.map((trip) => ({
                ...trip,
                vehicleAssigned: Boolean(trip.vehicleId),
                vehicleName: vehicles.options.find(({ value }) => value === trip.vehicleId)?.label,
              }))}
              farePending={planning.farePending}
            />
            <RouteMapPreview
              academicMediumId={academicMediumId}
              stops={stops}
              routeEndpoints={route.routeEndpoints}
              serviceDirection={route.serviceDirection}
              trips={trips}
              startPoint={route.startPoint}
              endPoint={route.endPoint}
            />
          </>
        )}
      </Stack>
    </TransportDrawer>
  );
}
