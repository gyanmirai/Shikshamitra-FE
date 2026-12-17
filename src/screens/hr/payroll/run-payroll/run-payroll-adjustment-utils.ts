function toPaise(value: string) {
  const [whole, fraction = ''] = value.split('.');
  return Number(whole + fraction.padEnd(2, '0'));
}

export function getAdjustmentAmountError(value: string) {
  const amount = Number(value);
  if (!/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(value) || amount <= 0)
    return 'Enter a positive amount with up to two decimal places.';

  // The API accepts decimal money, but this client serializes a JavaScript number.
  const paise = toPaise(value);
  if (!Number.isSafeInteger(paise) || paise !== toPaise(String(amount)))
    return 'Enter a smaller amount that preserves the exact paise.';
  return '';
}

export type PayrollAdjustmentLike = {
  isSystemGenerated?: boolean | null;
  sourceType?: string | null;
};

export function isSystemGeneratedPayrollAdjustment(
  adjustment: PayrollAdjustmentLike | null | undefined
) {
  return Boolean(adjustment?.isSystemGenerated);
}

export function getPayrollAdjustmentSourceLabel(
  adjustment: PayrollAdjustmentLike | null | undefined
) {
  if (adjustment?.sourceType === 'leave_year_end_encashment') {
    return 'Leave encashment';
  }

  return 'System';
}
