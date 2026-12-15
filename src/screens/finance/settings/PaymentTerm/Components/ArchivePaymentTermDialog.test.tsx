import { it, vi, expect } from 'vitest';
import { act, render, screen, within, waitFor, fireEvent } from '@testing-library/react';

import type { PaymentTermListItem } from 'src/redux/finance/paymentTerm';

import { ArchivePaymentTermDialog } from './ArchivePaymentTermDialog';

vi.mock('react-redux', () => ({
  useSelector: () => ({ isChanges: false }),
  useDispatch: () => vi.fn(),
}));

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));

const term: PaymentTermListItem = {
  id: 'term',
  name: 'One Time Payment',
  code: 'ONE-TIME',
  academicYearId: 'year',
  boardId: 'board',
  status: 'Active',
  isDefault: false,
  currentVersionNumber: 1,
  hasDraft: false,
  hasPublishedVersion: true,
  installmentCount: 1,
  referencedStructureCount: 0,
  canDirectEdit: true,
};

it('shows a warning with the record and consequence and uses the confirmation footer', () => {
  const onClose = vi.fn();
  render(
    <ArchivePaymentTermDialog
      term={{ ...term, referencedStructureCount: 2 }}
      onClose={onClose}
      onArchive={vi.fn()}
    />
  );

  const dialog = within(screen.getByRole('dialog', { name: 'Archive Payment Term?' }));
  expect(dialog.getByText('One Time Payment')).toBeInTheDocument();
  expect(dialog.queryByRole('list', { name: 'Used in' })).not.toBeInTheDocument();
  expect(dialog.getByText(/will be unavailable for future use/)).toBeInTheDocument();
  expect(dialog.getByTestId('WarningAmberIcon')).toBeInTheDocument();
  expect(dialog.getByRole('button', { name: 'Close dialog' })).toBeEnabled();
  expect(dialog.queryByRole('textbox')).not.toBeInTheDocument();
  const archive = dialog.getByRole('button', { name: 'Archive' });
  expect(archive.closest('.MuiDialogContent-root')).toBeNull();
  expect(archive).toBeEnabled();
  expect(archive).toHaveClass('MuiButton-containedInherit');
  expect(dialog.queryByRole('button', { name: 'Close' })).not.toBeInTheDocument();
  fireEvent.click(dialog.getByRole('button', { name: 'Cancel' }));
  expect(onClose).toHaveBeenCalledOnce();
});

it('shows the draft mapping blocker without a usage list or archive action', () => {
  const onArchive = vi.fn();
  render(
    <ArchivePaymentTermDialog
      term={{ ...term, archiveBlockingMappingCount: 1, referencedStructureCount: 2 }}
      onClose={vi.fn()}
      onArchive={onArchive}
    />
  );
  const dialog = within(screen.getByRole('dialog', { name: 'Archive Payment Term?' }));
  expect(dialog.queryByRole('list', { name: 'Used in' })).not.toBeInTheDocument();
  expect(
    dialog.getByText(/replace or remove this payment term from draft fee structures/i)
  ).toBeVisible();
  expect(dialog.queryByRole('button', { name: 'Archive' })).not.toBeInTheDocument();
  expect(dialog.getByRole('button', { name: 'Close' })).toBeEnabled();
  expect(onArchive).not.toHaveBeenCalled();
});

it('archives with one click and locks dismissal while the request is pending', async () => {
  const onClose = vi.fn();
  let finish!: () => void;
  const onArchive = vi.fn(
    () =>
      new Promise<void>((resolve) => {
        finish = resolve;
      })
  );
  render(<ArchivePaymentTermDialog term={term} onClose={onClose} onArchive={onArchive} />);

  const dialog = within(screen.getByRole('dialog', { name: 'Archive Payment Term?' }));
  const archive = dialog.getByRole('button', { name: 'Archive' });
  fireEvent.click(archive);
  await waitFor(() => expect(onArchive).toHaveBeenCalledExactlyOnceWith());
  expect(archive).toBeDisabled();
  expect(dialog.getByRole('button', { name: 'Cancel' })).toBeDisabled();
  expect(dialog.getByRole('button', { name: 'Close dialog' })).toBeDisabled();
  fireEvent.keyDown(archive, { key: 'Escape' });
  expect(onClose).not.toHaveBeenCalled();

  await act(async () => finish());
  expect(dialog.getByRole('button', { name: 'Cancel' })).toBeEnabled();
});
