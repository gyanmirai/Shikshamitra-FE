import type { Dispatch } from '@reduxjs/toolkit';

import { createApi } from '@reduxjs/toolkit/query/react';

import { baseQueryWithAuth } from '../service';

type Deadline = {
  academicYearId: string;
  year: string;
  overdue: number;
  dueSoon: number;
  nextDate: string;
};

const passiveRead = (url: string, expectedSessionOwner: string) => ({
  url, expectedSessionOwner, cache: 'no-store', priority: 'low', timeout: 2000,
} as const);

// RTK Query waits for all requests in one API before processing invalidations.
// Keep both passive reads outside the workspace's queue and use its auth checks.
export const notificationBadgeApi = createApi({
  reducerPath: 'notificationBadge',
  baseQuery: baseQueryWithAuth,
  tagTypes: ['Unread', 'Deadlines'],
  endpoints: (builder) => ({
    personalNotificationUnreadCount: builder.query<{ unreadCount: number }, string>({
      query: (owner) => passiveRead('/communication/notifications/me/unread-count', owner),
      providesTags: (_, __, owner) => [{ type: 'Unread', id: owner }],
      keepUnusedDataFor: 15,
    }),
    appraisalDeadlines: builder.query<Deadline[], string>({
      query: (owner) => passiveRead('/hr/professional-management/appraisals/deadlines', owner),
      transformResponse: (data: Deadline[]) =>
        Array.isArray(data)
          ? data.filter((item) =>
              typeof item?.academicYearId === 'string' && typeof item.year === 'string' &&
              typeof item.nextDate === 'string' && Number.isSafeInteger(item.overdue) &&
              Number.isSafeInteger(item.dueSoon) && item.overdue >= 0 && item.dueSoon >= 0)
          : [],
      providesTags: (_, __, owner) => [{ type: 'Deadlines', id: owner }],
      keepUnusedDataFor: 30,
    }),
  }),
});

export const { usePersonalNotificationUnreadCountQuery, useAppraisalDeadlinesQuery } = notificationBadgeApi;

type Mutation = { dispatch: Dispatch; queryFulfilled: Promise<unknown> };

// Recheck scoped counts on access loss, missing records and concurrency conflicts
// just like the corresponding workspace queries.
export const refreshBadgeAfter = (type: 'Unread' | 'Deadlines') =>
  async ({ owner }: { owner: string }, { dispatch, queryFulfilled }: Mutation) => {
    try {
      await queryFulfilled;
    } catch (failure) {
      const status = (failure as { error?: { status?: number } }).error?.status;
      if (status !== 403 && status !== 404 && !(type === 'Deadlines' && status === 409)) return;
    }
    dispatch(notificationBadgeApi.util.invalidateTags([{ type, id: owner }]));
  };

export async function refreshScheduleUnread(_: unknown, { dispatch, queryFulfilled }: Mutation) {
  try {
    await queryFulfilled;
  } catch {
    return;
  }
  dispatch(notificationBadgeApi.util.invalidateTags(['Unread']));
}
