import React from 'react';
import { it, vi, expect, describe } from 'vitest';
import { render, screen, within, fireEvent, waitFor } from '@testing-library/react';

import BankAccountTable from './BankAccountTable';

import type { IBankAccount } from './type';

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('react-redux', () => ({
  useSelector: () => ({ isChanges: false }),
  useDispatch: () => vi.fn(),
}));
vi.mock('src/hooks/useAccountSettingPermissions', () => ({
  useAccountSettingPermissions: () => ({ canChangeStatus: true, canEdit: true, canDelete: true }),
}));
const { patchStatus } = vi.hoisted(() => ({
  patchStatus: vi.fn(() => ({ unwrap: async () => ({}) })),
}));
vi.mock('src/redux/customQueryAndMutation', () => ({ default: () => [patchStatus, {}] }));
vi.mock('src/redux/finance/BankAccountManage/bankAccountApi', () => ({
  useGetBankAccountVersionsQuery: () => ({}),
  usePatchBankAccountStatusMutation: vi.fn(),
  useSetDefaultBankAccountMutation: () => [vi.fn(), {}],
}));
vi.mock('src/screens/finance/settings/components/AccountCategoryVersionDrawer', () => ({
  default: () => null,
}));
vi.mock('src/components/adaptive-three-dots-actions', () => ({
  default: ({ actions, directActionLimit }: any) => (
    <div data-testid="row-actions" data-limit={directActionLimit}>
      {actions.map((action: any) => (
        <button type="button" key={action.id} onClick={action.onClick} disabled={action.disabled} title={action.tooltip}>
          {action.label}
        </button>
      ))}
    </div>
  ),
}));
vi.mock('src/components/customizabaleTable', () => ({
  default: ({ columns, data, handleRowClick }: any) => (
    <div>
      {data.map((row: any) => (
        <div
          key={row.id}
          data-testid="row"
          role="button"
          tabIndex={0}
          onKeyDown={(event) => {
            if (event.key === 'Enter') handleRowClick(row);
          }}
          onClick={() => handleRowClick(row)}
        >
          {columns
            .filter((col: any) => ['bankName', 'isActive', 'action'].includes(col.id))
            .map((col: any) => (
              <React.Fragment key={col.id}>{col.render(row[col.id], row)}</React.Fragment>
            ))}
        </div>
      ))}
    </div>
  ),
}));
const bank = { id: 'bank', bankName: 'School Bank', isActive: true, canDelete: false } as IBankAccount;
function show(account = bank) {
  const props = {
    data: [account],
    onView: vi.fn(),
    onEdit: vi.fn(),
    onDelete: vi.fn(),
  };
  render(<BankAccountTable {...props} />);
  return props;
}
describe('bank list activity entry', () => {
  it('identifies the default account and offers Archive', async () => {
    const props = show({ ...bank, isDefault: true, usageAreas: ['Fee collections'] });
    expect(screen.getByRole('img', { name: 'Default bank account' })).toBeVisible();
    fireEvent.click(screen.getByRole('switch', { name: 'Archive School Bank' }));
    const dialog = screen.getByRole('dialog', { name: 'Archive Bank Account?' });
    expect(dialog).toHaveTextContent('will be unavailable for future use.');
    expect(within(dialog).getByRole('button', { name: 'Archive' })).toBeEnabled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Set as default' })).toBeDisabled();
    const deleteButton = screen.getByRole('button', { name: 'Delete' });
    expect(deleteButton).toBeEnabled();
    fireEvent.click(deleteButton);
    expect(props.onDelete).toHaveBeenCalled();
    expect(deleteButton).toHaveAttribute(
      'title',
      'Archive this bank account before deleting it.'
    );
  });
  it('archives a bank account used by payment routing without asking for a reason', async () => {
    show({
      ...bank,
      concurrencyStamp: 'account-version',
      maskedAccountNumber: '**1234',
      deactivationBlockers: ['Active refund policies'],
      usageAreas: ['Refund policies'],
    });
    fireEvent.click(screen.getByRole('switch', { name: 'Archive School Bank' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Archive Bank Account?' }));
    expect(dialog.getByText(/will be unavailable for future use/)).toBeVisible();
    expect(dialog.queryByText(/refund policies/i)).not.toBeInTheDocument();
    expect(dialog.queryByRole('textbox')).not.toBeInTheDocument();
    fireEvent.click(dialog.getByRole('button', { name: 'Archive' }));
    await waitFor(() =>
      expect(patchStatus).toHaveBeenCalledWith({
        id: 'bank',
        body: {
          isActive: false,
          deactivationReason: 'Archived through Finance settings (automatic audit note).',
          concurrencyStamp: 'account-version',
        },
      })
    );
  });
  it('places Edit and Delete before the overflow actions', () => {
    const props = show();
    expect(screen.getByText('School Bank')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'School Bank' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'School Bank' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'View activity' })).not.toBeInTheDocument();
    expect(props.onView).not.toHaveBeenCalled();
    const rowActions = screen.getByTestId('row-actions');
    expect(rowActions).toHaveAttribute('data-limit', '2');
    expect(Array.from(rowActions.querySelectorAll('button'), (button) => button.textContent))
      .toEqual(['Edit', 'Delete', 'Set as default', 'Version history']);
  });
  it('isolates history, edit, delete and active switch from row opening', () => {
    const deletableBank = { ...bank, isActive: false, canDelete: true };
    const props = show(deletableBank);
    ['Version history', 'Edit', 'Delete'].forEach((name) =>
      fireEvent.click(screen.getByRole('button', { name }))
    );
    fireEvent.click(screen.getByRole('switch', { name: 'Restore School Bank' }));
    expect(props.onView).not.toHaveBeenCalled();
    expect(props.onEdit).toHaveBeenCalledWith(deletableBank);
    expect(props.onDelete).toHaveBeenCalledWith(deletableBank);
  });
  it('opens the activity through a plain row click', () => {
    const props = show();
    fireEvent.click(screen.getByTestId('row'));
    expect(props.onView).toHaveBeenCalledWith(bank);
  });
});
