import { AdjustmentKind } from '../enums/adjustment.enum';
import {
  parseMoneyInPaise,
  distributeEqualPaise,
  formatMoneyFromPaise,
  moneyCapacityInPaise,
} from '../../utils/distributeMoney';

export type AdjustmentBulkMode = 'perInstallment' | 'equalTotal';
export type AdjustmentLineCapacity = { dueFeeId: string; capacity: number; kind?: number };

/** Applies to checked rows, or selects eligible rows when no source was checked. */
export function allocateAdjustmentBulk(
  lines: AdjustmentLineCapacity[],
  selectedIds: string[],
  existing: Record<string, string>,
  rawAmount: string,
  mode: AdjustmentBulkMode
): { amounts?: Record<string, string>; error?: string } {
  const requested = parseMoneyInPaise(rawAmount);
  if (requested === null || requested <= 0)
    return { error: 'Enter a positive amount with no more than two decimal places.' };
  const ids = new Set(selectedIds);
  if (ids.size !== selectedIds.length || new Set(lines.map((line) => line.dueFeeId)).size !== lines.length)
    return { error: 'Select eligible installments before applying an amount.' };
  const checked = lines.filter((line) => ids.has(line.dueFeeId));
  if (checked.length !== ids.size)
    return { error: 'Selected installments have changed. Refresh the fees.' };
  if (!lines.length)
    return { error: 'No eligible installments are available.' };
  const kinds = new Set((ids.size ? checked : lines).map((line) => line.kind ?? 0));
  if (kinds.size !== 1)
    return { error: 'Select one pending/overdue or paid-credit installment before applying an amount.' };
  const [kind] = kinds;
  const eligible = lines.filter((line) => (line.kind ?? 0) === kind);
  const isInstallmentReduction = kind === AdjustmentKind.InstallmentReduction;
  const distributesAcrossEligible = mode === 'equalTotal' && !isInstallmentReduction;
  const selected = !ids.size || distributesAcrossEligible ? eligible : checked;
  const parsed = selected.map((line) => moneyCapacityInPaise(line.capacity));
  if (parsed.some((capacity) => capacity === null || capacity === 0))
    return { error: 'A selected installment has no available balance.' };
  const capacities = parsed as number[];
  const total = mode === 'perInstallment' ? requested * selected.length : requested;
  if (!Number.isSafeInteger(total)) return { error: 'The amount is too large.' };
  if (mode === 'perInstallment' && capacities.some((capacity) => requested > capacity))
    return { error: 'Amount exceeds an installment’s available balance.' };
  if (total > capacities.reduce((sum, capacity) => sum + capacity, 0))
    return { error: 'Total exceeds the eligible available balances.' };

  const allocated = mode === 'equalTotal'
    ? distributeEqualPaise(total, capacities)
    : selected.map(() => requested);
  const amounts: Record<string, string> =
    mode === 'equalTotal' || !ids.size || isInstallmentReduction ? {} : { ...existing };
  selected.forEach((line, index) => {
    if (allocated[index] > 0) amounts[line.dueFeeId] = formatMoneyFromPaise(allocated[index]);
  });
  return { amounts };
}
