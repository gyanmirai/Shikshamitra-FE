import type { RouteEndpoints } from 'src/screens/transport/RouteManagement/route-endpoints-model';
import type {
  RoutePlan,
  ScheduledTrip,
  StopFareSnapshot,
  buildTripPayload,
  RouteDetailsValues,
  RouteServiceDirection,
} from 'src/screens/transport/RouteManagement/route-planning-model';

import { transportType } from 'src/redux/tagTypes';

import { transportApi } from '../transportApi';

type MediumScope = { academicMediumId: string };
type RouteScope = MediumScope & { routeId: string };
type PricingDistanceTarget = RouteScope & { academicYearId: string; stopId: string };
type PricingDistance = { distanceKm: number; source: 'Manual' | 'Map' };
type TripWrite = RouteScope & {
  tripId?: string;
  body: ReturnType<typeof buildTripPayload> & { concurrencyStamp?: string };
};
type DraftResult = { id: string };
type DraftRouteDetails = RouteDetailsValues & {
  startPoint?: string;
  endPoint?: string;
  serviceDirection?: RouteServiceDirection;
  routeEndpoints?: RouteEndpoints;
};
type RouteSchoolGate = { latitude: number; longitude: number };
type StopOption = StopFareSnapshot & {
  id: string;
  stopName: string;
  latitude?: number | null;
  longitude?: number | null;
  googlePlaceId?: string | null;
};

const root = '/transport/routes';

function unwrapResult<T>(response: T | { data: T }): T {
  if (response && typeof response === 'object' && 'data' in response) return response.data;
  return response;
}

const pricingDistanceTag = ({ routeId, academicYearId, stopId }: PricingDistanceTarget) => ({
  type: transportType.fareDistance,
  id: `${academicYearId}:${routeId}:${stopId}`,
});

const routePlanningApi = transportApi.injectEndpoints({
  endpoints: (builder) => ({
    getRoutePricingDistance: builder.query<PricingDistance | null, PricingDistanceTarget>({
      query: ({ routeId, ...params }) => ({ url: `${root}/${routeId}/pricing-distance`, params }),
      transformResponse: unwrapResult<PricingDistance | null>,
      providesTags: (_result, _error, target) => [pricingDistanceTag(target)],
    }),
    saveRoutePricingDistance: builder.mutation<
      PricingDistance,
      { target: PricingDistanceTarget; body: PricingDistance }
    >({
      query: ({ target: { routeId, ...params }, body }) => ({
        url: `${root}/${routeId}/pricing-distance`,
        method: 'PUT',
        params,
        body,
      }),
      transformResponse: unwrapResult<PricingDistance>,
      invalidatesTags: (_result, error, { target }) =>
        error
          ? []
          : [
              pricingDistanceTag(target),
              { type: transportType.routeManagement, id: target.routeId },
            ],
    }),
    getRoutePlan: builder.query<RoutePlan, RouteScope>({
      query: ({ routeId, academicMediumId }) => ({
        url: `${root}/${routeId}/planning`,
        params: { academicMediumId },
      }),
      transformResponse: unwrapResult<RoutePlan>,
      providesTags: (_, __, { routeId }) => [{ type: transportType.routeManagement, id: routeId }],
    }),
    createRouteDraft: builder.mutation<DraftResult, MediumScope & { body: DraftRouteDetails }>({
      query: ({ academicMediumId, body }) => ({
        url: `${root}/drafts`,
        method: 'POST',
        params: { academicMediumId },
        body,
      }),
      transformResponse: unwrapResult<DraftResult>,
      invalidatesTags: [transportType.routeManagement],
    }),
    updateRouteDraft: builder.mutation<
      DraftResult,
      RouteScope & { body: RouteDetailsValues & Partial<DraftRouteDetails> }
    >({
      query: ({ routeId, academicMediumId, body }) => ({
        url: `${root}/${routeId}/draft-details`,
        method: 'PUT',
        params: { academicMediumId },
        body,
      }),
      transformResponse: unwrapResult<DraftResult>,
      invalidatesTags: [transportType.routeManagement],
    }),
    getRouteStopOptions: builder.query<StopOption[], MediumScope & { search?: string }>({
      query: ({ academicMediumId, search }) => ({
        url: `${root}/stop-options`,
        params: { academicMediumId, search },
      }),
      transformResponse: unwrapResult<StopOption[]>,
      providesTags: [transportType.stopManagement],
    }),
    getRouteSchoolGate: builder.query<RouteSchoolGate | null, MediumScope & { tenantId: string }>({
      query: ({ academicMediumId }) => ({
        url: `${root}/school-location`,
        params: { academicMediumId },
      }),
      transformResponse: (response: { data?: RouteSchoolGate | null }) => response.data ?? null,
      providesTags: (_result, _error, { tenantId }) => [
        { type: transportType.locationOptions, id: tenantId },
      ],
    }),
    publishRoute: builder.mutation<RoutePlan, RouteScope>({
      query: ({ routeId, academicMediumId }) => ({
        url: `${root}/${routeId}/publish`,
        method: 'POST',
        params: { academicMediumId },
      }),
      transformResponse: unwrapResult<RoutePlan>,
      invalidatesTags: [transportType.routeManagement],
    }),
    removeScheduledDraftTrip: builder.mutation<void, RouteScope & { tripId: string }>({
      query: ({ routeId, tripId, academicMediumId }) => ({
        url: `${root}/${routeId}/scheduled-trips/${tripId}`,
        method: 'DELETE',
        params: { academicMediumId },
      }),
      invalidatesTags: [transportType.routeManagement],
    }),
    saveScheduledTrip: builder.mutation<ScheduledTrip, TripWrite>({
      query: ({ routeId, academicMediumId, tripId, body }) => ({
        url: `${root}/${routeId}/scheduled-trips${tripId ? `/${tripId}` : ''}`,
        method: tripId ? 'PUT' : 'POST',
        params: { academicMediumId },
        body,
      }),
      transformResponse: unwrapResult<ScheduledTrip>,
      invalidatesTags: [transportType.routeManagement],
    }),
  }),
});

export const {
  useGetRoutePricingDistanceQuery,
  useSaveRoutePricingDistanceMutation,
  useGetRoutePlanQuery,
  useLazyGetRoutePlanQuery,
  useCreateRouteDraftMutation,
  useUpdateRouteDraftMutation,
  useGetRouteStopOptionsQuery,
  useGetRouteSchoolGateQuery,
  usePublishRouteMutation,
  useSaveScheduledTripMutation,
  useRemoveScheduledDraftTripMutation,
} = routePlanningApi;
