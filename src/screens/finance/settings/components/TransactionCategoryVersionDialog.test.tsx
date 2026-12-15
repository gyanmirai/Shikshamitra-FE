import { it, vi, expect, beforeEach } from 'vitest';
import { screen, waitFor, fireEvent } from '@testing-library/react';
import { renderWithProviders as render } from 'src/test/test-utils';

import { TransactionCategoryVersionDialog } from './TransactionCategoryVersionDialog';

const mocks = vi.hoisted(() => ({ readImpact: vi.fn(), refetch: vi.fn() }));

vi.mock('src/redux/finance/transactionCategoryVersions', () => ({
  useGetTransactionCategoryVersionImpactQuery: mocks.readImpact,
}));

const applyAction = 'Create version and update existing uses';
const futureAction = 'Create version for future use';

beforeEach(() => {
  mocks.readImpact.mockReset();
  mocks.refetch.mockReset();
});

it.each(['income', 'expense'] as const)(
  'applies the scoped %s transaction count and reason',
  async (kind) => {
    mocks.readImpact.mockReturnValue({
      currentData: {
        usageAreas: ['Transactions'],
        updatableTransactionCount: 2,
        existingUsesToken: 'preview-token',
      },
      refetch: mocks.refetch,
    });
    const onSave = vi.fn().mockResolvedValue(undefined);
    const onCancel = vi.fn();
    render(
      <TransactionCategoryVersionDialog
        id="category"
        kind={kind}
        name="School fees"
        saving={false}
        onSave={onSave}
        onCancel={onCancel}
      />
    );
    expect(mocks.readImpact).toHaveBeenCalledWith({ id: 'category', kind }, expect.anything());
    expect(screen.getByText('Transactions')).toBeVisible();
    expect(
      screen.queryByText(`Updating existing uses shows the revised name on 2 ${kind} transactions.`, {
        exact: false,
      })
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledOnce();
    expect(onSave).not.toHaveBeenCalled();
    const apply = screen.getByRole('button', { name: applyAction });
    fireEvent.click(apply);
    expect(onSave).not.toHaveBeenCalled();
    fireEvent.change(screen.getByRole('textbox', { name: 'Reason for updating existing uses' }), {
      target: { value: '  Correct the category label.  ' },
    });
    fireEvent.click(apply);
    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith(
        {
          updateExistingUses: true,
          expectedExistingUseCount: 2,
          existingUsesToken: 'preview-token',
          changeReason: 'Correct the category label.',
        },
        mocks.refetch
      )
    );
  }
);

it('offers future-only when the usages are referenced setup without editable transaction labels', async () => {
  mocks.readImpact.mockReturnValue({
    currentData: { usageAreas: ['Fee heads'], updatableTransactionCount: 0 },
    refetch: mocks.refetch,
  });
  const onSave = vi.fn().mockResolvedValue(undefined);
  render(
    <TransactionCategoryVersionDialog
      id="category"
      kind="income"
      name="School fees"
      saving={false}
      onSave={onSave}
      onCancel={vi.fn()}
    />
  );
  expect(screen.getByText('Fee heads')).toBeVisible();
  expect(screen.getByRole('button', { name: applyAction })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: futureAction }));
  await waitFor(() => expect(onSave).toHaveBeenCalledWith(undefined, mocks.refetch));
});
