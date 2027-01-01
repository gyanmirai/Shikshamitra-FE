import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { vi, it, expect, afterEach } from 'vitest';
import NextAuthSessionProvider from 'src/app/providers';
import { act, render, cleanup, waitFor } from '@testing-library/react';

import { api } from '../service';
import authReducer from './authSlice';
import LoadSession from './load-session';
import globalState from '../globalState/globalSlice';
import { clearCachedAuthSession } from '../session-cache';
import { openLibraryApi } from '../library/LibraryDataSearch';

const route = vi.hoisted(() => ({ segments: ['(auth-route)', 'dashboard'] }));
vi.mock('next/navigation', () => ({
  usePathname: () => '/dashboard',
  useSelectedLayoutSegments: () => route.segments,
}));

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  route.segments = ['(auth-route)', 'dashboard'];
  cleanup();
  clearCachedAuthSession();
  vi.unstubAllGlobals();
});

function mountSession() {
  const store = configureStore({
    reducer: {
      auth: authReducer,
      globalState,
      [api.reducerPath]: api.reducer,
      [openLibraryApi.reducerPath]: openLibraryApi.reducer,
    },
    middleware: (defaults) => defaults().concat(api.middleware, openLibraryApi.middleware),
  });
  let sessions = 0;
  let contexts = 0;
  const grant = { name: 'ShikshaMitra.Module.Students', isGranted: true };
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
    const url = input instanceof Request ? input.url : String(input);
    if (url.endsWith('/session')) {
      sessions += 1;
      return Response.json({
        accessToken: 'current-token',
        profile: { sub: 'teacher', tenantid: 'school', role: 'admin' },
      });
    }
    if (url.includes('/host/session-context')) {
      contexts += 1;
      return Response.json({
        accountMode: 'tenant', tenantId: 'school', setupCompleted: true,
        canViewTenants: false, canCreateTenants: false,
        canUpdateTenants: false, canManageTenantStatus: false,
        permissions: contexts === 1 ? [grant] : [],
      });
    }
    throw new Error('Unexpected session request');
  }));

  render(
    <Provider store={store}>
      <NextAuthSessionProvider>
        <LoadSession />
      </NextAuthSessionProvider>
    </Provider>
  );
  return { store, grant, sessionCount: () => sessions, contextCount: () => contexts };
}

it('checks effective permissions on return through the installed NextAuth provider', async () => {
  const { store, grant, sessionCount, contextCount } = mountSession();
  await waitFor(() => expect(store.getState().auth.permissions).toEqual([grant]));
  const beforeResume = sessionCount();
  await act(async () => { document.dispatchEvent(new Event('visibilitychange')); });
  await waitFor(() => expect(store.getState().auth.permissions).toEqual([]));
  await waitFor(() => expect(store.getState().auth.permissionsInitialized).toBe(true));
  expect(store.getState().auth.isAuthenticated).toBe(true);
  expect(sessionCount()).toBeGreaterThan(beforeResume);
  expect(contextCount()).toBe(3);
});

it('rechecks an active private tab and stops periodic requests after inactivity', async () => {
  const { store, grant, contextCount, sessionCount } = mountSession();
  await waitFor(() => expect(store.getState().auth.permissions).toEqual([grant]));
  vi.useFakeTimers();
  await act(async () => { document.dispatchEvent(new Event('keydown')); });
  await act(async () => { await vi.advanceTimersByTimeAsync(299_999); });
  expect(contextCount()).toBe(1);
  await act(async () => { await vi.advanceTimersByTimeAsync(1); });
  expect(store.getState().auth.permissions).toEqual([]);
  expect(contextCount()).toBe(3);
  await act(async () => { await vi.advanceTimersByTimeAsync(60_001); });
  const idleSessions = sessionCount();
  await act(async () => { await vi.advanceTimersByTimeAsync(900_000); });
  expect(sessionCount()).toBe(idleSessions);
});

it('keeps checking under continuous activity without restarting the interval on each input', async () => {
  const { store, grant, contextCount } = mountSession();
  await waitFor(() => expect(store.getState().auth.permissions).toEqual([grant]));
  vi.useFakeTimers();
  await act(async () => { document.dispatchEvent(new Event('wheel')); });
  await act(async () => { await vi.advanceTimersByTimeAsync(260_000); });
  await act(async () => { document.dispatchEvent(new Event('pointerdown')); });
  await act(async () => { await vi.advanceTimersByTimeAsync(40_000); });
  expect(contextCount()).toBe(3);
  await act(async () => { await vi.advanceTimersByTimeAsync(300_000); });
  expect(contextCount()).toBe(4);
  expect(store.getState().auth.permissions).toEqual([]);
});

it.each(['hidden', 'public'])('does not poll a %s tab', async (mode) => {
  if (mode === 'public') route.segments = ['(public-route)', 'admission-inquiry'];
  const { sessionCount, contextCount, store } = mountSession();
  await waitFor(() => expect(sessionCount()).toBeGreaterThan(0));
  if (mode === 'hidden') await waitFor(() => expect(store.getState().auth.permissionsInitialized).toBe(true));
  vi.useFakeTimers();
  await act(async () => { document.dispatchEvent(new Event('pointerdown')); });
  if (mode === 'hidden') {
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    await act(async () => { document.dispatchEvent(new Event('visibilitychange')); });
  }
  const before = sessionCount();
  await act(async () => { await vi.advanceTimersByTimeAsync(600_000); });
  expect(sessionCount()).toBe(before);
  expect(contextCount()).toBe(mode === 'public' ? 0 : 1);
});
