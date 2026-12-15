import { expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';

import RefundEligibilitySection from './RefundEligibilitySection';

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));

it('groups duplicate fee-head names by category and submits the selected head ID', () => {
  const setFieldValue = vi.fn();
  render(
    <RefundEligibilitySection
      formik={{
        values: { feeHeadScope: 'SelectedFeeHeads', applicableFeeHeadIds: [] },
        errors: {},
        touched: {},
        setFieldValue,
      } as any}
      feeHeads={[
        { id: 'school', name: 'Hostel fees', feeCategoryName: 'School fees' },
        { id: 'boarding', name: 'Hostel fees', feeCategoryName: 'Boarding fees' },
        { id: 'tuition', name: 'Tuition', feeCategoryName: 'School fees' },
      ]}
    />
  );
  fireEvent.mouseDown(screen.getByRole('combobox', { name: /Applicable fee heads/ }));
  const listbox = within(screen.getByRole('listbox'));
  expect(listbox.getByText('School fees')).toBeVisible();
  expect(listbox.getByText('Boarding fees')).toBeVisible();
  fireEvent.click(listbox.getByRole('option', { name: 'Hostel fees, Boarding fees' }));
  expect(setFieldValue).toHaveBeenCalledWith('applicableFeeHeadIds', ['boarding']);
});
