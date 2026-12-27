import type {
  SalaryPayment,
  SalaryPaymentPage,
  SalaryPaymentQuery,
  SalaryPaymentResult,
} from 'src/redux/hr/salary-payments-api';

import {
  needsReview,
  outcomeLabels,
  exceptionLabels,
  sheetIssueLabels,
} from './salary-payment-labels';

export function paymentStatus(row: SalaryPayment) {
  if (
    !row?.documentId ||
    !row.employeeId ||
    !Number.isFinite(row.netPay) ||
    typeof row.isPaid !== 'boolean' ||
    typeof row.isOwnPayslip !== 'boolean' ||
    typeof row.correctionPending !== 'boolean' ||
    typeof row.bankDetailsChanged !== 'boolean' ||
    (row.sheetIssue !== null && !Object.hasOwn(sheetIssueLabels, row.sheetIssue))
  )
    return null;

  const issue = row.paymentException;
  if (
    issue !== null &&
    (!issue?.id ||
      !Object.hasOwn(exceptionLabels, issue.kind) ||
      ![null, 'UNPAID', 'CONFIRMED'].includes(issue.resolution))
  )
    return null;

  if (needsReview(row)) return issue?.resolution === null ? 'review' : null;
  return row.isPaid ? 'paid' : 'unpaid';
}

export function validPaymentPage(data: SalaryPaymentPage, query: SalaryPaymentQuery) {
  const { summary, totalCount, items } = data;
  return (
    data.monthYear === query.monthYear &&
    summary &&
    [summary.paid, summary.review, summary.unpaid, totalCount].every(
      (n) => Number.isSafeInteger(n) && n >= 0
    ) &&
    [summary.paidNetPay, summary.reviewNetPay, summary.unpaidNetPay].every(Number.isFinite) &&
    (query.status === 'all' || totalCount <= summary[query.status]) &&
    Array.isArray(items) &&
    items.length === Math.max(0, Math.min(query.maxResultCount, totalCount - query.skipCount)) &&
    items.every((row) =>
      query.status === 'all' ? paymentStatus(row) !== null : paymentStatus(row) === query.status
    ) &&
    new Set(items.map((row) => row.documentId)).size === items.length
  );
}

export function validPaymentReceipt(batch: SalaryPayment[], items: SalaryPaymentResult[]) {
  const expected = new Set(batch.map((row) => row.documentId));
  return (
    Array.isArray(items) &&
    items.length === batch.length &&
    items.every(
      (item) =>
        expected.delete(item?.documentId) &&
        (item.outcome === 'RECORDED' || Object.hasOwn(outcomeLabels, item.outcome))
    )
  );
}

export function samePayment(before: SalaryPayment, after?: SalaryPayment) {
  return (
    before.documentId === after?.documentId &&
    before.employeeId === after.employeeId &&
    before.employeeName === after.employeeName &&
    before.employeeCode === after.employeeCode &&
    before.netPay === after.netPay &&
    before.isOwnPayslip === after.isOwnPayslip &&
    before.correctionPending === after.correctionPending &&
    before.sheetIssue === after.sheetIssue &&
    before.bankRevision === after.bankRevision &&
    before.bankDetailsChanged === after.bankDetailsChanged
  );
}
