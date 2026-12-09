import { Provider } from 'react-redux';
import { api } from 'src/redux/service';
import { configureStore } from '@reduxjs/toolkit';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { financePermissions } from 'src/constants/finance-menu';

import { ConcessionTypeRequestUsage } from './ConcessionTypeRequestUsage';

const transport = vi.hoisted(() => ({
  calls: [] as Array<{ url: string; params: Record<string, unknown> }>,
}));

vi.mock('src/redux/service', async () => {
  const { createApi } = await import('@reduxjs/toolkit/query/react');
  const { tagTypes } = await import('src/redux/tagTypes');
  return {
    api: createApi({
      reducerPath: 'api',
      tagTypes,
      endpoints: () => ({}),
      baseQuery: async (args: (typeof transport.calls)[number]) => {
        transport.calls.push(args);
        const requests = [
          {
            id: 'request-1',
            studentName: 'Asha Rao',
            grNumber: '105',
            status: 6,
            statusName: 'Draft',
            createdAt: '2026-11-16T12:00:00',
          },
          {
            id: 'request-2',
            studentName: 'Jai Sen',
            grNumber: '108',
            status: 0,
            statusName: 'Pending',
            createdAt: '2026-11-15T12:00:00',
          },
          {
            id: 'request-3',
            studentName: 'Ken Paul',
            status: 1,
            statusName: 'Approved',
            createdAt: '2026-11-10T12:00:00',
          },
          {
            id: 'request-4',
            studentName: 'Mia Roy',
            status: 1,
            statusName: 'Approved',
            createdAt: '2026-11-09T12:00:00',
          },
          {
            id: 'request-5',
            studentName: 'Noor Shah',
            status: 1,
            statusName: 'Approved',
            createdAt: '2026-11-08T12:00:00',
          },
          {
            id: 'request-6',
            studentName: 'Uma Iyer',
            status: 4,
            statusName: 'PartiallyReversed',
            createdAt: '2026-11-07T12:00:00',
          },
        ];
        const { page, pageSize } = args.params as { page: number; pageSize: number };
        const offset = (page - 1) * pageSize;
        return {
          data: { totalCount: requests.length, items: requests.slice(offset, offset + pageSize) },
        };
      },
    }),
  };
});

function setup(canViewRequests = true) {
  const store = configureStore({
    reducer: {
      [api.reducerPath]: api.reducer,
      auth: () => ({
        permissions: [
          {
            name: financePermissions.fees.concessionActions.view,
            isGranted: canViewRequests,
          },
        ],
      }),
      globalState: () => ({ currentYear: { id: 'year-2026' } }),
    },
    middleware: (getDefault) => getDefault().concat(api.middleware),
  });
  return render(
    <Provider store={store}>
      <ConcessionTypeRequestUsage concessionTypeId="type-02" />
    </Provider>
  );
}

beforeEach(() => {
  transport.calls = [];
});

describe('Concession type request usage', () => {
  it('lists identifiable requests and pages through the selected type', async () => {
    setup();
    expect(await screen.findByText('Asha Rao')).toBeVisible();
    expect(screen.getByText('Draft')).toBeVisible();
    expect(screen.getByText(/GR 105.*16 Nov 2026/)).toBeVisible();
    expect(screen.getByText('Jai Sen')).toBeVisible();
    expect(transport.calls[0]).toMatchObject({
      url: '/concession-request/types/type-02/requests',
      params: { academicYearId: 'year-2026', page: 1, pageSize: 5 },
    });
    fireEvent.click(screen.getByRole('button', { name: /next page/i }));
    expect(await screen.findByText('Uma Iyer')).toBeVisible();
    expect(screen.getByText('Partially Reversed')).toBeVisible();
    expect(transport.calls[1].params.page).toBe(2);
  });

  it('keeps request identities private without Concessions View access', () => {
    setup(false);
    expect(screen.getByText(/You need permission to view concession requests/)).toBeVisible();
    expect(transport.calls).toEqual([]);
  });
});
