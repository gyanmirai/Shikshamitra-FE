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

import SupportAccess from './support-access';

const session = vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
  return {
    accessToken: 'fixture-only',
    profile: {
      tenantid: undefined as string | undefined,
      sub: 'dad72e80-a433-4970-b6ed-af4dbb28601a',
    },
  };
});

vi.mock('next-auth/react', () => ({ getSession: async () => session, signOut: vi.fn() }));
beforeEach(() => {
  clearCachedAuthSession();
});

const account = 'da11b4e5-78b6-4c8d-888a-88f159dd64e5';
const caseId = 'a31e9914-ce03-4d42-9514-42b8e66cefb0';
const action = 'Support access';

function view(context: object, tenantid?: string) {
  session.profile.tenantid = tenantid;
  const store = configureStore({
    reducer: {
      auth: () => ({
        user: { ...session.profile, tenantid, role: 'admin' },
        sessionContext: { accountMode: 'host', tenantId: null, canViewTenants: true, ...context },
      }),
      [api.reducerPath]: api.reducer,
      confirmPopup,
    },
    middleware: (defaults) => defaults().concat(api.middleware),
  });
  render(
    <Provider store={store}>
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <SupportAccess platform={!tenantid} />
      </ThemeProvider>
    </Provider>
  );
}

const base = 'http://localhost:5000/api/security/support-access';
const grant = {
  id: caseId,
  caseId,
  schoolId: account,
  operatorId: session.profile.sub,
  readCount: 0,
  expiresAtUtc: new Date(Date.now() + 1800000).toISOString(),
};

it('hides support without permission or with a different school', () => {
  view({});
  view({ accountMode: 'tenant', tenantId: caseId, canManageSchoolDiagnostics: true }, account);
  expect(screen.queryByText(action)).toBeNull();
});

it('checks approved setup with a private request and clears results on refresh', async () => {
  mswServer.use(
    http.get(`${base  }/mine`, () => HttpResponse.json([grant])),
    http.post(`${base  }/${  caseId  }/diagnostics`, ({ request }) => {
      expect(request.headers.get('authorization')).toBe('Bearer fixture-only');
      return HttpResponse.json({
        setupCompleted: true,
        academicStructureReady: false,
        expiresAtUtc: grant.expiresAtUtc,
      });
    })
  );
  view({ canRequestSchoolDiagnostics: true });
  fireEvent.click(screen.getByText(action));
  fireEvent.click(await screen.findByText('Check setup'));
  await screen.findByText(/Setup complete\. Academic structure pending/);
  fireEvent.click(screen.getByText('Refresh'));
  expect(screen.queryByText(/Setup complete\./)).toBeNull();
});

it('lets the school revoke and keeps the history visible', async () => {
  let revoked = false;
  mswServer.use(
    http.get(`${base  }/school`, () =>
      HttpResponse.json([{ ...grant, revokedAtUtc: revoked ? new Date().toISOString() : null }])
    ),
    http.post(`${base  }/${  caseId  }/revoke`, () => {
      revoked = true;
      return new HttpResponse(null, { status: 204 });
    })
  );
  view({ accountMode: 'tenant', tenantId: account, canManageSchoolDiagnostics: true }, account);
  fireEvent.click(screen.getByText(action));
  fireEvent.click(await screen.findByText('Revoke access'));
  await screen.findByText(/Revoked/);
  expect(screen.queryByText('Revoke access')).toBeNull();
});
