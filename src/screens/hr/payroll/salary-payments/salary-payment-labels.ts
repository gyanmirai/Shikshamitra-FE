import type {
  SalaryPayment,
  SalaryBankSheetIssue,
  SalaryPaymentOutcome,
  SalaryPaymentException,
} from 'src/redux/hr/salary-payments-api';

/** The server accepts at most this many payslips in one sheet or payment batch. */
export const salaryPaymentLimit = 1000;

export const sheetIssueLabels: Record<SalaryBankSheetIssue, string> = {
  EXCEPTION_PENDING: 'Awaiting payment review',
  CORRECTION_PENDING: 'Correction pending',
  NOTHING_TO_PAY: 'Net pay is zero',
  BANK_DETAILS_MISSING: 'Bank details missing',
  ACCOUNT_HOLDER_MISSING: 'Account holder name missing',
  ACCOUNT_NUMBER_INVALID: 'Check account number',
  IFSC_INVALID: 'Check IFSC',
};

export const outcomeLabels: Record<Exclude<SalaryPaymentOutcome, 'RECORDED'>, string> = {
  EXCEPTION_PENDING: 'Resolve the open payment exception before recording a payment.',
  ALREADY_PAID: 'Already recorded as paid by another entry.',
  OWN_PAYSLIP: 'You cannot record your own salary payment. Ask another person to record it.',
  CORRECTION_PENDING: 'Complete or cancel the pending payslip correction first.',
  CHANGED: 'A newer payslip was issued. Refresh the list and check the amount.',
  NOT_AVAILABLE: 'This payslip is no longer available to you.',
};

export const countStaff = (count: number) => `${count} staff ${count === 1 ? 'member' : 'members'}`;

export const exceptionLabels: Record<SalaryPaymentException['kind'], string> = {
  RETURNED: 'Transfer returned',
  INCORRECT: 'Incorrect payment',
  UNKNOWN: 'Transfer status unknown',
};

export const needsReview = (row: SalaryPayment) =>
  Boolean(row.paymentException && !row.paymentException.resolution) ||
  row.sheetIssue === 'EXCEPTION_PENDING';
