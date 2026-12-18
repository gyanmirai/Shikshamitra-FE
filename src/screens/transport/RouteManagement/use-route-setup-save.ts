import { useRef, useState } from 'react';
import {
  useLazyGetRoutesQuery,
  useUpdateRouteMutation,
  useAssignStopsToRouteMutation,
} from 'src/redux/transport/vehicle-management/route-management-api';
import {
  useLazyGetRoutePlanQuery,
  useCreateRouteDraftMutation,
  useUpdateRouteDraftMutation,
  useSaveScheduledTripMutation,
  useRemoveScheduledDraftTripMutation,
} from 'src/redux/transport/vehicle-management/route-planning-api';

import { sameRouteEndpoints, restoreRouteEndpoints } from './route-endpoints-model';
import {
  setupTripKey,
  sameSetupTrip,
  setupDirections,
  routeStopPayload,
  getSetupDirections,
  buildSetupTripPayload,
  isUncertainRouteWrite,
  setupRouteDetailsPayload,
} from './route-setup-model';

import type { RoutePlan } from './route-planning-model';
import type {
  SetupDirection,
  RouteSetupValues,
  StoredSetupRoute,
  ExistingRouteEditMode,
} from './route-setup-model';

type DetailsPayload = ReturnType<typeof setupRouteDetailsPayload>;
type TripPayload = ReturnType<typeof buildSetupTripPayload>;
type DraftMatch = Partial<DetailsPayload> & { id: string; publicationStatus?: string };

export function useRouteSetupSave(
  academicMediumId: string,
  existingId?: string,
  initialPlan?: RoutePlan,
  edit?: {
    mode: ExistingRouteEditMode;
    route: StoredSetupRoute;
    initialDirection?: RouteSetupValues['direction'];
  }
) {
  const [createdId, setCreatedId] = useState(existingId);
  const routeIdRef = useRef(existingId);
  const storedTrips = useRef(
    new Map(
      setupDirections.flatMap((direction) => {
        const matches = initialPlan?.scheduledTrips.filter((trip) => trip.direction === direction);
        return matches?.length === 1 ? [[direction, matches[0]] as const] : [];
      })
    )
  );
  const pendingDetails = useRef<DetailsPayload | undefined>(undefined);
  const pendingTrips = useRef(new Map<SetupDirection, TripPayload>());
  const [getRoutes] = useLazyGetRoutesQuery();
  const [getPlan] = useLazyGetRoutePlanQuery();
  const [createDetails] = useCreateRouteDraftMutation();
  const [updateDetails] = useUpdateRouteDraftMutation();
  const [updateLegacyRoute] = useUpdateRouteMutation();
  const [assignStops] = useAssignStopsToRouteMutation();
  const [saveTrip] = useSaveScheduledTripMutation();
  const [removeTrip] = useRemoveScheduledDraftTripMutation();

  function recordRoute(id: string) {
    routeIdRef.current = id;
    setCreatedId(id);
  }

  async function recoverDraft(body: DetailsPayload) {
    const page = await getRoutes({
      academicMediumId,
      search: body.routeCode,
      publicationStatus: 'Draft',
      pageSize: 50,
    }).unwrap();
    const matches = (page.data as DraftMatch[]).filter(
      (row) =>
        row.publicationStatus === 'Draft' &&
        row.routeCode?.toLowerCase() === body.routeCode.toLowerCase()
    );
    if (matches.length === 1) {
      const [match] = matches;
      if (
        match.routeName === body.routeName &&
        (match.description ?? '') === body.description &&
        match.serviceDirection === body.serviceDirection &&
        sameRouteEndpoints(body.serviceDirection, body.routeEndpoints, match.routeEndpoints)
      ) {
        recordRoute(match.id);
        return;
      }
    }
    if (matches.length || page.totalCount > page.data.length) {
      throw new Error(
        'The earlier save could not be confirmed. Check for the route code in Routes before trying again.'
      );
    }
  }

  async function persistDetails(values: RouteSetupValues) {
    const body = setupRouteDetailsPayload(values);
    if (pendingDetails.current) {
      await recoverDraft(pendingDetails.current);
      pendingDetails.current = undefined;
    }
    if (routeIdRef.current) {
      const scope = { routeId: routeIdRef.current, academicMediumId };
      const { routeName, routeCode, description, serviceDirection, routeEndpoints } = body;
      const identity = { routeName, routeCode, description };
      if (edit?.mode === 'legacy-edit') {
        const { routeType, distance, duration, pickupSchedule, dropoffSchedule } = edit.route;
        await updateLegacyRoute({
          ...scope,
          body: {
            ...identity,
            startPoint: values.startPoint.trim(),
            endPoint: values.endPoint.trim(),
            routeType,
            distance,
            duration,
            ...(pickupSchedule && { pickupSchedule }),
            ...(dropoffSchedule && { dropoffSchedule }),
          },
        }).unwrap();
        return;
      }
      const unchangedEndpoints =
        edit &&
        (edit.initialDirection ?? edit.route.serviceDirection) === serviceDirection &&
        sameRouteEndpoints(serviceDirection, routeEndpoints, restoreRouteEndpoints(edit.route));
      await updateDetails({ ...scope, body: unchangedEndpoints ? identity : body }).unwrap();
      return;
    }
    try {
      const draft = await createDetails({ academicMediumId, body }).unwrap();
      recordRoute(draft.id);
    } catch (error) {
      if (!isUncertainRouteWrite(error)) throw error;
      pendingDetails.current = body;
      await recoverDraft(body);
      if (!routeIdRef.current) throw error;
      pendingDetails.current = undefined;
    }
  }

  async function recoverTrip(
    scope: { routeId: string; academicMediumId: string },
    body: TripPayload
  ) {
    const plan = await getPlan(scope).unwrap();
    if (plan.publicationStatus !== 'Draft') {
      throw new Error('This route is no longer a draft. Open it from Routes to continue.');
    }
    const candidates = plan.scheduledTrips.filter((trip) => trip.direction === body.direction);
    if (
      candidates.length === 1 &&
      !candidates[0].publishedAt &&
      sameSetupTrip(candidates[0], body)
    ) {
      storedTrips.current.set(body.direction, candidates[0]);
    } else if (candidates.length) {
      throw new Error(
        'The schedule changed in another session. Reopen the draft to review its current schedules.'
      );
    }
  }

  async function persistSchedules(
    routeId: string,
    values: RouteSetupValues,
    editedDirections: readonly SetupDirection[]
  ) {
    const scope = { academicMediumId, routeId };
    const selected = edit ? editedDirections : getSetupDirections(values.direction);
    // Keep writes sequential so a retry can resume after the last acknowledged trip.
    // eslint-disable-next-line no-restricted-syntax
    for (const [direction, body] of pendingTrips.current) {
      // eslint-disable-next-line no-await-in-loop
      await recoverTrip(scope, body);
      pendingTrips.current.delete(direction);
    }
    const writes = selected
      .map((direction) => ({
        direction,
        body: buildSetupTripPayload(values[setupTripKey(direction)]),
        existing: storedTrips.current.get(direction),
      }))
      .filter(
        ({ body, existing }) => !existing || existing.needsReview || !sameSetupTrip(existing, body)
      );
    if (edit && writes.some(({ existing }) => !existing)) {
      throw new Error('The saved timings could not be found. Reopen the route and try again.');
    }
    // eslint-disable-next-line no-restricted-syntax
    for (const { direction, body, existing } of writes) {
      try {
        // eslint-disable-next-line no-await-in-loop
        const trip = await saveTrip({
          ...scope,
          tripId: existing?.id,
          body: { ...body, concurrencyStamp: existing?.concurrencyStamp },
        }).unwrap();
        storedTrips.current.set(direction, trip);
      } catch (error) {
        if (existing || !isUncertainRouteWrite(error)) throw error;
        pendingTrips.current.set(direction, body);
        // eslint-disable-next-line no-await-in-loop
        await recoverTrip(scope, body);
        if (!storedTrips.current.has(direction)) throw error;
        pendingTrips.current.delete(direction);
      }
    }
    if (edit) return;
    const removed = Array.from(storedTrips.current).filter(
      ([direction]) => !selected.includes(direction)
    );
    // eslint-disable-next-line no-restricted-syntax
    for (const [direction, trip] of removed) {
      // eslint-disable-next-line no-await-in-loop
      await removeTrip({ ...scope, tripId: trip.id }).unwrap();
      storedTrips.current.delete(direction);
    }
  }

  async function persistStep(
    step: number,
    values: RouteSetupValues,
    editedDirections: readonly SetupDirection[] = []
  ) {
    if (step === 0) {
      await persistDetails(values);
      return routeIdRef.current;
    }
    const routeId = routeIdRef.current;
    if (!routeId) throw new Error('Save Route Details before continuing.');
    if (step === 1) {
      await assignStops({
        routeId,
        academicMediumId,
        stops: routeStopPayload(values.stops),
      }).unwrap();
    } else if (step === 2 && edit?.mode !== 'legacy-edit') {
      await persistSchedules(routeId, values, editedDirections);
    }
    return routeId;
  }

  return { routeId: createdId, persistStep };
}
