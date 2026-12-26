import React from 'react';
import { it, vi, expect, describe } from 'vitest';
import { render, screen } from '@testing-library/react';
import { createTheme, ThemeProvider } from '@mui/material/styles';

import CollectionLateFeeSection from './CollectionLateFeeSection';

vi.mock('src/screens/finance/components/FinanceRoutingFields', () => ({ default: () => null }));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));

const theme = createTheme({ cssVariables: true });

describe('collection common late-fee rules', () => {
  it('disables Add Slab at ten and enables it again when a slab is removed', () => {
    const rules = Array.from({ length: 10 }, (_, index) => ({
      startDay: index + 1,
      endDay: index + 1,
      calculationType: 'Flat',
      value: 10,
    }));
    const addSlab = vi.fn();
    const removeSlab = vi.fn();
    const section = (count: number) => (
      <ThemeProvider theme={theme}>
        <CollectionLateFeeSection
          addSlab={addSlab}
          removeSlab={removeSlab}
          formik={{
            values: {
              enableLateFee: true,
              lateFeeType: 'Slab',
              escalationRules: rules.slice(0, count),
              maximumChargingDays: 90,
            },
            touched: {},
            errors: {},
            setFieldValue: vi.fn(),
            handleBlur: vi.fn(),
          }}
        />
      </ThemeProvider>
    );
    const { rerender } = render(section(9));
    const addButton = () => screen.getByRole('button', { name: 'Add Slab' });

    expect(addButton()).toBeEnabled();
    rerender(section(10));
    expect(addButton()).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent('You can add up to 10 escalation slabs.');
    rerender(section(9));
    expect(addButton()).toBeEnabled();
  });

  it('shows a common rule without a fee-head selector even when legacy selections exist', () => {
    render(
      <CollectionLateFeeSection
        addSlab={vi.fn()}
        removeSlab={vi.fn()}
        formik={{
          values: {
            enableLateFee: true,
            lateFeeApplyOnFeeHeads: ['historical'],
            gracePeriodDays: 0,
            lateFeeType: 'Flat',
            flatAmount: 10,
            escalationRules: [],
            maximumChargingDays: null,
            maximumLateFeeAmount: null,
          },
          touched: {},
          errors: {},
          setFieldValue: vi.fn(),
          handleBlur: vi.fn(),
        }}
      />
    );
    expect(
      screen.queryByRole('combobox', { name: /Apply late fee on fee heads/i })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText('Fee head name unavailable (saved selection)')
    ).not.toBeInTheDocument();
    expect(screen.getByLabelText(/Flat late fee amount/)).toBeInTheDocument();
  });
});
