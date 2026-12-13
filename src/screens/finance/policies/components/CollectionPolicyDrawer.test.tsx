import type { FormikProps } from 'formik';

import React from 'react';
import { vi, it, expect, describe } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

import CollectionPolicyDrawer from './CollectionPolicyDrawer';

import type { IFinancePolicyRow, ICollectionPolicyFormValues } from '../types/finance-policy.types';

const mutationState = vi.hoisted(() => ({ isLoading: false }));

vi.mock('react-redux', () => ({
  useSelector: () => ({ currentYear: { id: 'year-1', name: '2026' } }),
}));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { error: vi.fn(), success: vi.fn() },
}));
vi.mock('src/redux/feeHeadManage/feeHeadManageApi', () => ({
  useGetActiveFeeHeadsQuery: () => ({ data: [] }),
}));
vi.mock('src/redux/finance/financeRoutingApi', () => ({
  useGetFinanceRoutingOptionsQuery: () => ({
    currentData: { incomeCategories: [], bankAccounts: [], expenseCategories: [] },
    refetch: vi.fn(),
  }),
}));
vi.mock('src/redux/finance/collectionPolicy', () => ({
  useGetCollectionPoliciesQuery: () => ({ data: { items: [] } }),
  useCreateCollectionPolicyMutation: vi.fn(),
  useUpdateCollectionPolicyMutation: vi.fn(),
}));
vi.mock('src/redux/customQueryAndMutation', () => ({
  default: () => [vi.fn(), mutationState],
}));
vi.mock('src/components/scrollbar', () => ({ Scrollbar: ({ children }: any) => children }));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/components/confirm-dialog', () => ({
  ConfirmDialog: ({ open, action, onClose }: any) =>
    open && (
      <div role="alertdialog">
        {action}
        <button type="button" onClick={onClose}>
          Keep editing
        </button>
      </div>
    ),
}));
vi.mock('./FinancePolicyDrawerHeader', () => ({
  default: ({ onClose, disabled }: any) => (
    <button type="button" onClick={onClose} disabled={disabled}>
      Close drawer
    </button>
  ),
}));
vi.mock('./collection/CollectionFooterActions', () => ({
  default: ({ onCancel, isSaving }: any) => (
    <>
      <button type="button" onClick={onCancel} disabled={isSaving}>
        Cancel form
      </button>
      <button type="submit" disabled={isSaving}>
        Submit
      </button>
    </>
  ),
}));
vi.mock('./collection/CollectionLateFeeSection', () => ({ default: () => null }));
vi.mock('./collection/CollectionGeneralSection', () => ({
  default: ({ formik }: { formik: FormikProps<ICollectionPolicyFormValues> }) => (
    <>
      <input
        aria-label="Policy name"
        name="policyName"
        value={formik.values.policyName}
        onChange={formik.handleChange}
      />
      <input
        aria-label="Description"
        name="description"
        value={formik.values.description}
        onChange={formik.handleChange}
      />
      <input
        aria-label="Grace period"
        name="gracePeriodDays"
        value={formik.values.gracePeriodDays}
        onChange={formik.handleChange}
      />
    </>
  ),
}));

describe('collection policy drawer sessions', () => {
  it('locks the form and actions during save without a drawer overlay', () => {
    mutationState.isLoading = true;
    try {
      render(<CollectionPolicyDrawer open onClose={vi.fn()} />);

      expect(screen.getByLabelText('Policy name')).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Close drawer' })).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Cancel form' })).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
      expect(screen.queryByText('Saving policy…')).not.toBeInTheDocument();
    } finally {
      mutationState.isLoading = false;
    }
  });

  it('shows the priority selection without repeating its description below the field', () => {
    render(<CollectionPolicyDrawer open onClose={vi.fn()} />);

    expect(screen.getByText('Installment first (earliest due)')).toBeVisible();
    expect(
      screen.queryByText('Clears the earliest installment first, then moves to the next installment.')
    ).not.toBeInTheDocument();
  });

  it('allows changes to payment priority and receipts when editing a saved policy', () => {
    const editData = { id: 'policy-1', policyName: 'Saved policy', status: 'Draft' } as IFinancePolicyRow;
    render(<CollectionPolicyDrawer open onClose={vi.fn()} editData={editData} />);

    expect(screen.getByLabelText('Policy name')).toBeEnabled();
    expect(
      screen.getByRole('combobox', { name: 'Prioritize automatic payments by' })
    ).not.toHaveAttribute('aria-disabled');
    const receipts = screen.getByRole('combobox', { name: 'Receipts for fees and charges' });
    fireEvent.mouseDown(receipts);
    fireEvent.click(screen.getByRole('option', { name: 'Single combined receipt' }));
    expect(receipts).toHaveTextContent('Single combined receipt');
  });

  it.each(['Close drawer', 'Cancel form'])(
    'discards all draft values after %s and reopens cleanly',
    async (closeAction) => {
      const props = { open: true, onClose: vi.fn(), academicYearId: 'year-1' };
      const { rerender } = render(<CollectionPolicyDrawer {...props} />);
      fireEvent.change(screen.getByLabelText('Policy name'), {
        target: { value: '10th Coll policy' },
      });
      fireEvent.change(screen.getByLabelText('Description'), { target: { value: 'TEST CMT ONE' } });
      fireEvent.change(screen.getByLabelText('Grace period'), { target: { value: '22' } });
      fireEvent.click(screen.getByRole('button', { name: closeAction }));
      fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
      expect(props.onClose).toHaveBeenCalledOnce();
      rerender(<CollectionPolicyDrawer {...props} open={false} />);
      expect(screen.queryByLabelText('Policy name')).not.toBeInTheDocument();
      rerender(<CollectionPolicyDrawer {...props} />);
      expect(screen.getByLabelText('Policy name')).toHaveValue('');
      expect(screen.getByLabelText('Description')).toHaveValue('');
      expect(screen.getByLabelText('Grace period')).toHaveValue('0');
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    }
  );

  it('keeps the draft when discard confirmation is canceled', async () => {
    render(<CollectionPolicyDrawer open onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Policy name'), {
      target: { value: 'Keep this policy' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Close drawer' }));
    fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }));
    expect(screen.getByLabelText('Policy name')).toHaveValue('Keep this policy');
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
  });

  it('restores saved edit values and drops drafts on any completed close', () => {
    const editData = {
      id: 'policy-1',
      policyName: 'Saved policy',
      description: 'Saved description',
      gracePeriodDays: 9,
      status: 'Draft',
    } as unknown as IFinancePolicyRow;
    const props = { open: true, onClose: vi.fn(), editData };
    const { rerender } = render(<CollectionPolicyDrawer {...props} />);
    fireEvent.change(screen.getByLabelText('Policy name'), { target: { value: 'Unsaved edit' } });
    fireEvent.change(screen.getByLabelText('Grace period'), { target: { value: '22' } });
    rerender(<CollectionPolicyDrawer {...props} open={false} />);
    rerender(<CollectionPolicyDrawer {...props} />);
    expect(screen.getByLabelText('Policy name')).toHaveValue('Saved policy');
    expect(screen.getByLabelText('Description')).toHaveValue('Saved description');
    expect(screen.getByLabelText('Grace period')).toHaveValue('9');
    rerender(<CollectionPolicyDrawer {...props} open={false} />);
    rerender(<CollectionPolicyDrawer {...props} editData={null} />);
    expect(screen.getByLabelText('Policy name')).toHaveValue('');
  });
});
