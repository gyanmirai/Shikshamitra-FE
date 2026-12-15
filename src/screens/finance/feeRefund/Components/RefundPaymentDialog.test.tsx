import { Provider } from 'react-redux';
import { it, vi, expect } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import confirmPopup from 'src/redux/confirmPopup/confirmPopupSlice';
import { defaultSettings } from 'src/components/settings/config-settings';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

import RefundPaymentDialog from './RefundPaymentDialog';

import type { IStudentFeeData } from '../type';

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('../../components/FinancePrerequisiteState', () => ({
  default: ({ requirements }: any) => (
    <div>{requirements.map((item: any) => item.key).join(',')}</div>
  ),
}));

const refund = {
  name: 'Test Student',
  _refundRequestId: 'refund-1',
  _approvedAmount: 200,
  _refundMethod: 'Cash',
  _allowedPayoutMethods: ['Cash', 'BankTransfer'],
  _defaultExpenseCategoryId: 'category-1',
  _defaultPayingBankAccountId: 'bank-1',
} as IStudentFeeData;

function setup(
  overrides: Partial<IStudentFeeData> = {},
  onSubmit = vi.fn(async () => {}),
  routing: {
    bankAccounts?: any[];
    expenseCategories?: any[];
    isError?: boolean;
    isLoading?: boolean;
  } = {}
) {
  const onClose = vi.fn();
  render(
    <Provider store={configureStore({ reducer: { confirmPopup } })}>
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <RefundPaymentDialog
          refund={{ ...refund, ...overrides }}
          bankAccounts={routing.bankAccounts ?? [{ id: 'bank-1', label: 'School Bank' }]}
          expenseCategories={
            routing.expenseCategories ?? [{ id: 'category-1', label: 'Fee refunds' }]
          }
          bankAccountsLoading={routing.isLoading ?? false}
          routingError={routing.isError}
          loading={false}
          onClose={onClose}
          onSubmit={onSubmit}
        />
      </ThemeProvider>
    </Provider>
  );
  return { onClose, onSubmit };
}

it('requires an available bank for a new payout even when the saved expense category can be retained', async () => {
  const { onSubmit } = setup({ _refundMethod: 'BankTransfer' }, undefined, { bankAccounts: [], expenseCategories: [] });
  expect(screen.getByText('bank-account')).toBeInTheDocument();
  expect(screen.queryByText('expense-category,bank-account')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Cancel' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Record Payment' })).toBeDisabled();
  fireEvent.submit(document.querySelector('form')!);
  await waitFor(() => expect(onSubmit).not.toHaveBeenCalled());
});

it('keeps routing failures distinct from missing expense categories or banks', () => {
  setup({}, undefined, { bankAccounts: [], expenseCategories: [], isError: true });
  expect(screen.getByRole('alert')).toHaveTextContent('Unable to load refund payment routing');
  expect(screen.queryByText('expense-category,bank-account')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Record Payment' })).toBeDisabled();
});

it('requires expense routing for cash and submits without a handover or verification field', async () => {
  const { onSubmit } = setup(
    { _defaultExpenseCategoryId: '', _defaultPayingBankAccountId: '' },
    undefined,
    { bankAccounts: [] }
  );
  expect(screen.getByRole('dialog', { name: 'Record Refund Payment' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Payment Details information' })).toBeTruthy();
  expect(screen.getByText('Student Details')).toBeVisible();
  expect(screen.getByText('Test Student')).toBeTruthy();
  expect(screen.getByText('₹ 200')).toBeTruthy();
  expect(screen.getByRole('textbox', { name: 'Payout method' })).toBeDisabled();
  expect(screen.queryByRole('textbox', { name: /handover|evidence/i })).toBeNull();
  expect(screen.queryByText('bank-account')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Record Payment' }));
  await screen.findByText('Expense category is required');
  expect(screen.queryByRole('combobox', { name: 'Source school bank account' })).toBeNull();
  expect(onSubmit).not.toHaveBeenCalled();
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Expense category' }));
  fireEvent.click(screen.getByRole('option', { name: 'Fee refunds' }));
  fireEvent.click(screen.getByRole('button', { name: 'Record Payment' }));
  await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
  expect(onSubmit).toHaveBeenCalledWith({
    method: 'Cash',
    bankAccountId: '',
    externalReference: '',
    expenseCategoryId: 'category-1',
  });
});

it('shows payer details for a staff refund', () => {
  setup({ _payerKind: 'Staff', name: 'Sample Employee' });
  expect(screen.getByText('Payer Details')).toBeVisible();
  expect(screen.getByText('Sample Employee')).toBeVisible();
  expect(screen.queryByText('Student Details')).not.toBeInTheDocument();
});

it('accepts stored None as valid cash expense routing without a bank', async () => {
  const { onSubmit } = setup({ _defaultExpenseCategoryId: 'none' }, undefined, {
    expenseCategories: [{ id: 'none', label: 'None' }],
  });
  expect(screen.getByText('None excludes this refund from Accounts expenses.')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Record Payment' }));
  await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
  expect(onSubmit).toHaveBeenCalledWith(
    expect.objectContaining({ expenseCategoryId: 'none' })
  );
  expect(screen.queryByRole('combobox', { name: 'Source school bank account' })).toBeNull();
});

it('requires a bank reference for a new non-cash payment', async () => {
  const { onSubmit } = setup({
    _refundMethod: 'BankTransfer',
    _payingBankAccountId: 'bank-1',
  });
  expect(screen.getByRole('textbox', { name: 'Payout method' })).toHaveValue(
    'Bank Transfer (NEFT/RTGS/IMPS)'
  );
  expect(screen.getByRole('combobox', { name: 'Source school bank account' })).not.toHaveAttribute(
    'aria-disabled',
    'true'
  );
  fireEvent.click(screen.getByRole('button', { name: 'Record Payment' }));
  await screen.findByText('Payment reference is required');
  expect(onSubmit).not.toHaveBeenCalled();
  fireEvent.change(screen.getByRole('textbox', { name: 'Bank UTR / transaction reference' }), {
    target: { value: 'UTR-123' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Record Payment' }));
  await waitFor(() =>
    expect(onSubmit).toHaveBeenCalledWith({
      method: 'Bank Transfer (NEFT/RTGS/IMPS)',
      bankAccountId: 'bank-1',
      externalReference: 'UTR-123',
      expenseCategoryId: 'category-1',
    })
  );
});

it('preserves the reference, bank, and expense category of a recorded pending payment', async () => {
  const { onSubmit } = setup({
    _refundMethod: 'BankTransfer',
    _payingBankAccountId: 'bank-1',
    _payingBankLabel: 'Original bank',
    _expenseCategoryId: 'category-1',
    _expenseCategoryName: 'Original expense category',
    _payoutPending: true,
    _payoutReference: 'ORIGINAL-UTR',
  }, undefined, { bankAccounts: [], expenseCategories: [] });
  expect(screen.getByRole('textbox', { name: 'Bank UTR / transaction reference' })).toBeDisabled();
  expect(screen.getByText('Original bank')).toBeVisible();
  expect(screen.getByText('Original expense category')).toBeVisible();
  expect(screen.getByRole('combobox', { name: 'Source school bank account' })).toHaveAttribute(
    'aria-disabled',
    'true'
  );
  fireEvent.click(screen.getByRole('button', { name: 'Record Payment' }));
  await waitFor(() =>
    expect(onSubmit).toHaveBeenCalledWith({
      method: 'Bank Transfer (NEFT/RTGS/IMPS)',
      bankAccountId: 'bank-1',
      externalReference: 'ORIGINAL-UTR',
      expenseCategoryId: 'category-1',
    })
  );
});

it('locks fields, submission, and dismissal while a payment is being recorded', async () => {
  let resolve!: () => void;
  const onSubmit = vi.fn(
    () =>
      new Promise<void>((done) => {
        resolve = done;
      })
  );
  const { onClose } = setup({}, onSubmit);
  const evidence = screen.getByRole('combobox', { name: 'Expense category' });
  fireEvent.click(screen.getByRole('button', { name: 'Record Payment' }));
  await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
  expect(evidence).toHaveAttribute('aria-disabled', 'true');
  expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
  expect(screen.getByRole('status', { name: 'Recording payment…' })).toBeTruthy();
  fireEvent.submit(evidence.closest('form')!);
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape', code: 'Escape' });
  await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
  expect(evidence).toHaveAttribute('aria-disabled', 'true');
  expect(onClose).not.toHaveBeenCalled();
  resolve();
  await waitFor(() => expect(evidence).not.toHaveAttribute('aria-disabled', 'true'));
});

it('retains selected expense routing after a failed request', async () => {
  setup(
    {},
    vi.fn(async () => {
      throw new Error('Payment could not be recorded.');
    })
  );
  const evidence = screen.getByRole('combobox', { name: 'Expense category' });
  fireEvent.click(screen.getByRole('button', { name: 'Record Payment' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Payment could not be recorded.');
  expect(evidence).toHaveTextContent('Fee refunds');
  expect(evidence).not.toHaveAttribute('aria-disabled', 'true');
});

it('requires explicit discard before closing edited payment details', async () => {
  const { onClose, onSubmit } = setup({ _refundMethod: 'BankTransfer' });
  const evidence = screen.getByRole('textbox', { name: 'Bank UTR / transaction reference' });
  fireEvent.change(evidence, { target: { value: 'UTR-123' } });
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(onClose).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Keep Editing' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
  fireEvent.click(screen.getByRole('button', { name: 'Discard Changes' }));
  expect(onClose).toHaveBeenCalledOnce();
  expect(onSubmit).not.toHaveBeenCalled();
});
