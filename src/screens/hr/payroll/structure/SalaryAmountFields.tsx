import type { SalaryBasis } from 'src/redux/hr/salary-template-api';

import { Grid, TextField } from '@mui/material';
import NumericFormatCustom from 'src/components/custom-numeric-format';

import SalaryBasisChoice from '../setting/salary-basis-choice';

import type { SalaryReadiness } from './salary-editor-readiness';

type Props = {
  salaryBasis: SalaryBasis;
  effectiveMonth: string;
  monthlyAmount: number;
  disabled: boolean;
  onboarding: boolean;
  amountTouched: boolean;
  readiness: SalaryReadiness;
  onBasisChange: (value: SalaryBasis) => void;
  onMonthChange: (month: string) => void;
  onAmountChange: (amount: number) => void;
  onAmountTouched: () => void;
};
export function SalaryAmountFields({
  salaryBasis,
  effectiveMonth,
  monthlyAmount,
  disabled,
  onboarding,
  amountTouched,
  readiness,
  onBasisChange,
  onMonthChange,
  onAmountChange,
  onAmountTouched,
}: Props) {
  const { amountInvalid, amountTooHigh } = readiness;
  return (
    <>
      <Grid size={{ xs: 12 }}>
        <SalaryBasisChoice value={salaryBasis} disabled={disabled} onChange={onBasisChange} />
      </Grid>
      <Grid size={{ xs: 12, sm: 6 }}>
        <TextField
          fullWidth
          size="small"
          label="Effective month"
          name="effectiveMonth"
          autoComplete="off"
          type="month"
          value={effectiveMonth}
          disabled={onboarding || disabled}
          onChange={(event) => {
            const month = event.target.value;
            if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || month === effectiveMonth) return;
            onMonthChange(month);
          }}
          slotProps={{ inputLabel: { shrink: true } }}
        />
      </Grid>
      <Grid size={{ xs: 12, sm: 6 }}>
        <NumericFormatCustom
          fullWidth
          size="small"
          roundToWholeRupees={false}
          name="monthlyAmount"
          autoComplete="off"
          label={
            salaryBasis === 'EMPLOYER_COST' ? 'Monthly cost to school (CTC)' : 'Monthly salary'
          }
          value={monthlyAmount || ''}
          allowNegative
          isAllowed={() => true}
          disabled={disabled}
          onValueChange={({ floatValue }, { source }) => {
            if (source !== 'event') return;
            onAmountChange(floatValue ?? 0);
          }}
          onBlur={onAmountTouched}
          error={amountTouched && (amountInvalid || amountTooHigh)}
          helperText={
            amountTouched && amountInvalid
              ? readiness.amountPrecisionError || 'Enter an amount greater than zero.'
              : amountTouched && amountTooHigh
                ? 'Enter a monthly amount up to 100,000,000.'
                : ''
          }
          slotProps={{ htmlInput: { inputMode: 'decimal' } }}
        />
      </Grid>
    </>
  );
}
