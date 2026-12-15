import type { DeletionReview, DeletionReviewItem } from 'src/types/deletion-review';

import { renderWithProviders } from 'src/test/test-utils';
import { it, vi, expect, describe, beforeEach } from 'vitest';
import { screen, within, waitFor, fireEvent } from '@testing-library/react';

import { DependencyDeletionDialog } from './dependency-deletion-dialog';

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
const toast = vi.hoisted(() => ({ warning: vi.fn(), error: vi.fn() }));
vi.mock('src/components/toast', () => ({ shikshaMitraToast: toast }));

const target = {
  kind: 'form',
  id: 'form-id',
  label: 'Admission Form',
  name: 'Registration',
  concurrencyStamp: 'form-stamp',
};
const dependency = {
  kind: 'offering',
  id: 'class-1-id',
  label: 'Admission offering',
  name: 'Class 1',
  concurrencyStamp: 'offering-stamp',
  canDelete: true,
  context: { label: 'Admission period', value: '2027–2028 Admissions' },
};
const stage = {
  kind: 'workflow',
  id: 'registration-stage-id',
  label: 'Admission Stage',
  name: 'Registration Stage',
  concurrencyStamp: 'stage-stamp',
  canDelete: false,
  reason: 'Delete Class 1 first.',
};
const eligible: DeletionReview = {
  target,
  canDelete: true,
  dependencies: [],
  records: [],
};
const linked: DeletionReview = {
  ...eligible,
  canDelete: false,
  dependencies: [dependency, stage],
};

function setup(review: DeletionReview) {
  const props = {
    reviewLabel: 'Form',
    getResourceLabel: ({ kind, label }: DeletionReviewItem) =>
      kind === 'offering' ? 'Admission Offering' : label,
    review,
    isLoading: false,
    onRefresh: vi.fn().mockResolvedValue(undefined),
    onDelete: vi.fn().mockResolvedValue(undefined),
    onClose: vi.fn(),
  };
  return { ...renderWithProviders(<DependencyDeletionDialog {...props} />), props };
}

describe('dependency deletion review', () => {
  beforeEach(() => vi.clearAllMocks());

  it('confirms only the selected dependency and refreshes before allowing the original deletion', async () => {
    const { props, rerender } = setup(linked);
    const review = screen.getByRole('dialog', { name: 'Review Form Deletion' });
    const rows = within(review).getAllByRole('listitem');
    expect(rows[0]).toHaveTextContent('Class 1');
    expect(within(rows[0]).getByRole('term')).toHaveTextContent('Admission period');
    expect(within(rows[0]).getByRole('definition')).toHaveTextContent('2027–2028 Admissions');
    expect(within(rows[0]).queryByRole('link')).not.toBeInTheDocument();
    expect(rows[1]).toHaveTextContent('Registration Stage');
    expect(rows[1]).toHaveTextContent('Delete Class 1 first.');
    expect(within(rows[1]).queryByRole('term')).not.toBeInTheDocument();
    expect(within(rows[1]).queryByRole('button', { name: /delete/i })).not.toBeInTheDocument();

    fireEvent.click(within(rows[0]).getByRole('button', { name: 'Delete Class 1' }));
    const dependencyDialog = screen.getByRole('dialog', { name: 'Delete Admission Offering?' });
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(dependencyDialog).toHaveTextContent('Class 1');
    fireEvent.click(within(dependencyDialog).getByRole('button', { name: 'Cancel' }));
    expect(props.onDelete).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Delete Class 1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(props.onRefresh).toHaveBeenCalledOnce());
    expect(props.onDelete).toHaveBeenCalledExactlyOnceWith(dependency);
    expect(props.onClose).not.toHaveBeenCalled();

    const eligibleStage = { ...stage, canDelete: true, reason: null };
    rerender(
      <DependencyDeletionDialog {...props} review={{ ...linked, dependencies: [eligibleStage] }} />
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Delete Registration Stage' }));
    const stageDialog = screen.getByRole('dialog', { name: 'Delete Admission Stage?' });
    fireEvent.click(within(stageDialog).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(props.onRefresh).toHaveBeenCalledTimes(2));
    expect(props.onDelete).toHaveBeenNthCalledWith(2, eligibleStage);
    expect(props.onClose).not.toHaveBeenCalled();

    rerender(<DependencyDeletionDialog {...props} review={eligible} />);
    const refreshed = await screen.findByRole('dialog', { name: 'Review Form Deletion' });
    expect(refreshed).toHaveTextContent('No linked records prevent deletion.');
    fireEvent.click(within(refreshed).getByRole('button', { name: 'Delete' }));
    const finalDialog = screen.getByRole('dialog', { name: 'Delete Admission Form?' });
    expect(finalDialog).toHaveTextContent('Registration');
    expect(within(finalDialog).getByTestId('ErrorIcon')).toBeInTheDocument();
    expect(within(finalDialog).queryByRole('link')).not.toBeInTheDocument();
    fireEvent.click(within(finalDialog).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(props.onClose).toHaveBeenCalledOnce());
    expect(props.onDelete).toHaveBeenNthCalledWith(3, target);
  });

  it('reports the blocker once in a compact toast and lets staff open read-only linked settings', () => {
    const blockedReason = 'A saved inquiry already used this form.';
    const { props, rerender } = setup({
      ...linked,
      blockedReason,
      dependencies: [{ ...dependency, canDelete: false, reason: blockedReason }],
      records: [
        { label: 'Inquiry', number: 'INQ-00014' },
        { label: 'Application', number: 'APP-00013' },
      ],
    });
    const dialog = screen.getByRole('dialog', { name: 'Form Deletion Blocked' });
    expect(within(dialog).getAllByRole('button', { name: /^close$/i })).toHaveLength(1);
    expect(toast.warning).toHaveBeenCalledExactlyOnceWith({
      message: blockedReason,
      compact: true,
    });
    expect(dialog).not.toHaveTextContent(blockedReason);
    expect(dialog).toHaveTextContent('INQ-00014');
    expect(dialog).toHaveTextContent('APP-00013');
    const linkedSettings = within(dialog).getByRole('button', { name: 'Linked settings' });
    expect(linkedSettings).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(linkedSettings);
    expect(linkedSettings).toHaveAttribute('aria-expanded', 'true');
    expect(within(dialog).getByRole('button', { name: 'Saved records' })).toHaveAttribute(
      'aria-expanded',
      'false'
    );
    expect(within(dialog).getByText('Class 1')).toBeVisible();
    expect(within(dialog).getByRole('term')).toHaveTextContent('Admission period');
    expect(within(dialog).getByRole('definition')).toHaveTextContent('2027–2028 Admissions');
    expect(within(dialog).queryByRole('link')).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: /^Delete/ })).not.toBeInTheDocument();
    rerender(<DependencyDeletionDialog {...props} review={{ ...props.review }} />);
    expect(toast.warning).toHaveBeenCalledOnce();
  });

  it('refreshes a rejected deletion and replaces the confirmation with the new blockers', async () => {
    const { props, rerender } = setup(eligible);
    props.onDelete.mockRejectedValueOnce(new Error('The form changed since review.'));
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(props.onRefresh).toHaveBeenCalledOnce());
    rerender(<DependencyDeletionDialog {...props} review={linked} />);
    const review = await screen.findByRole('dialog', { name: 'Review Form Deletion' });
    expect(toast.error).toHaveBeenCalledExactlyOnceWith({
      message: 'The form changed since review.',
    });
    expect(review).not.toHaveTextContent('The form changed since review.');
    expect(within(review).queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
    expect(props.onClose).not.toHaveBeenCalled();
  });

  it('shows only the header close control while checking offering deletion eligibility', () => {
    const onClose = vi.fn();
    renderWithProviders(
      <DependencyDeletionDialog
        reviewLabel="Offering"
        isLoading
        onRefresh={vi.fn()}
        onDelete={vi.fn()}
        onClose={onClose}
      />
    );
    const dialog = within(screen.getByRole('dialog', { name: 'Review Offering Deletion' }));
    expect(dialog.getByRole('status', { name: 'Checking deletion eligibility' })).toBeVisible();
    expect(dialog.getAllByRole('button', { name: /^close$/i })).toHaveLength(1);
    fireEvent.click(dialog.getByRole('button', { name: 'close' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('opens the admission form confirmation while checking and enables Delete only after review', async () => {
    const { props, rerender } = setup(eligible);
    const loadingProps = { ...props, review: undefined, pendingConfirmationLabel: 'Admission Form' };

    rerender(<DependencyDeletionDialog {...loadingProps} isLoading />);
    const dialog = screen.getByRole('dialog', { name: 'Delete Admission Form?' });
    const deleteButton = within(dialog).getByRole('button', { name: 'Delete' });
    expect(deleteButton).toBeDisabled();
    expect(within(deleteButton).getByRole('progressbar')).toBeVisible();
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeEnabled();
    fireEvent.click(deleteButton);
    expect(props.onDelete).not.toHaveBeenCalled();

    rerender(<DependencyDeletionDialog {...loadingProps} review={eligible} />);
    expect(screen.getByRole('dialog', { name: 'Delete Admission Form?' })).toBe(dialog);
    expect(dialog).toHaveTextContent('Registration will be permanently deleted.');
    expect(deleteButton).toBeEnabled();
    fireEvent.click(deleteButton);
    await waitFor(() => expect(props.onDelete).toHaveBeenCalledExactlyOnceWith(target));
  });

  it('checks eligibility silently and closes a toast-only blocked attempt without a dialog', () => {
    const props = {
      reviewLabel: 'Form',
      closeOnBlocked: true,
      onRefresh: vi.fn(),
      onDelete: vi.fn(),
      onClose: vi.fn(),
    };
    const { rerender } = renderWithProviders(<DependencyDeletionDialog {...props} isLoading />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(toast.warning).not.toHaveBeenCalled();

    const blockedReason = 'A saved inquiry already used this form.';
    const blockedReview = { ...linked, blockedReason };
    rerender(<DependencyDeletionDialog {...props} review={blockedReview} isLoading={false} />);
    expect(toast.warning).toHaveBeenCalledExactlyOnceWith({
      message: blockedReason,
      compact: true,
    });
    expect(props.onClose).toHaveBeenCalledOnce();
    expect(props.onDelete).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    rerender(
      <DependencyDeletionDialog {...props} review={{ ...blockedReview }} isLoading={false} />
    );
    expect(toast.warning).toHaveBeenCalledOnce();
    expect(props.onClose).toHaveBeenCalledOnce();
  });

  it('keeps the linked settings review when toast-only handling finds an eligible dependency', () => {
    renderWithProviders(
      <DependencyDeletionDialog
        reviewLabel="Form"
        closeOnBlocked
        review={linked}
        isLoading={false}
        onRefresh={vi.fn()}
        onDelete={vi.fn()}
        onClose={vi.fn()}
      />
    );
    const review = screen.getByRole('dialog', { name: 'Review Form Deletion' });
    expect(within(review).getByRole('button', { name: 'Delete Class 1' })).toBeEnabled();
    expect(toast.warning).not.toHaveBeenCalled();
  });

  it('dismisses the review without a second toast if rechecking a failed deletion finds usage', async () => {
    const props = {
      reviewLabel: 'Form',
      closeOnBlocked: true,
      isLoading: false,
      onRefresh: vi.fn().mockResolvedValue(undefined),
      onDelete: vi.fn().mockRejectedValue(new Error('The form was used after the review opened.')),
      onClose: vi.fn(),
    };
    const { rerender } = renderWithProviders(
      <DependencyDeletionDialog {...props} review={eligible} />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(props.onRefresh).toHaveBeenCalledOnce());

    rerender(
      <DependencyDeletionDialog
        {...props}
        review={{ ...linked, blockedReason: 'A saved inquiry already used this form.' }}
      />
    );
    await waitFor(() => expect(props.onClose).toHaveBeenCalledOnce());
    expect(toast.error).toHaveBeenCalledOnce();
    expect(toast.warning).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('locks the confirmation while deleting and offers retry when the review refresh fails', async () => {
    const { props } = setup(linked);
    let resolveDelete!: () => void;
    props.onDelete.mockReturnValueOnce(
      new Promise<void>((resolve) => {
        resolveDelete = resolve;
      })
    );
    props.onRefresh.mockRejectedValueOnce(new Error('Connection lost'));

    fireEvent.click(screen.getByRole('button', { name: 'Delete Class 1' }));
    const deleteButton = screen.getByRole('button', { name: 'Delete' });
    fireEvent.click(deleteButton);
    fireEvent.click(deleteButton);
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape', code: 'Escape' });
    expect(deleteButton).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    expect(props.onDelete).toHaveBeenCalledOnce();
    expect(props.onClose).not.toHaveBeenCalled();

    resolveDelete();
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith({
        message: 'Unable to refresh the deletion review.',
      })
    );
    expect(screen.queryByRole('button', { name: /^Delete/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeEnabled();
  });
});
