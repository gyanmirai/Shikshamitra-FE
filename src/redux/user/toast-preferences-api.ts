import type { ToastPreferences, NotificationRules } from 'src/components/toast/toast-preferences';

import { api } from 'src/redux/service';

type Response = { toast: ToastPreferences; notifications?: NotificationRules };
type Patch = { owner: string; toast?: Partial<ToastPreferences>; notifications?: NotificationRules };
const url = '/me/preferences';

const preferencesApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getToastPreferences: builder.query<Response, string>({
      query: (owner) => ({ url, expectedSessionOwner: owner, cache: 'no-store', timeout: 10000 }),
    }),
    updateToastPreferences: builder.mutation<Response, Patch>({
      query: ({ owner, ...body }) => ({
        url,
        method: 'PATCH',
        expectedSessionOwner: owner,
        timeout: 10000,
        body,
      }),
    }),
  }),
});

export const {
  useGetToastPreferencesQuery,
  useLazyGetToastPreferencesQuery,
  useUpdateToastPreferencesMutation,
} = preferencesApi;
