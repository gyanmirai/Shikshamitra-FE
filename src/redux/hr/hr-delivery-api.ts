import { api } from 'src/redux/service';

import { historyPaging, type HistoryPage, type HistoryRequest } from './history-page';

export const statuses = [
  'pending',
  'processing',
  'failed',
  'uncertain',
  'accepted',
  'delivered',
  'read',
  'cancelled',
] as const;
export type Status = (typeof statuses)[number];
export type DeliveryFilters = {
  source: 'all' | 'events' | 'attendance';
  channel: 'all' | 'email' | 'inApp';
  status: 'all' | 'attention' | Status;
};
export type HrDelivery = {
  id: string;
  source: 'event' | 'dispatch' | 'attendance';
  eventKey: string;
  channel: 'email' | 'inApp' | null;
  status: Status;
  queuedAt: string;
  attempts: number;
  detail: string;
  recipient: string | null;
  retryToken: string | null;
};
export type DeliveryHealth = {
  pending: number;
  processing: number;
  failed: number;
  uncertain: number;
  oldestPendingAt: string | null;
  eventsEnabled: boolean;
  attendanceEnabled: boolean;
};
type Deliveries = HistoryPage<HrDelivery> & { health: DeliveryHealth };
type RetryRequest = Pick<HrDelivery, 'id' | 'source'> & { owner: string; retryToken: string };
const deliveriesUrl = '/hr/notifications/deliveries';
const tag = 'HrDeliveries';
const ownerTag = (id: string) => ({ type: tag, id }) as const;

function validDeliveries(response: Response, data: Deliveries | null) {
  const health = data?.health;
  return (
    response.ok &&
    !!health &&
    typeof health.eventsEnabled === 'boolean' &&
    typeof health.attendanceEnabled === 'boolean' &&
    (health.oldestPendingAt == null || Number.isFinite(Date.parse(health.oldestPendingAt))) &&
    [health.pending, health.processing, health.failed, health.uncertain, data?.totalCount].every(
      (count) => typeof count === 'number' && Number.isSafeInteger(count) && count >= 0
    ) &&
    Array.isArray(data?.items) &&
    data.items.every(
      (item) =>
        typeof item?.id === 'string' &&
        typeof item.eventKey === 'string' &&
        ['event', 'dispatch', 'attendance'].includes(item.source) &&
        (item.channel == null || item.channel === 'email' || item.channel === 'inApp') &&
        statuses.includes(item.status) &&
        Number.isFinite(Date.parse(item.queuedAt)) &&
        typeof item.detail === 'string' &&
        typeof item.attempts === 'number' &&
        (item.recipient == null || typeof item.recipient === 'string') &&
        (item.retryToken == null || typeof item.retryToken === 'string')
    )
  );
}

export type TestEmailStatus =
  | 'accepted'
  | 'rejected'
  | 'uncertain'
  | 'rateLimited'
  | 'emailUnverified'
  | 'unavailable'
  | 'paused'
  | 'ineligible';

export const hrDeliveryApi = api.enhanceEndpoints({ addTagTypes: [tag] }).injectEndpoints({
  endpoints: (builder) => ({
    hrDeliveries: builder.query<Deliveries, HistoryRequest & DeliveryFilters>({
      query: ({ owner, page, ...filters }) => ({
        url: deliveriesUrl,
        expectedSessionOwner: owner,
        params: { ...historyPaging(page), ...filters },
        cache: 'no-store',
        validateStatus: validDeliveries,
      }),
      keepUnusedDataFor: 0,
      providesTags: (_, __, { owner }) => [ownerTag(owner)],
    }),
    retryHrDelivery: builder.mutation<void, RetryRequest>({
      query: ({ id, owner, source, retryToken }) => ({
        url: `${deliveriesUrl}/${encodeURIComponent(id)}/retry`,
        method: 'POST',
        expectedSessionOwner: owner,
        body: { source, retryToken },
        validateStatus: (response) => response.status === 204,
      }),
      // A stale token or a lost response must refresh the row before another decision.
      invalidatesTags: (_, __, { owner }) => [ownerTag(owner)],
    }),
    sendHrTestEmail: builder.mutation<
      { status: TestEmailStatus },
      { owner: string; requestId: string }
    >({
      query: ({ owner, requestId }) => ({
        url: '/hr/notifications/test-email',
        method: 'POST',
        expectedSessionOwner: owner,
        body: { requestId },
      }),
    }),
  }),
});

export const { useHrDeliveriesQuery, useRetryHrDeliveryMutation, useSendHrTestEmailMutation } =
  hrDeliveryApi;
