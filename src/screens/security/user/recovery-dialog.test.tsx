import { Provider } from 'react-redux';
import { api } from 'src/redux/service';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { configureStore } from '@reduxjs/toolkit';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { clearCachedAuthSession } from 'src/redux/session-cache';
import { it, vi, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import confirmPopup from 'src/redux/confirmPopup/confirmPopupSlice';
import { defaultSettings } from 'src/components/settings/config-settings';

import RecoveryDialog from './recovery-dialog';
import UserRowActions from './user-row-actions';

const session = vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
  return { accessToken: 'fixture-only', profile: { tenantid: 'school', sub: 'admin' } };
});
vi.mock('next-auth/react', () => ({ getSession: async () => session, signOut: vi.fn() }));

const caseId = 'f362d6ff-c382-4898-9a86-d79d411755fb';
const user = { id: 'suspended', userName: 'Test Owner' };

it.each([
  { sub: 'admin', role: ['Admin'], granted: true, visible: true },
  { sub: 'admin', role: 'admin', granted: true, visible: true },
  { sub: user.id, role: 'admin', granted: true, visible: false },
  { sub: 'admin', role: 'admin', granted: false, visible: false },
  { sub: 'staff', role: 'Teacher', granted: true, visible: false },
])('limits recovery to another admin with user update rights %j', ({ sub, role, granted, visible }) => {
  const store = configureStore({
    reducer: { auth: () => ({
      user: { sub, role },
      permissions: [{ name: 'AbpIdentity.Users.Update', isGranted: granted }],
    }) },
  });
  const onAction = vi.fn();
  render(
    <Provider store={store}>
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <UserRowActions user={user} onAction={onAction} />
      </ThemeProvider>
    </Provider>
  );
  const button = screen.queryByRole('button', { name: 'Authenticator recovery' });
  if (!visible) {
    expect(button).toBeNull();
    return;
  }
  expect(button).toBeVisible();
  fireEvent.click(button!);
  expect(onAction).toHaveBeenCalledWith('recovery', user);
});

beforeEach(() => { clearCachedAuthSession(); });

function view(actor = session.profile) {
  const store = configureStore({
    reducer: { auth: () => ({ user: actor }), [api.reducerPath]: api.reducer, confirmPopup },
    middleware: (defaults) => defaults().concat(api.middleware),
  });
  render(
    <Provider store={store}>
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <RecoveryDialog user={user} onClose={vi.fn()} />
      </ThemeProvider>
    </Provider>
  );
  return store;
}

const change = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

it('requests a second reviewer only after proofing and keeps tickets out of Redux', async () => {
  const bodies: unknown[] = [];
  mswServer.use(http.post('*/api/security/assisted-recovery/request', async ({ request }) => {
    bodies.push(await request.json());
    return HttpResponse.json({ ticket: 'private-review-ticket' });
  }));
  const store = view();
  change(/Case UUID/, caseId);
  change(/Your authenticator code/, '654321');
  fireEvent.click(screen.getByRole('button', { name: 'Create review ticket' }));
  expect(await screen.findByText(/Confirm the identity/)).toBeVisible();
  expect(bodies).toHaveLength(0);
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(screen.getByRole('button', { name: 'Create review ticket' }));
  expect(await screen.findByText('private-review-ticket')).toBeVisible();
  expect(bodies).toEqual([{ userId: user.id, caseId, twoFactorCode: '654321' }]);
  expect(JSON.stringify(store.getState())).not.toMatch(/private-review-ticket|654321/);
});

it.each(['Approve', 'Deny'])('submits an explicit %s decision for the selected account', async (label) => {
  const requests: unknown[] = [];
  mswServer.use(http.post('*/api/security/assisted-recovery/decide', async ({ request }) => {
    requests.push([request.headers.get('authorization'), await request.json()]);
    return HttpResponse.json(true);
  }));
  view();
  fireEvent.click(screen.getByRole('radio', { name: label }));
  change(/Case UUID/, caseId);
  change(/Review ticket/, 'private-review-ticket');
  change(/Your authenticator code/, '123456');
  if (label === 'Approve') fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(screen.getByRole('button', { name: `${label} recovery` }));
  expect(await screen.findByText(/account remains suspended/)).toBeVisible();
  expect(requests).toEqual([['Bearer fixture-only', {
    userId: user.id, caseId, ticket: 'private-review-ticket', twoFactorCode: '123456', approve: label === 'Approve',
  }]]);
});

it('refuses to send credentials from a different signed-in school', async () => {
  view({ tenantid: 'different', sub: 'admin' });
  change(/Case UUID/, caseId);
  change(/Your authenticator code/, '123456');
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(screen.getByRole('button', { name: 'Create review ticket' }));
  expect(await screen.findByText(/Recovery could not be confirmed/)).toBeVisible();
  expect(screen.getByLabelText(/Your authenticator code/)).toHaveValue('');
});
