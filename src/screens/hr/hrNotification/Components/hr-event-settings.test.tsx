import type { HrNotificationEvent } from 'src/redux/hr/hr-notification-events-api';

import { Provider } from 'react-redux';
import { api } from 'src/redux/service';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { configureStore } from '@reduxjs/toolkit';
import userEvent from '@testing-library/user-event';
import { hrPermissions } from 'src/constants/hr-menus';
import { it, vi, expect, afterEach, beforeEach } from 'vitest';
import { render, screen, waitFor, cleanup } from '@testing-library/react';

import HrEventSettings from './hr-event-settings';

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});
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
const leave: HrNotificationEvent = {
  eventKey: 'HR.Leave.Submitted',
  category: 'Leave',
  supportsEmail: true,
  enabled: true,
  emailEnabled: false,
  concurrencyStamp: 'first',
};
const payslip: HrNotificationEvent = {
  ...leave,
  eventKey: 'HR.Payslip.Issued',
  category: 'Payslips',
  supportsEmail: false,
};
let events: HrNotificationEvent[];
let emailConfigured: boolean;
const saved = vi.fn();

beforeEach(() => {
  events = [leave, payslip];
  emailConfigured = true;
  vi.clearAllMocks();
  mswServer.use(
    http.get('*/api/hr/notifications/events', () =>
      HttpResponse.json({ events, isDeliveryAvailable: true, isEmailConfigured: emailConfigured })
    )
  );
});
afterEach(cleanup);

function open(granted: string[]) {
  const store = configureStore({
    reducer: {
      [api.reducerPath]: api.reducer,
      auth: () => ({ permissions: granted.map((name) => ({ name, isGranted: true })) }),
    },
    middleware: (defaults) => defaults().concat(api.middleware),
  });
  render(
    <Provider store={store}>
      <HrEventSettings />
    </Provider>
  );
}

it('saves email for one event with the version that was read and shows the stored result', async () => {
  mswServer.use(
    http.put('*/api/hr/notifications/events/:key', async ({ params, request }) => {
      const body = (await request.json()) as Partial<HrNotificationEvent>;
      saved(params.key, body);
      events = [{ ...leave, ...body, concurrencyStamp: 'second' }, payslip];
      return HttpResponse.json(events[0]);
    })
  );
  open([view, add]);
  await userEvent.click(
    await screen.findByRole('switch', { name: 'Leave request submitted: email' })
  );
  await waitFor(() =>
    expect(screen.getByRole('switch', { name: 'Leave request submitted: email' })).toBeChecked()
  );
  expect(saved).toHaveBeenCalledExactlyOnceWith('HR.Leave.Submitted', {
    enabled: true,
    emailEnabled: true,
    concurrencyStamp: 'first',
  });
  // Payslip delivery has its own email, so no email choice is reachable for it.
  expect(screen.queryByRole('switch', { name: 'Payslip issued: email' })).not.toBeInTheDocument();
});

it('keeps the stored setting and explains a refused change', async () => {
  mswServer.use(
    http.put('*/api/hr/notifications/events/:key', () =>
      HttpResponse.json({ detail: 'Someone else changed this setting.' }, { status: 409 })
    )
  );
  open([view, add]);
  await userEvent.click(
    await screen.findByRole('switch', { name: 'Leave request submitted: in app' })
  );
  await waitFor(() => expect(toast.error).toHaveBeenCalledOnce());
  expect(toast.success).not.toHaveBeenCalled();
  expect(screen.getByRole('switch', { name: 'Leave request submitted: in app' })).toBeChecked();
});

it('lets a viewer read the settings without changing them', async () => {
  open([view]);
  expect(
    await screen.findByRole('switch', { name: 'Leave request submitted: in app' })
  ).toBeDisabled();
  expect(screen.getByRole('switch', { name: 'Leave request submitted: email' })).toBeDisabled();
});

it('offers email only after the school has an email provider', async () => {
  emailConfigured = false;
  open([view, add]);
  expect(
    await screen.findByRole('switch', { name: 'Leave request submitted: email' })
  ).toBeDisabled();
  expect(screen.getByText(/Set up a school email provider/)).toBeVisible();
});

it('requests nothing without notification access', () => {
  open([]);
  expect(screen.getByText(/Sign in with notification access/)).toBeVisible();
});
