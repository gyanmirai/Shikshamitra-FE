import { communicationType } from 'src/redux/tagTypes';

import { communicationApi } from '../communicationApi';

export const sendNotificationApi = communicationApi.injectEndpoints({
  endpoints: (builder) => ({
    getNotifications: builder.query({
      query: ({ academicYearId, academicMediumId, search, status, page, pageSize }) => ({
        url: '/notifications',
        method: 'GET',
        params: {
          academicYearId,
          academicMediumId,
          search,
          status,
          page,
          pageSize,
        },
      }),
      providesTags: [communicationType.notifications],
    }),
    createNotificationDraft: builder.mutation({
      query: ({ academicYearId, academicMediumId, data }) => ({
        url: '/notifications',
        method: 'POST',
        body: data,
        params: {
          academicYearId,
          academicMediumId,
        },
      }),
      invalidatesTags: [communicationType.notifications],
    }),
    getNotificationById: builder.query({
      query: ({ academicYearId, academicMediumId, id }) => ({
        url: `/notifications/${id}`,
        method: 'GET',
        params: {
          academicYearId,
          academicMediumId,
        },
      }),
      providesTags: [communicationType.notifications],
    }),
    getNotificationStepOne: builder.query({
      query: ({ academicYearId, academicMediumId, id }) => ({
        url: `/notifications/${id}/step-one`,
        method: 'GET',
        params: {
          academicYearId,
          academicMediumId,
        },
      }),
      providesTags: [communicationType.notifications],
    }),
    getNotificationStepTwo: builder.query({
      query: ({ academicYearId, academicMediumId, id }) => ({
        url: `/notifications/${id}/step-two`,
        method: 'GET',
        params: {
          academicYearId,
          academicMediumId,
        },
      }),
      providesTags: [communicationType.notifications],
    }),
    getNotificationStepThree: builder.query({
      query: ({ academicYearId, academicMediumId, id }) => ({
        url: `/notifications/${id}/step-three`,
        method: 'GET',
        params: {
          academicYearId,
          academicMediumId,
        },
      }),
      providesTags: [communicationType.notifications],
    }),
    updateNotificationAudience: builder.mutation({
      query: ({ academicYearId, id, data }) => ({
        url: `/notifications/${id}/audience`,
        method: 'PUT',
        body: data,
        params: { academicYearId },
      }),
      invalidatesTags: [communicationType.notifications],
    }),
    updateNotificationChannels: builder.mutation({
      query: ({ academicYearId, academicMediumId, id, data }) => ({
        url: `/notifications/${id}/channels`,
        method: 'PUT',
        body: data,
        params: {
          academicYearId,
          academicMediumId,
        },
      }),
      invalidatesTags: [communicationType.notifications],
    }),
    composeMessageAndPublish: builder.mutation({
      query: ({ academicYearId, academicMediumId, id, data }) => ({
        url: `/notifications/${id}/message`,
        method: 'PUT',
        body: data,
        params: {
          academicYearId,
          academicMediumId,
        },
      }),
      invalidatesTags: [communicationType.notifications],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetNotificationsQuery,
  useCreateNotificationDraftMutation,
  useGetNotificationByIdQuery,
  useGetNotificationStepOneQuery,
  useGetNotificationStepTwoQuery,
  useGetNotificationStepThreeQuery,
  useUpdateNotificationAudienceMutation,
  useUpdateNotificationChannelsMutation,
  useComposeMessageAndPublishMutation,
} = sendNotificationApi;
