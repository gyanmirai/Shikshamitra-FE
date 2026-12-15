import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import AdjustmentBulkActions from './AdjustmentBulkActions';

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/components/custom-numeric-format', () => ({
  default: ({ label, value, onValueChange }: any) => (
    <input
      aria-label={label}
      value={value}
      onChange={(event) => onValueChange({ value: event.target.value }, { source: 'event' })}
    />
  ),
}));

it('keeps bulk actions grouped, clearly disabled until amounts are entered, and applies both modes', () => {
  const onApply = vi.fn();
  const lines = [
    { dueFeeId: 'june', capacity: 100 },
    { dueFeeId: 'july', capacity: 400 },
    { dueFeeId: 'august', capacity: 400 },
  ];

  render(
    <AdjustmentBulkActions
      lines={lines}
      selectedIds={[]}
      entries={{}}
      onApply={onApply}
      onClearAll={vi.fn()}
    />
  );

  const perInstallmentButton = screen.getByRole('button', { name: 'Apply to all installments' });
  const equalDistributionButton = screen.getByRole('button', { name: 'Auto-distribute equal' });

  expect(perInstallmentButton).toBeDisabled();
  expect(equalDistributionButton).toBeDisabled();
  expect(screen.queryByText(/installments checked/i)).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Clear All' })).toBeInTheDocument();

  fireEvent.change(screen.getByRole('textbox', { name: 'Amount per installment' }), {
    target: { value: '75' },
  });
  expect(perInstallmentButton).toBeEnabled();
  fireEvent.click(perInstallmentButton);
  expect(onApply).toHaveBeenLastCalledWith(
    { june: '75', july: '75', august: '75' },
    'perInstallment'
  );

  fireEvent.change(screen.getByRole('textbox', { name: 'Total adjustment amount' }), {
    target: { value: '1' },
  });
  expect(equalDistributionButton).toBeEnabled();
  fireEvent.click(equalDistributionButton);
  expect(onApply).toHaveBeenLastCalledWith(
    { june: '0.33', july: '0.33', august: '0.34' },
    'equalTotal'
  );
});
