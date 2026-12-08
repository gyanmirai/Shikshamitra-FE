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
  render(<ArchivePaymentTermDialog term={term} onClose={onClose} onArchive={vi.fn()} />);

  const dialog = within(screen.getByRole('dialog', { name: 'Archive Payment Term?' }));
  expect(dialog.getByText('One Time Payment')).toBeInTheDocument();
  expect(dialog.getByText(/becomes unavailable for new fee structures/)).toBeInTheDocument();
  expect(dialog.getByTestId('WarningAmberIcon')).toBeInTheDocument();
  expect(dialog.getByRole('button', { name: 'Close dialog' })).toBeEnabled();
  expect(dialog.getByRole('textbox', { name: /Archive reason/ })).toBeRequired();
  const archive = dialog.getByRole('button', { name: 'Archive' });
  expect(archive.closest('.MuiDialogContent-root')).toBeNull();
  expect(archive).toBeDisabled();
  expect(archive).toHaveClass('MuiButton-containedInherit');
  expect(dialog.queryByRole('button', { name: 'Close' })).not.toBeInTheDocument();
  fireEvent.click(dialog.getByRole('button', { name: 'Cancel' }));
  expect(onClose).toHaveBeenCalledOnce();
});

it('shows the draft mapping and blocks confirmation while it is in use', () => {
  const onArchive = vi.fn();
  render(
    <ArchivePaymentTermDialog
      term={{ ...term, archiveBlockingMappingCount: 1, referencedStructureCount: 2 }}
      onClose={vi.fn()}
      onArchive={onArchive}
    />
  );
  const dialog = within(screen.getByRole('dialog', { name: 'Archive Payment Term?' }));
  const usage = within(dialog.getByRole('list', { name: 'Used in' }));
  expect(usage.getByText('Draft fee head mappings').nextElementSibling).toHaveTextContent('1');
  expect(
    dialog.getByText(/replace or remove this payment term from draft fee structures/i)
  ).toBeVisible();
  expect(dialog.queryByRole('button', { name: 'Archive' })).not.toBeInTheDocument();
  expect(dialog.getByRole('button', { name: 'Close' })).toBeEnabled();
  expect(onArchive).not.toHaveBeenCalled();
});

it('rejects whitespace and submits a trimmed reason while locking dismissal during the request', async () => {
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
  const reason = dialog.getByRole('textbox', { name: /Archive reason/ });
  const archive = dialog.getByRole('button', { name: 'Archive' });
  fireEvent.change(reason, { target: { value: '   ' } });
  expect(archive).toBeDisabled();

  fireEvent.change(reason, { target: { value: ' Replaced by annual schedule ' } });
  await waitFor(() => expect(archive).toBeEnabled());
  fireEvent.click(archive);
  await waitFor(() =>
    expect(onArchive).toHaveBeenCalledExactlyOnceWith('Replaced by annual schedule')
  );
  expect(dialog.getByRole('button', { name: 'Cancel' })).toBeDisabled();
  expect(dialog.getByRole('button', { name: 'Close dialog' })).toBeDisabled();
  expect(reason).toBeDisabled();
  fireEvent.keyDown(reason, { key: 'Escape' });
  expect(onClose).not.toHaveBeenCalled();

  await act(async () => finish());
  expect(reason).toHaveValue(' Replaced by annual schedule ');
  expect(dialog.getByRole('button', { name: 'Cancel' })).toBeEnabled();
});
