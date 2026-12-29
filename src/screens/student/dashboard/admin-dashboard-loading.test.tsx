import { it, vi, expect } from 'vitest';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { act, screen, waitFor } from '@testing-library/react';

import { mountAdmin, adminContext, adminOptions, deferAdminResponse } from './admin-test-harness';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});
vi.setConfig({ testTimeout: 15000 });

it('keeps one dashboard skeleton around the filters and cards during startup', async () => {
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

  const dashboard = screen.getByRole('region', { name: 'Student dashboard' });
  const skeleton = screen.getByRole('status', loading);
  const placeholders = [...dashboard.querySelectorAll('.MuiSkeleton-root')];
  expect(placeholders.length).toBeGreaterThan(0);
  expect(placeholders.every((placeholder) => skeleton.contains(placeholder))).toBe(true);
  expect(screen.queryByRole('button', { name: 'Reset filters' })).not.toBeInTheDocument();
  expect(screen.queryByRole('combobox', { name: 'Board' })).not.toBeInTheDocument();

  act(() => filters.release());
  await screen.findByRole('combobox', { name: 'Board' });
  await screen.findByRole('button', { name: 'Active students: 111. View details' });
  expect(screen.queryByRole('status', loading)).not.toBeInTheDocument();
});
