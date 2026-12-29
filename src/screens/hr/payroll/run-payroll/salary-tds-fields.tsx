import { formatPayrollCurrency } from 'src/utils/payroll-currency';
import NumericFormatCustom from 'src/components/custom-numeric-format';
import { Stack, Checkbox, Typography, FormControlLabel } from '@mui/material';

import type { SalaryTdsDraft } from './salary-tds';
import type { useSalaryTds } from './use-salary-tds';

type Props = {
  draft: SalaryTdsDraft;
  result: NonNullable<ReturnType<typeof useSalaryTds>>;
  onChange: (change: Partial<SalaryTdsDraft>) => void;
};

export function SalaryTdsFields({ draft, result, onChange }: Props) {
  return (
    <Stack spacing={1}>
      <Typography variant="body2">
        Include previous employers for this April to March tax year. Enter gross salary before the standard
        deduction and TDS withheld through last month. Use a manual deduction for exceptions.
      </Typography>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
        <NumericFormatCustom
          fullWidth
          size="small"
          name="annualSalary"
          label="Projected annual salary"
          roundToWholeRupees={false}
          valueIsNumericString
          value={draft.annualSalary}
          onValueChange={({ value }, { source }) => {
            if (source === 'event')
              onChange({ annualSalary: value, confirmedResidentSalaryOnly: false });
          }}
        />
        <NumericFormatCustom
          fullWidth
          size="small"
          name="priorWithholding"
          label="Prior TDS"
          roundToWholeRupees
          valueIsNumericString
          value={draft.priorWithholding}
          onValueChange={({ value }, { source }) => {
            if (source === 'event')
              onChange({ priorWithholding: value, confirmedResidentSalaryOnly: false });
          }}
        />
      </Stack>
      <Typography variant="body2" role="status">
        {result.error ||
          (result.amount ? (
            <>
              Annual tax {formatPayrollCurrency(result.liability)}. Deduct{' '}
              {formatPayrollCurrency(result.amount)} this month. {result.remaining}{' '}
              {result.remaining === 1 ? 'payment remains' : 'payments remain'} including this month.
            </>
          ) : (
            'No TDS due this month. No adjustment needed.'
          ))}
      </Typography>
      <FormControlLabel
        control={
          <Checkbox
            disabled={!result.amount}
            checked={draft.confirmedResidentSalaryOnly}
            onChange={(_, checked) => onChange({ confirmedResidentSalaryOnly: checked })}
          />
        }
        label="I verified resident status, valid PAN, salary-only income and the default new regime with no exceptions."
      />
    </Stack>
  );
}
