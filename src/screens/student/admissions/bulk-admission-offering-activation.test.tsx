import { vi, it, expect, describe, beforeEach } from 'vitest';
import { render, screen, within, fireEvent } from '@testing-library/react';

import { BulkAdmissionOfferingActivation } from './bulk-admission-offering-activation';

import type { useBulkAdmissionOfferingActivation } from './use-bulk-admission-offering-activation';

vi.mock('src/components/iconify', () => ({ Iconify: () => <span aria-hidden="true" /> }));
const toast = vi.hoisted(() => ({ error: vi.fn(), dismiss: vi.fn() }));
vi.mock('src/components/toast', () => ({ shikshaMitraToast: toast }));

const state = () =>
  ({
    selectedRows: [{ id: 'one' }, { id: 'two' }],
    selectedIds: ['one', 'two'],
    eligibleRows: [],
    busy: false,
    progress: null,
    failures: [],
    confirmationOpen: false,
    clearSelection: vi.fn(),
    requestActivation: vi.fn(),
    confirmActivation: vi.fn(),
    cancelActivation: vi.fn(),
    toggleSelection: vi.fn(),
    toggleAll: vi.fn(),
  }) as unknown as ReturnType<typeof useBulkAdmissionOfferingActivation>;

describe('Bulk activation controls', () => {
  beforeEach(() => vi.clearAllMocks());
  it('shows the selection count and an outcome-labelled action', () => {
    const activation = state();
    render(<BulkAdmissionOfferingActivation activation={activation} disabled={false} />);
    expect(screen.getByRole('status')).toHaveTextContent('2 offerings selected');
    fireEvent.click(screen.getByRole('button', { name: 'Activate Selected' }));
    expect(activation.requestActivation).toHaveBeenCalledOnce();
  });
  it('uses a plain confirmation without extra information cards', () => {
    const activation = { ...state(), confirmationOpen: true };
    render(<BulkAdmissionOfferingActivation activation={activation} disabled={false} />);
    expect(screen.getByRole('dialog', { name: 'Activate Admission Offerings?' })).toBeVisible();
    expect(screen.getByText('2 selected offerings will become active.')).toBeVisible();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Activate' }));
    expect(activation.confirmActivation).toHaveBeenCalledOnce();
  });
  it('shows batch progress on the confirmation button and locks competing actions', () => {
    const activation = {
      ...state(),
      busy: true,
      confirmationOpen: true,
      progress: { completed: 0, total: 2 },
    };
    const { rerender } = render(
      <BulkAdmissionOfferingActivation activation={activation} disabled={false} />
    );
    const dialog = screen.getByRole('dialog', { name: 'Activate Admission Offerings?' });
    expect(screen.getByText('Clear').closest('button')).toBeDisabled();
    expect(screen.getByText('Activate Selected').closest('button')).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeDisabled();
    expect(within(dialog).getByText('2 selected offerings will become active.')).toBeVisible();
    const action = within(dialog).getByRole('button', { name: 'Activating (0/2)…' });
    expect(action).toBeDisabled();
    expect(within(action).getByRole('progressbar')).toBeVisible();
    expect(within(dialog).queryByRole('status')).not.toBeInTheDocument();

    rerender(
      <BulkAdmissionOfferingActivation
        activation={{ ...activation, progress: { completed: 1, total: 2 } }}
        disabled={false}
      />
    );
    expect(action).toHaveAccessibleName('Activating (1/2)…');
    expect(screen.getAllByText('Activating (1/2)…')).toHaveLength(1);
    expect(screen.queryByText(/activating 1 of 2 offerings/i)).not.toBeInTheDocument();
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(activation.cancelActivation).not.toHaveBeenCalled();
  });
  it('keeps per-offering recovery inside the confirmation instead of a raw red page paragraph', () => {
    const activation = {
      ...state(),
      confirmationOpen: true,
      failures: [
        { id: 'two', name: 'Class 2 General', message: 'Publish the registration form first.' },
      ],
    };
    render(<BulkAdmissionOfferingActivation activation={activation} disabled={false} />);
    const dialog = screen.getByRole('dialog', { name: 'Offering Activation Needs Changes' });
    expect(within(dialog).getByText('Class 2 General')).toBeVisible();
    expect(within(dialog).getByText('Publish the registration form first.')).toBeVisible();
    expect(within(dialog).getByRole('button', { name: 'Retry activation' })).toBeEnabled();
    // The batch hook already announces the outcome; local reasons must not announce it again.
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('provides permitted form recovery for a structured configuration failure', () => {
    render(
      <BulkAdmissionOfferingActivation
        disabled={false}
        canReviewForms
        activation={{
          ...state(),
          confirmationOpen: true,
          failures: [
            {
              id: 'two',
              name: 'Class 2',
              message: 'Review required identity.',
              configurationErrors: [
                {
                  code: 'ApplicationFormIdentityIncomplete',
                  message: 'Make Gender required.',
                  formDefinitionId: 'form-2',
                  formName: 'Registration 2026',
                },
              ],
            },
          ],
        }}
      />
    );
    expect(screen.getByRole('link', { name: 'Review Registration 2026' })).toHaveAttribute(
      'href',
      expect.stringContaining('form-2')
    );
    expect(screen.getByText('Make Gender required.')).toBeVisible();
    expect(screen.queryByText('Review required identity.')).not.toBeInTheDocument();
  });
  it('does not render an empty selection toolbar', () => {
    render(
      <BulkAdmissionOfferingActivation
        activation={{ ...state(), selectedRows: [], selectedIds: [] }}
        disabled={false}
      />
    );
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
  it('blocks activation during an external loading/error state', () => {
    render(<BulkAdmissionOfferingActivation activation={state()} disabled />);
    expect(screen.getByRole('button', { name: 'Activate Selected' })).toBeDisabled();
  });
});
