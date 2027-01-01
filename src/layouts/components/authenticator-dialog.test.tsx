import { signOut } from 'next-auth/react';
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

import { AuthenticatorDialog } from './authenticator-dialog';

const session = vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
  return { accessToken: 'fixture-only', profile: { tenantid: 'school', sub: 'owner' } };
});
vi.mock('next-auth/react', () => ({
  useSession: () => ({ data: session }),
  getSession: async () => session,
  signOut: vi.fn(),
}));

beforeEach(() => {
  clearCachedAuthSession();
});

function view(requiredForAccess = false) {
  const store = configureStore({
    reducer: { [api.reducerPath]: api.reducer, confirmPopup },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(api.middleware),
  });
  const close = vi.fn();
  render(
    <Provider store={store}>
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <AuthenticatorDialog onClose={close} requiredForAccess={requiredForAccess} />
      </ThemeProvider>
    </Provider>
  );
  return { store, close };
}

function begin() {
  fireEvent.change(screen.getByLabelText(/Current password/), { target: { value: 'fixture-password' } });
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
}

it('keeps enrollment secrets out of Redux and shows recovery codes after verification', async () => {
  const bodies: unknown[] = [];
  mswServer.use(
    http.post('*/api/security/me/authenticator/begin', async ({ request }) => {
      bodies.push(await request.json());
      return HttpResponse.json({ setupKey: 'fixture-setup', ticket: 'fixture-ticket' });
    }),
    http.post('*/api/security/me/authenticator/confirm', async ({ request }) => {
      bodies.push(await request.json());
      return HttpResponse.json({ recoveryCodes: ['fixture-recovery'] });
    })
  );
  const { store, close } = view();
  begin();
  await screen.findByText('fixture-setup');
  fireEvent.change(screen.getByLabelText(/Authenticator code/), { target: { value: '001234' } });
  fireEvent.click(screen.getByRole('button', { name: 'Enable verification' }));
  await screen.findByText('fixture-recovery');
  expect(screen.queryByText('fixture-setup')).toBeNull();
  expect(bodies).toEqual([{ password: 'fixture-password' }, { ticket: 'fixture-ticket', code: '001234' }]);
  expect(JSON.stringify(store.getState())).not.toContain('fixture-');
  fireEvent.click(screen.getByRole('button', { name: 'I saved my codes' }));
  expect(close).toHaveBeenCalledOnce();
  expect(signOut).toHaveBeenCalledWith({ callbackUrl: '/login' });
});

it('discards a setup response when the session changes', async () => {
  mswServer.use(http.post('*/api/security/me/authenticator/begin', () => {
    clearCachedAuthSession();
    return HttpResponse.json({ setupKey: 'other-account-key', ticket: 'private' });
  }));
  view();
  begin();
  await screen.findByText(/Unable to verify/);
  expect(screen.queryByText('other-account-key')).toBeNull();
});

it('never starts replacement automatically', async () => {
  mswServer.use(http.post('*/api/security/me/authenticator/begin', () =>
    HttpResponse.json({ alreadyEnabled: true })
  ));
  view();
  begin();
  await screen.findByText('Two-step verification is on.');
  expect(screen.queryByLabelText(/Current password/)).toBeNull();
  expect(screen.queryByLabelText(/Authenticator code/)).toBeNull();
});

it('requires an unused code for replacement and clears the key after confirmation', async () => {
  const bodies: unknown[] = [];
  mswServer.use(
    http.post('*/api/security/me/authenticator/begin', async ({ request }) => {
      bodies.push(await request.json());
      return HttpResponse.json({ setupKey: 'fixture-new', ticket: 'fixture-ticket' });
    }),
    http.post('*/api/security/me/authenticator/confirm', () =>
      HttpResponse.json({ recoveryCodes: ['fixture-fresh'] })
    )
  );
  const { store } = view();
  fireEvent.click(screen.getByRole('button', { name: 'Replace authenticator' }));
  begin();
  expect(screen.getByText('Enter an unused recovery code.')).toBeVisible();
  expect(bodies).toEqual([]);
  fireEvent.change(screen.getByLabelText(/Unused recovery code/), { target: { value: 'fixture-unused' } });
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  await screen.findByText('fixture-new');
  expect(bodies).toEqual([{ password: 'fixture-password', recoveryCode: 'fixture-unused' }]);
  fireEvent.change(screen.getByLabelText(/Authenticator code/), { target: { value: '001234' } });
  fireEvent.click(screen.getByRole('button', { name: 'Confirm replacement' }));
  await screen.findByText('fixture-fresh');
  expect(screen.queryByText('fixture-new')).toBeNull();
  expect(JSON.stringify(store.getState())).not.toContain('fixture-');
  fireEvent.click(screen.getByRole('button', { name: 'I saved my codes' }));
  expect(signOut).toHaveBeenCalledWith({ callbackUrl: '/login' });
});

it('explains mandatory verification and offers a sign-out path', () => {
  const { close } = view(true);
  expect(screen.getByText(/This account requires two-step verification/)).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
  expect(close).toHaveBeenCalledOnce();
});
