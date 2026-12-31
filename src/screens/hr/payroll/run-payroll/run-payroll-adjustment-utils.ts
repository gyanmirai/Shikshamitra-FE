import { SALARY_TDS, emptyTdsDraft, MANUAL_SALARY_TDS } from './salary-tds';

export type AdjustmentType = 'earning' | 'deduction' | 'tds' | 'manualTds';

export function adjustmentType(line: PayrollAdjustmentLike & { isEarning: boolean }): AdjustmentType {
  if (line.isEarning) return 'earning';
  if (line.sourceType === SALARY_TDS) return 'tds';
  return line.sourceType === MANUAL_SALARY_TDS ? 'manualTds' : 'deduction';
}

export function newAdjustment(type: AdjustmentType = 'earning') {
  return {
    type,
    earningComponentId: '',
    name: type === 'tds' || type === 'manualTds' ? 'TDS' : '',
    reason: type === 'tds' ? 'Salary TDS under the default new regime' : '',
    amount: '',
    tds: emptyTdsDraft,
  };
}

function toPaise(value: string) {
  const [whole, fraction = ''] = value.split('.');
  return Number(whole + fraction.padEnd(2, '0'));
}

export function getAdjustmentAmountError(value: string) {
  const amount = Number(value);
  if (!/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(value) || amount <= 0)
    return 'Enter a positive amount with up to two decimal places.';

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
  if (adjustment?.sourceType === 'final_settlement') return 'Final settlement';

  return 'System';
}
