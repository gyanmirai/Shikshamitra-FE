import React from 'react';
import { it, vi, expect, describe, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

import RefundPolicyDrawer from './RefundPolicyDrawer';
import ProrationPolicyDrawer from './ProrationPolicyDrawer';
import CollectionPolicyDrawer from './CollectionPolicyDrawer';

import type { IFinancePolicyRow } from '../types/finance-policy.types';

const state = vi.hoisted(() => ({
  submit: vi.fn(),
  close: vi.fn(),
  refresh: vi.fn(),
  setFieldValue: vi.fn(),
  setValues: vi.fn(),
  requirements: [{ key: 'fee-head' }],
  values: {} as any,
  headsError: false,
}));
vi.mock('react-redux', () => ({
  useSelector: (selector: any) =>
    selector({
      globalState: { currentYear: { id: 'year', name: '2026' } },
      auth: { permissions: [] },
    }),
}));
vi.mock('src/utils/permissions', () => ({ hasGrantedPermission: () => true }));
vi.mock('src/screens/finance/components/FinancePrerequisiteState', () => ({
  default: ({ onRefresh }: any) => (
    <div>
      <span>Missing setup</span>
      <button type="button" onClick={onRefresh}>
        Refresh setup
      </button>
    </div>
  ),
}));
vi.mock('src/components/scrollbar', () => ({ Scrollbar: ({ children }: any) => children }));
vi.mock('src/components/custom-select', () => ({
  default: ({ name, label, value, onChange, options, multiple, disabled }: any) => (
    <select
      aria-label={label}
      name={name}
      multiple={multiple}
      disabled={disabled}
      value={value}
      onChange={(event) =>
        onChange(
          multiple
            ? Array.from(event.target.selectedOptions, (item: any) => item.value)
            : event.target.value
        )
      }
    >
      {options.map((item: any) => (
        <option key={item.value} value={item.value}>
          {item.label}
        </option>
      ))}
    </select>
  ),
}));
vi.mock('src/components/confirm-dialog', () => ({ ConfirmDialog: () => null }));
vi.mock('src/redux/finance/financeRoutingApi', () => ({
  useGetFinanceRoutingOptionsQuery: () => ({
    currentData: {
      expenseCategories: [{ id: 'refund-expense', label: 'Refunds' }],
      bankAccounts: [{ id: 'school-bank', label: 'School bank' }],
    },
  }),
}));
vi.mock('./FinancePolicyDrawerHeader', () => ({ default: ({ title }: any) => <h2>{title}</h2> }));
vi.mock('../hooks/useProrationValidationFocus', () => ({ useProrationValidationFocus: () => {} }));
const hookState = () => ({
  formik: {
    values: state.values,
    initialValues: {},
    touched: {},
    errors: {},
    isSubmitting: false,
    setFieldValue: state.setFieldValue,
    setValues: state.setValues,
  },
  prerequisites: state.requirements,
  isFeeHeadsError: state.headsError,
  refreshPrerequisites: state.refresh,
  checks: { numericValid: true },
  unsavedChangesDialog: { value: false },
  handleCustomSubmit: state.submit,
  handleCloseAttempt: state.close,
});
vi.mock('../hooks/useRefundPolicyForm', () => ({
  useRefundPolicyForm: () => hookState(),
  PAYOUT_METHODS: [
    { value: 'Cash', label: 'Cash' },
    { value: 'Cheque', label: 'Cheque' },
  ],
}));
vi.mock('../hooks/useProrationPolicyForm', () => ({ useProrationPolicyForm: () => hookState() }));
vi.mock('../hooks/useCollectionPolicyForm', () => ({ useCollectionPolicyForm: () => hookState() }));
vi.mock('./refund/RefundGeneralSection', () => ({ default: () => <div>Refund fields</div> }));
vi.mock('./proration/ProrationGeneralSection', () => ({
  default: () => <div>Proration fields</div>,
}));
vi.mock('./collection/CollectionGeneralSection', () => ({
  default: () => <div>Collection fields</div>,
}));
vi.mock('./refund/RefundFooterActions', () => ({
  default: ({ disabled, onCancel }: any) => (
    <>
      <button type="button" onClick={onCancel}>
        Cancel
      </button>
      <button type="submit" disabled={disabled}>
        Submit
      </button>
    </>
  ),
}));
vi.mock('./proration/ProrationFooterActions', () => ({
  default: ({ disabled, onCancel }: any) => (
    <>
      <button type="button" onClick={onCancel}>
        Cancel
      </button>
      <button type="submit" disabled={disabled}>
        Submit
      </button>
    </>
  ),
}));
vi.mock('./collection/CollectionFooterActions', () => ({
  default: ({ invalid, onCancel }: any) => (
    <>
      <button type="button" onClick={onCancel}>
        Cancel
      </button>
      <button type="submit" disabled={invalid}>
        Submit
      </button>
    </>
  ),
}));

describe('policy prerequisite drawers', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.headsError = false;
    state.requirements = [{ key: 'fee-head' }];
    state.values = {
      status: 'Draft',
      academicYearId: 'year',
      feeHeadScope: 'SelectedFeeHeads',
      applicableFeeHeadIds: ['tuition'],
      allowedPayoutMethods: ['Cash'],
      enableLateFee: true,
      feeHeadRules: [],
    };
  });
  it('keeps a failed head lookup as an error without showing empty setup guidance', () => {
    state.requirements = [];
    state.headsError = true;
    render(<ProrationPolicyDrawer open onClose={state.close} academicYearId="year" />);
    expect(screen.getByRole('alert')).toHaveTextContent('Active fee heads could not be loaded');
    expect(screen.queryByText('Missing setup')).not.toBeInTheDocument();
    expect(screen.queryByText('Fee Head Configuration')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeEnabled();
  });
  it.each([
    [RefundPolicyDrawer, 'Refund fields'],
    [ProrationPolicyDrawer, 'Proration fields'],
    [CollectionPolicyDrawer, 'Collection fields'],
  ] as const)(
    'keeps the shell and Cancel, blocks submit and replaces fields for %s',
    (Drawer, fieldText) => {
      render(<Drawer open onClose={vi.fn()} academicYearId="year" />);
      expect(screen.getByText('Missing setup')).toBeInTheDocument();
      expect(screen.queryByText(fieldText)).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
      expect(state.close).toHaveBeenCalledOnce();
      fireEvent.click(screen.getByRole('button', { name: 'Refresh setup' }));
      expect(state.refresh).toHaveBeenCalledOnce();
      fireEvent.submit(screen.getByRole('dialog').querySelector('form')!);
      expect(state.submit).not.toHaveBeenCalled();
    }
  );
  it('keeps refund scope, status and payout choices available while blocked', () => {
    render(<RefundPolicyDrawer open onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Refundable fee heads'), {
      target: { value: 'AllFeeHeads' },
    });
    expect(state.setFieldValue).toHaveBeenCalledWith('feeHeadScope', 'AllFeeHeads');
    expect(screen.getByLabelText('Status')).toBeEnabled();
    expect(screen.getByLabelText('Payment methods')).toBeEnabled();
  });
  it('keeps collection late-fee and status choices available while blocked', () => {
    render(<CollectionPolicyDrawer open onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole('switch', { name: 'Enable late fee charges' }));
    expect(state.setFieldValue).toHaveBeenCalledWith('enableLateFee', false);
    expect(screen.getByLabelText('Status')).toBeEnabled();
  });

  it('allows refund scope and payment methods to resolve missing setup during an edit', () => {
    const editData = { id: 'policy-1', status: 'Draft' } as IFinancePolicyRow;
    render(<RefundPolicyDrawer open onClose={vi.fn()} editData={editData} />);
    expect(screen.getByLabelText('Refundable fee heads')).toBeEnabled();
    expect(screen.getByLabelText('Payment methods')).toBeEnabled();
    expect(screen.getByLabelText('Status')).toBeEnabled();
  });

  it('allows changes to refund eligibility and accounting on a saved policy', () => {
    state.requirements = [];
    state.values.allowedPayoutMethods = ['Cash', 'Cheque'];
    state.values.expenseCategoryId = 'refund-expense';
    state.values.defaultPayingBankAccountId = 'school-bank';
    const editData = { id: 'policy-1', status: 'Draft' } as IFinancePolicyRow;
    render(<RefundPolicyDrawer open onClose={vi.fn()} editData={editData} />);

    expect(screen.getByLabelText('Refundable fee heads')).toBeEnabled();
    expect(screen.getByRole('combobox', { name: /applicable fee heads/i })).toBeEnabled();
    fireEvent.click(screen.getByRole('switch', { name: 'Include paid charges' }));
    expect(state.setFieldValue).toHaveBeenCalledWith('includePaidCharges', true);
    expect(screen.getByRole('switch', { name: 'Include paid late fees' })).toBeEnabled();
    expect(screen.getByLabelText('Payment methods *')).toBeEnabled();
    expect(screen.getByLabelText('Expense category')).toBeEnabled();
    expect(screen.getByLabelText('Default paying bank account')).toBeEnabled();
  });

  it('allows disabling late fees to resolve missing setup during a collection edit', () => {
    const editData = { id: 'policy-1', status: 'Draft' } as IFinancePolicyRow;
    render(<CollectionPolicyDrawer open onClose={vi.fn()} editData={editData} />);
    fireEvent.click(screen.getByRole('switch', { name: 'Enable late fee charges' }));
    expect(state.setFieldValue).toHaveBeenCalledWith('enableLateFee', false);
    expect(screen.getByLabelText('Status')).toBeEnabled();
  });

  it('allows applying an admission preset while editing a proration policy', () => {
    state.requirements = [];
    state.values.feeHeadRules = [
      {
        feeHeadId: 'tuition',
        feeHeadName: 'Tuition',
        feeType: 'Recurring',
        ruleType: 'NoProration',
        configuration: {},
        applyOnAdmission: false,
      },
    ];
    const editData = { id: 'policy-1', status: 'Draft' } as IFinancePolicyRow;
    render(<ProrationPolicyDrawer open onClose={vi.fn()} editData={editData} />);

    fireEvent.click(screen.getByRole('button', { name: 'Admission presets' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'All daily' }));
    const updateRules = state.setValues.mock.calls[0]?.[0];
    expect(updateRules?.(state.values).feeHeadRules[0]).toMatchObject({
      ruleType: 'DailyProration',
      applyOnAdmission: true,
    });
  });
});
