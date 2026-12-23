import type {
  CalendarCommunicationResultDto,
  CalendarCommunicationRequestDto,
} from 'src/redux/communication/communicationTypes';

import { communicationType, calendarModuleType } from 'src/redux/tagTypes';

import { calendarModuleApi } from '../calendarApi';

export const eventApi = calendarModuleApi.injectEndpoints({
  endpoints: (builder) => ({
    uploadEventPoster: builder.mutation<string, File>({
      query: (file) => {
        const body = new FormData();
        body.append('file', file);
        return { url: '/files', method: 'POST', body };
      },
      transformResponse: (response: string | { data?: string }) => {
        const name = typeof response === 'string' ? response : response.data;
        if (!name?.trim() || /[/\\]/.test(name) || name === '.' || name === '..') {
          throw new Error('The poster upload did not return a valid reference.');
        }
        return `/api/files/${encodeURIComponent(name)}`;
      },
    }),
    getEvents: builder.query({
      query: (params) => ({
        url: `/calendar/events`,
        method: 'GET',
        params,
      }),
      providesTags: [calendarModuleType.events],
    }),

    createEvent: builder.mutation({
      query: ({ params, data }) => ({
        url: '/calendar/events',
        method: 'POST',
        data,
        params,
      }),
      invalidatesTags: [calendarModuleType.events],
    }),

    getEventById: builder.query({
      query: ({ id }) => ({
        url: `/calendar/events/${id}`,
        method: 'GET',
      }),
      providesTags: (result, error, arg) => [{ type: calendarModuleType.events, id: arg.id }],
    }),

    updateEvent: builder.mutation({
      query: ({ eventId, id, body, data, ...rest }) => ({
        url: `/calendar/events/${eventId || id}`,
        method: 'PUT',
        body: body || data || rest,
      }),
      invalidatesTags: (result, error, arg) => [
        calendarModuleType.events,
        { type: calendarModuleType.events, id: arg.eventId || arg.id },
      ],
    }),

    deleteEvent: builder.mutation({
      query: (eventId) => ({
        url: `/calendar/events/${eventId}`,
        method: 'DELETE',
      }),
      invalidatesTags: [calendarModuleType.events],
    }),

    announceEvent: builder.mutation<
      CalendarCommunicationResultDto,
      { id: string; body: CalendarCommunicationRequestDto }
    >({
      query: ({ id, body }) => ({
        url: `/calendar/events/${id}/communication/announcement`,
        method: 'POST',
        data: body,
      }),
      invalidatesTags: [
        communicationType.notificationHistory,
        communicationType.communicationDashboard,
        communicationType.communicationDeliveryAttempts,
        communicationType.communicationUsageLedger,
      ],
    }),
  }),
  overrideExisting: false,
});

export const {
  useUploadEventPosterMutation,
  useGetEventsQuery,
  useCreateEventMutation,
  useGetEventByIdQuery,
  useUpdateEventMutation,
  useDeleteEventMutation,
  useAnnounceEventMutation,
} = eventApi;
