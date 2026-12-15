import { formatNumber } from 'src/utils/formate_number';

export function formatFeeDetailsAmount(amount: number | null | undefined) {
  if (amount == null) return undefined;
  return formatNumber(amount === 0 ? 0 : amount, 'INR', {
    fractionDigits: Number.isInteger(amount) ? 0 : 2,
  });
}
