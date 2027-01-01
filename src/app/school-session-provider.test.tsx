import { vi, it, expect, afterEach } from 'vitest';
import { act, render, cleanup, waitFor } from '@testing-library/react';

import NextAuthSessionProvider from './providers';
import { startHrSession } from './initial-hr-session';
import { takeInitialSession } from '../redux/session-cache';

const state = vi.hoisted(() => ({
  path: '/hr/dashboard',
  getSession: vi.fn(),
  provider: vi.fn(),
}));

vi.mock('next/navigation', () => ({ usePathname: () => state.path, useSelectedLayoutSegments: () => ['(auth-route)'] }));
vi.mock('next-auth/react', () => ({
  getSession: state.getSession,
  SessionProvider: ({ children, session }: any) => {
    state.provider(session);
    return children;
  },
}));

const renderProvider = () => <NextAuthSessionProvider>Workspace</NextAuthSessionProvider>;

afterEach(() => {
  cleanup();
  window.dispatchEvent(new Event('pagehide'));
  window.history.replaceState(null, '', '/');
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.resetAllMocks();
  state.path = '/hr/dashboard';
});

function watchSessionChanges() {
  const open = new Set<() => void>();
  vi.stubGlobal(
    'BroadcastChannel',
    class {
      onmessage?: () => void;

      notify = () => this.onmessage?.();

      constructor(name: string) {
        expect(name).toBe('next-auth');
        open.add(this.notify);
      }

      close() {
        open.delete(this.notify);
      }
    }
  );
  window.history.replaceState(null, '', state.path);
  return open;
}

it('starts the direct HR read before hydration and consumes it only once', async () => {
  const open = watchSessionChanges();
  const session = { profile: { sub: 'owner', tenantid: 'school' } };
  state.getSession.mockResolvedValueOnce(session);
  await import('../instrumentation-client');
  expect(state.getSession).toHaveBeenCalledWith({ broadcast: false });
  expect(state.provider).not.toHaveBeenCalled();
  render(renderProvider());
  await waitFor(() => expect(state.provider).toHaveBeenCalledWith(session));
  expect(state.getSession).toHaveBeenCalledOnce();
  expect(takeInitialSession(session)).toBe(true);
  expect(takeInitialSession(session)).toBe(false);
  await waitFor(() => expect(open.size).toBe(0));
});

it.each(['account change', 'pagehide', 'different path', 'expired lookup'])(
  'discards the pre-hydration response after %s',
  async (cause) => {
    const open = watchSessionChanges();
    const oldSession = { profile: { sub: 'old', tenantid: 'previous' } };
    const current = { profile: { sub: 'new', tenantid: 'school' } };
    state.getSession.mockResolvedValueOnce(oldSession).mockResolvedValueOnce(current);
    startHrSession();
    if (cause === 'account change') open.forEach((notify) => notify());
    if (cause === 'pagehide') window.dispatchEvent(new Event('pagehide'));
    if (cause === 'different path') window.history.replaceState(null, '', '/hr/manual-attendance');
    if (cause === 'expired lookup') vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 31_000);
    render(renderProvider());
    await waitFor(() => expect(state.provider).toHaveBeenCalledWith(current));
    expect(state.provider).not.toHaveBeenCalledWith(oldSession);
    expect(takeInitialSession(oldSession)).toBe(false);
    expect(state.getSession).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(open.size).toBe(0));
  }
);

it('fails closed if the browser blocks the session channel', async () => {
  function blockedChannel() {
    throw new DOMException('Blocked', 'SecurityError');
  }
  vi.stubGlobal('BroadcastChannel', blockedChannel);
  startHrSession();
  const view = render(renderProvider());
  expect(await view.findByRole('alert')).toHaveTextContent('blocked session verification');
  expect(state.getSession).not.toHaveBeenCalled();
  expect(state.provider).not.toHaveBeenCalled();
  expect(view.queryByText('Workspace')).toBeNull();
});

it('never restores a pending HR response after a visit to public registration', async () => {
  const open = watchSessionChanges();
  const previous = { profile: { sub: 'old', tenantid: 'previous' } };
  let finish!: (value: unknown) => void;
  state.getSession.mockReturnValueOnce(
    new Promise((resolve) => {
      finish = resolve;
    })
  );
  startHrSession();
  state.path = '/admission-registration/';
  const view = render(renderProvider());
  expect(open.size).toBe(0);
  expect(state.provider).not.toHaveBeenCalled();
  state.getSession.mockResolvedValueOnce(null);
  state.path = '/hr/dashboard';
  view.rerender(renderProvider());
  await act(async () => {
    finish(previous);
  });
  await waitFor(() => expect(state.provider).toHaveBeenCalledWith(null));
  expect(state.provider).not.toHaveBeenCalledWith(previous);
  expect(takeInitialSession(previous)).toBe(false);
  expect(state.getSession).toHaveBeenCalledTimes(2);
});

it('discards a rejected early lookup and checks the current session at mount', async () => {
  const open = watchSessionChanges();
  state.getSession.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(null);
  startHrSession();
  await waitFor(() => expect(open.size).toBe(0));
  render(renderProvider());
  await waitFor(() => expect(state.provider).toHaveBeenCalledWith(null));
  expect(state.getSession).toHaveBeenCalledTimes(2);
});

it('leaves the lookup with the provider when cross-tab monitoring is unavailable', async () => {
  vi.stubGlobal('BroadcastChannel', undefined);
  state.getSession.mockResolvedValueOnce(null);
  startHrSession();
  expect(state.getSession).not.toHaveBeenCalled();
  render(renderProvider());
  await waitFor(() => expect(state.provider).toHaveBeenCalledWith(null));
  expect(state.getSession).toHaveBeenCalledOnce();
});

it.each([
  ['/hr/dashboard', 'Checking HR access', '/hr/profile'],
  ['/academic/dashboard', 'Checking Academic access', '/academic/courseSubjects'],
])('loads a direct %s session once without a self-broadcast and marks it fresh only once', async (path, label, nextPath) => {
  state.path = path;
  watchSessionChanges();
  const session = { profile: { sub: 'owner', tenantid: 'school' } };
  state.getSession.mockResolvedValueOnce(session);
  const view = render(renderProvider());
  expect(view.getByRole('progressbar', { name: label })).toBeVisible();
  expect(state.provider).not.toHaveBeenCalled();
  await waitFor(() => expect(state.provider).toHaveBeenCalledWith(session));
  expect(state.getSession).toHaveBeenCalledWith({ broadcast: false });
  expect(takeInitialSession({ ...session })).toBe(false);
  expect(takeInitialSession(session)).toBe(true);
  expect(takeInitialSession(session)).toBe(false);
  state.path = nextPath;
  view.rerender(renderProvider());
  expect(state.getSession).toHaveBeenCalledOnce();
});

it.each(['/hr/dashboard', '/academic/dashboard'])('abandons an in-flight %s lookup on a cross-tab change and lets Auth.js read again', async (path) => {
  state.path = path;
  const open = watchSessionChanges();
  let finish!: (value: unknown) => void;
  state.getSession.mockReturnValue(
    new Promise((resolve) => {
      finish = resolve;
    })
  );
  render(renderProvider());
  const previous = { profile: { sub: 'old' } };
  await act(async () => {
    open.forEach((notify) => notify());
    finish(previous);
  });
  expect(state.provider).toHaveBeenCalledWith(undefined);
  expect(state.provider).not.toHaveBeenCalledWith(previous);
  expect(takeInitialSession(previous)).toBe(false);
  expect(open.size).toBe(0);
});

it.each(['/hr/dashboard', '/academic/dashboard'])('never starts a %s priority lookup after mounting at a different route', (path) => {
  state.path = '/login';
  const view = render(renderProvider());
  state.path = path;
  view.rerender(renderProvider());
  expect(state.getSession).not.toHaveBeenCalled();
});

it.each([null, 'malformed'])(
  'fails closed for a %s response without a duplicate lookup',
  async (session) => {
    state.getSession.mockResolvedValueOnce(session);
    render(renderProvider());
    await waitFor(() => expect(state.provider).toHaveBeenCalledWith(null));
    expect(state.getSession).toHaveBeenCalledOnce();
  }
);

it('discards a late lookup after leaving for public registration', async () => {
  let finish!: (value: unknown) => void;
  state.getSession.mockReturnValue(
    new Promise((resolve) => {
      finish = resolve;
    })
  );
  const view = render(renderProvider());
  state.path = '/admission-registration';
  view.rerender(renderProvider());
  const previous = { profile: { sub: 'old' } };
  await act(async () => {
    finish(previous);
  });
  expect(state.provider).not.toHaveBeenCalled();
  expect(takeInitialSession(previous)).toBe(false);
});
