import type { PricingFeePeriod } from 'src/redux/transport/pricing-model-api';
import type { IStopData } from 'src/screens/transport/StopManagement/Components/type';
import type { buildStopSaveBody } from 'src/screens/transport/StopManagement/Components/stop-save-body';

import { transportType } from 'src/redux/tagTypes';

import { transportApi } from '../transportApi';

// ----------------------------------------------------------------------

type StopListQuery = {
  pageNumber?: number;
  pageSize?: number;
  search?: string;
  zoneId?: string;
  status?: number | string;
  academicMediumId?: string;
};

type StopSave = {
  academicMediumId: string;
  body: ReturnType<typeof buildStopSaveBody>;
};

type StopSchoolOrigin = { latitude: number; longitude: number };

export type StopPricingContext = {
  academicYearId: string | null;
  stopBased: boolean;
  feePeriod: PricingFeePeriod | null;
  canEdit: boolean;
  effectiveFrom: string | null;
  stopFare: number | null;
  stopFareEffectiveFrom: string | null;
};

const readSavedStop = (response: IStopData | { data: IStopData }) =>
  'data' in response ? response.data : response;

export const buildStopListRequest = (params?: StopListQuery | void) => {
  const { pageNumber = 1, pageSize = 10, search, zoneId, status, academicMediumId } = params ?? {};

  return {
    url: '/transport/stops',
    method: 'GET',
    params: { pageNumber, pageSize, search, zoneId, status, academicMediumId },
  };
};

export const normalizeStopListResponse = (response: any) => {
  const payload = response?.data ?? response;
  return {
    data: payload?.items ?? payload?.data ?? [],
    totalCount: payload?.totalCount ?? 0,
  };
};

export const stopManagementApi = transportApi.injectEndpoints({
  endpoints: (builder) => ({
    getStopPricingContext: builder.query<
      StopPricingContext,
      { academicMediumId: string; stopId?: string }
    >({
      query: (params) => ({ url: '/transport/stops/pricing-context', params }),
      transformResponse: (response: { data: StopPricingContext }) => response.data,
      providesTags: (result) => [
        transportType.stopManagement,
        ...(result?.academicYearId
          ? [{ type: transportType.feeConfiguration, id: `pricing-model:${result.academicYearId}` }]
          : []),
      ],
    }),
    getStopSchoolOrigin: builder.query<
      StopSchoolOrigin | null,
      { academicMediumId: string; tenantId: string }
    >({
      query: ({ academicMediumId }) => ({
        url: '/transport/stops/school-origin',
        params: { academicMediumId },
      }),
      transformResponse: (response: { data?: StopSchoolOrigin | null }) => response.data ?? null,
      providesTags: (_result, _error, { tenantId }) => [
        { type: transportType.locationOptions, id: tenantId },
      ],
    }),
    getStopZoneOptions: builder.query<string[], { academicMediumId: string }>({
      query: (params) => ({ url: '/transport/stops/zone-options', params }),
      transformResponse: (response: { data: string[] }) => response.data,
      providesTags: [transportType.zoneAreaOptions],
    }),
    // Get stops (Paginated)
    getStops: builder.query<any, StopListQuery | void>({
      query: buildStopListRequest,
      transformResponse: normalizeStopListResponse,
      providesTags: [transportType.stopManagement],
    }),

    // Create stop
    createStop: builder.mutation<IStopData, StopSave>({
      query: ({ body, academicMediumId }) => ({
        url: '/transport/stops',
        method: 'POST',
        params: { academicMediumId },
        body,
      }),
      transformResponse: readSavedStop,
      invalidatesTags: (_, error, { body }) =>
        error
          ? []
          : [
              transportType.stopManagement,
              ...(body.stopFare == null ? [] : [transportType.routeManagement]),
            ],
    }),

    // Update stop
    updateStop: builder.mutation<IStopData, StopSave & { stopId: string }>({
      query: ({ stopId, body, academicMediumId }) => ({
        url: `/transport/stops/${stopId}`,
        method: 'PUT',
        params: { academicMediumId },
        body,
      }),
      transformResponse: readSavedStop,
      invalidatesTags: (_, error, { body }) =>
        error
          ? []
          : [
              transportType.stopManagement,
              ...(body.stopFare == null ? [] : [transportType.routeManagement]),
            ],
    }),

    // Change stop status
    changeStopStatus: builder.mutation({
      query: ({ stopId, body, academicMediumId }) => ({
        url: `/transport/stops/${stopId}/status`,
        method: 'PUT',
        params: { academicMediumId },
        body,
      }),
      invalidatesTags: [transportType.stopManagement],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetStopsQuery,
  useGetStopZoneOptionsQuery,
  useGetStopPricingContextQuery,
  useGetStopSchoolOriginQuery,
  useCreateStopMutation,
  useUpdateStopMutation,
  useChangeStopStatusMutation,
} = stopManagementApi;
