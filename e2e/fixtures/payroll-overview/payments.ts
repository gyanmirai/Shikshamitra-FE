import type {
  SalaryPayment,
  SalaryPaymentPage,
  SalaryPaymentSelectionRequest,
} from 'src/redux/hr/salary-payments-api';

const rows: SalaryPayment[] = Array.from({ length: 32 }, (_, index) => ({
  employeeId: `staff-${index}`,
  documentId: `doc-${index}`,
  employeeName: `Team ${String(index + 1).padStart(2, '0')}`,
  employeeCode: null,
  netPay: 12500,
  bankName: 'Synthetic Bank',
  maskedAccountNumber: 'XXXX4321',
  ifscCode: 'SBIN0001234',
  bankDetailsChanged: index === 31,
  bankRevision: `rev-${index}`,
  sheetIssue: null,
  isPaid: false,
  canOpenException: true,
  isOwnPayslip: false,
  correctionPending: false,
  paidAt: null,
  paymentReference: null,
  paymentException: null,
}));

// Isolated local read fixture. Only September has issued payslips.
export function syntheticPayments(
  params: URLSearchParams,
  selection?: SalaryPaymentSelectionRequest
) {
  const monthYear = selection?.monthYear ?? params.get('monthYear')!;
  const month = monthYear === '2026-09' ? rows : [];
  const summary: SalaryPaymentPage['summary'] = {
    unpaid: month.length,
    paid: 0,
    review: 0,
    unpaidNetPay: month.reduce((sum, row) => sum + row.netPay, 0),
    paidNetPay: 0,
    reviewNetPay: 0,
  };
  const search = (selection?.search || params.get('search') || '').toLowerCase();
  const ids = selection?.documentIds;
  const items = month.filter(
    (row) =>
      row.employeeName.toLowerCase().includes(search) && (!ids || ids.includes(row.documentId))
  );
  if (selection) return { monthYear, items, totalCount: items.length };
  const skip = Number(params.get('skipCount'));
  const size = Number(params.get('maxResultCount'));
  const matches = params.get('status') === 'unpaid' ? items : [];
  if (params.get('sorting')?.endsWith(' desc')) matches.reverse();
  return {
    monthYear,
    items: matches.slice(skip, skip + size),
    totalCount: matches.length,
    summary,
  };
}
