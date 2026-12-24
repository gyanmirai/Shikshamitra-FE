import { api } from 'src/redux/service';
import { employeeType } from 'src/redux/tagTypes';

import { attendancePayrollInvalidationTags } from './attendanceApi';
import { historyPaging, type HistoryPage, type HistoryRequest } from './history-page';

export type DeviceStatus = 'pending' | 'applied' | 'failed';
export type DeviceEvent = {
  id: string;
  employeeCode?: string | null;
  integrationProvider: string;
  externalEventId: string;
  attendanceDate: string;
  occurredAt: string;
  pairedOccurredAt?: string | null;
  direction: 'in' | 'out';
  status: DeviceStatus;
  errorCode?: string | null;
  canRetry: boolean;
};
const eventsUrl = '/hr/attendance/device-events';

export const deviceEventsApi = api.injectEndpoints({
  endpoints: (builder) => ({
    attendanceDeviceEvents: builder.query<
      HistoryPage<DeviceEvent>,
      HistoryRequest & { status?: DeviceStatus }
    >({
      query: ({ owner, page, status }) => ({
        url: eventsUrl,
        params: { ...historyPaging(page), status },
        cache: 'no-store',
        expectedSessionOwner: owner,
      }),
      keepUnusedDataFor: 0,
      providesTags: [employeeType.attendanceDeviceEvents],
    }),
    retryAttendanceDeviceEvent: builder.mutation<DeviceEvent, { owner: string; id: string }>({
      query: ({ owner, id }) => ({
        url: `${eventsUrl}/${encodeURIComponent(id)}/retry`,
        method: 'POST',
        expectedSessionOwner: owner,
      }),
      invalidatesTags: [
        ...attendancePayrollInvalidationTags,
        employeeType.attendanceImport,
        employeeType.attendanceDeviceEvents,
      ],
    }),
  }),
});
export const { useAttendanceDeviceEventsQuery, useRetryAttendanceDeviceEventMutation } =
  deviceEventsApi;
