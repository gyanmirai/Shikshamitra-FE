import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { hrPaths, hrPermissions } from 'src/constants/hr-menus';
import { act, render, cleanup, waitFor } from '@testing-library/react';
import { vi, it, expect, describe, afterEach, beforeEach } from 'vitest';

import { api } from '../service';
import LoadSession from './load-session';
import { yearApi } from '../year/yearApi';
import { userScopeApi } from '../userScope/userScopeApi';
import { clearCachedAuthSession } from '../session-cache';
import { openLibraryApi } from '../library/LibraryDataSearch';
import globalStateReducer, { setCurrentYear } from '../globalState/globalSlice';
import { resetSessionRecovery, SESSION_EXPIRED_LOGIN } from './session-recovery';
import authReducer, {
  setUser,
  loadUser,
  setPermissions,
  retrySessionInitialization,
} from './authSlice';

type TestSession = {
  accessToken?: string;
  profile?: { sub: string; tenantid: string; role: string | string[] };
  error?: string;
};

const auth = vi.hoisted(() => ({
  session: null as TestSession | null,
  status: 'authenticated' as 'authenticated' | 'unauthenticated' | 'loading',
  segments: ['(auth-route)', 'dashboard'],
  signOut: vi.fn(),
}));

vi.mock('next-auth/react', () => ({
  getSession: async () => auth.session,
  useSession: () => ({ data: auth.session, status: auth.status }),
  signOut: (...args: unknown[]) => auth.signOut(...args),
}));
vi.mock('next/navigation', () => ({
  useSelectedLayoutSegments: () => auth.segments,
}));

const staffSession = (accessToken = 'current-token'): TestSession => ({
  accessToken,
  profile: { sub: 'user-1', tenantid: 'school-1', role: 'admin' },
});
const schoolContext = {
  accountMode: 'tenant',
  tenantId: 'school-1',
  setupCompleted: true,
  canManageSetup: false,
  canViewTenants: false,
  canCreateTenants: false,
  canUpdateTenants: false,
  canManageTenantStatus: false,
};
const effectivePermissions = [{ name: 'ShikshaMitra.Module.Students', isGranted: true }];
const verifiedSchool = { ...schoolContext, permissions: effectivePermissions };
const jsonResponse = (value: unknown, status = 200) =>
  new Response(JSON.stringify(value), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
const createStore = () =>
  configureStore({
    reducer: {
      auth: authReducer,
      globalState: globalStateReducer,
      [api.reducerPath]: api.reducer,
      [openLibraryApi.reducerPath]: openLibraryApi.reducer,
    },
    middleware: (defaults) => defaults().concat(api.middleware, openLibraryApi.middleware),
  });
const renderSession = (store = createStore()) => {
  const tree = () => (
    <Provider store={store}>
      <LoadSession />
    </Provider>
  );
  const view = render(tree());
  return { ...view, store, redraw: () => view.rerender(tree()) };
};

it.each([
  { page: 'Run Payroll', module: 'hr', path: ['(Payroll-Management)', 'payroll', 'run-payroll'] },
  { page: 'Overview', module: 'hr', path: ['payroll'] },
  { page: 'Attendance', module: 'hr', path: ['attendance-tracking'] },
  { page: 'Assignments', module: 'hr', path: ['(Policies)', 'assignments'] },
  { page: 'Concessions', module: 'finance', path: ['concession'] },
  ...['collection', 'refund', 'concession', 'proration'].map((kind) => ({
    page: `${kind} policy`, module: 'finance', path: ['(Policies)', `${kind}-policy`],
  })),
  { page: 'Receipts', module: 'finance', path: ['invoice-receipt'] },
  { page: 'Adjustments', module: 'finance', path: ['adjustments'] },
  { page: 'Refunds', module: 'finance', path: ['fee-refund'] },
  { page: 'Collections', module: 'finance', path: ['fee-collection'] },
])('starts the $page academic context while account verification is pending', async ({ path, module }) => {
  auth.session = staffSession();
  auth.status = 'authenticated';
  auth.segments = ['(auth-route)', module, ...path];
  let finishContext!: (response: Response) => void;
  const context = new Promise<Response>((resolve) => { finishContext = resolve; });
  const contextReads: string[] = [];
  const fullFinanceEntry = path.includes('invoice-receipt') || path.includes('adjustments') || path.includes('concession');
  vi.stubGlobal('fetch', vi.fn(async (input: Request | string, init?: RequestInit) => {
    const request = input instanceof Request ? input : new Request(input, init);
    const { pathname } = new URL(request.url);
    if (pathname.endsWith('/host/session-context')) return context;

    expect(request.headers.get('Authorization')).toBe('Bearer current-token');
    if (pathname.endsWith('/user-scope-hierarchy')) {
      expect(new URL(request.url).searchParams.get('yearsOnly')).toBe(fullFinanceEntry ? null : 'true');
    }
    contextReads.push(pathname);
    return jsonResponse({ items: [], userId: 'user-1' });
  }));

  const { store, redraw } = renderSession();
  try {
    await waitFor(() => expect(contextReads).toEqual(expect.arrayContaining([
      expect.stringMatching(/\/api\/app\/academic-year$/),
      expect.stringMatching(/\/api\/app\/user-scope\/user-scope-hierarchy$/),
      ...(fullFinanceEntry ? [expect.stringMatching(/\/api\/app\/education-board$/)] : []),
    ])));
    expect(contextReads).toHaveLength(fullFinanceEntry ? 3 : 2);
    expect(store.getState().auth.permissionsInitialized).toBe(false);
    if (module === 'finance' && !fullFinanceEntry) {
      const nextPolicy = path.includes('proration-policy') ? 'refund-policy' : 'proration-policy';
      auth.segments = ['(auth-route)', 'finance', '(Policies)', nextPolicy];
      redraw();
      expect(contextReads).toHaveLength(2);
      expect(store.getState().auth.permissionsInitialized).toBe(false);
    }
  } finally {
    finishContext(jsonResponse(verifiedSchool));
  }
  await waitFor(() => expect(store.getState().auth.permissionsInitialized).toBe(true));
});
const requestStage = (input: RequestInfo | URL) => {
  const url = input instanceof Request ? input.url : String(input);
  if (url.includes('/host/session-context')) return 'context';
  throw new Error(`Unexpected bootstrap request: ${url}`);
};
const successfulResponse = (input: RequestInfo | URL) => {
  requestStage(input);
  return jsonResponse(verifiedSchool);
};

beforeEach(() => {
    resetSessionRecovery();
    window.sessionStorage.clear();
  auth.session = staffSession();
  auth.status = 'authenticated';
  auth.segments = ['(auth-route)', 'dashboard'];
  auth.signOut.mockReset();
  auth.signOut.mockResolvedValue({ url: '/login' });
  clearCachedAuthSession();
});

afterEach(() => {
    resetSessionRecovery();
  cleanup();
  clearCachedAuthSession();
  vi.unstubAllGlobals();
});

it('starts the scoped summary once after live access but before the attendance table mounts', async () => {
  auth.segments = ['(auth-route)', 'hr', 'attendance-tracking'];
  window.history.replaceState(null, '', hrPaths.attendance.attendanceTracking);
  let finish!: (response: Response) => void;
  const context = new Promise<Response>((resolve) => {
    finish = resolve;
  });
  const requests: URL[] = [];
  vi.stubGlobal('fetch', vi.fn(async (input: Request | string) => {
    const url = new URL(input instanceof Request ? input.url : input, window.location.origin);
    if (url.pathname.endsWith('/host/session-context')) return context;
    if (url.pathname.endsWith('/academic-year'))
      return jsonResponse({ items: [{ id: 'year', startDate: '2020-01-01', endDate: '2100-12-31' }] });
    if (url.pathname.endsWith('/user-scope-hierarchy'))
      return jsonResponse({ userId: 'user-1', accessibleHierarchy: [{ academicYearId: 'year' }] });
    requests.push(url);
    return jsonResponse({ items: [], totalCount: 0 });
  }));
  const { store } = renderSession();
  const scope = { userId: 'user-1', cacheTenantId: 'school-1', yearsOnly: true };
  try {
    await waitFor(() => {
      expect(yearApi.endpoints.getYear.select(undefined)(store.getState()).isSuccess).toBe(true);
      expect(userScopeApi.endpoints.getUserScopeHierarchy.select(scope)(store.getState()).isSuccess).toBe(true);
    });
    expect(requests).toHaveLength(0);
    const permissions = [
      hrPermissions.root,
      hrPermissions.attendance.root,
      `${hrPermissions.attendance.attendanceTracking}.View`,
    ].map((name) => ({ name, isGranted: true }));
    finish(jsonResponse({ ...schoolContext, permissions }));
    await waitFor(() => expect(store.getState().auth.isAuthenticated).toBe(true));
    await waitFor(() => expect(requests).toHaveLength(1));
    expect(requests[0].pathname).toMatch(/\/api\/hr\/attendance\/register\/grouped$/);
    expect(requests[0].searchParams.get('academicYearId')).toBe('year');
    expect(requests[0].searchParams.get('includeDays')).toBe('false');
    expect(requests[0].searchParams.get('maxResultCount')).toBe('50');
  } finally {
    window.history.replaceState(null, '', '/');
  }
});

it('leaves academic requests to the deferred header on direct approval entry', async () => {
  auth.segments = ['(auth-route)', 'hr', '(Payroll-Management)', 'payroll', 'setting', 'approval-workflow'];
  const fetch = vi.fn(successfulResponse);
  vi.stubGlobal('fetch', fetch);
  const { store } = renderSession();
  await waitFor(() => expect(store.getState().auth.permissionsInitialized).toBe(true));
  expect(fetch).toHaveBeenCalledTimes(1);
});

describe('public route session isolation', () => {
  it.each([
    ['admission-inquiry', 'anonymous'],
    ['admission-inquiry', 'valid'],
    ['admission-inquiry', 'invalid'],
    ['employee-application', 'anonymous'],
    ['employee-application', 'valid'],
    ['employee-application', 'invalid'],
  ])('does not bootstrap or sign out on %s with an %s session', async (route, sessionKind) => {
    auth.segments = ['(public-route)', route, 'fixture-token'];
    if (sessionKind === 'anonymous') {
      auth.session = null;
      auth.status = 'unauthenticated';
    } else if (sessionKind === 'invalid') {
      auth.session = { ...staffSession(), error: 'RefreshAccessTokenError' };
    }
    const fetch = vi.fn(async (input: RequestInfo | URL) => successfulResponse(input));
    vi.stubGlobal('fetch', fetch);
    renderSession();
    await act(async () => {
      await Promise.resolve();
    });
    expect(fetch).not.toHaveBeenCalled();
    expect(auth.signOut).not.toHaveBeenCalled();
  });

  it('still clears private state after the session becomes unauthenticated on a public route', () => {
    auth.segments = ['(public-route)', 'admission-inquiry', 'fixture-token'];
    auth.session = null;
    auth.status = 'unauthenticated';
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const store = createStore();
    store.dispatch(setUser(staffSession().profile));
    store.dispatch(setPermissions(effectivePermissions));
    store.dispatch(setCurrentYear({ id: 'private-year' }));
    renderSession(store);
    expect(store.getState().auth).toMatchObject({
      user: null,
      isAuthenticated: false,
      permissions: [],
    });
    expect(store.getState().globalState.currentYear).toEqual({});
    expect(fetch).not.toHaveBeenCalled();
    expect(auth.signOut).not.toHaveBeenCalled();
  });
});

describe('returning to a private tab', () => {
  const resume = (redraw: () => void) => {
    document.dispatchEvent(new Event('visibilitychange'));
    auth.session = staffSession();
    redraw();
  };

  it('revokes cached data after grants change without a token or role change', async () => {
    const reduced = { ...schoolContext, permissions: [] };
    const fetch = vi.fn().mockResolvedValueOnce(jsonResponse(verifiedSchool))
      .mockImplementation(() => jsonResponse(reduced));
    vi.stubGlobal('fetch', fetch);
    const { store, redraw } = renderSession();
    await waitFor(() => expect(store.getState().auth.permissions).toEqual(effectivePermissions));
    await act(async () => {
      await store.dispatch(yearApi.util.upsertQueryData('getYear', undefined, [{ id: 'previous-year' }]));
    });
    resume(redraw);
    await waitFor(() => expect(store.getState().auth.permissions).toEqual([]));
    await waitFor(() => expect(store.getState().auth.permissionsInitialized).toBe(true));
    expect(store.getState()[api.reducerPath].queries).toEqual({});
    expect(auth.signOut).not.toHaveBeenCalled();
  });

  it('shares the pending verification across duplicate session notifications', async () => {
    let finish!: (response: Response) => void;
    const pending = new Promise<Response>((resolve) => { finish = resolve; });
    const fetch = vi.fn().mockResolvedValueOnce(jsonResponse(verifiedSchool)).mockReturnValue(pending);
    vi.stubGlobal('fetch', fetch);
    const { store, redraw } = renderSession();
    await waitFor(() => expect(store.getState().auth.permissionsInitialized).toBe(true));
    resume(redraw);
    auth.session = staffSession();
    redraw();
    expect(fetch).toHaveBeenCalledTimes(2);
    await act(async () => finish(jsonResponse(verifiedSchool)));
    expect(store.getState().auth.permissions).toEqual(effectivePermissions);
  });

  it('clears stale grants when verification and the retry both fail', async () => {
    const fetch = vi.fn().mockResolvedValueOnce(jsonResponse(verifiedSchool))
      .mockImplementation(() => jsonResponse({}, 503));
    vi.stubGlobal('fetch', fetch);
    const { store, redraw } = renderSession();
    await waitFor(() => expect(store.getState().auth.permissions).toEqual(effectivePermissions));
    resume(redraw);
    await waitFor(() => expect(store.getState().auth.initializationError).toBeTruthy());
    expect(store.getState().auth.permissions).toEqual([]);
    expect(store.getState().auth.user).toBeNull();
    expect(auth.signOut).not.toHaveBeenCalled();
  });

  it('ignores a late denial after moving to a public page', async () => {
    let finish!: (response: Response) => void;
    const pending = new Promise<Response>((resolve) => { finish = resolve; });
    const fetch = vi.fn().mockResolvedValueOnce(jsonResponse(verifiedSchool)).mockReturnValue(pending);
    vi.stubGlobal('fetch', fetch);
    const { store, redraw } = renderSession();
    await waitFor(() => expect(store.getState().auth.permissionsInitialized).toBe(true));
    resume(redraw);
    auth.segments = ['(public-route)', 'admission-inquiry'];
    redraw();
    expect(fetch.mock.calls[1][1].signal.aborted).toBe(true);
    await act(async () => finish(jsonResponse({}, 401)));
    expect(auth.signOut).not.toHaveBeenCalled();
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('keeps the active workspace when the backend confirms the same access', async () => {
    const fetch = vi.fn(successfulResponse);
    vi.stubGlobal('fetch', fetch);
    const { store, redraw } = renderSession();
    await waitFor(() => expect(store.getState().auth.permissionsInitialized).toBe(true));
    store.dispatch(setCurrentYear({ id: 'current-year' }));
    await act(async () => resume(redraw));
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(store.getState().globalState.currentYear).toMatchObject({ id: 'current-year' });
    expect(store.getState().auth.permissions).toEqual(effectivePermissions);
    expect(store.getState().auth.loading).toBe(false);
  });
});

describe('role changes within one school', () => {
  const sessionWithRoles = (role: string | string[], accessToken: string) => ({
    accessToken,
    profile: { sub: 'user-1', tenantid: 'school-1', role },
  });

  it('drops grants and cached records before verifying the remaining roles', async () => {
    let finish!: (response: Response) => void;
    const pending = new Promise<Response>((resolve) => { finish = resolve; });
    const fetch = vi.fn().mockResolvedValueOnce(jsonResponse(verifiedSchool)).mockReturnValueOnce(pending);
    vi.stubGlobal('fetch', fetch);
    auth.session = sessionWithRoles(['admin', 'finance'], 'before');
    const { store, redraw } = renderSession();
    await waitFor(() => expect(store.getState().auth.permissions).toEqual(effectivePermissions));
    await act(async () => {
      store.dispatch(setCurrentYear({ id: 'private-year' }));
      await store.dispatch(yearApi.util.upsertQueryData('getYear', undefined, [{ id: 'private-year' }]));
    });
    expect(Object.keys(store.getState()[api.reducerPath].queries)).toHaveLength(1);
    auth.session = sessionWithRoles('admin', 'after');
    redraw();
    expect(store.getState().auth.permissionsInitialized).toBe(false);
    expect(store.getState().auth.permissions).toEqual([]);
    expect(store.getState().globalState.currentYear).toEqual({});
    expect(store.getState()[api.reducerPath].queries).toEqual({});
    finish(jsonResponse({ ...schoolContext, permissions: [] }));
    await waitFor(() => expect(store.getState().auth.permissionsInitialized).toBe(true));
    expect(store.getState().auth.permissions).toEqual([]);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('clears the previous role on public routes without requesting private data', async () => {
    const fetch = vi.fn(successfulResponse);
    vi.stubGlobal('fetch', fetch);
    auth.session = sessionWithRoles(['admin', 'finance'], 'before');
    const { store, redraw } = renderSession();
    await waitFor(() => expect(store.getState().auth.permissions).toEqual(effectivePermissions));

    auth.segments = ['(public-route)', 'admission-inquiry', 'fixture-token'];
    auth.session = sessionWithRoles('admin', 'after');
    redraw();
    expect(store.getState().auth.user).toBeNull();
    expect(store.getState().auth.permissions).toEqual([]);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(auth.signOut).not.toHaveBeenCalled();
  });

  it('keeps the verified context when a refreshed token only reorders roles', async () => {
    const fetch = vi.fn(successfulResponse);
    vi.stubGlobal('fetch', fetch);
    auth.session = sessionWithRoles(['admin', 'finance'], 'before');
    const { store, redraw } = renderSession();
    await waitFor(() => expect(store.getState().auth.permissionsInitialized).toBe(true));
    auth.session = sessionWithRoles(['finance', 'admin', 'admin'], 'after');
    redraw();
    expect(store.getState().auth.permissions).toEqual(effectivePermissions);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});

describe('private session validity', () => {
  it.each(['missing token', 'refresh error'])(
    'clears private state and signs out once for %s',
    async (kind) => {
      auth.session =
        kind === 'missing token'
          ? { profile: staffSession().profile }
          : { ...staffSession(), error: 'RefreshAccessTokenError' };
      const fetch = vi.fn();
      vi.stubGlobal('fetch', fetch);
      const store = createStore();
      store.dispatch(setUser(staffSession().profile));
      store.dispatch(setPermissions(effectivePermissions));
      store.dispatch(setCurrentYear({ id: 'private-year' }));
      const { redraw } = renderSession(store);
      await waitFor(() => expect(auth.signOut).toHaveBeenCalledOnce());
      expect(auth.signOut).toHaveBeenCalledWith({ callbackUrl: SESSION_EXPIRED_LOGIN });
      expect(store.getState().auth).toMatchObject({
        user: null,
        isAuthenticated: false,
        permissions: [],
        sessionContext: null,
      });
      expect(store.getState().globalState.currentYear).toEqual({});
      expect(fetch).not.toHaveBeenCalled();

      auth.session = { ...auth.session };
      redraw();
      await act(async () => {
        await Promise.resolve();
      });
      expect(auth.signOut).toHaveBeenCalledOnce();
    }
  );

  it('does not clear private state, bootstrap or sign out while the session is loading', async () => {
    auth.session = null;
    auth.status = 'loading';
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const store = createStore();
    store.dispatch(setUser(staffSession().profile));
    store.dispatch(setPermissions(effectivePermissions));
    store.dispatch(setCurrentYear({ id: 'private-year' }));
    renderSession(store);
    await act(async () => {
      await Promise.resolve();
    });
    expect(store.getState().auth.user).toEqual(staffSession().profile);
    expect(store.getState().auth.permissions).toEqual(effectivePermissions);
    expect(store.getState().globalState.currentYear).toEqual({ id: 'private-year' });
    expect(fetch).not.toHaveBeenCalled();
    expect(auth.signOut).not.toHaveBeenCalled();
  });
});

describe('session initialization recovery', () => {
  it('reinitializes an admin after an independent account-context refresh fails and retry is requested', async () => {
    let failing = false;
    const fetch = vi.fn(async (input: RequestInfo | URL) => {
      if (failing && requestStage(input) === 'context') return jsonResponse({}, 500);
      return successfulResponse(input);
    });
    vi.stubGlobal('fetch', fetch);
    const { store } = renderSession();
    await waitFor(() => expect(store.getState().auth.isAuthenticated).toBe(true));

    failing = true;
    await act(async () => {
      await store.dispatch(loadUser(staffSession()));
    });
    expect(store.getState().auth.initializationError).toBeTruthy();
    expect(store.getState().auth.isAuthenticated).toBe(false);
    expect(auth.signOut).not.toHaveBeenCalled();

    failing = false;
    act(() => {
      store.dispatch(retrySessionInitialization());
    });
    await waitFor(() => expect(store.getState().auth.isAuthenticated).toBe(true));
    expect(store.getState().auth.initializationError).toBeNull();
    expect(store.getState().auth.permissions).toEqual(effectivePermissions);
    expect(fetch.mock.calls.filter(([input]) => requestStage(input) === 'context')).toHaveLength(3);
    expect(auth.signOut).not.toHaveBeenCalled();
  });

  it.each([
    ['context', 'server'],
    ['context', 'network'],
    ['context', 'forbidden'],
    ['context', 'malformed'],
    ['context', 'missing permissions'],
  ])(
    'keeps a %s %s failure closed and recovers after retry without signing out',
    async (stage, kind) => {
      let failing = true;
      const fetch = vi.fn(async (input: RequestInfo | URL) => {
        if (failing && requestStage(input) === stage) {
          if (kind === 'network') throw new TypeError('Network unavailable');
          if (kind === 'missing permissions') return jsonResponse(schoolContext);
          if (kind === 'malformed') return jsonResponse({ accountMode: 'tenant' });
          return jsonResponse({ errorCode: 'AccessDenied' }, kind === 'forbidden' ? 403 : 500);
        }
        return successfulResponse(input);
      });
      vi.stubGlobal('fetch', fetch);
      const { store } = renderSession();
      await waitFor(() => expect(store.getState().auth.initializationError).toBeTruthy());
      expect(store.getState().auth).toMatchObject({
        user: null,
        isAuthenticated: false,
        permissions: [],
        sessionContext: null,
      });
      expect(auth.signOut).not.toHaveBeenCalled();

      failing = false;
      act(() => {
        store.dispatch(retrySessionInitialization());
      });
      await waitFor(() => expect(store.getState().auth.isAuthenticated).toBe(true));
      expect(store.getState().auth.initializationError).toBeNull();
      expect(store.getState().auth.permissions).toEqual(effectivePermissions);
      expect(store.getState().auth.sessionContext).toEqual(schoolContext);
      expect(auth.signOut).not.toHaveBeenCalled();
    }
  );

  it.each([
    ['context', 401, undefined, SESSION_EXPIRED_LOGIN],
    ['context', 403, 'TENANT_INACTIVE', '/login?reason=tenant-inactive'],
  ])(
    'invalidates the current session for %s %s %s',
    async (stage, status, errorCode, callbackUrl) => {
      vi.stubGlobal(
        'fetch',
        vi.fn(async (input: RequestInfo | URL) =>
          requestStage(input) === stage
            ? jsonResponse({ errorCode }, Number(status))
            : successfulResponse(input)
        )
      );
      const { store } = renderSession();
      await waitFor(() => expect(auth.signOut).toHaveBeenCalledOnce());
      expect(auth.signOut).toHaveBeenCalledWith(expect.objectContaining({ callbackUrl }));
      expect(store.getState().auth).toMatchObject({
        user: null,
        isAuthenticated: false,
        permissions: [],
        sessionContext: null,
      });
    }
  );
});

describe('obsolete session initialization', () => {
  it('ignores a first account attempt after switching away and back to the same account and token', async () => {
    let resolveFirst!: (response: Response) => void;
    let resolveOther!: (response: Response) => void;
    const firstResponse = new Promise<Response>((resolve) => {
      resolveFirst = resolve;
    });
    const otherResponse = new Promise<Response>((resolve) => {
      resolveOther = resolve;
    });
    const obsoleteSignals: (AbortSignal | null | undefined)[] = [];
    let firstAccountAttempt = true;
    const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const token = new Headers(init?.headers).get('Authorization');
      if (requestStage(input) === 'context') {
        if (token === 'Bearer account-a' && firstAccountAttempt) {
          firstAccountAttempt = false;
          obsoleteSignals.push(init?.signal);
          return firstResponse;
        }
        if (token === 'Bearer account-b') {
          obsoleteSignals.push(init?.signal);
          return otherResponse;
        }
      }
      return successfulResponse(input);
    });
    vi.stubGlobal('fetch', fetch);
    auth.session = staffSession('account-a');
    const { store, redraw } = renderSession();
    expect(fetch.mock.calls.map(([input]) => requestStage(input))).toEqual(['context']);

    auth.session = {
      accessToken: 'account-b',
      profile: { sub: 'other-user', tenantid: 'other-school', role: 'admin' },
    };
    redraw();
    expect(fetch.mock.calls.map(([input]) => requestStage(input))).toEqual([
      'context', 'context',
    ]);
    auth.session = staffSession('account-a');
    redraw();
    await waitFor(() => expect(store.getState().auth.isAuthenticated).toBe(true));
    expect(obsoleteSignals).toHaveLength(2);
    expect(obsoleteSignals.every((signal) => signal?.aborted)).toBe(true);
    expect(fetch.mock.calls.slice(0, 2).every(([, init]) => init?.signal?.aborted)).toBe(true);

    await act(async () => {
      resolveFirst(jsonResponse({}, 401));
      resolveOther(jsonResponse({}, 401));
    });
    expect(auth.signOut).not.toHaveBeenCalled();
    expect(store.getState().auth.user).toEqual(staffSession('account-a').profile);
    expect(store.getState().auth.isAuthenticated).toBe(true);
    expect(store.getState().auth.initializationError).toBeNull();
  });

  it.each(['token', 'tenant'])(
    'ignores an old employee 401 after the same user changes %s',
    async (change) => {
      let resolveOldEmployee!: (response: Response) => void;
      const oldEmployeeResponse = new Promise<Response>((resolve) => {
        resolveOldEmployee = resolve;
      });
      let oldEmployeeSignal: AbortSignal | null | undefined;
      const nextTenant = change === 'tenant' ? 'school-2' : 'school-1';
      const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = input instanceof Request ? input.url : String(input);
        const token = new Headers(init?.headers).get('Authorization');
        if (url.includes('/employees/me')) {
          if (token === 'Bearer old-token') {
            oldEmployeeSignal = init?.signal;
            return oldEmployeeResponse;
          }
          return jsonResponse({ id: 'employee-new' });
        }
        requestStage(input);
        return jsonResponse({
          ...verifiedSchool,
          tenantId: token === 'Bearer old-token' ? 'school-1' : nextTenant,
        });
      });
      vi.stubGlobal('fetch', fetch);
      auth.session = {
        accessToken: 'old-token',
        profile: { sub: 'user-1', tenantid: 'school-1', role: 'teacher' },
      };
      const { store, redraw } = renderSession();
      await waitFor(() => expect(oldEmployeeSignal).toBeDefined());
      auth.session = {
        accessToken: 'new-token',
        profile: { sub: 'user-1', tenantid: nextTenant, role: 'teacher' },
      };
      redraw();
      await waitFor(() => expect(store.getState().auth.employee).toEqual({ id: 'employee-new' }));
      expect(oldEmployeeSignal?.aborted).toBe(true);

      await act(async () => {
        resolveOldEmployee(jsonResponse({}, 401));
      });
      expect(auth.signOut).not.toHaveBeenCalled();
      expect(store.getState().auth.user?.tenantid).toBe(nextTenant);
      expect(store.getState().auth.employee).toEqual({ id: 'employee-new' });
      expect(store.getState().auth.isAuthenticated).toBe(true);
    }
  );

  it('ignores an old token 401 after the same identity receives a new token', async () => {
    let resolveOld!: (response: Response) => void;
    const oldResponse = new Promise<Response>((resolve) => {
      resolveOld = resolve;
    });
    let oldSignal: AbortSignal | null | undefined;
    const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const token = new Headers(init?.headers).get('Authorization');
      if (token === 'Bearer old-token' && requestStage(input) === 'context') {
        oldSignal = init?.signal;
        return oldResponse;
      }
      return successfulResponse(input);
    });
    vi.stubGlobal('fetch', fetch);
    auth.session = staffSession('old-token');
    const { store, redraw } = renderSession();
    expect(fetch.mock.calls.map(([input]) => requestStage(input))).toEqual(['context']);
    auth.session = staffSession('new-token');
    redraw();
    await waitFor(() => expect(store.getState().auth.isAuthenticated).toBe(true));
    expect(oldSignal?.aborted).toBe(true);

    await act(async () => {
      resolveOld(jsonResponse({}, 401));
    });
    expect(auth.signOut).not.toHaveBeenCalled();
    expect(store.getState().auth.isAuthenticated).toBe(true);
    expect(store.getState().auth.initializationError).toBeNull();
  });

  it.each([401, 500])(
    'ignores an in-flight %s after opening a public route and can resume private navigation',
    async (status) => {
      let resolveOld!: (response: Response) => void;
      const oldResponse = new Promise<Response>((resolve) => {
        resolveOld = resolve;
      });
      let oldSignal: AbortSignal | null | undefined;
      let firstRequest = true;
      const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        if (firstRequest) {
          firstRequest = false;
          oldSignal = init?.signal;
          return oldResponse;
        }
        return successfulResponse(input);
      });
      vi.stubGlobal('fetch', fetch);
      const { store, redraw } = renderSession();
      expect(fetch.mock.calls.map(([input]) => requestStage(input))).toEqual(['context']);
      auth.segments = ['(public-route)', 'admission-inquiry', 'fixture-token'];
      redraw();
      expect(oldSignal?.aborted).toBe(true);
      await act(async () => {
        resolveOld(jsonResponse({}, status));
      });
      expect(fetch.mock.calls.map(([input]) => requestStage(input))).toEqual(['context']);
      expect(auth.signOut).not.toHaveBeenCalled();

      auth.segments = ['(auth-route)', 'dashboard'];
      redraw();
      await waitFor(() => expect(store.getState().auth.isAuthenticated).toBe(true));
      expect(store.getState().auth.initializationError).toBeNull();
      expect(auth.signOut).not.toHaveBeenCalled();
    }
  );

  it('aborts bootstrap on unmount and ignores its late unauthorized response', async () => {
    let resolveOld!: (response: Response) => void;
    const oldResponse = new Promise<Response>((resolve) => {
      resolveOld = resolve;
    });
    let oldSignal: AbortSignal | null | undefined;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
        oldSignal = init?.signal;
        return oldResponse;
      })
    );
    const { unmount } = renderSession();
    unmount();
    expect(oldSignal?.aborted).toBe(true);
    await act(async () => {
      resolveOld(jsonResponse({}, 401));
    });
    expect(auth.signOut).not.toHaveBeenCalled();
  });
});
