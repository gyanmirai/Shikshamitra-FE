import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { vi, it, expect, afterEach } from 'vitest';
import { render, screen, waitFor, cleanup } from '@testing-library/react';

import { api } from '../service';
import authReducer from './authSlice';
import LoadSession from './load-session';
import { useGetShiftsQuery } from '../shiftManagement/shift-management-api';
import { markInitialSession, clearCachedAuthSession } from '../session-cache';

const auth = vi.hoisted(() => ({
  status: 'authenticated',
  lookup: vi.fn(),
  session: {
    accessToken: 'tenant-a',
    profile: { sub: 'same-user', tenantid: 'tenant-a', role: 'admin', exp: 0 },
  },
}));
vi.mock('next-auth/react', () => ({
  getSession: async () => {
    auth.lookup();
    return auth.session;
  },
  useSession: () => ({
    data: auth.status === 'loading' ? null : auth.session,
    status: auth.status,
  }),
  signOut: vi.fn(),
}));
vi.mock('next/navigation', () => ({
  useSelectedLayoutSegments: () => ['(auth-route)'],
}));

afterEach(() => {
  cleanup();
  clearCachedAuthSession();
  auth.lookup.mockReset();
  vi.unstubAllGlobals();
});

function ShiftProbe() {
  const { data } = useGetShiftsQuery(undefined);
  return <div>{data?.items?.map((shift: { shiftName: string }) => shift.shiftName).join(',')}</div>;
}

it.each([
  ['fresh provider response', 'loading', 3600, 0],
  ['fresh direct HR entry', 'authenticated', 3600, 0],
  ['near-expiry direct HR entry', 'authenticated', 30, 1],
  ['fresh direct Academic entry', 'authenticated', 3600, 0],
  ['near-expiry direct Academic entry', 'authenticated', 30, 1],
  ['existing session props', 'authenticated', 3600, 1],
  ['nearly expired token', 'loading', 30, 1],
  ['unknown expiration', 'loading', 0, 1],
] as const)('switches tenant safely with %s', async (entry, status, ttl, lookups) => {
  clearCachedAuthSession();
  auth.status = status;
  const exp = ttl ? Math.floor(Date.now() / 1000) + ttl : 0;
  auth.session = {
    accessToken: 'tenant-a',
    profile: { sub: 'same-user', tenantid: 'tenant-a', role: 'admin', exp },
  };
  if (entry.endsWith('direct HR entry') || entry.endsWith('direct Academic entry')) markInitialSession(auth.session);
  const shiftTokens: string[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: Request | string, init?: RequestInit) => {
      const request = input instanceof Request ? input : new Request(input, init);
      const token = request.headers.get('Authorization')?.replace('Bearer ', '') ?? '';
      let body: unknown;
      if (request.url.includes('/host/session-context')) {
        body = {
          accountMode: 'tenant',
          tenantId: token,
          permissions: [],
          canViewTenants: false,
          canCreateTenants: false,
          canUpdateTenants: false,
          canManageTenantStatus: false,
          setupCompleted: true,
          canManageSetup: false,
        };
      } else if (request.url.includes('/employees/me')) {
        body = { id: token };
      } else if (request.url.includes('/app/shift-management')) {
        shiftTokens.push(token);
        body = { totalCount: 1, items: [{ id: token, shiftName: `${token} shift` }] };
      } else {
        throw new Error(`Unexpected request: ${request.url}`);
      }
      return new Response(JSON.stringify(body), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    })
  );
  const store = configureStore({
    reducer: { auth: authReducer, globalState: () => ({}), [api.reducerPath]: api.reducer },
    middleware: (defaults) => defaults().concat(api.middleware),
  });
  const tree = () => (
    <Provider store={store}>
      <LoadSession />
      {auth.status === 'authenticated' && <ShiftProbe />}
    </Provider>
  );
  const view = render(tree());
  if (status === 'loading') {
    auth.status = 'authenticated';
    view.rerender(tree());
  }
  await screen.findByText('tenant-a shift');
  expect(auth.lookup).toHaveBeenCalledTimes(lookups);
  await waitFor(() => expect(store.getState().auth.permissionsInitialized).toBe(true));

  auth.session = {
    accessToken: 'tenant-b',
    profile: { sub: 'same-user', tenantid: 'tenant-b', role: 'staff', exp },
  };
  view.rerender(tree());
  await screen.findByText('tenant-b shift');
  expect(screen.queryByText('tenant-a shift')).toBeNull();
  expect(shiftTokens.at(-1)).toBe('tenant-b');
  await waitFor(() => expect(store.getState().auth.employee).toEqual({ id: 'tenant-b' }));
  expect(auth.lookup.mock.calls.length).toBeGreaterThan(lookups);
});
