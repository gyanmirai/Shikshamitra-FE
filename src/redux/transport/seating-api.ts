import { transportType } from 'src/redux/tagTypes';

import { transportApi } from './transportApi';

import type { VehicleSeatLayout, SeatLayoutDefinition } from './seat-layout-api';

export type SeatCoordinate = { row: number; position: number };
export type SeatOccupancy = SeatCoordinate & {
  allocationId: string | null;
  assignmentId: string | null;
};
export type SeatingTiming = {
  tripId: string;
  direction: 'Pickup' | 'Drop';
  name: string;
  startTime: string | null;
  vehicleId: string | null;
  vehicleName: string | null;
  studentCapacity: number;
  layout: VehicleSeatLayout | null;
  setupIssue: string | null;
  occupied: SeatOccupancy[];
  approvedStudentCount: number;
  stopIds: string[];
};
export type SeatingStudent = {
  assignmentId: string;
  studentId: string;
  name: string;
  memberCode?: string | null;
  className: string | null;
  divisionName: string | null;
  pickupStop: string | null;
  dropStop: string | null;
  eligibleTripIds: string[];
};
export type SeatingWorkspace = {
  timings: SeatingTiming[];
  students: SeatingStudent[];
  canEdit: boolean;
};
export type SeatSelection = SeatCoordinate & {
  tripId: string;
  layoutId: string;
  expectedAllocationId?: string | null;
  swapWithAllocationId?: string | null;
};
export type SeatChange = {
  assignmentId: string;
  effectiveDate: string;
  operation: 'Assign' | 'Swap' | 'Release';
  selections: SeatSelection[];
};
export type SeatingHistory = SeatCoordinate & {
  id: string;
  tripId: string;
  direction: string;
  routeName?: string | null;
  vehicleName: string | null;
  effectiveFrom: string;
  effectiveTo: string | null;
  definition: SeatLayoutDefinition;
};

type Year = { academicYearId: string };
type WorkspaceArgs = Year & { routeId: string; effectiveDate: string };
const unwrap = <T>(response: { data: T }): T => response.data;

export const seatingApi = transportApi.injectEndpoints({
  endpoints: (builder) => ({
    getSeatingRoutes: builder.query<{ routeId: string; routeName: string }[], Year>({
      query: (params) => ({ url: '/transport/seating/routes', params }),
      transformResponse: unwrap<{ routeId: string; routeName: string }[]>,
      providesTags: [transportType.routeStop, transportType.routeManagement],
    }),
    getSeatingWorkspace: builder.query<SeatingWorkspace, WorkspaceArgs>({
      query: (params) => ({ url: '/transport/seating/workspace', params }),
      transformResponse: unwrap<SeatingWorkspace>,
      providesTags: [
        transportType.seatAllocations,
        transportType.seatLayouts,
        transportType.member,
        transportType.routeStop,
        transportType.routeManagement,
        transportType.vehicleTypes,
        transportType.vehicleManagement,
      ],
    }),
    changeSeat: builder.mutation<void, Year & { body: SeatChange }>({
      query: ({ academicYearId, body }) => ({
        url: '/transport/seating/assignment',
        method: 'PUT',
        params: { academicYearId },
        body,
      }),
      invalidatesTags: (_result, error) => (error ? [] : [transportType.seatAllocations]),
    }),
    getSeatingHistory: builder.query<SeatingHistory[], Year & { assignmentId: string }>({
      query: ({ academicYearId, assignmentId }) => ({
        url: `/transport/seating/history/${assignmentId}`,
        params: { academicYearId },
      }),
      transformResponse: unwrap<SeatingHistory[]>,
      providesTags: [transportType.seatAllocations],
    }),
  }),
});

export const {
  useGetSeatingRoutesQuery,
  useGetSeatingWorkspaceQuery,
  useChangeSeatMutation,
  useGetSeatingHistoryQuery,
} = seatingApi;
