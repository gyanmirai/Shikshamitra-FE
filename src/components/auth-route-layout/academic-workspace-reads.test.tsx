import { Provider } from 'react-redux';
import { api } from 'src/redux/service';
import { configureStore } from '@reduxjs/toolkit';
import LoadSession from 'src/redux/auth/load-session';
import globalState from 'src/redux/globalState/globalSlice';
import { it, vi, expect, afterEach, beforeEach } from 'vitest';
import { academicSetupApi } from 'src/redux/academic-setup/api';
import { clearCachedAuthSession } from 'src/redux/session-cache';
import { openLibraryApi } from 'src/redux/library/LibraryDataSearch';
import { act, render, cleanup, waitFor } from '@testing-library/react';
import { academicSetupViewPermissions } from 'src/constants/academic-menu';
import auth, { loadUser, retrySessionInitialization } from 'src/redux/auth/authSlice';
import { useAcademicOptions } from 'src/layouts/components/global-academic-search/use-academic-options';

import { AcademicWorkspaceReads } from './academic-workspace-reads';

const state = vi.hoisted(() => ({
  pathname: '/library/issued-books',
  session: { accessToken: 'school', profile: { sub: 'reader', tenantid: 'school', role: 'admin' } },
}));

vi.mock('next/navigation', () => ({
  usePathname: () => state.pathname,
  useSelectedLayoutSegments: () => ['(auth-route)', ...state.pathname.split('/').filter(Boolean)],
}));
vi.mock('next-auth/react', () => ({
  useSession: () => ({ status: 'authenticated', data: state.session }),
  getSession: async () => state.session,
  signOut: vi.fn(),
}));

const paths = [
  '/api/app/academic-year',
  '/api/app/education-board',
  '/api/app/user-scope/user-scope-hierarchy',
];
const calls: string[] = [];
const yearScopes: (string | null)[] = [];
let verify: (response: Response) => void;
const school = () =>
  Response.json({
    accountMode: 'tenant',
    tenantId: state.session.profile.tenantid,
    setupCompleted: true,
    canViewTenants: false,
    canCreateTenants: false,
    canUpdateTenants: false,
    canManageTenantStatus: false,
    permissions: [{ name: academicSetupViewPermissions[0], isGranted: true }],
  });

beforeEach(() => {
  calls.length = 0;
  yearScopes.length = 0;
  state.pathname = '/library/issued-books';
  state.session = {
    accessToken: 'school',
    profile: { sub: 'reader', tenantid: 'school', role: 'admin' },
  };
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: Request | string, init?: RequestInit) => {
      const request = input instanceof Request ? input : new Request(input, init);
      const url = new URL(request.url);
      if (url.pathname.endsWith('/session-context')) {
        return new Promise<Response>((resolve) => {
          verify = resolve;
        });
      }
      calls.push(url.pathname);
      if (url.pathname.endsWith('/visit-status')) {
        return Response.json({ canAccessSetup: true, hasVisitedConfiguration: true });
      }
      if (url.pathname.endsWith('/user-scope-hierarchy')) {
        yearScopes.push(url.searchParams.get('yearsOnly'));
        return Response.json({ userId: url.searchParams.get('userId'), isAdmin: true });
      }
      return Response.json({
        items: url.pathname.endsWith('/academic-year')
          ? [{ id: request.headers.get('authorization'), name: 'Year' }]
          : [],
      });
    })
  );
});

afterEach(() => {
  cleanup();
  clearCachedAuthSession();
  vi.unstubAllGlobals();
});

function Header() {
  const { scopedYears } = useAcademicOptions('header');
  return <div>{scopedYears[0]?.id}</div>;
}

function mount() {
  const store = configureStore({
    reducer: {
      auth,
      globalState,
      [api.reducerPath]: api.reducer,
      [openLibraryApi.reducerPath]: openLibraryApi.reducer,
    },
    middleware: (defaults) => defaults().concat(api.middleware, openLibraryApi.middleware),
  });
  const tree = (header = false) => (
    <Provider store={store}>
      <LoadSession />
      <AcademicWorkspaceReads />
      {header && <Header />}
    </Provider>
  );
  const view = render(tree());
  return { store, redraw: (header = false) => view.rerender(tree(header)), ...view };
}

it.each(['/library/dashboard/', '/library/book-list', '/library/member-management'])(
  'loads only the verified year choices for %s and restores full scope for circulation',
  async (pathname) => {
    state.pathname = pathname;
    const view = mount();
    const yearReads = [paths[0], paths[2]];
    await waitFor(() => expect(calls.toSorted()).toEqual(yearReads));
    expect(yearScopes).toEqual(['true']);
    expect(view.store.getState().auth.permissionsInitialized).toBe(false);
    await act(async () => verify(school()));
    view.redraw(true);
    await view.findByText('Bearer school');
    expect(calls.toSorted()).toEqual(yearReads);

    state.pathname = '/library/issued-books';
    view.redraw(true);
    await waitFor(() => expect(yearScopes).toEqual(['true', null]));
    expect(calls.filter((path) => path === paths[1])).toHaveLength(1);
  }
);

it('starts full academic reads during verification and reuses them on header mount', async () => {
  const view = mount();
  await waitFor(() => expect(calls.toSorted()).toEqual(paths));
  expect(view.store.getState().auth.permissionsInitialized).toBe(false);
  await act(async () => verify(school()));
  view.redraw(true);
  await view.findByText('Bearer school');
  state.pathname = '/dashboard';
  view.redraw(true);
  await act(async () => {});
  expect(calls.toSorted()).toEqual(paths);

  state.pathname = '/security/role';
  view.redraw();
  state.pathname = '/library/issued-books';
  view.redraw(true);
  await waitFor(() => expect(calls.slice(3).toSorted()).toEqual(paths));
});

it('keeps independent picker refreshes when entering a setup screen', async () => {
  function InlinePicker() {
    useAcademicOptions();
    return null;
  }

  const view = mount();
  await waitFor(() => expect(calls).toHaveLength(3));
  await act(async () => verify(school()));
  view.redraw(true);
  await view.findByText('Bearer school');
  render(
    <Provider store={view.store}>
      <InlinePicker />
    </Provider>
  );
  await waitFor(() => expect(calls.slice(3).toSorted()).toEqual(paths));
});

it('refreshes when an independent account check remounts the header', async () => {
  const view = mount();
  await waitFor(() => expect(calls).toHaveLength(3));
  await act(async () => verify(school()));
  view.redraw(true);
  await view.findByText('Bearer school');
  act(() => {
    view.store.dispatch(loadUser(state.session));
  });
  view.redraw();
  await act(async () => verify(school()));
  view.redraw(true);
  await waitFor(() => expect(calls.slice(3).toSorted()).toEqual(paths));
});

it('retains the scope refresh on focus and all three refreshes on reconnect', async () => {
  const view = mount();
  await waitFor(() => expect(calls).toHaveLength(3));
  await act(async () => verify(school()));
  view.redraw(true);
  await view.findByText('Bearer school');
  act(() => {
    view.store.dispatch(api.internalActions.onFocus());
  });
  await waitFor(() => expect(calls.slice(3)).toEqual([paths[2]]));
  act(() => {
    view.store.dispatch(api.internalActions.onOnline());
  });
  await waitFor(() => expect(calls.slice(4).toSorted()).toEqual(paths));
});

it('starts over after a failed verification', async () => {
  const view = mount();
  await waitFor(() => expect(calls).toHaveLength(3));
  await act(async () => verify(Response.json({}, { status: 503 })));
  expect(view.store.getState().auth.initializationError).toBeTruthy();
  act(() => {
    view.store.dispatch(retrySessionInitialization());
  });
  await waitFor(() => expect(calls).toHaveLength(6));
  await act(async () => verify(school()));
  view.redraw(true);
  await view.findByText('Bearer school');
  expect(calls.slice(3).toSorted()).toEqual(paths);
});

it.each([
  ['other', 'reader'],
  ['school', 'second'],
])('isolates new academic data for %s / %s', async (tenantid, sub) => {
  const view = mount();
  await waitFor(() => expect(calls).toHaveLength(3));
  await act(async () => verify(school()));
  view.redraw(true);
  await view.findByText('Bearer school');
  calls.length = 0;
  const token = tenantid + sub;
  state.session = { accessToken: token, profile: { sub, tenantid, role: 'admin' } };
  view.redraw();
  await waitFor(() => expect(calls.toSorted()).toEqual(paths));
  await act(async () => verify(school()));
  view.redraw(true);
  await view.findByText(`Bearer ${token}`);
  expect(calls.toSorted()).toEqual(paths);
});

it('ignores a previous school year response after a switch during verification', async () => {
  const respond = globalThis.fetch;
  let finishYear!: (response: Response) => void;
  const oldYear = new Promise<Response>((resolve) => {
    finishYear = resolve;
  });
  vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) =>
    input instanceof Request &&
    input.url.includes('/academic-year') &&
    input.headers.get('authorization') === 'Bearer school'
      ? oldYear
      : respond(input, init)
  );
  const view = mount();
  await waitFor(() => expect(calls).toHaveLength(2));
  const oldAccount = verify;
  state.session = { accessToken: 'next', profile: { ...state.session.profile, tenantid: 'next' } };
  view.redraw();
  await waitFor(() => expect(calls).toHaveLength(5));
  await act(async () => verify(school()));
  view.redraw(true);
  await view.findByText('Bearer next');
  await act(async () => {
    finishYear(Response.json({ items: [{ id: 'stale', name: 'Previous year' }] }));
    oldAccount(Response.json({}, { status: 401 }));
    await Promise.all(view.store.dispatch(api.util.getRunningQueriesThunk()));
  });
  expect(view.getByText('Bearer next')).toBeVisible();
});

it.each([
  '/setting/room',
  '/security/role',
  '/hr/payroll/setting/approval-workflow',
  '/host/tenants',
])('leaves %s alone', async (pathname) => {
  state.pathname = pathname;
  mount();
  await act(async () => {});
  expect(calls).toEqual([]);
});

function SetupReader() {
  const result = academicSetupApi.useAcademicSetupVisitStatusQuery(
    `${state.session.profile.tenantid}:${state.session.profile.sub}`,
    { refetchOnMountOrArgChange: 60 }
  );
  return <div>{result.currentData?.hasVisitedConfiguration ? 'Visited' : 'Waiting'}</div>;
}

it('starts the Academic setup decision with verification and reuses it after the guard', async () => {
  state.pathname = '/academic/dashboard';
  const view = mount();
  const entry = '/api/academics/setup/visit-status';
  await waitFor(() => expect(calls.toSorted()).toEqual([...paths, entry].sort()));
  expect(view.store.getState().auth.permissionsInitialized).toBe(false);
  await act(async () => verify(school()));
  const status = render(<Provider store={view.store}><SetupReader /></Provider>);
  await status.findByText('Visited');
  expect(calls.filter((path) => path === entry)).toHaveLength(1);
});

it.each(['/academic/setup', '/academic/curriculumSetting/subjectCreation'])(
  'does not read automatic entry status on %s', async (pathname) => {
    state.pathname = pathname;
    mount();
    await waitFor(() => expect(calls.toSorted()).toEqual(paths));
  }
);
