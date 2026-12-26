import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

import { bankDetailsFields } from './render-bank-details';

vi.mock('src/screens/hr/employee/employee-form-fields/InformationFields', () => ({
  SectionCard: ({ children }: { children: React.ReactNode }) => <section>{children}</section>,
  CardActions: () => null,
}));

describe('student bank account mask', () => {
  it('preserves the saved mask on blur and accepts a complete replacement', () => {
    const setFieldValue = vi.fn();
    const formik = {
      values: { accountNo: '********1234' },
      setFieldValue,
      validateForm: vi.fn(),
      errors: {},
      touched: {},
    };
    render(<>{bankDetailsFields[0].renderComp!({ formik, isMainForm: true } as never)}</>);
    const account = screen.getByRole('textbox', { name: 'Account No.' });
    expect(account).toHaveValue('********1234');
    fireEvent.blur(account);
    expect(setFieldValue).not.toHaveBeenCalledWith('accountNo', '1234');
    expect(screen.queryByText('Account number must be 6–18 digits')).not.toBeInTheDocument();
    fireEvent.change(account, { target: { value: '000000789012' } });
    expect(setFieldValue).toHaveBeenCalledWith('accountNo', '000000789012');
  });
});
