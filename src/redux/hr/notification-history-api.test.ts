import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { configureStore } from '@reduxjs/toolkit';
import { it, vi, expect, afterEach } from 'vitest';
import { clearCachedAuthSession } from 'src/redux/session-cache';
import { notificationSelfApi } from 'src/redux/communication/notification-self-api';

import { appraisalInsightsApi } from './appraisal-insights-api';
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
  reducer: { [api.reducerPath]: api.reducer },
  middleware: (defaults) => defaults().concat(api.middleware),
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

it('reuses both drawer badge queries on quick remounts and still revalidates on demand', async () => {
  const unread = vi.fn(() => HttpResponse.json({ unreadCount: 3 }));
  const deadlines = vi.fn(() => HttpResponse.json([]));
  mswServer.use(
    http.get('*/api/communication/notifications/me/unread-count', unread),
    http.get('*/api/hr/professional-management/appraisals/deadlines', deadlines)
  );
  const mount = async (refresh = false) => {
    const a = store.dispatch(
      notificationSelfApi.endpoints.personalNotificationUnreadCount.initiate(owner, {
        forceRefetch: refresh || 15,
      })
    );
    const b = store.dispatch(
      appraisalInsightsApi.endpoints.appraisalDeadlines.initiate(owner, {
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
