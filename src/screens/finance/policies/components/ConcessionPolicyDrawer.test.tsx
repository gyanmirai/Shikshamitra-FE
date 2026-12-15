import { it, vi, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

import ConcessionPolicyDrawer from './ConcessionPolicyDrawer';

import type { IFinancePolicyRow } from '../types/finance-policy.types';

vi.mock('react-redux', () => ({ useSelector: () => ({ currentYear: { id: 'year-1' } }) }));
vi.mock('src/redux/finance/concessionPolicy', () => ({
  useGetConcessionPolicyImpactQuery: () => ({}),
  useCreateConcessionPolicyMutation: vi.fn(),
  useUpdateConcessionPolicyMutation: vi.fn(),
}));
vi.mock('src/redux/customQueryAndMutation', () => ({
  default: () => [vi.fn(), { isLoading: false }],
}));
vi.mock('./PolicyVersionReview', () => ({ PolicyVersionReview: () => null }));

const policy = {
  id: 'policy-1',
  policyName: 'Sibling concession',
  policyCode: 'CP-001',
  policyType: 'concession',
  academicYearId: 'year-1',
  academicYearName: '2026',
  status: 'Active',
  effectiveFrom: null,
  effectiveTo: null,
  updatedBy: '',
  updatedAt: '',
  isDefault: false,
  valueSource: 'RequestEnteredWithinLimits',
  applyOn: 'AllFees',
  autoCreateRefund: true,
} satisfies IFinancePolicyRow & { valueSource: string; applyOn: string; autoCreateRefund: boolean };

it.each([
  { calculationMethod: 'FixedAmount', maximumFixedAmount: 30000, label: /maximum amount/i },
  { calculationMethod: 'Percentage', maximumPercentage: 25, label: /maximum percentage/i },
])(
  'allows editing saved $calculationMethod rules and application scope',
  ({ label, ...calculation }) => {
    const editData = { ...policy, ...calculation };
    render(<ConcessionPolicyDrawer open onClose={vi.fn()} editData={editData} />);

    expect(screen.getByRole('textbox', { name: /policy name/i })).toBeEnabled();
    expect(screen.getByRole('textbox', { name: /change reason/i })).toBeEnabled();
    expect(screen.getByRole('combobox', { name: /status/i })).not.toHaveAttribute('aria-disabled');
    expect(screen.getByRole('combobox', { name: /value source/i })).not.toHaveAttribute(
      'aria-disabled'
    );
    expect(screen.getByRole('combobox', { name: /calculation method/i })).not.toHaveAttribute(
      'aria-disabled'
    );
    expect(screen.getByRole('textbox', { name: label })).toBeEnabled();
    expect(screen.getByRole('combobox', { name: /apply concession on/i })).not.toHaveAttribute(
      'aria-disabled'
    );
    const autoRefund = screen.getByRole('switch', {
      name: /automatically create refund requests/i,
    });
    expect(autoRefund).toBeChecked();
    fireEvent.click(autoRefund);
    expect(autoRefund).not.toBeChecked();
  }
);

it('allows configuration of calculation rules and application scope when creating a policy', () => {
  render(<ConcessionPolicyDrawer open onClose={vi.fn()} />);

  expect(screen.getByRole('combobox', { name: /value source/i })).not.toHaveAttribute(
    'aria-disabled'
  );
  expect(screen.getByRole('combobox', { name: /calculation method/i })).not.toHaveAttribute(
    'aria-disabled'
  );
  expect(screen.getByRole('textbox', { name: /maximum percentage/i })).toBeEnabled();
  expect(screen.getByRole('combobox', { name: /apply concession on/i })).not.toHaveAttribute(
    'aria-disabled'
  );
});
