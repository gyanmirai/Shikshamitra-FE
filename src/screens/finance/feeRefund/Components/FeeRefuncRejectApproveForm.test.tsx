import { it, vi, expect, describe } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

import FeeRefundReasonApprovalForm from './FeeRefuncRejectApproveForm';

const routing = vi.hoisted(() => ({
  currentData: {
    expenseCategories: [{ id: 'expense', label: 'Refund expense' }],
    bankAccounts: [{ id: 'bank', label: 'School account' }],
  },
  refetch: vi.fn(),
}));
vi.mock('src/redux/finance/financeRoutingApi', () => ({
  useGetFinanceRoutingOptionsQuery: () => routing,
}));

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/components/back-popup-check/BackPopUpCheck', () => ({
  BackPopUpChecked: ({ children }: any) => children,
}));
vi.mock('src/components/customDialog', () => ({
  DialogScrollContent: ({ children }: any) => children,
}));
vi.mock('src/components/shaking-text-field', () => ({ default: ({ children }: any) => children }));

describe('refund approval and rejection', () => {
  it('does not request a bank for cash approval', async () => {
    const onClose = vi.fn();
    render(
      <FeeRefundReasonApprovalForm
        mode="Approve"
        cashRefund
        academicYearId="year"
        defaultExpenseCategoryId="expense"
        onClose={onClose}
      />
    );
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: /Expense category/ })).toHaveTextContent(
        'Refund expense'
      )
    );
    expect(screen.queryByRole('combobox', { name: /Source school bank account/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Approve and pay cash' })).toBeEnabled();
  });

  it('collects only an expense category for cash approval', async () => {
    const onClose = vi.fn();
    render(
      <FeeRefundReasonApprovalForm
        mode="Approve"
        cashRefund
        academicYearId="year"
        onClose={onClose}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Approve and pay cash' }));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.mouseDown(screen.getByRole('combobox', { name: /Expense category/ }));
    fireEvent.click(await screen.findByRole('option', { name: 'Refund expense' }));
    fireEvent.click(screen.getByRole('button', { name: 'Approve and pay cash' }));
    await waitFor(() =>
      expect(onClose).toHaveBeenCalledWith(null, true, undefined, {
        expenseCategoryId: 'expense',
      })
    );
  });

  it('approves without collecting expense routing or payment details', async () => {
    const onClose = vi.fn();
    render(<FeeRefundReasonApprovalForm mode="Approve" onClose={onClose} />);
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Expense category|bank account/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(onClose).toHaveBeenCalledWith(null, true, undefined));
  });

  it('allows rejection with a reason without requiring a payment method', async () => {
    const onClose = vi.fn();
    render(
      <FeeRefundReasonApprovalForm
        mode="Reject"
        student={{
          name: 'Sample Student',
          grNo: '001026',
          rollNo: '07',
          class: 'Class 8',
          division: 'A',
        }}
        onClose={onClose}
      />
    );
    expect(screen.getByText('Student Details')).toBeVisible();
    expect(screen.getByText('Sample Student')).toBeVisible();
    expect(screen.getByText('001026')).toBeVisible();
    expect(screen.getByText('07')).toBeVisible();
    expect(screen.getByText('Class 8 / A')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Reject' }));
    await screen.findByText('Reason is required');
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.change(screen.getByRole('textbox', { name: 'Reason *' }), {
      target: { value: 'Not eligible' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Reject' }));
    await waitFor(() => expect(onClose).toHaveBeenCalledWith(null, true, 'Not eligible'));
  });

  it('requires staff to complete the parent method, recipient and reason before cash payout', async () => {
    const onClose = vi.fn();
    render(
      <FeeRefundReasonApprovalForm
        mode="Approve"
        academicYearId="year"
        defaultExpenseCategoryId="expense"
        parentRequest={{ allowedPayoutMethods: ['Cash', 'Cheque'], canPayCash: true }}
        onClose={onClose}
      />
    );
    expect(screen.getByText('Requested by Parent')).toBeVisible();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Approve' })).toBeDisabled());
    fireEvent.mouseDown(screen.getByRole('combobox', { name: /Refund method/i }));
    fireEvent.click(await screen.findByRole('option', { name: 'Cash' }));
    expect(screen.getByRole('button', { name: 'Approve and pay cash' })).toBeDisabled();
    expect(
      screen.queryByRole('combobox', { name: /Source school bank account/ })
    ).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox', { name: /Received By/i }), {
      target: { value: 'Parent Name' },
    });
    fireEvent.change(screen.getByRole('textbox', { name: 'Reason *' }), {
      target: { value: 'Duplicate fee payment' },
    });
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Approve and pay cash' })).toBeEnabled()
    );
    fireEvent.click(screen.getByRole('button', { name: 'Approve and pay cash' }));
    await waitFor(() =>
      expect(onClose).toHaveBeenCalledWith(
        null,
        true,
        undefined,
        { expenseCategoryId: 'expense' },
        {
          method: 'Cash',
          reason: 'Duplicate fee payment',
          paymentDetails: { receivedBy: 'Parent Name' },
        }
      )
    );
  });

  it('prefills legacy parent details and preserves a saved masked beneficiary account', async () => {
    const onClose = vi.fn();
    const paymentDetails = {
      beneficiaryName: 'Sample Parent',
      beneficiaryBankName: 'State Bank',
      beneficiaryAccountNumber: '********1234',
      ifscCode: 'SBIN0001234',
    };
    render(
      <FeeRefundReasonApprovalForm
        mode="Approve"
        onClose={onClose}
        parentRequest={{
          method: 'BankTransfer',
          reason: 'Duplicate fee payment',
          paymentDetails,
          allowedPayoutMethods: ['Cash', 'BankTransfer'],
          canPayCash: false,
        }}
      />
    );
    expect(screen.getByRole('textbox', { name: 'Reason *' })).toHaveValue('Duplicate fee payment');
    expect(screen.getByRole('textbox', { name: /Account Number/i })).toHaveValue('********1234');
    expect(screen.queryByRole('combobox', { name: /Expense category/ })).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Approve' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    await waitFor(() =>
      expect(onClose).toHaveBeenCalledWith(null, true, undefined, undefined, {
        method: 'Bank Transfer (NEFT/RTGS/IMPS)',
        reason: 'Duplicate fee payment',
        paymentDetails,
      })
    );
  });

  it('excludes cash approval when the approver lacks process permission', async () => {
    render(
      <FeeRefundReasonApprovalForm
        mode="Approve"
        onClose={vi.fn()}
        parentRequest={{
          method: 'Cash',
          reason: 'Duplicate fee payment',
          allowedPayoutMethods: ['Cash', 'UPI'],
          canPayCash: false,
        }}
      />
    );
    fireEvent.mouseDown(screen.getByRole('combobox', { name: /Refund method/i }));
    expect(await screen.findByRole('option', { name: 'UPI' })).toBeVisible();
    expect(screen.queryByRole('option', { name: 'Cash' })).not.toBeInTheDocument();
  });
});
