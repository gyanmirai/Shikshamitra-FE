import { it, vi, expect } from 'vitest';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { screen } from '@testing-library/react';

import { mountAdmin, adminContext } from './admin-test-harness';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});

it('opens the Admin dashboard without offering old test roles', async () => {
  mswServer.use(
    http.get('*/api/students/dashboard/context', () =>
      HttpResponse.json({ ...adminContext, previewModes: ['principal', 'teacher'] })
    )
  );

  mountAdmin();

  expect(
    await screen.findByRole('button', { name: 'Active students: 111. View details' })
  ).toBeVisible();
  expect(screen.getByRole('tab', { name: 'Today' })).toHaveAttribute('aria-selected', 'true');
  expect(screen.queryByRole('combobox', { name: 'Dashboard view (test)' })).not.toBeInTheDocument();
});
