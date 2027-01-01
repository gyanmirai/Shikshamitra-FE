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

import HostRecoveryAction from './host-recovery-action';

const session = vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
  return { accessToken: 'fixture-only', profile: { sub: 'dad72e80-a433-4970-b6ed-af4dbb28601a' } };
});

vi.mock('next-auth/react', () => ({ getSession: async () => session, signOut: vi.fn() }));
beforeEach(() => { clearCachedAuthSession(); });

const account = 'da11b4e5-78b6-4c8d-888a-88f159dd64e5';
const caseId = 'a31e9914-ce03-4d42-9514-42b8e66cefb0';
const action = 'Recover platform account';

function view(context: object, tenantid?: string) {
  const store = configureStore({
    reducer: {
      auth: () => ({
        user: { ...session.profile, tenantid, role: 'admin' },
        sessionContext: { accountMode: 'host', tenantId: null, canViewTenants: true, ...context },
      }),
      [api.reducerPath]: api.reducer, confirmPopup,
    },
    middleware: (defaults) => defaults().concat(api.middleware),
  });
  render(
    <Provider store={store}>
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <HostRecoveryAction />
      </ThemeProvider>
    </Provider>
  );
}

it.each([
  [{}, undefined],
  [{ canRecoverHostAccounts: false }, undefined],
  [{ canRecoverHostAccounts: 'true' }, undefined],
  [{ canRecoverHostAccounts: true }, 'school'],
  [{ canRecoverHostAccounts: true, accountMode: 'tenant', tenantId: 'school' }, 'school'],
  [{ canRecoverHostAccounts: true, tenantId: 'school' }, undefined],
] as const)('hides platform recovery without explicit host authority %j %s', (context, tenant) => {
  view(context, tenant);
  expect(screen.queryByRole('button', { name: action })).toBeNull();
});

const change = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

it('rejects self recovery and submits the verified platform target without a tenant header', async () => {
  const requests: unknown[] = [];
  mswServer.use(http.post('*/api/security/assisted-recovery/request', async ({ request }) => {
    requests.push([request.headers.get('__tenant'), request.headers.get('authorization'), await request.json()]);
    return HttpResponse.json({ ticket: 'synthetic-review' });
  }));
  view({ canRecoverHostAccounts: true });
  fireEvent.click(screen.getByRole('button', { name: action }));
  change(/Platform account UUID/, session.profile.sub.toUpperCase());
  change(/Case UUID/, caseId);
  fireEvent.click(screen.getByRole('button', { name: 'Create review ticket' }));
  expect(await screen.findByText(/different platform account/)).toBeVisible();
  expect(requests).toHaveLength(0);
  change(/Platform account UUID/, account);
  change(/Your authenticator code/, '123456');
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(screen.getByRole('button', { name: 'Create review ticket' }));
  expect(await screen.findByText('synthetic-review')).toBeVisible();
  expect(requests).toEqual([[null, 'Bearer fixture-only', { userId: account, caseId, twoFactorCode: '123456' }]]);
});

it('requires fresh verification when the platform target changes', () => {
  view({ canRecoverHostAccounts: true });
  fireEvent.click(screen.getByRole('button', { name: action }));
  fireEvent.click(screen.getByRole('radio', { name: 'Approve' }));
  change(/Platform account UUID/, account);
  change(/Case UUID/, caseId);
  change(/Review ticket/, 'demo');
  change(/Your authenticator code/, '123456');
  fireEvent.click(screen.getByRole('checkbox'));
  change(/Platform account UUID/, '');
  expect(screen.getByRole('checkbox')).not.toBeChecked();
  expect(screen.getByLabelText(/Review ticket/)).toHaveValue('');
  expect(screen.getByLabelText(/Your authenticator code/)).toHaveValue('');
});
