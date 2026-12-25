import { api } from 'src/redux/service';
import { employeeType } from 'src/redux/tagTypes';

export type HrNotificationEvent = {
  eventKey: string;
  category: string;
  supportsEmail: boolean;
  enabled: boolean;
  emailEnabled: boolean;
  concurrencyStamp: string | null;
};
export type HrNotificationSettings = {
  events: HrNotificationEvent[];
  isDeliveryAvailable: boolean;
  isEmailConfigured: boolean;
};
type EventChange = Pick<
  HrNotificationEvent,
  'eventKey' | 'enabled' | 'emailEnabled' | 'concurrencyStamp'
> & { owner: string };

const url = '/hr/notifications/events';

export const hrNotificationEventsApi = api.injectEndpoints({
  endpoints: (builder) => ({
    hrNotificationEvents: builder.query<HrNotificationSettings, string>({
      query: (expectedSessionOwner) => ({ url, expectedSessionOwner, cache: 'no-store' }),
      providesTags: [employeeType.hrNotificationEvents],
      keepUnusedDataFor: 0,
    }),
    saveHrNotificationEvent: builder.mutation<HrNotificationEvent, EventChange>({
      query: ({ owner, eventKey, ...body }) => ({
        url: `${url}/${encodeURIComponent(eventKey)}`,
        method: 'PUT',
        body,
        expectedSessionOwner: owner,
      }),
      // A refused change usually means someone else saved first, so the list is read again either way.
      invalidatesTags: [employeeType.hrNotificationEvents],
    }),
  }),
});

export const { useHrNotificationEventsQuery, useSaveHrNotificationEventMutation } =
  hrNotificationEventsApi;
