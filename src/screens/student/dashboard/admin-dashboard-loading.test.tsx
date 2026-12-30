import { it, vi, expect } from 'vitest';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { act, screen, waitFor } from '@testing-library/react';

import { mountAdmin, adminContext, adminOptions, adminRequests, deferAdminResponse } from './admin-test-harness';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});
vi.setConfig({ testTimeout: 15000 });

it('starts authorized unfiltered summaries alongside the hierarchy and shows usable totals first', async () => {
  const context = deferAdminResponse();
  const filters = deferAdminResponse();
  const requestFilters = vi.fn();
  mswServer.use(
    http.get('*/api/students/dashboard/context', async () => {
      await context.promise;
      return HttpResponse.json(adminContext);
    }),
    http.get('*/api/students/dashboard/filters', async () => {
      requestFilters();
      await filters.promise;
      return HttpResponse.json({ data: adminOptions });
    })
  );

  mountAdmin();
  const loading = { name: 'Loading student dashboard' };
  await screen.findByRole('status', loading);
  expect(screen.getByRole('heading', { name: 'Student Dashboard' })).toBeVisible();
  expect(requestFilters).not.toHaveBeenCalled();
  act(() => context.release());
  await waitFor(() => expect(requestFilters).toHaveBeenCalledOnce());

  try {
    await screen.findByRole('button', { name: 'Active students: 111. View details' });
    expect(screen.queryByRole('status', loading)).not.toBeInTheDocument();
    await waitFor(() =>
      expect(adminRequests.map(({ path }) => path)).toEqual(
        expect.arrayContaining(['records', 'admissions', 'attendance', 'activity', 'tasks'])
      )
    );
    const activity = adminRequests.find(({ path }) => path === 'activity');
    expect(activity?.query.get('includeConversion')).toBe('false');
  } finally {
    act(() => filters.release());
  }
  await waitFor(() =>
    expect(screen.getByRole('combobox', { name: 'Board' })).not.toHaveAttribute(
      'aria-disabled',
      'true'
    )
  );
  expect(adminRequests.filter(({ path }) => path === 'records')).toHaveLength(1);
});
