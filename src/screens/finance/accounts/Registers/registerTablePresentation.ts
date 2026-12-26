import type { AccountsActivityRow } from 'src/redux/finance/accountsActivityApi';

export function registerStatusOptions(income: boolean) {
  return (income ? ['Received', 'Reversed'] : ['Paid', 'Returned']).map((value) => ({
    value,
    label: value,
  }));
}

export function toRegisterTableRow(row: AccountsActivityRow) {
  const hasCounterparty =
    row.source === 'Income' || row.source === 'Expense' || row.source === 'Cash deposit' || row.source === 'Payroll';
  return {
    ...row,
    studentIdentity: row.studentId
      ? `${row.studentName || '—'}${row.grNumber ? ` (${row.grNumber})` : ''}`
      : '',
    classDivision: row.studentId ? row.classDivision || '' : '',
    counterparty: hasCounterparty
      ? (row.counterparty ?? (row.studentId ? '' : row.studentName))
      : '',
  };
}
