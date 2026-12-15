import { communicationType } from 'src/redux/tagTypes';

import { communicationApi } from '../communicationApi';

export const importanceLevelOptionsApi = communicationApi.injectEndpoints({
  endpoints: (builder) => ({
    getImportanceLevelOptions: builder.query({
      query: () => ({
        url: '/importanceLevelData',
        method: 'GET',
      }),
      providesTags: [communicationType.importanceLevelOptions],
    }),
    getSentNotificationHistory: builder.query({
      query: (params?: { academicYearId: string }) => ({
        url: '/sentNotificationData',
        params,
        method: 'GET',
      }),
      providesTags: [communicationType.sentNotificationHistory],
    }),
  }),
  overrideExisting: false,
});

export const { useGetImportanceLevelOptionsQuery, useGetSentNotificationHistoryQuery } =
  importanceLevelOptionsApi;
