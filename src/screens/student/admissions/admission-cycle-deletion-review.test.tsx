import type { DeletionReview } from 'src/types/deletion-review';

import { Provider } from 'react-redux';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { it, vi, expect, beforeEach } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { clearCachedAuthSession } from 'src/redux/session-cache';
import { defaultSettings } from 'src/components/settings/config-settings';
import { render, screen, within, waitFor, fireEvent } from '@testing-library/react';
import { createDocumentTestStore } from 'src/redux/student/admissions/document-test-fixture';

import { AdmissionSettingsDeleteDialog } from './admission-settings-delete-dialog';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});

vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

const period = { id: 'cycle-1', kind: 'cycle' } as const;
const path = `*/api/student/enrollment/admissions/settings-deletion/${period.kind}/${period.id}`;
const unusedReview: DeletionReview = {
  target: {
    ...period,
    name: 'Mid-Session Admission Cycle',
    label: 'Admission Period',
    concurrencyStamp: 'fresh-stamp',
  },
  canDelete: true,
  dependencies: [],
  records: [],
};

beforeEach(() => {
  clearCachedAuthSession();
  mswServer.use(http.get('*/api/auth/session', () => HttpResponse.json(null)));
});

function setup(review: DeletionReview) {
  const onClose = vi.fn();
  const remove = vi.fn();
  mswServer.use(
    http.get(path, () => HttpResponse.json(review)),
    http.delete(path, ({ request }) => {
      remove(new URL(request.url).searchParams.get('concurrencyStamp'));
      return new HttpResponse(null, { status: 204 });
    })
  );
  render(
    <Provider store={createDocumentTestStore()}>
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <AdmissionSettingsDeleteDialog target={period} onClose={onClose} />
      </ThemeProvider>
    </Provider>
  );
  return { onClose, remove };
}

it('shows zero usage only after the server approves deleting an unused admission period', async () => {
  const { remove } = setup(unusedReview);
  expect(screen.queryByText('Offerings: 0 · Applications: 0')).not.toBeInTheDocument();
  const confirmation = within(await screen.findByRole('dialog', { name: 'Delete Admission Period?' }));
  expect(confirmation.getByText('Offerings: 0 · Applications: 0')).toBeVisible();
  expect(remove).not.toHaveBeenCalled();
  fireEvent.click(confirmation.getByRole('button', { name: 'Delete' }));
  await waitFor(() => expect(remove).toHaveBeenCalledExactlyOnceWith('fresh-stamp'));
});

it('blocks confirmation and keeps the offered record evidence for an admission period in use', async () => {
  const { remove } = setup({
    ...unusedReview,
    canDelete: false,
    blockedReason: 'A saved inquiry or application has used this setting. It cannot be deleted.',
    records: [{ label: 'Application', number: 'APP-006' }],
  });
  const review = within(await screen.findByRole('dialog', { name: 'Admission Period Deletion Blocked' }));
  expect(review.getByText('APP-006')).toBeVisible();
  expect(review.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
  expect(review.queryByText('Offerings: 0 · Applications: 0')).not.toBeInTheDocument();
  expect(remove).not.toHaveBeenCalled();
});
