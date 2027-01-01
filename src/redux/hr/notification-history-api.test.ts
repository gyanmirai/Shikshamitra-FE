import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { configureStore } from '@reduxjs/toolkit';
import { it, vi, expect, afterEach } from 'vitest';
import { clearUser } from 'src/redux/auth/authSlice';
import { clearCachedAuthSession } from 'src/redux/session-cache';
import { notificationSelfApi } from 'src/redux/communication/notification-self-api';
import { notificationBadgeApi } from 'src/redux/communication/notification-badge-api';
import { notificationBadgeMiddleware } from 'src/redux/communication/notification-badge-middleware';

import { appraisalsApi } from './appraisals-api';
import { employeeOnboardingApi } from './employeeOnboardingApi';
import { deviceEventsApi } from './attendance-device-events-api';
import { notificationHistoryApi as api } from './notification-history-api';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});

vi.mock('next-auth/react', () => ({
  getSession: async () => ({
    profile: { tenantid: 'school', sub: 'member' },
    accessToken: 'synthetic-session',
  }),
}));

const owner = 'school:member';
const store = configureStore({
  reducer: { [api.reducerPath]: api.reducer, [notificationBadgeApi.reducerPath]: notificationBadgeApi.reducer },
  middleware: (defaults) => defaults().concat(notificationBadgeMiddleware, api.middleware, notificationBadgeApi.middleware),
});

afterEach(() => {
  store.dispatch(api.util.resetApiState());
  clearCachedAuthSession();
});

it('requests stable bounded attendance pages and never sends an owner in the URL', async () => {
  const requests: Record<string, string>[] = [];
  mswServer.use(
    http.get('*/api/attendance/notifications', ({ request }) => {
      requests.push(Object.fromEntries(new URL(request.url).searchParams));
      return HttpResponse.json({ items: [], totalCount: 0 });
    })
  );
  await store.dispatch(api.endpoints.attendanceDeliveries.initiate({ owner, page: 2 })).unwrap();
  await store
    .dispatch(
      api.endpoints.attendanceDeliveries.initiate({
        owner,
        page: 2,
        deliveryStatus: 'PENDING',
      })
    )
    .unwrap();
  await store
    .dispatch(
      api.endpoints.attendanceDeliveries.initiate({
        owner,
        page: 2,
        deliveryStatus: 'UNCERTAIN',
      })
    )
    .unwrap();
  expect(requests).toEqual([
    { skipCount: '10', maxResultCount: '10', sorting: 'NotificationTime desc, Id desc' },
    {
      skipCount: '10',
      maxResultCount: '10',
      deliveryStatus: 'PENDING',
      sorting: 'NotificationTime asc',
    },
    {
      skipCount: '10',
      maxResultCount: '10',
      deliveryStatus: 'UNCERTAIN',
      sorting: 'NotificationTime desc, Id desc',
    },
  ]);
});

it('requests only the selected device event page and excludes owner and all-status placeholders', async () => {
  const requests: Record<string, string>[] = [];
  mswServer.use(
    http.get('*/api/hr/attendance/device-events', ({ request }) => {
      requests.push(Object.fromEntries(new URL(request.url).searchParams));
      return HttpResponse.json({ items: [], totalCount: 0 });
    })
  );
  const { attendanceDeviceEvents } = deviceEventsApi.endpoints;
  await store.dispatch(attendanceDeviceEvents.initiate({ owner, page: 1 })).unwrap();
  await store
    .dispatch(attendanceDeviceEvents.initiate({ owner, page: 2, status: 'failed' }))
    .unwrap();
  expect(requests).toEqual([
    { skipCount: '0', maxResultCount: '10' },
    { skipCount: '10', maxResultCount: '10', status: 'failed' },
  ]);
});

it('only reads pending invitations and omits contact details from the result', async () => {
  let params: Record<string, string> = {};
  mswServer.use(
    http.get('*/api/employee-applications', ({ request }) => {
      params = Object.fromEntries(new URL(request.url).searchParams);
      return HttpResponse.json({
        items: [
          {
            id: 'id-1',
            fullName: 'Morgan',
            email: 'private@example.test',
            mobileNo: '100',
            publicPath: '/private',
          },
        ],
        totalCount: 1,
      });
    })
  );
  const page = await store
    .dispatch(api.endpoints.pendingStaffInvitations.initiate({ owner, page: 1 }))
    .unwrap();
  expect(params).toEqual({ skipCount: '0', maxResultCount: '10', status: '0' });
  expect(page.items[0]).toEqual({ id: 'id-1', fullName: 'Morgan' });
});

it.each(['different:member', 'school:different'])(
  'blocks stale read and write requests for %s',
  async (other) => {
    const handler = vi.fn(() => HttpResponse.json({}));
    mswServer.use(http.all('*/api/*', handler));
    const {
      attendanceDeliveries,
      pendingStaffInvitations,
      invitationIntroduction,
      saveInvitationIntroduction,
    } = api.endpoints;
    const args = { owner: other, page: 1 };
    const results = await Promise.all([
      store.dispatch(attendanceDeliveries.initiate(args)),
      store.dispatch(api.endpoints.attendanceEmailRules.initiate(other)),
      store.dispatch(api.endpoints.changeAttendanceEmail.initiate({ owner: other, enable: 0 })),
      store.dispatch(api.endpoints.changeAttendanceEmail.initiate({ owner: other, remove: 'id' })),
      store.dispatch(deviceEventsApi.endpoints.attendanceDeviceEvents.initiate(args)),
      store.dispatch(
        deviceEventsApi.endpoints.retryAttendanceDeviceEvent.initiate({ owner: other, id: 'event' })
      ),
      store.dispatch(pendingStaffInvitations.initiate(args)),
      store.dispatch(notificationBadgeApi.endpoints.personalNotificationUnreadCount.initiate(other)),
      store.dispatch(notificationBadgeApi.endpoints.appraisalDeadlines.initiate(other)),
      store.dispatch(invitationIntroduction.initiate(other)),
      store.dispatch(
        employeeOnboardingApi.endpoints.regenerateEmployeeApplicationLink.initiate({
          id: 'candidate',
          owner: other,
        })
      ),
      store.dispatch(
        saveInvitationIntroduction.initiate({ owner: other, introduction: 'Welcome' })
      ),
    ]);
    results.forEach((result) => expect(result.error).toMatchObject({ status: 'CUSTOM_ERROR' }));
    expect(handler).not.toHaveBeenCalled();
  }
);

it('refreshes an unrelated setting after a write even with both bell requests stalled', async () => {
  let release!: () => void;
  const stalled = new Promise<void>((resolve) => { release = resolve; });
  const aborted = vi.fn();
  const waiting = vi.fn(async ({ request }: { request: Request }) => {
    request.signal.addEventListener('abort', aborted);
    await stalled;
    return HttpResponse.json({});
  });
  const settings = vi.fn(() => HttpResponse.json({ items: [], totalCount: 0 }));
  mswServer.use(
    http.get('*/api/communication/notifications/me/unread-count', waiting),
    http.get('*/api/hr/professional-management/appraisals/deadlines', waiting),
    http.get('*/api/attendance/automated-notifications', settings),
    http.post('*/api/attendance/automated-notifications', () => new HttpResponse(null, { status: 204 }))
  );
  const current = store.dispatch(api.endpoints.attendanceEmailRules.initiate(owner));
  const unread = store.dispatch(notificationBadgeApi.endpoints.personalNotificationUnreadCount.initiate(owner));
  const deadlines = store.dispatch(notificationBadgeApi.endpoints.appraisalDeadlines.initiate(owner));
  try {
    await current.unwrap();
    await vi.waitFor(() => expect(waiting).toHaveBeenCalledTimes(2));
    await store.dispatch(api.endpoints.changeAttendanceEmail.initiate({ owner, enable: 0 })).unwrap();
    await vi.waitFor(() => expect(settings).toHaveBeenCalledTimes(2));
    expect(store.dispatch(notificationBadgeApi.util.getRunningQueriesThunk())).toHaveLength(2);
    expect(aborted).not.toHaveBeenCalled();
    store.dispatch(clearUser());
    await Promise.all([unread, deadlines]);
    expect(aborted).toHaveBeenCalledTimes(2);
    expect(store.getState().notificationBadge.queries).toEqual({});
  } finally {
    release();
    await Promise.all([unread, deadlines]);
    [current, unread, deadlines].forEach((request) => request.unsubscribe());
  }
});

it('times out a stalled count without retrying or displaying malformed reminders', async () => {
  let release!: () => void;
  const stalled = new Promise<void>((resolve) => { release = resolve; });
  const waiting = vi.fn(async () => {
    await stalled;
    return HttpResponse.json({ unreadCount: 1 });
  });
  mswServer.use(
    http.get('*/api/communication/notifications/me/unread-count', waiting),
    http.get('*/api/hr/professional-management/appraisals/deadlines', () => HttpResponse.json([null, {}]))
  );
  const count = store.dispatch(notificationBadgeApi.endpoints.personalNotificationUnreadCount.initiate(owner));
  const due = store.dispatch(notificationBadgeApi.endpoints.appraisalDeadlines.initiate(owner));
  try {
    await expect(due.unwrap()).resolves.toEqual([]);
    await expect(count.unwrap()).rejects.toMatchObject({ status: 'TIMEOUT_ERROR' });
    expect(waiting).toHaveBeenCalledTimes(1);
  } finally {
    release();
    count.unsubscribe();
    due.unsubscribe();
  }
});

it('refreshes only the relevant counter for an inbox command or appraisal change', async () => {
  const unread = vi.fn(() => HttpResponse.json({ unreadCount: 3 }));
  const deadlines = vi.fn(() => HttpResponse.json([]));
  mswServer.use(
    http.get('*/api/communication/notifications/me/unread-count', unread),
    http.get('*/api/hr/professional-management/appraisals/deadlines', deadlines),
    http.post('*/api/communication/notifications/me/inbox/id/read', () => HttpResponse.json({})),
    http.post('*/api/hr/professional-management/appraisals/reviews/id/approve', () => HttpResponse.json({ id: 'id' }))
  );
  const counts = store.dispatch(notificationBadgeApi.endpoints.personalNotificationUnreadCount.initiate(owner));
  const due = store.dispatch(notificationBadgeApi.endpoints.appraisalDeadlines.initiate(owner));
  await Promise.all([counts.unwrap(), due.unwrap()]);
  await store.dispatch(notificationSelfApi.endpoints.changePersonalNotificationItem.initiate({
    owner, id: 'id', action: 'read',
  })).unwrap();
  await vi.waitFor(() => expect(unread).toHaveBeenCalledTimes(2));
  expect(deadlines).toHaveBeenCalledTimes(1);
  await store.dispatch(appraisalsApi.endpoints.changeAppraisal.initiate({
    owner, id: 'id', action: 'approve', body: { note: 'ok' }, expectedRevision: 1,
  })).unwrap();
  await vi.waitFor(() => expect(deadlines).toHaveBeenCalledTimes(2));
  expect(unread).toHaveBeenCalledTimes(2);
  counts.unsubscribe();
  due.unsubscribe();
});

it('reuses both drawer badge queries on quick remounts and still revalidates on demand', async () => {
  const unread = vi.fn(() => HttpResponse.json({ unreadCount: 3 }));
  const deadlines = vi.fn(() => HttpResponse.json([]));
  mswServer.use(
    http.get('*/api/communication/notifications/me/unread-count', unread),
    http.get('*/api/hr/professional-management/appraisals/deadlines', deadlines)
  );
  const mount = async (refresh = false) => {
    const a = store.dispatch(
      notificationBadgeApi.endpoints.personalNotificationUnreadCount.initiate(owner, {
        forceRefetch: refresh || 15,
      })
    );
    const b = store.dispatch(
      notificationBadgeApi.endpoints.appraisalDeadlines.initiate(owner, {
        forceRefetch: refresh || 30,
      })
    );
    await Promise.all([a.unwrap(), b.unwrap()]);
    a.unsubscribe();
    b.unsubscribe();
  };
  await mount();
  await new Promise((resolve) => setTimeout(resolve, 10));
  await mount();
  expect(unread).toHaveBeenCalledTimes(1);
  expect(deadlines).toHaveBeenCalledTimes(1);
  await mount(true);
  expect(unread).toHaveBeenCalledTimes(2);
  expect(deadlines).toHaveBeenCalledTimes(2);
});
