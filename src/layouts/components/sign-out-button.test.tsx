import { toast } from 'sonner';
import { _api } from '@iconify/react';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { clearCachedAuthSession } from 'src/redux/session-cache';
import { render, screen, within, waitFor, fireEvent } from '@testing-library/react';
import { it, vi, expect, afterAll, beforeAll, beforeEach } from 'vitest';
import { defaultSettings } from 'src/components/settings/config-settings';

import { SignOutButton } from './sign-out-button';

const state = vi.hoisted(() => ({
  session: { accessToken: 'synthetic-token', profile: { sub: 'owner', tenantid: 'school' } },
  dispatch: vi.fn(),
  signOut: vi.fn(),
}));
vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});
vi.mock('next-auth/react', () => ({
  useSession: () => ({ data: state.session }),
  getSession: async () => state.session,
  signOut: state.signOut,
}));
vi.mock('react-redux', () => ({ useDispatch: () => state.dispatch }));
vi.mock('src/redux/auth/authSlice', () => ({ clearUser: () => ({ type: 'auth/clearUser' }) }));
vi.mock('src/redux/communication/notification/web-push-api', () => ({
  useDisableWebPushMutation: () => [vi.fn()],
}));
vi.mock('src/hooks/notifications/web-push-device', () => ({
  webPushOwner: () => null,
  removePushDevice: vi.fn(),
  endWebPushSession: vi.fn(),
}));
vi.mock('sonner', () => ({ toast: { error: vi.fn() } }));

const theme = createTheme(defaultSettings);
const iconFetch = _api.getFetch();
beforeAll(() => _api.setFetch(() => Promise.resolve(new Response('{}'))));
afterAll(() => {
  if (iconFetch) _api.setFetch(iconFetch);
});
beforeEach(() => {
  clearCachedAuthSession();
  vi.clearAllMocks();
  state.session = { accessToken: 'synthetic-token', profile: { sub: 'owner', tenantid: 'school' } };
  state.signOut.mockResolvedValue(undefined);
});

function view(allDevices = true) {
  return render(<ThemeProvider theme={theme}><SignOutButton allDevices={allDevices} /></ThemeProvider>);
}

async function confirmLogout() {
  fireEvent.click(screen.getByRole('button', { name: 'Logout all devices' }));
  const dialog = await screen.findByRole('dialog', { name: 'Logout All Devices?' });
  return within(dialog);
}

function enterPassword(dialog: ReturnType<typeof within>) {
  fireEvent.change(dialog.getByLabelText('Current password'), { target: { value: 'synthetic-password' } });
}

it('revokes all sessions using the current bearer before local logout', async () => {
  const revoked = vi.fn();
  mswServer.use(http.post('http://localhost:5000/api/security/me/sessions/revoke-all', async ({ request }) => {
    revoked(request.headers.get('authorization'), await request.json());
    expect(state.signOut).not.toHaveBeenCalled();
    return new HttpResponse(null, { status: 204 });
  }));
  view();
  const dialog = await confirmLogout();
  expect(dialog.getByRole('button', { name: 'Logout all devices' })).toBeDisabled();
  enterPassword(dialog);
  fireEvent.click(dialog.getByRole('button', { name: 'Logout all devices' }));
  await waitFor(() => expect(state.signOut).toHaveBeenCalledWith({ redirectTo: '/login' }));
  expect(revoked).toHaveBeenCalledExactlyOnceWith('Bearer synthetic-token', { password: 'synthetic-password' });
  expect(state.dispatch).toHaveBeenCalledWith({ type: 'auth/clearUser' });
});

it('leaves the session intact when the owner cancels', async () => {
  view();
  const dialog = await confirmLogout();
  fireEvent.click(dialog.getByRole('button', { name: 'Cancel' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(state.signOut).not.toHaveBeenCalled();
  expect(state.dispatch).not.toHaveBeenCalled();
});

it('reports server revocation failure and keeps the confirmation available for retry', async () => {
  mswServer.use(http.post('http://localhost:5000/api/security/me/sessions/revoke-all', () =>
    new HttpResponse(null, { status: 503 })
  ));
  view();
  const dialog = await confirmLogout();
  enterPassword(dialog);
  fireEvent.click(dialog.getByRole('button', { name: 'Logout all devices' }));
  await waitFor(() => expect(toast.error).toHaveBeenCalled());
  expect(state.signOut).not.toHaveBeenCalled();
  expect(dialog.getByLabelText('Current password')).toHaveValue('');
  enterPassword(dialog);
  expect(dialog.getByRole('button', { name: 'Logout all devices' })).toBeEnabled();
});

it('does not revoke a replacement account after confirmation was opened', async () => {
  const revoked = vi.fn();
  mswServer.use(http.post('http://localhost:5000/api/security/me/sessions/revoke-all', () => {
    revoked();
    return new HttpResponse(null, { status: 204 });
  }));
  const rendered = view();
  const dialog = await confirmLogout();
  enterPassword(dialog);
  state.session = { accessToken: 'replacement-token', profile: { sub: 'replacement', tenantid: 'school' } };
  rendered.rerender(<ThemeProvider theme={theme}><SignOutButton allDevices /></ThemeProvider>);
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(revoked).not.toHaveBeenCalled();
  expect(state.signOut).not.toHaveBeenCalled();
  const replacementDialog = await confirmLogout();
  expect(replacementDialog.getByLabelText('Current password')).toHaveValue('');
});

it('does not clear a replacement sign-in when a prior account revocation completes', async () => {
  let release!: () => void;
  const response = new Promise<void>((resolve) => { release = resolve; });
  const revoked = vi.fn();
  mswServer.use(http.post('http://localhost:5000/api/security/me/sessions/revoke-all', async () => {
    revoked();
    await response;
    return new HttpResponse(null, { status: 204 });
  }));
  const rendered = view();
  const dialog = await confirmLogout();
  enterPassword(dialog);
  fireEvent.click(dialog.getByRole('button', { name: 'Logout all devices' }));
  await waitFor(() => expect(revoked).toHaveBeenCalledTimes(1));
  clearCachedAuthSession();
  state.session = { accessToken: 'replacement-token', profile: { sub: 'replacement', tenantid: 'school' } };
  rendered.rerender(<ThemeProvider theme={theme}><SignOutButton allDevices /></ThemeProvider>);
  release();
  await waitFor(() => expect(toast.error).toHaveBeenCalled());
  expect(state.signOut).not.toHaveBeenCalled();
  expect(state.dispatch).not.toHaveBeenCalled();
});

it.each([true, false])('protects a replacement sign-in without a cache reset (provider update: %s)', async (rerender) => {
  let release!: () => void;
  const response = new Promise<void>((resolve) => { release = resolve; });
  const revoked = vi.fn();
  mswServer.use(http.post('http://localhost:5000/api/security/me/sessions/revoke-all', async () => {
    revoked();
    await response;
    return new HttpResponse(null, { status: 204 });
  }));
  const rendered = view();
  const dialog = await confirmLogout();
  enterPassword(dialog);
  fireEvent.click(dialog.getByRole('button', { name: 'Logout all devices' }));
  await waitFor(() => expect(revoked).toHaveBeenCalledTimes(1));
  state.session = { accessToken: 'replacement-token', profile: { sub: 'replacement', tenantid: 'school' } };
  if (rerender) rendered.rerender(<ThemeProvider theme={theme}><SignOutButton allDevices /></ThemeProvider>);
  release();
  await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Your previous account was signed out. Your current sign-in has changed.'));
  expect(state.signOut).not.toHaveBeenCalled();
  expect(state.dispatch).not.toHaveBeenCalled();
});

it('preserves ordinary logout', async () => {
  view(false);
  fireEvent.click(screen.getByRole('button', { name: 'Logout' }));
  await waitFor(() => expect(state.signOut).toHaveBeenCalledWith({ redirectTo: '/login' }));
});
