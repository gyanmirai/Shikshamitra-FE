import { configureStore } from '@reduxjs/toolkit';
import { it, vi, expect, describe, afterEach } from 'vitest';

import authReducer, { setUser, loadUser, clearUser, getEmployee } from './authSlice';

const createStore = () => configureStore({ reducer: { auth: authReducer } });
const hostContext = {
  accountMode: 'host',
  tenantId: null,
  canViewTenants: true,
  canCreateTenants: false,
  canUpdateTenants: false,
  canManageTenantStatus: false,
};
const tenantContext = {
  ...hostContext,
  accountMode: 'tenant',
  tenantId: 'tenant-1',
  setupCompleted: true,
  canViewTenants: false,
};
const response = (value: unknown) => ({ ok: true, json: async () => value });
const session = { profile: { sub: 'user-1' }, accessToken: 'valid-token' };
const schoolSession = {
  ...session,
  profile: { ...session.profile, tenantid: tenantContext.tenantId },
};

describe('loadUser authentication bootstrap', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('commits verified access before notifying workspace subscribers on an opted-in entry', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response({ ...tenantContext, permissions: [] })));
    const store = createStore();
    let mounted = false;
    const unsubscribe = store.subscribe(() => {
      if (store.getState().auth.permissionsInitialized) mounted = true;
    });
    try {
      await store.dispatch(loadUser({ ...schoolSession, batchWorkspaceEntry: true })).unwrap();
      expect(store.getState().auth.isAuthenticated).toBe(true);
      expect(mounted).toBe(false);
      await vi.waitFor(() => expect(mounted).toBe(true));
    } finally {
      unsubscribe();
    }
  });

  it('does not restore an old identity after clearing initialization', async () => {
    let resolveContext!: (value: unknown) => void;
    vi.stubGlobal(
      'fetch',
      vi.fn().mockReturnValue(
        new Promise((resolve) => {
          resolveContext = resolve;
        })
      )
    );
    const store = createStore();
    const pending = store.dispatch(loadUser(session));
    store.dispatch(clearUser());
    resolveContext(response(hostContext));
    await pending;
    expect(store.getState().auth.isAuthenticated).toBe(false);
    expect(store.getState().auth.sessionContext).toBeNull();
  });

  it('does not fetch without a usable access token', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const store = createStore();
    const result = await store.dispatch(loadUser({ profile: { sub: 'user-1' } }));
    expect(result.type).toBe('auth/loadUser/rejected');
    expect(fetch).not.toHaveBeenCalled();
    expect(store.getState().auth.isAuthenticated).toBe(false);
  });

  it('fails closed when server account verification returns 401', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 401 }));
    const store = createStore();
    await store.dispatch(loadUser(session));
    expect(store.getState().auth).toMatchObject({
      user: null,
      isAuthenticated: false,
      permissions: [],
      permissionsInitialized: true,
    });
  });

  it('uses only server-verified tenant capabilities for host initialization', async () => {
    const fetch = vi.fn().mockResolvedValue(response(hostContext));
    vi.stubGlobal('fetch', fetch);
    const store = createStore();
    await store.dispatch(loadUser(session));
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining('/api/host/session-context'),
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: 'Bearer valid-token' }),
      })
    );
    expect(store.getState().auth.permissions).toContainEqual({
      name: 'AbpTenantManagement.Tenants.ManageStatus',
      isGranted: false,
    });
    expect(store.getState().auth.mainModuleVisibility.every((value) => !value)).toBe(true);
    expect(store.getState().auth.isAuthenticated).toBe(true);
  });

  it('uses one verified school response without starting the permission editor', async () => {
    const tenantId = 'd32aa340-5a18-4b42-9551-6949536ca121';
    let verify!: (value: unknown) => void;
    const context = new Promise((resolve) => {
      verify = resolve;
    });
    const grant = { name: 'ShikshaMitra.Module.HR', isGranted: true };
    const fetch = vi.fn().mockReturnValueOnce(context);
    vi.stubGlobal('fetch', fetch);
    const store = createStore();
    const pending = store.dispatch(
      loadUser({ ...session, profile: { ...session.profile, tenantid: tenantId.toUpperCase() } })
    );
    await Promise.resolve();
    expect(store.getState().auth).toMatchObject({
      loading: true,
      permissionsInitialized: false,
      isAuthenticated: false,
      permissions: [],
    });
    verify(response({ ...tenantContext, tenantId, permissions: [grant] }));
    await pending;
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/host\/session-context\?includePermissions=true$/),
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: 'Bearer valid-token' }),
        cache: 'no-store',
      })
    );
    expect(store.getState().auth.permissions).toEqual([grant]);
    expect(store.getState().auth.sessionContext).toEqual({ ...tenantContext, tenantId });
  });

  it.each([
    ['another school', { ...tenantContext, tenantId: 'other-school', permissions: [] }],
    ['invalid context', {}],
    ['missing permissions', tenantContext],
    ['null permissions', { ...tenantContext, permissions: null }],
    ['invalid grant', { ...tenantContext, permissions: [{ name: 'HR', isGranted: 'false' }] }],
    ['invalid admin source', { ...tenantContext, permissions: [
      { name: 'HR', isGranted: true, grantedByBuiltInAdmin: 'true' },
    ] }],
    ['incomplete grant', { ...tenantContext, permissions: [null] }],
    ['sparse grants', { ...tenantContext, permissions: Array(1) }],
  ])('rejects %s without restoring school permissions', async (_, context) => {
    const fetch = vi.fn().mockResolvedValueOnce(response(context));
    vi.stubGlobal('fetch', fetch);
    const store = createStore();
    await store.dispatch(loadUser(schoolSession));
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(store.getState().auth).toMatchObject({
      isAuthenticated: false,
      permissions: [],
      sessionContext: null,
      initializationError: expect.any(String),
    });
  });

  it('accepts an empty verified school grant list without inventing access', async () => {
    const fetch = vi.fn().mockResolvedValue(response({ ...tenantContext, permissions: [] }));
    vi.stubGlobal('fetch', fetch);
    const store = createStore();
    await store.dispatch(loadUser(schoolSession));
    expect(store.getState().auth).toMatchObject({ isAuthenticated: true, permissions: [] });
    expect(store.getState().auth.mainModuleVisibility.every((value) => !value)).toBe(true);
  });

  it('preserves the inactive-school response without another request', async () => {
    const fetch = vi.fn().mockResolvedValueOnce({
      ...response({ errorCode: 'TENANT_INACTIVE' }), ok: false, status: 403,
    });
    vi.stubGlobal('fetch', fetch);
    const store = createStore();
    const result = await store.dispatch(loadUser(schoolSession));
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(result.payload).toMatchObject({ status: 403, errorCode: 'TENANT_INACTIVE' });
    expect(store.getState().auth.isAuthenticated).toBe(false);
  });

  it('does not restore employee data from an earlier visit to the same account', async () => {
    let resolveOldEmployee!: (value: unknown) => void;
    const fetch = vi
      .fn()
      .mockReturnValueOnce(
        new Promise((resolve) => {
          resolveOldEmployee = resolve;
        })
      )
      .mockResolvedValueOnce(response({ id: 'new-employee' }));
    vi.stubGlobal('fetch', fetch);
    const store = createStore();
    const employeeSession = { ...session, profile: { sub: 'user-1', tenantid: 'tenant-1' } };
    store.dispatch(setUser(employeeSession.profile));
    const oldRequest = store.dispatch(getEmployee(employeeSession));
    store.dispatch(clearUser());
    store.dispatch(setUser(employeeSession.profile));
    await store.dispatch(getEmployee(employeeSession));
    resolveOldEmployee(response({ id: 'old-employee' }));
    await oldRequest;
    expect(store.getState().auth.employee).toEqual({ id: 'new-employee' });
  });

  it('does not apply an employee response to the same user in a different tenant', async () => {
    let resolveEmployee!: (value: unknown) => void;
    vi.stubGlobal(
      'fetch',
      vi.fn().mockReturnValue(
        new Promise((resolve) => {
          resolveEmployee = resolve;
        })
      )
    );
    const store = createStore();
    store.dispatch(setUser({ sub: 'user-1', tenantid: 'tenant-1' }));
    const pending = store.dispatch(
      getEmployee({ ...session, profile: { sub: 'user-1', tenantid: 'tenant-1' } })
    );
    store.dispatch(setUser({ sub: 'user-1', tenantid: 'tenant-2' }));
    resolveEmployee(response({ id: 'old-employee' }));
    await pending;
    expect(store.getState().auth.employee).toBeNull();
  });
});
