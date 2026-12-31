import type { HrDelivery } from 'src/redux/hr/hr-delivery-api';

import { Provider } from 'react-redux';
import { api } from 'src/redux/service';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { configureStore } from '@reduxjs/toolkit';
import userEvent from '@testing-library/user-event';
import { hrPermissions } from 'src/constants/hr-menus';
import { it, vi, expect, afterEach, beforeEach } from 'vitest';
import { render, screen, waitFor, cleanup } from '@testing-library/react';

import DeliveryHistory from './delivery-history';

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
}));
vi.mock('src/components/toast', () => ({ shikshaMitraToast: toast }));
vi.mock('../../hooks/use-verified-staff-owner', () => ({
  useVerifiedStaffOwner: () => 'school:member',
}));
vi.mock('next-auth/react', () => ({
  getSession: async () => ({
    profile: { tenantid: 'school', sub: 'member' },
    accessToken: 'synthetic-session',
  }),
}));

const { view, add } = hrPermissions.notificationActions;
const base = '*/api/hr/notifications/deliveries';
const health = {
  pending: 4,
  processing: 2,
  failed: 1,
  uncertain: 1,
  oldestPendingAt: '2026-01-10T12:45:00Z',
  eventsEnabled: true,
  attendanceEnabled: true,
};
const failed: HrDelivery = {
  id: 'record',
  source: 'dispatch',
  eventKey: 'HR.Leave.Submitted',
  channel: 'email',
  status: 'failed',
  attempts: 3,
  recipient: null,
  detail: 'The provider rejected this message.',
  queuedAt: '2026-01-11T12:45:00Z',
  retryToken: 'revision-1',
};
const uncertain: HrDelivery = {
  ...failed,
  id: 'attendance',
  source: 'attendance',
  eventKey: 'Attendance.Absent',
  status: 'uncertain',
  recipient: 'Alex Patel',
  detail: 'Check the provider record before contacting the employee.',
};
const reads = vi.fn();
const retries = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  mswServer.use(
    http.get(base, ({ request }) => {
      reads(Object.fromEntries(new URL(request.url).searchParams));
      return HttpResponse.json({ health, totalCount: 2, items: [failed, uncertain] });
    }),
    http.post(`${base}/record/retry`, async ({ request }) => {
      retries(await request.json());
      return new HttpResponse(null, { status: 204 });
    })
  );
});

afterEach(() => {
  cleanup();
  window.history.replaceState(null, '', '/');
});

function open(granted: string[] = [view, add]) {
  const store = configureStore({
    reducer: {
      [api.reducerPath]: api.reducer,
      auth: () => ({ permissions: granted.map((name) => ({ name, isGranted: true })) }),
    },
    middleware: (defaults) => defaults().concat(api.middleware),
  });
  render(
    <Provider store={store}>
      <DeliveryHistory />
    </Provider>
  );
}

it('loads a bounded page and resets the channel, source and page on a school total', async () => {
  window.history.replaceState(
    null,
    '',
    '/?tab=deliveries&eventSearch=abc&historyStatus=attention&historySource=events&historyChannel=email&historyPage=2'
  );
  open([view]);
  await screen.findByText('Leave request submitted');
  expect(reads).toHaveBeenCalledExactlyOnceWith({
    skipCount: '10',
    maxResultCount: '10',
    source: 'events',
    status: 'attention',
    channel: 'email',
  });
  expect(screen.getByText('Attendance · Absent')).toBeVisible();
  expect(screen.getByText(/Alex Patel/)).toBeVisible();
  expect(screen.getByText(/Oldest pending/)).toBeVisible();
  expect(screen.queryByRole('button', { name: /^Retry/ })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /Pending 4/ }));
  expect(window.location.search).toBe('?tab=deliveries&eventSearch=abc&historyStatus=pending');
});

it('requires confirmation, protects uncertain rows and refreshes after retry', async () => {
  open();
  const retry = await screen.findByRole('button', { name: /Retry Leave request/ });
  expect(screen.getAllByRole('button', { name: /^Retry/ })).toHaveLength(1);
  await userEvent.click(retry);
  expect(screen.getByRole('dialog')).toHaveTextContent('Leave request submitted');
  expect(screen.getByRole('dialog')).toHaveTextContent('Ref record');
  expect(retries).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button', { name: 'Retry delivery' }));
  await waitFor(() => expect(toast.success).toHaveBeenCalledOnce());
  expect(retries).toHaveBeenCalledExactlyOnceWith({ source: 'dispatch', retryToken: 'revision-1' });
  await waitFor(() => expect(reads).toHaveBeenCalledTimes(2));
});

it('does not repeat a stale or unconfirmed retry', async () => {
  mswServer.use(
    http.post(`${base}/record/retry`, () => {
      retries();
      return new HttpResponse(null, { status: 409 });
    })
  );
  open();
  await userEvent.click(await screen.findByRole('button', { name: /Retry Leave request/ }));
  await userEvent.click(screen.getByRole('button', { name: 'Retry delivery' }));
  await waitFor(() => expect(reads).toHaveBeenCalledTimes(2));
  expect(retries).toHaveBeenCalledOnce();
  expect(toast.error).toHaveBeenCalledOnce();
  expect(toast.success).not.toHaveBeenCalled();
});

it('does not offer a retry when processing is paused or the server withheld a token', async () => {
  mswServer.use(
    http.get(base, () =>
      HttpResponse.json({
        health: { ...health, eventsEnabled: false },
        totalCount: 2,
        items: [failed, { ...uncertain, status: 'failed', retryToken: null }],
      })
    )
  );
  open();
  await screen.findByText(/Delivery paused/);
  expect(screen.queryByRole('button', { name: /^Retry/ })).not.toBeInTheDocument();
});

it('does not treat an incomplete response as a healthy empty queue', async () => {
  mswServer.use(http.get(base, () => HttpResponse.json({ items: [], totalCount: 0 })));
  open();
  await screen.findByRole('button', { name: 'Retry' });
  expect(screen.queryByText('School Totals')).not.toBeInTheDocument();
});

it('needs view permission before starting the read', () => {
  open([add]);
  expect(screen.getByText(/Sign in with notification access/)).toBeVisible();
  expect(reads).not.toHaveBeenCalled();
});
