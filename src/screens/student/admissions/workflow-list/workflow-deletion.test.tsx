import type { DeletionReview } from 'src/types/deletion-review';

import { it, vi, expect } from 'vitest';
import { renderWithProviders } from 'src/test/test-utils';
import { screen, within, waitFor, fireEvent } from '@testing-library/react';

import { AdmissionSettingsDeleteDialog } from '../admission-settings-delete-dialog';

const mocks = vi.hoisted(() => ({ review: vi.fn(), remove: vi.fn() }));

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { success: vi.fn(), warning: vi.fn(), error: vi.fn() },
}));
vi.mock('src/redux/student/admissions/admission-settings-deletion-api', () => ({
  useGetAdmissionSettingsDeletionReviewQuery: mocks.review,
  useDeleteAdmissionSettingMutation: () => [mocks.remove],
  invalidateAdmissionSettingLists: vi.fn(),
}));

const target = { id: 'workflow-1', kind: 'workflow' } as const;
const eligible: DeletionReview = {
  target: {
    ...target,
    label: 'Workflow',
    name: 'Standard Admission Workflow · v1',
    concurrencyStamp: 'review-stamp',
  },
  canDelete: true,
  dependencies: [],
  records: [],
};

it('states verified offering and application usage before confirming workflow deletion', async () => {
  mocks.review.mockReturnValue({ currentData: eligible });
  mocks.remove.mockReturnValue({ unwrap: async () => undefined });
  const onClose = vi.fn();
  renderWithProviders(<AdmissionSettingsDeleteDialog target={target} onClose={onClose} />);

  const confirmation = screen.getByRole('dialog', { name: 'Delete Admission Stage?' });
  expect(confirmation).toHaveTextContent('Offerings: 0 · Applications: 0');
  expect(confirmation).toHaveTextContent('Standard Admission Workflow · v1');
  fireEvent.click(within(confirmation).getByRole('button', { name: 'Delete' }));
  expect(mocks.remove).toHaveBeenCalledExactlyOnceWith({
    ...target,
    concurrencyStamp: 'review-stamp',
  });
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
});

it('shows the linked records and blocks deletion when the review finds workflow usage', () => {
  mocks.remove.mockClear();
  mocks.review.mockReturnValue({
    currentData: {
      ...eligible,
      canDelete: false,
      blockedReason: 'A saved inquiry or application has used this setting. It cannot be deleted.',
      records: [{ label: 'Application', number: 'APP-001' }],
    } satisfies DeletionReview,
  });
  renderWithProviders(<AdmissionSettingsDeleteDialog target={target} onClose={vi.fn()} />);

  const review = screen.getByRole('dialog', { name: 'Admission Stage Deletion Blocked' });
  expect(review).toHaveTextContent('APP-001');
  expect(review).not.toHaveTextContent('Offerings: 0 · Applications: 0');
  expect(within(review).queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
  expect(mocks.remove).not.toHaveBeenCalled();
});
