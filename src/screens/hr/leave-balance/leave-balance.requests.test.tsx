import type { ICustomizableTableProps } from 'src/components/customizabaleTable/types';

import { Provider } from 'react-redux';
import { api } from 'src/redux/service';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { SessionProvider } from 'next-auth/react';
import { configureStore } from '@reduxjs/toolkit';
import { employeeType } from 'src/redux/tagTypes';
import { it, vi, expect, afterEach, beforeEach } from 'vitest';
import { clearCachedAuthSession } from 'src/redux/session-cache';
import { act, render, screen, cleanup, waitFor, fireEvent } from '@testing-library/react';

import LeaveBalance from './leave-balance';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});

vi.mock('src/redux/hr/hr-export-download', () => ({
  saveExport: vi.fn(async () => ({ data: undefined })),
}));

vi.mock('src/components/customizabaleTable', () => ({
  default: ({
    tableId,
    data,
    totalCount,
    onServerPagination,
    onServerFilter,
    onExport,
    columns,
    filters = [],
    sorts = [],
    searchTerm = '',
  }: ICustomizableTableProps) =>
    tableId === 'hr-leave-bucket-ledger' ? (
      <div>{data.map((row) => `${row.bucketName} pending ${row.pendingDays}`).join(', ')}</div>
    ) : (
      <div>
        <p>
          {data[0]?.id} of {totalCount}
        </p>
        <button type="button" onClick={() => onServerPagination?.(2, 20)}>
          Next
        </button>
        <button
          type="button"
          onClick={() =>
            onServerFilter?.([
              { column: 'status', type: 'equals', value: 'Pending', valueType: 'enum' },
            ])
          }
        >
          Filter
        </button>
        <button type="button" onClick={() => onServerFilter?.([])}>
          Clear
        </button>
        <button
          type="button"
          onClick={() => onExport?.({ format: 'pdf', columns, filters, sorts, searchTerm })}
        >
          Export
        </button>
      </div>
    ),
}));

const session = {
  accessToken: 'synthetic-token',
  expires: '2099-01-01T00:00:00.000Z',
  profile: { sub: 'operator', tenantid: 'school' },
};
const auth = { employee: { id: 'operator' } };
const globalState = { currentYear: { id: 'year' } };
const createStore = () =>
  configureStore({
    reducer: {
      [api.reducerPath]: api.reducer,
      auth: () => auth,
      globalState: () => globalState,
    },
    middleware: (getDefault) => getDefault().concat(api.middleware),
  });
let store: ReturnType<typeof createStore>;
let reads: string[];
let pendingDays: number | undefined;
const profile = (employeeId = 'staff') => (
  <Provider store={store}>
    <SessionProvider session={session} refetchOnWindowFocus={false}>
      <LeaveBalance employeeId={employeeId} showBreadcrumbs={false} />
    </SessionProvider>
  </Provider>
);

beforeEach(() => {
  clearCachedAuthSession();
  store = createStore();
  reads = [];
  pendingDays = 0.5;
  mswServer.use(
    http.get('*/api/auth/session', () => HttpResponse.json(session)),
    http.get('*/api/leave-management/balances', ({ request }) => {
      const params = new URL(request.url).searchParams;
      reads.push(`balance ${params.get('employeeId')} ${params.get('academicYearId')}`);
      return HttpResponse.json({
        items: [
          { paidType: 'Paid', pendingDays, entitledDays: 12, usedDays: 1.5, remainingDays: 10.5 },
          { paidType: 'Unpaid', pendingDays: 0, isUnlimited: true },
        ],
      });
    }),
    http.get('*/api/leave-management', ({ request }) => {
      const params = new URL(request.url).searchParams;
      const size = Number(params.get('pageSize'));
      const page = Number(params.get('page'));
      const staff = params.get('employeeId');
      reads.push(`history ${staff} ${params.get('academicYearId')} ${page} ${size}`);
      return HttpResponse.json({
        totalCount: 137,
        items: Array.from({ length: size }, (_, i) => ({
          id: `${staff}-${(page - 1) * size + i}`,
          status: i === 33 ? 'Pending' : 'Approved',
          totalDays: 1,
          paidType: 'Paid',
          startDate: '2026-12-01',
          endDate: '2026-12-01',
        })),
      });
    }),
    http.post('*/api/hr/table-query', async ({ request }) => {
      const { offset, table, query } = (await request.json()) as {
        offset: number;
        table: string;
        query: { employeeId: string };
      };
      reads.push(`${table} ${query.employeeId} ${offset}`);
      return HttpResponse.json({ items: [{ id: `filtered-${offset}` }], totalCount: 36 });
    })
  );
});

afterEach(() => {
  cleanup();
  store.dispatch(api.util.resetApiState());
  clearCachedAuthSession();
});

async function settle() {
  await act(async () => {
    await Promise.all(store.dispatch(api.util.getRunningQueriesThunk()));
  });
}

it('reads only the visible staff history page when balance buckets include pending days', async () => {
  render(profile());
  await screen.findByText('Paid pending 0.5, Unpaid pending 0');
  await screen.findByText('staff-0 of 137');
  await settle();
  expect(reads.sort()).toEqual(['balance staff year', 'history staff year 1 20']);
});

it('uses the history fallback for a missing bucket and clears it when switching staff', async () => {
  pendingDays = undefined;
  const view = render(profile());
  await screen.findByText('Paid pending 1, Unpaid pending 0');
  expect(reads).toContain('history staff year 1 100');
  pendingDays = 0;
  reads = [];
  view.rerender(profile('other'));
  await screen.findByText('other-0 of 137');
  await settle();
  expect(screen.getByText('Paid pending 0, Unpaid pending 0')).toBeInTheDocument();
  expect(reads.sort()).toEqual(['balance other year', 'history other year 1 20']);
});

it('requests only the selected staff table while paging with criteria', async () => {
  render(profile());
  await screen.findByText('staff-0 of 137');
  await settle();
  reads = [];
  fireEvent.click(screen.getByText('Filter'));
  await screen.findByText('filtered-0 of 36');
  fireEvent.click(screen.getByText('Next'));
  await screen.findByText('filtered-20 of 36');
  await settle();
  expect(reads).toEqual(['hr-leave-requests staff 0', 'hr-leave-requests staff 20']);
  reads = [];
  await act(async () => {
    store.dispatch(api.util.invalidateTags([employeeType.employee]));
    await Promise.all(store.dispatch(api.util.getRunningQueriesThunk()));
  });
  await screen.findByText('filtered-20 of 36');
  expect(reads.sort()).toEqual(['balance staff year', 'hr-leave-requests staff 20']);
  fireEvent.click(screen.getByText('Clear'));
  await screen.findByText('staff-0 of 137');
  expect(reads).toContain('history staff year 1 20');
});

it('exports the selected employee, year and history criteria', async () => {
  const jobs: unknown[] = [];
  const download = vi.fn();
  mswServer.use(
    http.post('*/api/hr/table-exports', async ({ request }) => {
      jobs.push(await request.json());
      return HttpResponse.json({ id: 'job', status: 'Completed', rowCount: 36 });
    }),
    http.get('*/api/hr/table-exports/job/download', () => {
      download();
      return new HttpResponse('synthetic', { headers: { 'Content-Type': 'application/pdf' } });
    })
  );
  render(profile());
  await screen.findByText('staff-0 of 137');
  fireEvent.click(screen.getByText('Filter'));
  await screen.findByText('filtered-0 of 36');
  fireEvent.click(screen.getByText('Export'));
  await waitFor(() => expect(download).toHaveBeenCalledOnce());
  expect(jobs).toMatchObject([
    {
      table: 'hr-leave-requests',
      format: 'pdf',
      query: {
        employeeId: 'staff',
        academicYearId: 'year',
        criteria: { filters: [{ column: 'status', type: 'equals', value: 'Pending' }] },
      },
    },
  ]);
});

it('keeps the self-service access check and hides balances when history is forbidden', async () => {
  const selfReads: URL[] = [];
  mswServer.use(
    http.get('*/api/leave-management/my/balances', ({ request }) => {
      selfReads.push(new URL(request.url));
      return HttpResponse.json({ items: [{ paidType: 'Paid', pendingDays: 0.5 }] });
    }),
    http.get('*/api/leave-management/my', ({ request }) => {
      selfReads.push(new URL(request.url));
      return HttpResponse.json({ detail: 'Forbidden' }, { status: 403 });
    })
  );
  render(
    <Provider store={store}>
      <SessionProvider session={session} refetchOnWindowFocus={false}>
        <LeaveBalance mode="self" showBreadcrumbs={false} />
      </SessionProvider>
    </Provider>
  );
  await screen.findByText('You do not have access to My Leave. Contact HR for help.');
  await settle();
  expect(screen.queryByText('Paid pending 0.5')).not.toBeInTheDocument();
  expect(selfReads.some((url) => url.searchParams.get('pageSize') === '100')).toBe(true);
  expect(selfReads.every((url) => !url.searchParams.has('employeeId'))).toBe(true);
  expect(reads).toEqual([]);
});
