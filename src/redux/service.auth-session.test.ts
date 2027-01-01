import { toast } from 'sonner';
import { configureStore } from '@reduxjs/toolkit';
import { signOut, getSession } from 'next-auth/react';
import { it, vi, expect, describe, afterEach, beforeEach } from 'vitest';

import { api } from './service';
import { resetSessionRecovery, SESSION_EXPIRED_LOGIN, SESSION_EXPIRED_MESSAGE } from './auth/session-recovery';
import { schoolCpdApi } from './hr/school-cpd-api';
import { SESSION_EXPIRY_EVENT } from './session-draft-recovery';
import { staffSelfServiceApi } from './hr/staff-self-service-api';
import { getCachedAuthSession, clearCachedAuthSession } from './session-cache';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});
vi.mock('next-auth/react', () => ({ getSession: vi.fn(), signOut: vi.fn() }));
vi.mock('sonner', () => ({ toast: { error: vi.fn() } }));

const authProbeApi = api.injectEndpoints({
  endpoints: (builder) => ({
    authSessionResponseProbe: builder.query<unknown, { id: string; body?: unknown }>({
      query: ({ id, body }) => ({
        url: `/auth-session-response-probe/${id}`,
        ...(body ? { method: 'POST', body } : {}),
      }),
    }),
  }),
});

const buildSession = (accessToken = 'tenant-a-token') =>
  ({
    accessToken,
    profile: { sub: 'same-user', tenantid: accessToken, exp: Date.now() / 1000 + 3600 },
  }) as any;

const jsonResponse = (status: number, data: unknown) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

const verifiedContext = {
  accountMode: 'tenant', tenantId: 'tenant-a-token', setupCompleted: true,
  canViewTenants: false, canCreateTenants: false, canUpdateTenants: false, canManageTenantStatus: false,
};

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((resolveValue) => {
    resolve = resolveValue;
  });
  return { promise, resolve };
}

function createStore() {
  return configureStore({
    reducer: { [api.reducerPath]: api.reducer },
    middleware: (defaults) =>
      defaults().concat(
        () => (next) => (action) => {
          if (typeof action === 'object' && action !== null && 'type' in action) {
            dispatchedTypes.push(String(action.type));
          }
          return next(action);
        },
        api.middleware
      ),
  });
}

let store: ReturnType<typeof createStore>;
let dispatchedTypes: string[];
const mockedGetSession = vi.mocked(getSession);
const resetTypes = [
  'auth/clearUser',
  'globalState/setCurrentYear',
  'globalState/setCurrentBoard',
  'globalState/setCurrentMedium',
];

beforeEach(() => {
  resetSessionRecovery();
  window.sessionStorage.clear();
  clearCachedAuthSession();
  vi.clearAllMocks();
  mockedGetSession.mockReset();
  mockedGetSession.mockResolvedValue(buildSession());
  dispatchedTypes = [];
  store = createStore();
});

afterEach(() => {
  resetSessionRecovery();
  store.dispatch(api.util.resetApiState());
  clearCachedAuthSession();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('authentication response ownership', () => {
  it('rechecks session permissions when a current request requires enrollment', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(403, { errorCode: 'MFA_ENROLLMENT_REQUIRED' })));
    await store.dispatch(authProbeApi.endpoints.authSessionResponseProbe.initiate({ id: 'setup' }));
    expect(dispatchedTypes).toContain('auth/retrySessionInitialization');
    expect(signOut).not.toHaveBeenCalled();
  });

  it.each([
    { name: 'issued payslip', type: 'application/pdf', download: () =>
      store.dispatch(staffSelfServiceApi.endpoints.downloadMyIssuedPayslip.initiate({
        owner: 'tenant-a-token:same-user', monthYear: '2026-11',
      })) },
    { name: 'CPD workbook', type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', download: () =>
      store.dispatch(schoolCpdApi.endpoints.downloadSchoolCpdWorkbook.initiate({
        owner: 'tenant-a-token:same-user', periodId: 'synthetic-period',
      })) },
  ])('only downloads the $name while its request still belongs to the active account', async ({ type, download }) => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const createObjectURL = vi.fn(() => 'blob:synthetic-download');
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', class extends URL {
      static override createObjectURL = createObjectURL;

      static override revokeObjectURL = revokeObjectURL;
    });
    const attachment = () => {
      const response = new Response('synthetic attachment', { headers: { 'Content-Type': type } });
      vi.spyOn(response, 'blob').mockResolvedValue(new Blob(['synthetic attachment'], { type }));
      return response;
    };
    const delayed = deferred<Response>();
    const fetch = vi.fn().mockResolvedValueOnce(attachment()).mockReturnValueOnce(delayed.promise);
    vi.stubGlobal('fetch', fetch);

    await expect(download().unwrap()).resolves.toBeUndefined();
    expect(click).toHaveBeenCalledOnce();

    const pending = download();
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    expect((fetch.mock.calls[1][0] as Request).headers.get('Authorization')).toBe('Bearer tenant-a-token');
    clearCachedAuthSession();
    mockedGetSession.mockResolvedValue(buildSession('tenant-b-token'));
    await getCachedAuthSession();
    delayed.resolve(attachment());

    const result = await pending;
    expect(createObjectURL).toHaveBeenCalledOnce();
    expect(click).toHaveBeenCalledOnce();
    expect(result).toMatchObject({ error: { status: 'CUSTOM_ERROR' } });
  });

  it('does not send an invalidated session lookup anonymously or under the replacement account', async () => {
    const oldSession = deferred<ReturnType<typeof buildSession>>();
    mockedGetSession.mockReturnValueOnce(oldSession.promise);
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const pending = store.dispatch(
      authProbeApi.endpoints.authSessionResponseProbe.initiate({ id: 'old' })
    );
    await vi.waitFor(() => expect(mockedGetSession).toHaveBeenCalledOnce());

    clearCachedAuthSession();
    mockedGetSession.mockResolvedValue(buildSession('tenant-b-token'));
    await getCachedAuthSession();
    oldSession.resolve(buildSession());

    expect((await pending).error).toMatchObject({ status: 'CUSTOM_ERROR' });
    expect(fetch).not.toHaveBeenCalled();
    expect(signOut).not.toHaveBeenCalled();
    expect(toast.error).not.toHaveBeenCalled();
  });

  it.each([
    { status: 401, data: { detail: 'Expired token' } },
    { status: 403, data: { errorCode: 'TENANT_INACTIVE' } },
  ])(
    'ignores a previous tenant response with status $status after an account change',
    async ({ status, data }) => {
      const response = deferred<Response>();
      const fetch = vi.fn().mockReturnValue(response.promise);
      vi.stubGlobal('fetch', fetch);
      const pending = store.dispatch(
        authProbeApi.endpoints.authSessionResponseProbe.initiate({ id: 'old' })
      );
      await vi.waitFor(() => expect(fetch).toHaveBeenCalledOnce());
      expect((fetch.mock.calls[0][0] as Request).headers.get('Authorization')).toBe(
        'Bearer tenant-a-token'
      );

      clearCachedAuthSession();
      const replacement = buildSession('tenant-b-token');
      mockedGetSession.mockResolvedValue(replacement);
      await getCachedAuthSession();
      response.resolve(jsonResponse(status, data));

      expect((await pending).error).toMatchObject({ status, data });
      expect(signOut).not.toHaveBeenCalled();
      expect(toast.error).not.toHaveBeenCalled();
      expect(dispatchedTypes.filter((type) => resetTypes.includes(type))).toEqual([]);
      await expect(getCachedAuthSession()).resolves.toBe(replacement);
    }
  );

  it('ignores an old token response after a refreshed token replaces the cached session', async () => {
    const now = Date.now();
    const clock = vi.spyOn(Date, 'now').mockReturnValue(now);
    const response = deferred<Response>();
    const fetch = vi.fn().mockReturnValue(response.promise);
    vi.stubGlobal('fetch', fetch);
    const pending = store.dispatch(
      authProbeApi.endpoints.authSessionResponseProbe.initiate({ id: 'old-token' })
    );
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledOnce());

    clock.mockReturnValue(now + 31_000);
    mockedGetSession.mockResolvedValue(buildSession('refreshed-token'));
    await getCachedAuthSession();
    response.resolve(jsonResponse(401, { detail: 'Expired token' }));

    expect((await pending).error).toMatchObject({ status: 401 });
    expect(signOut).not.toHaveBeenCalled();
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('clears private state and signs out once after the account-context endpoint confirms expiry', async () => {
    const fetch = vi.fn(async (_request: Request) => jsonResponse(401, { detail: 'Expired token' }));
    vi.stubGlobal('fetch', fetch);

    const result = await store.dispatch(
      authProbeApi.endpoints.authSessionResponseProbe.initiate({ id: 'current' })
    );

    expect(result.error).toMatchObject({ status: 401, data: { errorCode: 'SESSION_EXPIRED', detail: SESSION_EXPIRED_MESSAGE } });
    expect(mockedGetSession).toHaveBeenCalledTimes(2);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect((fetch.mock.calls[1][0] as Request).url).toContain('/api/host/session-context');
    expect(signOut).toHaveBeenCalledExactlyOnceWith({ callbackUrl: SESSION_EXPIRED_LOGIN });
    expect(toast.error).not.toHaveBeenCalled();
    expect(dispatchedTypes.filter((type) => resetTypes.includes(type))).toEqual(resetTypes);
  });

  it('retains the tab when a dirty form captures its draft before confirmed expiry signs out', async () => {
    const fetch = vi.fn(async (_request: Request) => jsonResponse(401, { detail: 'Expired token' }));
    vi.stubGlobal('fetch', fetch);
    const retainDraft = vi.fn((event: Event) => event.preventDefault());
    window.addEventListener(SESSION_EXPIRY_EVENT, retainDraft);
    try {
      const result = await store.dispatch(authProbeApi.endpoints.authSessionResponseProbe.initiate({ id: 'dirty-chapter' }));
      expect(retainDraft).toHaveBeenCalledOnce();
      expect(result.error).toMatchObject({ status: 401, data: { errorCode: 'SESSION_EXPIRED' } });
      expect(signOut).toHaveBeenCalledExactlyOnceWith({ callbackUrl: SESSION_EXPIRED_LOGIN, redirect: false });
      expect(toast.error).toHaveBeenCalledExactlyOnceWith('Your session has expired. Sign in again in this tab and reopen the chapter to recover your draft.');
    } finally {
      window.removeEventListener(SESSION_EXPIRY_EVENT, retainDraft);
    }
  });

  it('retains a valid session after one failed write and never automatically replays the write', async () => {
    const fetch = vi.fn()
      .mockResolvedValueOnce(jsonResponse(401, { detail: 'Authentication is required', traceId: 'transient' }))
      .mockResolvedValueOnce(jsonResponse(200, verifiedContext))
      .mockResolvedValueOnce(jsonResponse(200, { saved: true }));
    vi.stubGlobal('fetch', fetch);
    const body = { publishStatus: 'Published' };

    const result = await store.dispatch(authProbeApi.endpoints.authSessionResponseProbe.initiate({ id: 'first', body }));
    expect(result.error).toMatchObject({ status: 401, data: {
      detail: 'Your session is still active. Please try the request again.', traceId: 'transient',
    } });
    expect(signOut).not.toHaveBeenCalled();
    expect(fetch).toHaveBeenCalledTimes(2);
    expect((fetch.mock.calls[0][0] as Request).method).toBe('POST');
    expect((fetch.mock.calls[1][0] as Request).method).toBe('GET');

    const retry = await store.dispatch(authProbeApi.endpoints.authSessionResponseProbe.initiate({ id: 'first', body }, { forceRefetch: true }));
    expect(retry.data).toEqual({ saved: true });
    expect(fetch).toHaveBeenCalledTimes(3);
    expect((fetch.mock.calls[2][0] as Request).headers.get('Authorization')).toBe('Bearer tenant-a-token');
  });

  it('uses a refreshed token for verification and leaves the session active', async () => {
    mockedGetSession.mockResolvedValueOnce(buildSession()).mockResolvedValueOnce({
      ...buildSession(), accessToken: 'new-token',
    });
    const fetch = vi.fn()
      .mockResolvedValueOnce(jsonResponse(401, {}))
      .mockResolvedValueOnce(jsonResponse(200, verifiedContext));
    vi.stubGlobal('fetch', fetch);

    await store.dispatch(authProbeApi.endpoints.authSessionResponseProbe.initiate({ id: 'refreshed' }));

    expect((fetch.mock.calls[1][0] as Request).headers.get('Authorization')).toBe('Bearer new-token');
    expect(signOut).not.toHaveBeenCalled();
  });

  it('does not treat an unavailable verification endpoint as confirmed expiry', async () => {
    const fetch = vi.fn()
      .mockResolvedValueOnce(jsonResponse(401, {}))
      .mockResolvedValueOnce(jsonResponse(503, {}));
    vi.stubGlobal('fetch', fetch);

    const result = await store.dispatch(authProbeApi.endpoints.authSessionResponseProbe.initiate({ id: 'unavailable' }));

    expect(result.error).toMatchObject({ status: 401, data: {
      detail: 'Authentication could not be verified. Check your connection and try again.',
    } });
    expect(signOut).not.toHaveBeenCalled();
  });

  it('does not verify or replay an earlier request under a replacement account', async () => {
    mockedGetSession.mockResolvedValueOnce(buildSession()).mockResolvedValueOnce(buildSession('tenant-b-token'));
    const fetch = vi.fn().mockResolvedValueOnce(jsonResponse(401, {}));
    vi.stubGlobal('fetch', fetch);

    await store.dispatch(authProbeApi.endpoints.authSessionResponseProbe.initiate({ id: 'changed-account' }));

    expect(fetch).toHaveBeenCalledOnce();
    expect(signOut).not.toHaveBeenCalled();
  });

  it('handles a deactivated school discovered during authentication verification', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(jsonResponse(401, {}))
      .mockResolvedValueOnce(jsonResponse(403, { errorCode: 'TENANT_INACTIVE' })));

    const result = await store.dispatch(authProbeApi.endpoints.authSessionResponseProbe.initiate({ id: 'inactive-verification' }));
    expect(result.error).toMatchObject({ status: 403, data: { errorCode: 'TENANT_INACTIVE' } });
    expect(signOut).toHaveBeenCalledExactlyOnceWith({ callbackUrl: '/login?reason=tenant-inactive' });
    expect(dispatchedTypes.filter((type) => resetTypes.includes(type))).toEqual(resetTypes);
  });

  it('does not send another API request after recovery begins', async () => {
    const fetch = vi.fn(async (_request: Request) => jsonResponse(401, { detail: 'Expired token' }));
    vi.stubGlobal('fetch', fetch);
    await store.dispatch(authProbeApi.endpoints.authSessionResponseProbe.initiate({ id: 'first' }));
    const result = await store.dispatch(authProbeApi.endpoints.authSessionResponseProbe.initiate({ id: 'next' }));
    // The first request and its verification may run, but no subsequent request is sent.
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(signOut).toHaveBeenCalledOnce();
    expect(result.error).toMatchObject({ status: 401, data: { message: SESSION_EXPIRED_MESSAGE } });
  });

  it('stops a save before sending it when the session refresh has already failed', async () => {
    mockedGetSession.mockResolvedValue({ error: 'RefreshAccessTokenError', profile: { sub: 'same-user', tenantid: 'tenant-a-token' } } as any);
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const result = await store.dispatch(authProbeApi.endpoints.authSessionResponseProbe.initiate({ id: 'save', body: { name: 'Draft' } }));
    expect(fetch).not.toHaveBeenCalled();
    expect(signOut).toHaveBeenCalledExactlyOnceWith({ callbackUrl: SESSION_EXPIRED_LOGIN });
    expect(result.error).toMatchObject({ status: 401, data: { detail: SESSION_EXPIRED_MESSAGE } });
  });

  it('preserves current inactive-school logout and state resets', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse(403, { errorCode: 'TENANT_INACTIVE' }))
    );

    const result = await store.dispatch(
      authProbeApi.endpoints.authSessionResponseProbe.initiate({ id: 'inactive' })
    );

    expect(result.error).toMatchObject({ status: 403, data: { errorCode: 'TENANT_INACTIVE' } });
    expect(signOut).toHaveBeenCalledExactlyOnceWith({
      callbackUrl: '/login?reason=tenant-inactive',
    });
    expect(toast.error).toHaveBeenCalledExactlyOnceWith(
      'This school is inactive. Contact the platform administrator.'
    );
    expect(dispatchedTypes.filter((type) => resetTypes.includes(type))).toEqual(resetTypes);
  });

  it.each([403, 503])('does not log out for an ordinary HTTP %s response', async (status) => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse(status, { detail: 'Request unavailable' }))
    );

    const result = await store.dispatch(
      authProbeApi.endpoints.authSessionResponseProbe.initiate({ id: String(status) })
    );

    expect(result.error).toMatchObject({ status });
    expect(signOut).not.toHaveBeenCalled();
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('preserves authenticated request headers, credentials and JSON payloads', async () => {
    const fetch = vi.fn().mockResolvedValue(jsonResponse(200, { saved: true }));
    vi.stubGlobal('fetch', fetch);
    const body = { name: 'Synthetic request', active: false };

    const result = await store.dispatch(
      authProbeApi.endpoints.authSessionResponseProbe.initiate({ id: 'payload', body })
    );

    expect(result.data).toEqual({ saved: true });
    const request = fetch.mock.calls[0][0] as Request;
    expect(request.headers.get('Authorization')).toBe('Bearer tenant-a-token');
    expect(request.headers.get('Content-Type')).toBe('application/json');
    expect(request.credentials).toBe('include');
    expect(request.method).toBe('POST');
    await expect(request.json()).resolves.toEqual(body);
  });
});
