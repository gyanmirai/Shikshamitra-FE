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
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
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
const leave: HrNotificationEvent = {
  eventKey: 'HR.Leave.Submitted',
  category: 'Leave',
  sampleSubject: 'Leave request to review',
  sampleMessage: 'Alex Patel requested leave.',
  isRemoved: false,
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
      confirmPopup: () => ({ isChanges: false }),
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

const click = (name: string) => userEvent.click(screen.getByRole('button', { name }));

it('offers a retry for an incomplete server response without opening the editor', async () => {
  mswServer.use(
    http.get('*/api/hr/notifications/events', () => HttpResponse.json({ items: [] }), {
      once: true,
    })
  );
  open([view, add]);
  const retry = await screen.findByRole('button', { name: 'Retry' });
  expect(screen.queryByRole('switch')).not.toBeInTheDocument();
  await userEvent.click(retry);
  expect(
    await screen.findByRole('switch', { name: 'Leave request submitted: in app' })
  ).toBeChecked();
});

it('previews without sending and saves the reviewed events in one request', async () => {
  events = [leave, { ...leave, eventKey: 'HR.Leave.Approved' }, payslip];
  mswServer.use(
    http.put('*/api/hr/notifications/events', async ({ request }) => {
      const body = (await request.json()) as { changes: HrNotificationEvent[] };
      saved(body);
      events = events.map((row) => ({
        ...row,
        ...body.changes.find((change) => change.eventKey === row.eventKey),
        concurrencyStamp: 'second',
      }));
      return HttpResponse.json({ events, isDeliveryAvailable: true, isEmailConfigured: true });
    })
  );
  open([view, add]);
  await userEvent.click(
    await screen.findByRole('button', { name: 'Preview Leave request submitted' })
  );
  expect(screen.getByText('Alex Patel requested leave.')).toBeVisible();
  await click('Add email (2)');
  expect(saved).not.toHaveBeenCalled();
  expect(screen.queryByRole('switch', { name: 'Payslip issued: email' })).not.toBeInTheDocument();
  await click('Review changes');
  expect(screen.getByRole('dialog')).toHaveTextContent('Leave approved');
  await click('Save changes');
  await waitFor(() => expect(toast.success).toHaveBeenCalledOnce());
  expect(saved).toHaveBeenCalledExactlyOnceWith({
    changes: ['HR.Leave.Submitted', 'HR.Leave.Approved'].map((eventKey) => ({
      eventKey,
      enabled: true,
      emailEnabled: true,
      concurrencyStamp: 'first',
    })),
  });
  await userEvent.click(screen.getByRole('switch', { name: 'Leave approved: in app' }));
  expect(screen.getByRole('switch', { name: 'Leave approved: email' })).not.toBeChecked();
  await click('Review changes');
  await click('Save changes');
  await waitFor(() => expect(saved).toHaveBeenCalledTimes(2));
  expect(saved).toHaveBeenLastCalledWith({
    changes: [
      {
        eventKey: 'HR.Leave.Approved',
        enabled: false,
        emailEnabled: false,
        concurrencyStamp: 'second',
      },
    ],
  });
});

it('keeps the draft and requires an explicit decision on a newer version', async () => {
  mswServer.use(
    http.put('*/api/hr/notifications/events', () => {
      events = [{ ...leave, concurrencyStamp: 'new', emailEnabled: true }, payslip];
      return HttpResponse.json({ detail: 'Someone else changed this setting.' }, { status: 409 });
    })
  );
  open([view, add]);
  await userEvent.click(
    await screen.findByRole('switch', { name: 'Leave request submitted: in app' })
  );
  await click('Review changes');
  await click('Save changes');
  await screen.findByText(/Resolve changes/);
  expect(toast.success).not.toHaveBeenCalled();
  expect(screen.getByRole('switch', { name: 'Leave request submitted: in app' })).not.toBeChecked();
  await click('Review changes');
  expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled();
  await click('Use saved');
  expect(screen.getByRole('switch', { name: 'Leave request submitted: email' })).toBeChecked();
});

it('shows an inactive channel guide and never offers a removed rule for activation', async () => {
  events = [{ ...leave, enabled: false, isRemoved: true, concurrencyStamp: null }, payslip];
  open([view, add]);
  expect(
    await screen.findByRole('switch', { name: 'Leave request submitted: in app' })
  ).toBeDisabled();
  await click('Delivery channels');
  expect(screen.getByRole('dialog')).toHaveTextContent('WhatsApp');
  expect(screen.getByRole('dialog')).toHaveTextContent('SMS');
  expect(screen.getAllByText('Planned')).toHaveLength(2);
  expect(screen.getByRole('dialog')).toHaveTextContent('mailbox receipt');
  expect(screen.getByRole('dialog')).not.toHaveTextContent('configure the school sender');
});

it('lets a viewer read the settings without changing them', async () => {
  open([view]);
  expect(
    await screen.findByRole('switch', { name: 'Leave request submitted: in app' })
  ).toBeDisabled();
  expect(screen.getByRole('switch', { name: 'Leave request submitted: email' })).toBeDisabled();
  expect(screen.queryByRole('button', { name: 'Send test email' })).not.toBeInTheDocument();
});

it('offers email only after the school has an email provider', async () => {
  emailConfigured = false;
  open([view, add]);
  expect(
    await screen.findByRole('switch', { name: 'Leave request submitted: email' })
  ).toBeDisabled();
  expect(screen.getByText(/Set up a school email provider/)).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Send test email' })).not.toBeInTheDocument();
  await click('Delivery channels');
  expect(screen.getByRole('dialog')).toHaveTextContent('configure the school sender');
});

it('requests nothing without notification access', () => {
  open([]);
  expect(screen.getByText(/Sign in with notification access/)).toBeVisible();
});

it('sends a confirmed test to self using only a request ID and distinguishes provider acceptance', async () => {
  const messages = vi.fn();
  mswServer.use(
    http.post('*/api/hr/notifications/test-email', async ({ request }) => {
      messages(await request.json());
      return HttpResponse.json({ status: 'accepted' });
    })
  );
  open([view, add]);
  await userEvent.click(await screen.findByRole('button', { name: 'Send test email' }));
  expect(screen.getByRole('dialog')).toHaveTextContent('verified email address');
  expect(messages).not.toHaveBeenCalled();
  await click('Send to me');
  await waitFor(() =>
    expect(toast.success).toHaveBeenCalledWith({
      message: expect.stringContaining('Provider accepted'),
    })
  );
  expect(messages).toHaveBeenCalledExactlyOnceWith({
    requestId: expect.stringMatching(/^[0-9a-f-]{36}$/i),
  });
});

it.each(['uncertain', 'rateLimited', 'emailUnverified'])(
  'does not resend or claim success on %s',
  async (status) => {
    const send = vi.fn();
    mswServer.use(
      http.post('*/api/hr/notifications/test-email', () => {
        send();
        return HttpResponse.json({ status });
      })
    );
    open([view, add]);
    await userEvent.click(await screen.findByRole('button', { name: 'Send test email' }));
    await click('Send to me');
    await waitFor(() => expect(toast.error).toHaveBeenCalledOnce());
    expect(send).toHaveBeenCalledOnce();
    expect(toast.success).not.toHaveBeenCalled();
  }
);
