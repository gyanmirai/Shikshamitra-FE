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
  const { useGetTenantByIdQuery } = await import('src/redux/tenant/tenantApi');
  const { useGetSchoolBrandingImageQuery } = await import('src/redux/InstituteSetup/schoolIdentityApi');
  function Navigation({ children }: { children: React.ReactNode }) {
    useGetTenantByIdQuery('school');
    useGetSchoolBrandingImageQuery({ kind: 'logo', tenantId: 'school', navigation: true });
    return children;
  }
  return { default: Navigation };
});
vi.mock('next/navigation', () => ({
  usePathname: () => '/hr/attendance-tracking',
  useSelectedLayoutSegments: () => ['(auth-route)', 'hr', 'attendance-tracking'],
}));
vi.mock('next-auth/react', () => ({
  useSession: () => ({ status: 'authenticated', data: session }),
  getSession: vi.fn(),
}));

it('starts the school checks, then shares verified header reads while the shell loads', async () => {
  const requests: Request[] = [];
  let verify!: (response: Response) => void;
  const fetch = vi.fn(async (input: Request | string, init?: RequestInit) => {
    const request = input instanceof Request ? input : new Request(input, init);
    requests.push(request);
    if (new URL(request.url).pathname.endsWith('/session-context')) {
      return new Promise<Response>((resolve) => { verify = resolve; });
    }
    if (request.url.includes('/branding/logo')) return new Response(null, { status: 204 });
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
    await act(async () => verify(Response.json({
      accountMode: 'tenant',
      tenantId: 'school',
      setupCompleted: true,
      canViewTenants: false,
      canCreateTenants: false,
      canUpdateTenants: false,
      canManageTenantStatus: false,
      permissions: [],
    })));
    await waitFor(() => expect(requests.slice(3).map((r) => new URL(r.url).pathname).sort()).toEqual([
      '/api/institute-setup/school-identity/branding/logo',
      '/api/me/preferences',
      '/api/multi-tenancy/tenants/school',
    ]));
    expect(requests.every((r) => r.headers.get('Authorization') === 'Bearer synthetic')).toBe(true);
    expect(view.queryByText('Shell ready')).toBeNull();
    await act(async () => release());
    expect(await view.findByText('Shell ready')).toBeVisible();
    expect(fetch).toHaveBeenCalledTimes(6);
  } finally {
    release();
    clearCachedAuthSession();
    vi.unstubAllGlobals();
  }
});
