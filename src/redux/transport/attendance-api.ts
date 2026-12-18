import type { AcademicYear } from 'src/types/school';

import { yearApi } from 'src/redux/year/yearApi';
import { transportType } from 'src/redux/tagTypes';

import { transportApi } from './transportApi';

export type AttendanceScope = {
  owner: string;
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
  | { kind: 'close'; body: { version: string | null; busChecked: boolean } }
  | {
      kind: 'mark';
      body: {
        version: string | null;
        memberId: string;
        stopId: string;
        action: AttendanceMark;
        reason?: string;
      };
    };

const root = '/transport/attendance';
const tag = (scope: AttendanceScope) => ({
  type: transportType.transportAttendance,
  id: `${scope.owner}:${scope.academicYearId}:${scope.date ?? 'today'}`,
});

export const attendanceApi = transportApi.injectEndpoints({
  endpoints: (builder) => ({
    getAttendanceYears: builder.query<AcademicYear[], string>({
      async queryFn(sessionOwner, { dispatch }, _options, fetch) {
        const request = {
          url: `${root}/years`,
          expectedSessionOwner: sessionOwner,
          cache: 'no-store' as const,
        };
        const result = await fetch(request);
        if (result.error) return { error: result.error };
        const { data: ids } = result.data as { data: string[] };
        if (ids.length === 0) return { data: [] };
        // Reuse the global selector's metadata request, including an in-flight first page.
        const page = await dispatch(
          yearApi.endpoints.getYear.initiate(undefined, { subscribe: false })
        );
        const knownYears: AcademicYear[] = page.data?.items ?? [];
        const years: AcademicYear[] = [];
        for (const id of ids) {
          const known = knownYears.find((year) => year.id === id);
          if (known) years.push(known);
          else {
            // The shared tenant year list is paged. Look up an older assigned year by ID.
            const response = await fetch({ ...request, url: `/app/academic-year/${id}` });
            if (response.error) return { error: response.error };
            years.push(response.data as AcademicYear);
          }
        }
        return { data: years };
      },
      keepUnusedDataFor: 0,
    }),
    getAttendanceDay: builder.query<AttendanceDay, AttendanceScope>({
      query: ({ owner, ...params }) => ({
        url: root,
        params,
        expectedSessionOwner: owner,
        cache: 'no-store',
      }),
      keepUnusedDataFor: 0,
      transformResponse: (response: { data: AttendanceDay }) => response.data,
      providesTags: (_result, _error, scope) => [tag(scope)],
    }),
    getAttendanceTrip: builder.query<AttendanceDetail, TripScope>({
      query: ({ tripId, owner, ...params }) => ({
        url: `${root}/${tripId}`,
        params,
        expectedSessionOwner: owner,
        cache: 'no-store',
      }),
      keepUnusedDataFor: 0,
      transformResponse: (response: { data: AttendanceDetail }) => response.data,
    }),
    updateAttendanceTrip: builder.mutation<
      AttendanceDetail,
      { target: TripScope; command: Command }
    >({
      query: ({ target: { tripId, owner, ...params }, command }) => ({
        expectedSessionOwner: owner,
        url: `${root}/${tripId}/${command.kind}`,
        method: command.kind === 'mark' ? 'PUT' : 'POST',
        params,
        body: 'body' in command ? command.body : undefined,
      }),
      transformResponse: (response: { data: AttendanceDetail }) => response.data,
      invalidatesTags: (_result, error, { target, command }) =>
        error || (command.kind === 'mark' && command.body.version !== null)
          ? []
          : [tag(target), tag({ ...target, date: undefined })],
    }),
  }),
});

export const {
  useGetAttendanceYearsQuery,
  useGetAttendanceDayQuery,
  useGetAttendanceTripQuery,
  useUpdateAttendanceTripMutation,
} = attendanceApi;
