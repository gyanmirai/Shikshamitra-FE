import { transportType } from 'src/redux/tagTypes';

import { transportApi } from './transportApi';

export type SeatPositionType = 'Passenger' | 'Staff' | 'Unavailable';
export type SeatPosition = {
  row: number;
  position: number;
  type: Exclude<SeatPositionType, 'Passenger'>;
};

export type SeatLayoutDefinition = {
  rows: number;
  leftSeats: number;
  rightSeats: number;
  numbering: 'Numeric' | 'RowLetter';
  driverPosition: 'Left' | 'Right';
  doorPosition: 'Left' | 'Right';
  lastRowSeats: number | null;
  overrides: SeatPosition[];
};

export type SeatLayoutBody = {
  name: string;
  vehicleTypeId: string;
  definition: SeatLayoutDefinition;
  isActive: boolean;
  concurrencyStamp?: string;
};

export type SeatLayout = SeatLayoutBody & {
  id: string;
  vehicleTypeName: string;
  concurrencyStamp: string;
};

export type VehicleSeatLayout = {
  id: string;
  templateId: string;
  templateName: string;
  vehicleTypeId: string;
  version: number;
  definition: SeatLayoutDefinition;
};

export type VehicleSeatLayoutSelection = {
  templateId: string;
  templateConcurrencyStamp?: string;
  expectedVersion?: number;
  definition: SeatLayoutDefinition;
};

type Scope = { academicYearId: string };
type OptionsScope = Scope & { vehicleTypeId: string };
type Save = Scope & { body: SeatLayoutBody; id?: string };

const unwrap = <T>(response: { data: T } | T): T =>
  typeof response === 'object' && response !== null && 'data' in response
    ? (response as { data: T }).data
    : (response as T);

const seatLayoutApi = transportApi.injectEndpoints({
  endpoints: (builder) => ({
    getSeatLayouts: builder.query<SeatLayout[], Scope>({
      query: (params) => ({ url: '/transport/seat-layouts', params }),
      transformResponse: unwrap<SeatLayout[]>,
      providesTags: [transportType.seatLayouts, transportType.vehicleTypes],
    }),
    getSeatLayoutOptions: builder.query<SeatLayout[], OptionsScope>({
      query: (params) => ({ url: '/transport/seat-layouts/options', params }),
      transformResponse: unwrap<SeatLayout[]>,
      providesTags: [transportType.seatLayouts, transportType.vehicleTypes],
    }),
    saveSeatLayout: builder.mutation<SeatLayout, Save>({
      query: ({ academicYearId, id, body }) => ({
        url: id ? `/transport/seat-layouts/${id}` : '/transport/seat-layouts',
        method: id ? 'PUT' : 'POST',
        params: { academicYearId },
        body,
      }),
      transformResponse: unwrap<SeatLayout>,
      invalidatesTags: (_result, error) => (error ? [] : [transportType.seatLayouts]),
    }),
  }),
});

export const { useGetSeatLayoutsQuery, useGetSeatLayoutOptionsQuery, useSaveSeatLayoutMutation } =
  seatLayoutApi;
