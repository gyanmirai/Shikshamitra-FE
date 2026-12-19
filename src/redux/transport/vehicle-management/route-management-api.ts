import { transportType } from 'src/redux/tagTypes';

import { transportApi } from '../transportApi';

type RouteListQuery = {
  pageNumber?: number;
  pageSize?: number;
  search?: string;
  status?: number | string;
  publicationStatus?: 'Draft' | 'Published' | 'Legacy';
  academicYearId?: string;
};

type RouteStopsQuery = {
  routeId?: string;
  page?: number;
  academicYearId?: string;
};

export const buildRouteListRequest = (params?: RouteListQuery | void) => {
  const {
    pageNumber = 1,
    pageSize = 10,
    search,
    status,
    publicationStatus,
    academicYearId,
  } = params ?? {};

  return {
    url: '/transport/routes',
    method: 'GET',
    params: {
      pageNumber,
      pageSize,
      search,
      status,
      ...(publicationStatus && { publicationStatus }),
      academicYearId,
    },
  };
};

export const buildRouteStopsRequest = (params?: RouteStopsQuery | void) => {
  const { routeId, page = 1, academicYearId } = params ?? {};

  return {
    url: `/transport/routes/${routeId}/stops`,
    method: 'GET',
    params: { page, academicYearId },
  };
};

export const normalizeRouteListResponse = (response: any) => {
  const payload = response?.data ?? response;
  return {
    data: payload?.items ?? payload?.data ?? [],
    totalCount: payload?.totalCount ?? 0,
  };
};

const unwrapResult = (response: any) => response?.data ?? response;

const normalizePagedItems = (response: any) => {
  const payload = unwrapResult(response);
  return {
    data: payload?.items ?? payload?.data ?? [],
    totalCount: payload?.totalCount ?? 0,
  };
};

export const routeManagementApi = transportApi.injectEndpoints({
  endpoints: (builder) => ({
    // Get routes (Paginated)
    getRoutes: builder.query<any, RouteListQuery | void>({
      query: buildRouteListRequest,
      transformResponse: normalizeRouteListResponse,
      providesTags: [transportType.routeManagement],
    }),

    // Create route (Step 1)
    createRoute: builder.mutation({
      query: ({ body, academicYearId }) => ({
        url: '/transport/routes',
        method: 'POST',
        params: { academicYearId },
        body,
      }),
      invalidatesTags: [transportType.routeManagement],
    }),

    // Get route by ID (Full details)
    getRouteById: builder.query({
      query: ({ routeId, academicYearId }) => ({
        url: `/transport/routes/${routeId}`,
        method: 'GET',
        params: { academicYearId },
      }),
      transformResponse: (response: any) => response?.data ?? response,
      providesTags: (result, error, { routeId }) => [
        { type: transportType.routeManagement, id: routeId },
      ],
    }),

    // Update route (Step 1)
    updateRoute: builder.mutation({
      query: ({ routeId, body, academicYearId }) => ({
        url: `/transport/routes/${routeId}`,
        method: 'PUT',
        params: { academicYearId },
        body,
      }),
      invalidatesTags: (result, error, { routeId }) => [
        { type: transportType.routeManagement, id: routeId },
        transportType.routeManagement,
      ],
    }),

    // Get route stops (Step 2)
    getRouteStops: builder.query<any, RouteStopsQuery | void>({
      query: buildRouteStopsRequest,
      transformResponse: (response: any) => response?.data ?? response ?? [],
      providesTags: (result, error, params) => [
        { type: transportType.routeManagement, id: `${params?.routeId}-stops` },
      ],
    }),

    // Assign stops to route
    assignStopsToRoute: builder.mutation({
      query: ({ routeId, stops, academicYearId }) => ({
        url: `/transport/routes/${routeId}/stops`,
        method: 'POST',
        params: { academicYearId },
        body: { stops },
      }),
      transformResponse: (response: any) => response?.data ?? response ?? [],
      invalidatesTags: (result, error, { routeId }) => [
        { type: transportType.routeManagement, id: `${routeId}-stops` },
        transportType.routeManagement,
        { type: transportType.routeManagement, id: routeId },
      ],
    }),

    // Get vehicle assignment (Step 3)
    getVehicleAssignment: builder.query({
      query: ({ routeId, academicYearId }) => ({
        url: `/transport/routes/${routeId}/vehicle-assignment`,
        method: 'GET',
        params: { academicYearId },
      }),
      transformResponse: unwrapResult,
      providesTags: (result, error, { routeId }) => [
        { type: transportType.routeManagement, id: `${routeId}-vehicle` },
      ],
    }),

    // Assign vehicle, driver and conductor
    assignVehicleToRoute: builder.mutation({
      query: ({ routeId, body, academicYearId }) => ({
        url: `/transport/routes/${routeId}/vehicle-assignment`,
        method: 'POST',
        params: { academicYearId },
        body,
      }),
      transformResponse: unwrapResult,
      invalidatesTags: (result, error, { routeId }) => [
        { type: transportType.routeManagement, id: `${routeId}-vehicle` },
        { type: transportType.routeManagement, id: routeId },
        transportType.vehicleManagement,
        transportType.driverConductorData,
      ],
    }),

    deleteVehicleAssignment: builder.mutation({
      query: ({ routeId, academicYearId }) => ({
        url: `/transport/routes/${routeId}/vehicle-assignment`,
        method: 'DELETE',
        params: { academicYearId },
      }),
      invalidatesTags: (result, error, { routeId }) => [
        { type: transportType.routeManagement, id: `${routeId}-vehicle` },
        { type: transportType.routeManagement, id: routeId },
        transportType.vehicleManagement,
        transportType.driverConductorData,
      ],
    }),

    // Get vehicle history for a route
    getRouteVehicleHistory: builder.query({
      query: ({ routeId, academicYearId, ...params }) => ({
        url: `/transport/routes/${routeId}/vehicle-history`,
        method: 'GET',
        params: { ...params, academicYearId },
      }),
      transformResponse: normalizePagedItems,
      providesTags: (result, error, { routeId }) => [
        { type: transportType.routeManagement, id: `${routeId}-vehicle-history` },
      ],
    }),

    // Get driver/conductor history for a route
    getRouteDriverConductorHistory: builder.query({
      query: ({ routeId, academicYearId, ...params }) => ({
        url: `/transport/routes/${routeId}/driver-conductor-history`,
        method: 'GET',
        params: { ...params, academicYearId },
      }),
      transformResponse: normalizePagedItems,
      providesTags: (result, error, { routeId }) => [
        { type: transportType.routeManagement, id: `${routeId}-staff-history` },
      ],
    }),

    changeRouteStatus: builder.mutation({
      query: ({ routeId, body, academicYearId }) => ({
        url: `/transport/routes/${routeId}/status`,
        method: 'PUT',
        params: { academicYearId },
        body,
      }),
      transformResponse: (response: any) => response?.data ?? response,
      invalidatesTags: (result, error, { routeId }) => [
        { type: transportType.routeManagement, id: routeId },
        transportType.routeManagement,
      ],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetRoutesQuery,
  useLazyGetRoutesQuery,
  useCreateRouteMutation,
  useGetRouteByIdQuery,
  useUpdateRouteMutation,
  useGetRouteStopsQuery,
  useAssignStopsToRouteMutation,
  useGetVehicleAssignmentQuery,
  useAssignVehicleToRouteMutation,
  useDeleteVehicleAssignmentMutation,
  useGetRouteVehicleHistoryQuery,
  useGetRouteDriverConductorHistoryQuery,
  useChangeRouteStatusMutation,
} = routeManagementApi;
