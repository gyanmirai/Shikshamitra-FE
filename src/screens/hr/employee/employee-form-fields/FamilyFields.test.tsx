import { it, vi, expect, describe } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

import { FamilyFields } from './FamilyFields';

vi.mock('./InformationFields', () => ({
  SectionCard: ({ children }: { children: React.ReactNode }) => children,
  CardActions: () => null,
}));
vi.mock('src/components/phone-input', () => ({ default: () => null }));
vi.mock('src/components/stardard-address/city-component', () => ({ default: () => null }));
vi.mock('src/components/stardard-address/state-component', () => ({ default: () => null }));
vi.mock('src/components/stardard-address/country-component', () => ({ default: () => null }));

describe('staff family addresses', () => {
  it.each(['father', 'mother', 'spouse'])('copies and clears only the %s address', (member) => {
    const formik = {
      values: { addressLine1: 'Example Street', pincode: '123456' },
      setFieldValue: vi.fn(),
      handleChange: vi.fn(),
      errors: {},
      touched: {},
    };
    const renderFields = () => FamilyFields[0].renderComp!({ formik, isMainForm: true });
    const view = render(renderFields());
    const label = member[0].toUpperCase() + member.slice(1);
    const checkbox = screen
      .getAllByRole('checkbox', { name: 'Same as Staff Address' })
      .find((input) => input.getAttribute('name') === `sameAsEmployeeAddressFor${label}`)!;
    expect(checkbox).not.toBeChecked();
    fireEvent.click(checkbox);
    expect(formik.setFieldValue).toHaveBeenCalledWith(`${member}Address1`, 'Example Street');
    expect(formik.setFieldValue).toHaveBeenCalledWith(`${member}PinCode`, '123456');
    Object.assign(formik.values, Object.fromEntries(formik.setFieldValue.mock.calls));
    view.rerender(renderFields());
    expect(checkbox).toBeChecked();
    fireEvent.click(checkbox);
    expect(formik.setFieldValue).toHaveBeenCalledWith(`${member}Address1`, '');
    expect(formik.setFieldValue).toHaveBeenCalledWith(`${member}PinCode`, '');
    formik.setFieldValue.mock.calls.forEach(([field]) => {
      expect(field.startsWith(member) || field === checkbox.getAttribute('name')).toBe(true);
    });
  });
});
