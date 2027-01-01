import { it, vi, expect } from 'vitest';
import { act, render, waitFor } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';

import { AppShell } from './app-shell';
import ReduxProvider from '../redux/reduxProvider';
import { markInitialSession, clearCachedAuthSession } from '../redux/session-cache';

const { session, shell, release } = vi.hoisted(() => {
  let resolve!: () => void;
  const pending = new Promise<void>((done) => { resolve = done; });
  return {
    session: {
      accessToken: 'synthetic',
      profile: { sub: 'user', tenantid: 'school', role: 'admin', exp: Date.now() / 1000 + 3600 },
    },
    shell: pending,
    release: resolve,
  };
});

vi.mock('./workspace-shell', async () => {
  await shell;
  return { default: ({ children }: { children: React.ReactNode }) => children };
});
vi.mock('next/navigation', () => ({
  usePathname: () => '/hr/attendance-tracking',
  useSelectedLayoutSegments: () => ['(auth-route)', 'hr', 'attendance-tracking'],
}));
vi.mock('next-auth/react', () => ({
  useSession: () => ({ status: 'authenticated', data: session }),
  getSession: vi.fn(),
}));

it('starts the three live school checks even when the presentation bundle is still loading', async () => {
  const requests: Request[] = [];
  const fetch = vi.fn(async (input: Request | string, init?: RequestInit) => {
    const request = input instanceof Request ? input : new Request(input, init);
    requests.push(request);
    return Response.json({});
  });
  vi.stubGlobal('fetch', fetch);
  markInitialSession(session);
  try {
    const view = render(
      <ReduxProvider>
        <AppShell settings={defaultSettings}>Shell ready</AppShell>
      </ReduxProvider>
    );
    await waitFor(() => expect(requests).toHaveLength(3));
    expect(requests.map((request) => new URL(request.url).pathname).sort()).toEqual([
      '/api/app/academic-year',
      '/api/app/user-scope/user-scope-hierarchy',
      '/api/host/session-context',
    ]);
    expect(requests.every((request) => request.headers.get('Authorization') === 'Bearer synthetic')).toBe(true);
    expect(view.getByRole('progressbar', { name: 'Checking HR access' })).toBeVisible();
    expect(view.queryByText('Shell ready')).toBeNull();
    await act(async () => release());
    expect(await view.findByText('Shell ready')).toBeVisible();
    expect(fetch).toHaveBeenCalledTimes(3);
  } finally {
    release();
    clearCachedAuthSession();
    vi.unstubAllGlobals();
  }
});
