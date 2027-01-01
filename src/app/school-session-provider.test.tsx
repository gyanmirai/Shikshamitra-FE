import { vi, it, expect, afterEach } from 'vitest';
import { act, render, cleanup, waitFor } from '@testing-library/react';

import NextAuthSessionProvider from './providers';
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
  vi.unstubAllGlobals();
  vi.resetAllMocks();
  state.path = '/hr/dashboard';
});

it('loads a direct HR session once without a self-broadcast and marks it fresh only once', async () => {
  const session = { profile: { sub: 'owner', tenantid: 'school' } };
  state.getSession.mockResolvedValueOnce(session);
  const view = render(renderProvider());
  expect(view.getByRole('progressbar', { name: 'Checking HR access' })).toBeVisible();
  expect(state.provider).not.toHaveBeenCalled();
  await waitFor(() => expect(state.provider).toHaveBeenCalledWith(session));
  expect(state.getSession).toHaveBeenCalledWith({ broadcast: false });
  expect(takeInitialSession({ ...session })).toBe(false);
  expect(takeInitialSession(session)).toBe(true);
  expect(takeInitialSession(session)).toBe(false);
  state.path = '/hr/profile';
  view.rerender(renderProvider());
  expect(state.getSession).toHaveBeenCalledOnce();
});

it('abandons an in-flight lookup on a cross-tab change and lets Auth.js read again', async () => {
  class TestChannel {
    static current: TestChannel;

    close = vi.fn();

    onmessage = vi.fn();

    constructor() {
      TestChannel.current = this;
    }
  }
  let finish!: (value: unknown) => void;
  vi.stubGlobal('BroadcastChannel', TestChannel);
  state.getSession.mockReturnValue(
    new Promise((resolve) => {
      finish = resolve;
    })
  );
  render(renderProvider());
  const previous = { profile: { sub: 'old' } };
  await act(async () => {
    TestChannel.current.onmessage();
    finish(previous);
  });
  expect(state.provider).toHaveBeenCalledWith(undefined);
  expect(state.provider).not.toHaveBeenCalledWith(previous);
  expect(takeInitialSession(previous)).toBe(false);
  expect(TestChannel.current.close).toHaveBeenCalledOnce();
});

it('never starts an HR lookup after mounting at a different route', () => {
  state.path = '/login';
  const view = render(renderProvider());
  state.path = '/hr/dashboard';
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
