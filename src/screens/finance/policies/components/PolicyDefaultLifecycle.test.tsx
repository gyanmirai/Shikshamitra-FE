import { it, vi, expect, describe } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

import RefundGeneralSection from './refund/RefundGeneralSection';
import ProrationGeneralSection from './proration/ProrationGeneralSection';
import CollectionGeneralSection from './collection/CollectionGeneralSection';
import ConcessionGeneralSection from './concession/ConcessionGeneralSection';

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/components/shaking-text-field', () => ({
  default: ({ children }: any) => children,
}));

const automaticSections = [
  ['Collection', CollectionGeneralSection],
  ['Refund', RefundGeneralSection],
  ['Proration', ProrationGeneralSection],
] as const;
const sections = [...automaticSections, ['Concession', ConcessionGeneralSection]] as const;

const form = (isDefault: boolean) => ({
  values: {
    policyName: 'Test policy',
    status: 'Active',
    isDefault,
    description: '',
    policyCode: '',
  },
  initialValues: { isDefault },
  errors: {},
  touched: {},
  handleChange: vi.fn(),
  handleBlur: vi.fn(),
  setFieldValue: vi.fn(),
});

describe.each(sections)('%s policy default lifecycle', (_family, Section) => {
  it('locks the existing default and disables returning it to Draft', () => {
    const formik = form(true);
    render(<Section formik={formik as any} />);
    expect(screen.getByRole('switch')).toBeChecked();
    expect(screen.getByRole('switch')).toBeDisabled();
    fireEvent.mouseDown(screen.getByRole('combobox'));
    expect(screen.getByRole('option', { name: /Draft/ })).toHaveAttribute('aria-disabled', 'true');
    expect(formik.setFieldValue).not.toHaveBeenCalled();
  });

  it('allows another Active policy to replace the default', () => {
    const formik = form(false);
    render(<Section formik={formik as any} />);
    fireEvent.click(screen.getByRole('switch'));
    expect(formik.setFieldValue).toHaveBeenCalledExactlyOnceWith('isDefault', true);
  });

  it('shows compact status options', () => {
    render(<Section formik={form(false) as any} />);
    fireEvent.mouseDown(screen.getByRole('combobox'));
    expect(screen.getByRole('option', { name: 'Draft' })).toBeVisible();
    expect(screen.getByRole('option', { name: 'Active' })).toBeVisible();
  });
});

describe.each(automaticSections)(
  '%s automatic default',
  (_family, Section) => {
    it('shows the effect of activating the first policy without editing the replacement flag', () => {
      const formik = form(false);
      const { rerender } = render(<Section formik={formik as any} automaticallyDefault />);
      expect(screen.getByRole('switch')).toBeChecked();
      expect(screen.getByRole('switch')).toBeDisabled();
      expect(screen.getByText('The first active policy is set as default automatically.')).toBeVisible();
      expect(formik.setFieldValue).not.toHaveBeenCalled();

      rerender(<Section formik={{ ...formik, values: { ...formik.values, status: 'Draft' } } as any} automaticallyDefault />);
      expect(screen.getByRole('switch')).not.toBeChecked();
      expect(screen.getByRole('switch')).toBeDisabled();
    });
  }
);
