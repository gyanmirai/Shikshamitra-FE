import type { IColumn } from 'src/components/customizabaleTable/types';

import { Provider } from 'react-redux';
import { api } from 'src/redux/service';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { SessionProvider } from 'next-auth/react';
import { configureStore } from '@reduxjs/toolkit';
import { employeeApi } from 'src/redux/hr/employeeApi';
import { hrPermissions } from 'src/constants/hr-menus';
import { it, vi, expect, afterEach, beforeEach } from 'vitest';
import { clearCachedAuthSession } from 'src/redux/session-cache';
import { act, render, screen, cleanup, waitFor, fireEvent } from '@testing-library/react';

import EmployeeOnboardingScreen from './index';
import { copyToClipboard, showInviteEmailDeliveryToast } from './invite-delivery';
import {
  staffDirectoryQuery,
  initialStaffDirectoryFilters,
  staffDirectoryCacheFreshnessSeconds,
} from '../employee/staff-directory-query';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => '/hr/employee/onboarding',
  useSearchParams: () => new URLSearchParams(),
}));
// Importing the list must not load the salary wizard, even before React renders.
vi.mock('../payroll/structure/SalaryStructureBuilder', () => {
  throw new Error('The initial list imported the salary workflow');
});
vi.mock('./invite-delivery', () => ({
  buildPublicLink: (path: string) => path,
  copyToClipboard: vi.fn(),
  showInviteEmailDeliveryToast: vi.fn(),
}));
vi.mock('src/components/adaptive-three-dots-actions', () => ({
  default: ({ actions }: { actions: { id: string; label: string; onClick: () => void }[] }) => (
    <>
      {actions.map((action) => (
        <button type="button" key={action.id} onClick={action.onClick}>
          {action.label}
        </button>
      ))}
    </>
  ),
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/components/phone-input', () => ({ default: () => null }));
vi.mock('src/components/customDialog', () => ({ default: () => null }));
vi.mock('src/components/confirm-dialog', () => ({ ConfirmDialog: () => null }));
vi.mock('src/components/custom-breadcrumbs', () => ({
  CustomBreadcrumbs: ({ heading }: any) => <h1>{heading}</h1>,
}));
vi.mock('src/components/customizabaleTable', () => ({
  default: (props: any) => (
    <div>
      {props.isLoading ? <p>Loading applications</p> : <p>{props.data[0]?.fullName}</p>}
      <p>Count: {props.totalCount}</p>
      {props.data[0] &&
        props.columns
          .find((column: IColumn) => column.id === 'actions')
          ?.render(undefined, props.data[0])}
      {props.error && <p role="alert">List failed</p>}
      <button type="button" onClick={props.onRetry}>
        Retry list
      </button>
      <button type="button" onClick={() => props.onServerPagination(2, 20)}>
        Page two
      </button>
      <button type="button" onClick={() => props.onServerSearch('teacher')}>
        Search teacher
      </button>
      <button
        type="button"
        onClick={() => props.onServerFilter([{ column: 'status', type: 'equals', value: 5 }])}
      >
        Filter status
      </button>
      <button type="button" onClick={() => props.onServerFilter([])}>
        Clear filters
      </button>
    </div>
  ),
}));

const session = {
  accessToken: 'synthetic-token',
  expires: '2099-01-01T00:00:00.000Z',
  profile: { sub: 'operator', tenantid: 'school' },
};
let requests: URL[];
let directoryRequests: URL[];
let fail: boolean;
let filterBodies: any[];

const createTestStore = (permissions: { name: string; isGranted: boolean }[]) =>
  configureStore({
    reducer: {
      [api.reducerPath]: api.reducer,
      auth: (): { permissions: typeof permissions } => ({ permissions }),
      globalState: (): { currentYear: { id: string } } => ({ currentYear: { id: 'year' } }),
    },
    middleware: (getDefault) => getDefault().concat(api.middleware),
  });

let store: ReturnType<typeof createTestStore>;

beforeEach(() => {
  vi.clearAllMocks();
  clearCachedAuthSession();
  requests = [];
  directoryRequests = [];
  filterBodies = [];
  fail = false;
  mswServer.use(
    http.get('*/api/auth/session', () => HttpResponse.json(session)),
    http.get('*/api/employee-applications', ({ request }) => {
      const url = new URL(request.url);
      requests.push(url);
      return fail
        ? HttpResponse.json({ detail: 'Unavailable' }, { status: 503 })
        : HttpResponse.json({
            totalCount: 41,
            items: [
              {
                id: 'application',
                fullName: `Page ${url.searchParams.get('skipCount')}`,
                status: 0,
              },
            ],
          });
    }),
    http.get('*/api/employees', ({ request }) => {
      directoryRequests.push(new URL(request.url));
      return HttpResponse.json({ totalCount: 1, items: [{ id: 'staff' }] });
    }),
    http.post('*/api/hr/table-query', async ({ request }) => {
      filterBodies.push(await request.json());
      return fail
        ? HttpResponse.json({ detail: 'Unavailable' }, { status: 503 })
        : HttpResponse.json({
            totalCount: 1,
            items: [{ id: 'filtered', fullName: 'Filtered application', status: 5 }],
          });
    })
  );
});
afterEach(() => {
  cleanup();
  store.dispatch(api.util.resetApiState());
  clearCachedAuthSession();
});
const viewAccess = { name: `${hrPermissions.employee.onboarding}.View`, isGranted: true };
const mount = (permissions: Parameters<typeof createTestStore>[0] = [], withView = true) => {
  store = createTestStore(withView ? [viewAccess, ...permissions] : permissions);
  return render(
    <Provider store={store}>
      <SessionProvider session={session} refetchOnWindowFocus={false}>
        <EmployeeOnboardingScreen />
      </SessionProvider>
    </Provider>
  );
};

it('does not request applications with only a parent or write grant', () => {
  mount(
    [hrPermissions.employee.onboarding, `${hrPermissions.employee.onboarding}.Add`].map((name) => ({
      name,
      isGranted: true,
    })),
    false
  );
  expect(screen.getByRole('alert')).toHaveTextContent(/school-wide onboarding access/i);
  expect(screen.queryByTestId('employee-onboarding-create-invite')).not.toBeInTheDocument();
  expect(store.dispatch(api.util.getRunningQueriesThunk())).toHaveLength(0);
});

it.each(['Add', 'Delete', 'Edit', 'Finalize'])(
  'only offers the granted %s action',
  async (action) => {
    mount([{ name: `${hrPermissions.employee.onboarding}.${action}`, isGranted: true }]);
    await screen.findByText('Page 0');
    expect(Boolean(screen.queryByTestId('employee-onboarding-create-invite'))).toBe(
      action === 'Add'
    );
    expect(Boolean(screen.queryByRole('button', { name: 'Delete' }))).toBe(action === 'Delete');
    expect(Boolean(screen.queryByRole('button', { name: 'Regenerate link' }))).toBe(
      action === 'Edit'
    );
    expect(screen.queryByRole('button', { name: 'Finalize' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Filter status' }));
    await screen.findByText('Filtered application');
    expect(Boolean(screen.queryByRole('button', { name: 'Finalize' }))).toBe(action === 'Finalize');
  }
);

it('hides onboarding actions and explains missing school-wide access', async () => {
  mswServer.use(
    http.get('*/api/employee-applications', () => HttpResponse.json({}, { status: 403 }))
  );
  mount();
  expect(await screen.findByText(/school-wide onboarding access/i)).toBeVisible();
  expect(screen.queryByTestId('employee-onboarding-filters')).not.toBeInTheDocument();
  expect(screen.queryByText('Page 0')).not.toBeInTheDocument();
});

it('loads the application list without directory View access and resets paging on search', async () => {
  mount([{ name: hrPermissions.employee.list, isGranted: true }]);
  expect(await screen.findByText('Page 0')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Staff Onboarding' })).toBeInTheDocument();
  expect(requests).toHaveLength(1);
  expect(filterBodies).toHaveLength(0);
  expect(requests[0].searchParams.get('maxResultCount')).toBe('10');
  fireEvent.click(screen.getByRole('button', { name: 'Page two' }));
  expect(await screen.findByText('Page 20')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Search teacher' }));
  expect(await screen.findByText('Page 0')).toBeInTheDocument();
  expect(requests.at(-1)?.searchParams.get('search')).toBe('teacher');
  expect(requests.at(-1)?.searchParams.get('skipCount')).toBe('0');
  expect(directoryRequests).toHaveLength(0);
});

it('prefetches the first directory page into the same cache used on navigation', async () => {
  const query = staffDirectoryQuery(initialStaffDirectoryFilters);
  mount([{ name: `${hrPermissions.employee.list}.View`, isGranted: true }]);

  await waitFor(() => {
    expect(employeeApi.endpoints.getEmployee.select(query)(store.getState()).data).toEqual({
      totalCount: 1,
      items: [{ id: 'staff' }],
    });
  });
  const subscription = store.dispatch(
    employeeApi.endpoints.getEmployee.initiate(query, {
      forceRefetch: staffDirectoryCacheFreshnessSeconds,
    })
  );
  await subscription.unwrap();
  subscription.unsubscribe();
  expect(directoryRequests.map((url) => url.search)).toEqual(['?page=1&pageSize=10']);
});

it('keeps list errors explicit and retries the owning query', async () => {
  fail = true;
  mount();
  expect(await screen.findByRole('alert')).toHaveTextContent('List failed');
  fail = false;
  fireEvent.click(screen.getByRole('button', { name: 'Retry list' }));
  expect(await screen.findByText('Page 0')).toBeInTheDocument();
  expect(requests).toHaveLength(2);
});

it('uses accurate operational filter results, retries that query, and returns to the paged list', async () => {
  mount();
  await screen.findByText('Page 0');
  fireEvent.click(screen.getByRole('button', { name: 'Filter status' }));
  expect(await screen.findByText('Filtered application')).toBeInTheDocument();
  expect(screen.getByText('Count: 1')).toBeInTheDocument();
  expect(filterBodies[0]).toMatchObject({
    table: 'employee-onboarding-table',
    offset: 0,
    size: 10,
    criteria: { filters: [{ column: 'status', type: 'equals', value: 5 }] },
  });
  fail = true;
  fireEvent.click(screen.getByRole('button', { name: 'Retry list' }));
  await screen.findByRole('alert');
  fail = false;
  fireEvent.click(screen.getByRole('button', { name: 'Retry list' }));
  await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
  expect(screen.getByText('Filtered application')).toBeInTheDocument();
  expect(filterBodies).toHaveLength(3);
  fireEvent.click(screen.getByRole('button', { name: 'Page two' }));
  await waitFor(() => expect(filterBodies[3]).toMatchObject({ offset: 20, size: 20 }));
  expect(requests).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
  expect(await screen.findByText('Page 0')).toBeInTheDocument();
  expect(screen.getByText('Count: 41')).toBeInTheDocument();
});

it.each(['unmount', 'session change', 'current'])(
  'handles a delayed link replacement after %s',
  async (scope) => {
    const response = Promise.withResolvers<void>();
    const started = Promise.withResolvers<void>();
    mswServer.use(
      http.post('*/api/employee-applications/application/regenerate-link', async () => {
        started.resolve();
        await response.promise;
        return HttpResponse.json({ publicPath: '/synthetic', emailDeliverySucceeded: true });
      })
    );
    const view = mount([{ name: `${hrPermissions.employee.onboarding}.Edit`, isGranted: true }]);
    fireEvent.click(await screen.findByRole('button', { name: 'Regenerate link' }));
    await started.promise;
    const requestsInFlight = store.dispatch(api.util.getRunningMutationsThunk());
    expect(requestsInFlight).toHaveLength(1);
    if (scope === 'unmount') view.unmount();
    if (scope === 'session change') clearCachedAuthSession();
    await act(async () => {
      response.resolve();
      await Promise.all(requestsInFlight);
    });
    const calls = scope === 'current' ? 1 : 0;
    expect(copyToClipboard).toHaveBeenCalledTimes(calls);
    expect(showInviteEmailDeliveryToast).toHaveBeenCalledTimes(calls);
  }
);
