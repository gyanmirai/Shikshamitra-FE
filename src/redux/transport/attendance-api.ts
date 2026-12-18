import { transportType } from 'src/redux/tagTypes';

import { transportApi } from './transportApi';

export type AttendanceScope = {
  academicMediumId: string;
  academicYearId: string;
  date?: string;
};

export type AttendanceTrip = {
  scheduledTripId: string;
  routeName: string;
  tripName: string;
  direction: 'Pickup' | 'Drop';
  vehicle: string | null;
  startTime: string | null;
  endTime: string | null;
  status: 'Scheduled' | 'InProgress' | 'Completed';
};

export type AttendanceDay = {
  date: string;
  today: string;
  timeZone: string;
  trips: AttendanceTrip[];
};

export type AttendanceStop = {
  id: string;
  name: string;
  time: string | null;
  isBoarding: boolean;
};

export type AttendanceRider = {
  memberId: string;
  name: string;
  className: string | null;
  divisionName: string | null;
  boardingStopId: string;
  dropStopId: string;
  boardedAt: string | null;
  droppedAt: string | null;
  didNotRideReason: string | null;
  flagReason: string | null;
  lastMarkedAt: string | null;
};

export type AttendanceDetail = {
  trip: AttendanceTrip;
  version: string | null;
  stops: AttendanceStop[];
  riders: AttendanceRider[];
};

export type AttendanceMark =
  | 'Board'
  | 'DropOff'
  | 'UndoBoarding'
  | 'UndoDropOff'
  | 'DidNotRide'
  | 'UndoDidNotRide'
  | 'Flag'
  | 'ClearFlag';
type TripScope = AttendanceScope & { tripId: string };
type Command =
  | { kind: 'start' }
  | { kind: 'close'; body: { version: string; busChecked: boolean } }
  | {
      kind: 'mark';
      body: {
        version: string;
        memberId: string;
        stopId: string;
        action: AttendanceMark;
        reason?: string;
      };
    };

const root = '/transport/attendance';
const tag = (scope: AttendanceScope) => ({
  type: transportType.transportAttendance,
  id: `${scope.academicMediumId}:${scope.academicYearId}:${scope.date ?? 'today'}`,
});

export const attendanceApi = transportApi.injectEndpoints({
  endpoints: (builder) => ({
    getAttendanceDay: builder.query<AttendanceDay, AttendanceScope>({
      query: (params) => ({ url: root, params }),
      transformResponse: (response: { data: AttendanceDay }) => response.data,
      providesTags: (_result, _error, scope) => [tag(scope)],
    }),
    getAttendanceTrip: builder.query<AttendanceDetail, TripScope>({
      query: ({ tripId, ...params }) => ({ url: `${root}/${tripId}`, params }),
      transformResponse: (response: { data: AttendanceDetail }) => response.data,
    }),
    updateAttendanceTrip: builder.mutation<
      AttendanceDetail,
      { target: TripScope; command: Command }
    >({
      query: ({ target: { tripId, ...params }, command }) => ({
        url: `${root}/${tripId}/${command.kind}`,
        method: command.kind === 'mark' ? 'PUT' : 'POST',
        params,
        body: 'body' in command ? command.body : undefined,
      }),
      transformResponse: (response: { data: AttendanceDetail }) => response.data,
      invalidatesTags: (_result, error, { target, command }) =>
        error || command.kind === 'mark' ? [] : [tag(target), tag({ ...target, date: undefined })],
    }),
  }),
});

export const {
  useGetAttendanceDayQuery,
  useGetAttendanceTripQuery,
  useUpdateAttendanceTripMutation,
} = attendanceApi;
