import React from 'react';
import { it, vi, expect, describe } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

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
vi.mock('src/redux/customQueryAndMutation', () => ({ default: () => [vi.fn(), {}] }));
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
  it('identifies and protects the default account', async () => {
    const props = show({ ...bank, isDefault: true });
    expect(screen.getByRole('img', { name: 'Default bank account' })).toBeVisible();
    fireEvent.click(screen.getByRole('switch', { name: 'Deactivate School Bank' }));
    const dialog = screen.getByRole('dialog', { name: 'Deactivate Bank Account?' });
    expect(dialog).toHaveTextContent('Set another active bank account as the default first.');
    expect(dialog).not.toHaveTextContent('Deactivation reason');
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Set as default' })).toBeDisabled();
    const deleteButton = screen.getByRole('button', { name: 'Delete' });
    expect(deleteButton).toBeEnabled();
    fireEvent.click(deleteButton);
    expect(props.onDelete).toHaveBeenCalled();
    expect(deleteButton).toHaveAttribute(
      'title',
      'Set another active bank account as the default before deleting this account.'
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
    fireEvent.click(screen.getByRole('switch', { name: 'Activate School Bank' }));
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
