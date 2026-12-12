import type { IFeeHeadPayment } from './types';
import type { IFeeHeadRefundItem } from './initialValuesAndValidation';

import {
  parseMoneyInPaise,
  distributeEqualPaise,
  formatMoneyFromPaise,
  moneyCapacityInPaise,
} from '../../utils/distributeMoney';

interface RefundDistributionScope {
  maximumRefundable: number;
  feeHeadId?: string;
  receiptId?: string;
  payerKey?: string;
}

export function distributeRefundTotal(
  feeHeads: IFeeHeadPayment[],
  currentRefunds: IFeeHeadRefundItem[],
  rawAmount: string,
  { maximumRefundable, feeHeadId, receiptId, payerKey }: RefundDistributionScope
): { refunds: IFeeHeadRefundItem[] } | { error: string } {
  const total = parseMoneyInPaise(rawAmount);
  if (total === null || total === 0) {
    return { error: 'Enter a positive refund amount with up to two decimal places.' };
  }

  const eligible = feeHeads.flatMap((head) => {
    if (feeHeadId && head.feeHeadId !== feeHeadId) return [];

    return head.items.flatMap((item) => {
      const capacity = moneyCapacityInPaise(item.refundable);
      if (
        !capacity ||
        (receiptId && item.sourceReceiptId !== receiptId) ||
        (payerKey && item.sourcePayerKey !== payerKey)
      )
        return [];

      return [{ feeHeadId: head.feeHeadId, item, capacity }];
    });
  });
  if (!eligible.length) return { error: 'No eligible installments are available.' };
  if (new Set(eligible.map(({ item }) => item.sourcePayerKey)).size > 1) {
    return { error: 'Select an installment from the payment account to refund first.' };
  }

  const capacities = eligible.map(({ capacity }) => capacity);
  if (total > capacities.reduce((sum, capacity) => sum + capacity, 0)) {
    return { error: 'Total exceeds the refundable balance for these installments.' };
  }

  const otherRefunds = feeHeadId
    ? currentRefunds.filter((head) => head.feeHeadId !== feeHeadId)
    : [];
  const otherAmount = otherRefunds.reduce(
    (sum, head) =>
      sum +
      head.months.reduce(
        (subtotal, month) => subtotal + (parseMoneyInPaise(String(month.amount)) ?? 0),
        0
      ),
    0
  );
  const maximum = moneyCapacityInPaise(maximumRefundable);
  if (maximum !== null && total + otherAmount > maximum) {
    return { error: 'The request total exceeds the maximum refundable amount.' };
  }

  const amounts = distributeEqualPaise(total, capacities);
  const refundsByHead = new Map<string, IFeeHeadRefundItem>(
    currentRefunds.map((head) => [
      head.feeHeadId,
      feeHeadId && head.feeHeadId !== feeHeadId ? head : { ...head, months: [] },
    ])
  );
  eligible.forEach(({ feeHeadId: headId, item }, index) => {
    if (amounts[index] === 0) return;

    const head = refundsByHead.get(headId) ?? { feeHeadId: headId, months: [] };
    head.months.push({
      month: item.month,
      dueFeeId: item.dueFeeId,
      chargeId: item.chargeId,
      lateFeeDueFeeId: item.lateFeeDueFeeId,
      sourceAllocationId: item.sourceAllocationId,
      sourceReceiptId: item.sourceReceiptId,
      receiptNumber: item.receiptNumber,
      amount: formatMoneyFromPaise(amounts[index]),
    });
    refundsByHead.set(headId, head);
  });

  return { refunds: Array.from(refundsByHead.values()).filter((head) => head.months.length > 0) };
}
