import { it, vi, expect, describe } from 'vitest';
import { render, screen } from '@testing-library/react';

import FinanceClassDivisionFilter from './FinanceClassDivisionFilter';

const props = {
  classOptions: [{ id: 'class', name: 'Class 1' }],
  divisionOptions: [{ id: 'division', name: 'A' }],
  selectedStandardId: 'class',
  selectedDivisionId: 'division',
  isDivisionDisabled: false,
  onClassChange: vi.fn(),
  onDivisionChange: vi.fn(),
};

describe('finance class and division reference loading', () => {
  it('shows labeled loaders for both fields until their shared reference query resolves', () => {
    const view = render(<FinanceClassDivisionFilter {...props} classesLoading />);
    expect(screen.getByRole('status', { name: 'Loading classes' })).toHaveAttribute(
      'aria-busy',
      'true'
    );
    expect(screen.getByRole('status', { name: 'Loading divisions' })).toHaveAttribute(
      'aria-busy',
      'true'
    );
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    view.rerender(<FinanceClassDivisionFilter {...props} classesLoading={false} />);
    expect(screen.getByRole('combobox', { name: 'Class' })).toBeEnabled();
    expect(screen.getByRole('combobox', { name: 'Division' })).toBeEnabled();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('keeps Division disabled after loading when all classes are selected', () => {
    render(<FinanceClassDivisionFilter {...props} isDivisionDisabled classesLoading={false} />);
    expect(screen.getByRole('combobox', { name: 'Division' })).toHaveAttribute(
      'aria-disabled',
      'true'
    );
  });
});
