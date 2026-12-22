import { transportType } from 'src/redux/tagTypes';

import { transportApi } from './transportApi';

import type { SeatLayoutDefinition } from './seat-layout-api';

export type TransferStop = { stopId: string; stopName: string };

export type TransferRoute = {
  routeId: string;
  routeName: string;
  pickupStops: TransferStop[];
  dropStops: TransferStop[];
};

export type RouteTransferContext = {
  sourceAssignmentId: string;
  service: 'Pickup' | 'Drop' | 'Both';
  schoolDate: string;
  currentRouteName: string;
  currentPickupStopName: string | null;
  currentDropStopName: string | null;
  currentFare: number | null;
  currentFeePeriod: string | null;
  currentSeats: {
    direction: 'Pickup' | 'Drop';
    vehicleName: string | null;
    row: number | null;
    position: number | null;
    definition: SeatLayoutDefinition | null;
  }[];
  routes: TransferRoute[];
  blockReason?: string | null;
};

export const routeTransferApi = transportApi.injectEndpoints({
  endpoints: (builder) => ({
    getRouteTransferContext: builder.query<
      RouteTransferContext,
      { academicYearId: string; memberId: string }
    >({
      query: ({ academicYearId, memberId }) => ({
        url: `/transport/members/${memberId}/transfer-context`,
        params: { academicYearId },
      }),
      transformResponse: (response: { data: RouteTransferContext }) => response.data,
      providesTags: [
        transportType.member,
        transportType.routeManagement,
        transportType.routeStop,
        transportType.stopManagement,
        transportType.seatAllocations,
        transportType.seatLayouts,
        transportType.vehicleManagement,
      ],
    }),
  }),
});

export const { useGetRouteTransferContextQuery } = routeTransferApi;
