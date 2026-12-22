import type { RouteType } from 'src/enums/route-type-options';

import { transportType } from 'src/redux/tagTypes';

import { transportApi } from '../transportApi';

type RequestScope = { academicYearId: string };
type RequestStopFilter = RequestScope & { search?: string; pageNumber?: number; pageSize?: number };
type NearbyStopFilter = RequestScope & {
  latitude?: number;
  longitude?: number;
  googlePlaceId?: string;
};
type RequestRouteFilter = RequestScope & {
  pickupType: RouteType;
  pickupStopId?: string;
  dropStopId?: string;
  effectiveDate?: string;
  includeLinkedRoutes?: boolean;
};

export type RequestStopOption = {
  id: string;
  stopId: string;
  stopName: string;
  landmark: string;
  latitude?: number | null;
  longitude?: number | null;
  googlePlaceId?: string | null;
  approxKmFromSchool?: number | null;
};

type NearbyStop = Pick<
  RequestStopOption,
  'stopId' | 'stopName' | 'landmark' | 'approxKmFromSchool'
> & {
  distanceKm: number;
};

export type RequestRouteOption = {
  routeId: string;
  routeName: string;
  routeCode: string;
  canAssign?: boolean | null;
  serviceCoverage?: 'Both' | 'Pickup' | 'Drop' | null;
  capacity: number;
  occupiedSeats: number;
  remainingSeats: number;
  pickupRemainingSeats?: number | null;
  dropRemainingSeats?: number | null;
  estimatedFeeAmount?: number | null;
  feePeriod?: string | null;
  pricingModel?: string | null;
};

type Envelope<T> = { data: T };

const unwrapResult = (response: any) => response?.data ?? response;

const normalizeSuggestedRoutes = (response: any) => {
  const payload = unwrapResult(response) ?? [];
  return payload.map((route: any) => ({
    ...route,
    routeId: route.routeId ?? route.id,
    routeName: route.routeName ?? route.name,
    students: route.occupiedSeats ?? route.students ?? 0,
    capacity: route.capacity ?? 0,
    status: route.status ?? 'Active',
    stops: (route.stops ?? []).map((stop: any) => ({
      ...stop,
      routeStopId: stop.id,
      id: stop.stopId ?? stop.id,
      stopId: stop.stopId ?? stop.id,
      stopName: stop.stopName ?? stop.name,
      arrivalTime: stop.expectedArrivalTime ?? stop.arrivalTime,
      departureTime: stop.expectedDepartureTime ?? stop.departureTime,
    })),
  }));
};

export const buildRouteStopDetailRequest = ({
  applicationId,
  academicYearId,
}: {
  applicationId?: string;
  academicYearId?: string;
}) => ({
  url: `/transport/applications/${applicationId}`,
  method: 'GET',
  params: { academicYearId },
});

export const buildRouteStopAssignRequest = ({
  applicationId,
  body,
  academicYearId,
}: {
  applicationId: string;
  body: any;
  academicYearId?: string;
}) => ({
  url: `/transport/applications/${applicationId}/route-stop`,
  method: 'PUT',
  params: { academicYearId },
  body,
});

export const buildApplicationStatusRequest = ({
  applicationId,
  body,
  academicYearId,
}: {
  applicationId: string;
  body: any;
  academicYearId?: string;
}) => ({
  url: `/transport/applications/${applicationId}/status`,
  method: 'PUT',
  params: { academicYearId },
  body,
});

export const buildSuggestedRoutesRequest = ({
  applicationId,
  academicYearId,
}: {
  applicationId?: string;
  academicYearId?: string;
}) => ({
  url: `/transport/applications/${applicationId}/suggested-routes`,
  method: 'GET',
  params: { academicYearId },
});

export const routeStopApi = transportApi.injectEndpoints({
  endpoints: (builder) => ({
    getTransportRequestStopOptions: builder.query<
      { data: RequestStopOption[]; totalCount: number },
      RequestStopFilter
    >({
      query: (params) => ({ url: '/transport/applications/stop-options', params }),
      transformResponse: ({
        data,
      }: Envelope<{ items: Omit<RequestStopOption, 'stopId'>[]; totalCount: number }>) => ({
        data: data.items.map((stop) => ({ ...stop, stopId: stop.id })),
        totalCount: data.totalCount,
      }),
      providesTags: [transportType.stopManagement],
    }),
    getTransportRequestNearbyStops: builder.query<NearbyStop[], NearbyStopFilter>({
      query: (params) => ({ url: '/transport/applications/nearby-stops', params }),
      transformResponse: (response: Envelope<NearbyStop[]>) => response.data,
      providesTags: [transportType.stopManagement],
    }),
    getTransportRequestRouteOptions: builder.query<RequestRouteOption[], RequestRouteFilter>({
      query: (params) => ({ url: '/transport/applications/route-options', params }),
      transformResponse: (response: Envelope<RequestRouteOption[]>) => response.data,
      providesTags: [transportType.routeStop, transportType.routeManagement],
    }),
    getRouteStopData: builder.query({
      query: buildRouteStopDetailRequest,
      transformResponse: unwrapResult,
      providesTags: [transportType.routeStop],
    }),
    postRouteStopData: builder.mutation({
      query: buildRouteStopAssignRequest,
      transformResponse: unwrapResult,
      invalidatesTags: [transportType.routeStop, transportType.member],
    }),
    statusRouteStopData: builder.mutation({
      query: buildApplicationStatusRequest,
      transformResponse: unwrapResult,
      invalidatesTags: [
        transportType.routeStop,
        transportType.member,
        transportType.seatAllocations,
        transportType.transportAttendance,
        transportType.transportDashboard,
        transportType.transportReports,
      ],
    }),
    retryTransportRequestFinance: builder.mutation({
      query: ({ applicationId, academicYearId }: RequestScope & { applicationId: string }) => ({
        url: `/transport/applications/${applicationId}/retry-finance`,
        method: 'POST',
        params: { academicYearId },
      }),
      transformResponse: unwrapResult,
      invalidatesTags: [transportType.routeStop, transportType.member],
    }),
    getSuggestedRouteData: builder.query({
      query: buildSuggestedRoutesRequest,
      transformResponse: normalizeSuggestedRoutes,
      providesTags: [transportType.routeStop],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetTransportRequestStopOptionsQuery,
  useLazyGetTransportRequestStopOptionsQuery,
  useGetTransportRequestNearbyStopsQuery,
  useGetTransportRequestRouteOptionsQuery,
  useRetryTransportRequestFinanceMutation,
  useGetRouteStopDataQuery,
  usePostRouteStopDataMutation,
  useStatusRouteStopDataMutation,
  useGetSuggestedRouteDataQuery,
} = routeStopApi;
