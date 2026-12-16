import type { ToastPreferences, NotificationRules, NotificationPreferences } from 'src/components/toast/toast-preferences';

import { api } from 'src/redux/service';
import { normalizeNotificationPreferences } from 'src/components/toast/toast-preferences';

type Patch = { owner: string; toast?: Partial<ToastPreferences>; notifications?: NotificationRules };
const url = '/me/preferences';

const preferencesApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getToastPreferences: builder.query<NotificationPreferences, string>({
      query: (owner) => ({ url, expectedSessionOwner: owner, cache: 'no-store', timeout: 10000 }),
      transformResponse: normalizeNotificationPreferences,
    }),
    updateToastPreferences: builder.mutation<NotificationPreferences, Patch>({
      query: ({ owner, ...body }) => ({
        url,
        method: 'PATCH',
        expectedSessionOwner: owner,
        timeout: 10000,
        body,
      }),
      transformResponse: normalizeNotificationPreferences,
    }),
  }),
});

export const {
  useGetToastPreferencesQuery,
  useLazyGetToastPreferencesQuery,
  useUpdateToastPreferencesMutation,
} = preferencesApi;
