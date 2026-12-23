import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import AdjustmentBulkActions from './AdjustmentBulkActions';

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/components/custom-numeric-format', () => ({
  default: ({ id, label, value, onValueChange, error, helperText }: any) => (
    <div>
      <input
        id={id}
        aria-label={label}
        aria-invalid={Boolean(error)}
        aria-describedby={helperText ? `${id}-helper` : undefined}
        value={value}
        onChange={(event) => onValueChange({ value: event.target.value }, { source: 'event' })}
      />
      {helperText && <div id={`${id}-helper`}>{helperText}</div>}
    </div>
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

  const perInstallmentButton = screen.getByRole('button', { name: 'Apply amount' });
  const equalDistributionButton = screen.getByRole('button', { name: 'Distribute total' });

  expect(perInstallmentButton).toBeDisabled();
  expect(equalDistributionButton).toBeDisabled();
  expect(screen.queryByText(/installments checked/i)).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Clear all' })).toBeInTheDocument();

  fireEvent.change(screen.getByRole('textbox', { name: 'Amount per installment' }), {
    target: { value: '75' },
  });
  expect(perInstallmentButton).toBeEnabled();
  fireEvent.click(perInstallmentButton);
  expect(onApply).toHaveBeenLastCalledWith(
    { june: '75', july: '75', august: '75' },
    'perInstallment'
  );

  fireEvent.change(screen.getByRole('textbox', { name: 'Amount to distribute' }), {
    target: { value: '1' },
  });
  expect(equalDistributionButton).toBeEnabled();
  fireEvent.click(equalDistributionButton);
  expect(onApply).toHaveBeenLastCalledWith(
    { june: '0.33', july: '0.33', august: '0.34' },
    'equalTotal'
  );
});

it('attaches an allocation error to its amount field and allows correction', () => {
  const onApply = vi.fn();
  render(
    <AdjustmentBulkActions
      lines={[{ dueFeeId: 'june', capacity: 100 }]}
      selectedIds={['june']}
      entries={{ june: '10' }}
      onApply={onApply}
      onClearAll={vi.fn()}
    />
  );
  const perInstallment = screen.getByRole('textbox', { name: 'Amount per installment' });
  const distribute = screen.getByRole('textbox', { name: 'Amount to distribute' });
  fireEvent.change(perInstallment, { target: { value: '150' } });
  fireEvent.click(screen.getByRole('button', { name: 'Apply amount' }));
  expect(perInstallment).toHaveAccessibleDescription(
    'Amount exceeds an installment’s available balance.'
  );
  expect(distribute).not.toHaveAttribute('aria-invalid', 'true');
  expect(onApply).not.toHaveBeenCalled();
  fireEvent.change(perInstallment, { target: { value: '50' } });
  expect(perInstallment).not.toHaveAttribute('aria-invalid', 'true');
  fireEvent.click(screen.getByRole('button', { name: 'Apply amount' }));
  expect(onApply).toHaveBeenCalledWith({ june: '50' }, 'perInstallment');
});
