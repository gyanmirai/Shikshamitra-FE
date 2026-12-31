import { api } from 'src/redux/service';
import { employeeType } from 'src/redux/tagTypes';

export type HrNotificationEvent = {
  eventKey: string;
  category: string;
  sampleSubject: string;
  sampleMessage: string;
  isRemoved: boolean;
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
export type EventChange = Pick<
  HrNotificationEvent,
  'eventKey' | 'enabled' | 'emailEnabled' | 'concurrencyStamp'
>;

const url = '/hr/notifications/events';

function validSettings(response: Response, data: HrNotificationSettings | null) {
  return (
    response.ok &&
    Array.isArray(data?.events) &&
    typeof data.isDeliveryAvailable === 'boolean' &&
    typeof data.isEmailConfigured === 'boolean' &&
    data.events.every(
      (event) =>
        typeof event?.eventKey === 'string' &&
        typeof event.category === 'string' &&
        typeof event.enabled === 'boolean' &&
        typeof event.emailEnabled === 'boolean' &&
        typeof event.supportsEmail === 'boolean' &&
        typeof event.isRemoved === 'boolean' &&
        typeof event.sampleSubject === 'string' &&
        typeof event.sampleMessage === 'string' &&
        (event.concurrencyStamp === null || typeof event.concurrencyStamp === 'string')
    )
  );
}

export const hrNotificationEventsApi = api.injectEndpoints({
  endpoints: (builder) => ({
    hrNotificationEvents: builder.query<HrNotificationSettings, string>({
      query: (expectedSessionOwner) => ({
        url,
        expectedSessionOwner,
        cache: 'no-store',
        validateStatus: validSettings,
      }),
      providesTags: [employeeType.hrNotificationEvents],
      keepUnusedDataFor: 0,
    }),
    saveHrNotificationEvents: builder.mutation<
      HrNotificationSettings,
      { owner: string; changes: EventChange[] }
    >({
      query: ({ owner, changes }) => ({
        url,
        method: 'PUT',
        body: { changes },
        expectedSessionOwner: owner,
        validateStatus: validSettings,
      }),
      // A first save can provision every default. Replace all stamps in the active owner's cache.
      async onQueryStarted({ owner }, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(
            hrNotificationEventsApi.util.updateQueryData('hrNotificationEvents', owner, () => data)
          );
        } catch {
          // Failed requests refresh the stored versions before the editor can retry.
        }
      },
      invalidatesTags: (_, error) => (error ? [employeeType.hrNotificationEvents] : []),
    }),
  }),
});

export const { useHrNotificationEventsQuery, useSaveHrNotificationEventsMutation } =
  hrNotificationEventsApi;
