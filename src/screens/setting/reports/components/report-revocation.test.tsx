import { Provider } from 'react-redux';
import { api } from 'src/redux/service';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { configureStore } from '@reduxjs/toolkit';
import { clearCachedAuthSession } from 'src/redux/session-cache';
import { it, vi, expect, afterEach } from 'vitest';
import { render, screen, within, cleanup, waitFor, fireEvent } from '@testing-library/react';

import { ReportHistory } from './report-history';
import { useReportWorkspace } from '../hooks/use-report-workspace';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});
vi.mock('src/components/customizabaleTable', () => ({
  default: ({
    columns,
    data,
  }: {
    columns: { id: string; render: (value: string, row: unknown) => React.ReactNode }[];
    data: { status: string }[];
  }) =>
    data.length ? (
      <>
        {data[0].status}
        {columns.find((col) => col.id === 'actions')!.render('', data[0])}
      </>
    ) : null,
}));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { success: vi.fn(), error: vi.fn() },
}));

function Workspace() {
  const workspace = useReportWorkspace();
  return <ReportHistory workspace={workspace} />;
}

afterEach(() => {
  cleanup();
  clearCachedAuthSession();
});

function setup(canAdd = true, sessionUser = 'owner') {
  let revoked = false;
  const writes = vi.fn();
  const root = '*/api/app/institute-setup-report';
  mswServer.use(
    http.get('*/api/auth/session', () =>
      HttpResponse.json({
        accessToken: 'synthetic',
        profile: { tenantid: 'school', sub: sessionUser },
      })
    ),
    http.get(`${root}/options`, () =>
      HttpResponse.json({
        reportTypes: [
          {
            id: 'shift-register',
            label: 'Shifts',
            requiredPermissions: ['Source.View'],
            columns: [],
          },
        ],
        choices: {},
      })
    ),
    http.get(`${root}/history`, () =>
      HttpResponse.json({
        totalCount: 1,
        items: [
          {
            id: 'job',
            reportTypeId: 'shift-register',
            reportType: 'Shifts',
            fileName: 'Shifts.xlsx',
            status: revoked ? 'Revoked' : 'Completed',
          },
        ],
      })
    ),
    http.post(`${root}/exports/job/revoke`, () => {
      writes();
      revoked = true;
      return new HttpResponse(null, { status: 204 });
    })
  );
  const auth = {
    user: { sub: 'owner' },
    sessionContext: { tenantId: 'school' },
    permissionsInitialized: true,
    permissions: [
      'InstituteSetup.Reports.View',
      'Source.View',
      ...(canAdd ? ['InstituteSetup.Reports.Add'] : []),
    ].map((name) => ({ name, isGranted: true })),
  };
  const store = configureStore({
    reducer: { [api.reducerPath]: api.reducer, auth: () => auth },
    middleware: (defaults) => defaults().concat(api.middleware),
  });
  render(
    <Provider store={store}>
      <Workspace />
    </Provider>
  );
  return writes;
}

it('confirms the file, permits cancellation and refreshes the row after one revocation', async () => {
  const writes = setup();
  const open = await screen.findByRole('button', { name: 'Revoke download' });
  fireEvent.click(open);
  const dialog = await screen.findByRole('dialog');
  expect(dialog).toHaveTextContent('Shifts.xlsx');
  expect(dialog).toHaveTextContent('Previously downloaded copies remain accessible.');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
  expect(writes).not.toHaveBeenCalled();
  fireEvent.click(open);
  fireEvent.click(
    within(await screen.findByRole('dialog')).getByRole('button', { name: 'Revoke download' })
  );
  await screen.findByText('Revoked');
  expect(writes).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('button', { name: 'Download report' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Revoke download' })).toBeNull();
});

it('keeps the action unavailable to viewers', async () => {
  setup(false);
  await screen.findByRole('button', { name: 'Download report' });
  expect(screen.queryByRole('button', { name: 'Revoke download' })).toBeNull();
});

it('does not submit a revocation under a replacement session', async () => {
  const writes = setup(true, 'replacement');
  fireEvent.click(await screen.findByRole('button', { name: 'Revoke download' }));
  const dialog = await screen.findByRole('dialog');
  const confirm = within(dialog).getByRole('button', { name: 'Revoke download' });
  fireEvent.click(confirm);
  await waitFor(() => expect(confirm).toBeEnabled());
  expect(writes).not.toHaveBeenCalled();
});
