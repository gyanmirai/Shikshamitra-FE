import { communicationType } from 'src/redux/tagTypes';

import { communicationApi } from '../communicationApi';

import type { CommunicationChannelType } from '../communicationTypes';

const url = '/communication/settings/notification-channels';

export const notificationChannelSettingsApi = communicationApi.injectEndpoints({
  endpoints: (builder) => ({
    getNotificationChannelOptions: builder.query<{ id: string; label: string }[], string>({
      query: (academicYearId) => ({ url: `${url}/options`, params: { academicYearId } }),
      providesTags: [communicationType.notificationChannels],
    }),
    getNotificationChannelSettings: builder.query<CommunicationChannelType[], void>({
      query: () => url,
      providesTags: [communicationType.notificationChannels],
    }),
    updateNotificationChannelSettings: builder.mutation<
      CommunicationChannelType[],
      CommunicationChannelType[]
    >({
      query: (body) => ({ url, method: 'PUT', body }),
      invalidatesTags: (result) => (result ? [communicationType.notificationChannels] : []),
    }),
  }),
});

export const {
  useGetNotificationChannelOptionsQuery,
  useGetNotificationChannelSettingsQuery,
  useUpdateNotificationChannelSettingsMutation,
} = notificationChannelSettingsApi;
