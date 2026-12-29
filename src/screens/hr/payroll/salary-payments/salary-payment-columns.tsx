import type { SalaryPayment } from 'src/redux/hr/salary-payments-api';
import type { IColumn } from 'src/components/customizabaleTable/types';

import { Label } from 'src/components/label';
import { formatPayrollCurrency } from 'src/utils/payroll-currency';
import { Stack, Button, Checkbox, Typography } from '@mui/material';

import { type PaymentAccess, paymentReviewAction } from './payment-access';
import { formatPayslipIssueDate } from '../salarySlip-generate/payslip-issue-date';
import { needsReview, exceptionLabels, sheetIssueLabels } from './salary-payment-labels';

type Selection = {
  rows: SalaryPayment[];
  totalCount: number;
  selected: ReadonlyMap<string, SalaryPayment>;
  allSelected: boolean;
  blocked: boolean;
  toggleAll: (checked: boolean) => void;
  onChange: (items: SalaryPayment[], checked: boolean) => void;
};

const describeSheet = (row: SalaryPayment) =>
  row.sheetIssue
    ? sheetIssueLabels[row.sheetIssue]
    : row.bankRevision
      ? 'Ready'
      : 'Review required';

const describeAccount = (row: SalaryPayment) =>
  [row.bankName, row.maskedAccountNumber, row.ifscCode].filter(Boolean).join(', ');

export type PaymentTab = 'unpaid' | 'paid' | 'review';

const reviewStatus = (row: SalaryPayment) => {
  const issue = row.paymentException;
  if (!issue) return 'No exception';
  if (!issue.resolution) return exceptionLabels[issue.kind];
  return issue.resolution === 'CONFIRMED' ? 'Payment confirmed' : 'Confirmed unpaid';
};

export function buildSalaryPaymentColumns(
  tab: PaymentTab,
  access: PaymentAccess,
  onReview: (row: SalaryPayment) => void
): IColumn[] {
  const columns: IColumn[] = [
    {
      id: 'employeeName',
      label: 'Staff member',
      minWidth: 200,
      render: (name, row) => (
        <Stack>
          <Typography variant="subtitle2">{name}</Typography>
          {row.employeeCode && (
            <Typography variant="caption" color="text.secondary">
              {row.employeeCode}
            </Typography>
          )}
        </Stack>
      ),
    },
    {
      id: 'netPay',
      label: 'Net pay',
      minWidth: 140,
      align: 'right',
      filterType: 'number',
      valueType: 'money',
      render: (value) => formatPayrollCurrency(value),
    },
  ];
  if (tab !== 'unpaid') {
    columns.push(
      {
        id: 'paidAt',
        label: 'Paid on',
        minWidth: 190,
        filterType: 'dateTime',
        valueType: 'datetime',
        dateTimeZone: 'Asia/Kolkata',
        render: (_, row) => formatPayslipIssueDate(row.paidAt, true),
      },
      {
        id: 'paymentReference',
        label: 'Payment reference (masked)',
        minWidth: 200,
        render: (value) => value || '-',
      }
    );
  } else
    columns.push(
      {
        id: 'maskedAccountNumber',
        label: 'Bank account',
        minWidth: 220,
        filterValue: (_, row) => describeAccount(row as SalaryPayment),
        exportValue: (_, row) => describeAccount(row as SalaryPayment),
        render: (_, row) =>
          row.maskedAccountNumber || row.bankName ? (
            <Stack>
              <Typography variant="body2">
                {row.maskedAccountNumber || 'No account number'}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {[row.bankName, row.ifscCode].filter(Boolean).join(', ')}
              </Typography>
            </Stack>
          ) : (
            '-'
          ),
      },
      {
        id: 'sheetIssue',
        label: 'Bank sheet',
        minWidth: 230,
        filterType: 'enum',
        enumOptions: ['Ready', 'Review required', ...Object.values(sheetIssueLabels)].map(
          (label) => ({
            label,
            value: label,
          })
        ),
        filterValue: (_, row) => describeSheet(row as SalaryPayment),
        sortValue: (_, row) => describeSheet(row as SalaryPayment),
        exportValue: (_, row) => describeSheet(row as SalaryPayment),
        render: (_, row) => (
          <Stack alignItems="flex-start" spacing={0.5}>
            <Label color={row.sheetIssue || !row.bankRevision ? 'warning' : 'success'}>
              {describeSheet(row as SalaryPayment)}
            </Label>
            {row.bankDetailsChanged && (
              <Typography variant="caption" color="warning.dark">
                Verify bank details against the issued payslip
              </Typography>
            )}
            {row.isOwnPayslip && (
              <Typography variant="caption" color="text.secondary">
                Another person must record your payment
              </Typography>
            )}
          </Stack>
        ),
      }
    );
  columns.push({
    id: 'paymentException',
    label: 'Payment review',
    minWidth: 210,
    filterValue: (_, row) => reviewStatus(row as SalaryPayment),
    sortValue: (_, row) => reviewStatus(row as SalaryPayment),
    exportValue: (_, row) => reviewStatus(row as SalaryPayment),
    render: (_, row) => (
      <Stack alignItems="flex-start" spacing={0.5}>
        <Typography variant="body2">{reviewStatus(row as SalaryPayment)}</Typography>
        {needsReview(row as SalaryPayment) && (
          <Typography variant="caption" color="text.secondary">
            {row.isPaid ? 'Originally recorded as paid' : 'No payment recorded'}
          </Typography>
        )}
      </Stack>
    ),
  });
  if (tab === 'review' ? access.canReconcile : access.canRecord)
    columns.push({
      id: 'action',
      label: 'Action',
      minWidth: 145,
      align: 'right',
      sticky: true,
      stickyPosition: 'right',
      isFilter: false,
      isSort: false,
      excludeFromExport: true,
      render: (_, row) => {
        const mode = paymentReviewAction(row as SalaryPayment, access);
        if (!mode)
          return needsReview(row as SalaryPayment) ? (
            <Typography variant="caption">Independent review required</Typography>
          ) : (
            '-'
          );
        const label = mode === 'resolve' ? 'Resolve' : 'Report issue';
        return (
          <Button
            size="small"
            onClick={() => onReview(row as SalaryPayment)}
            aria-label={`${label} for ${row.employeeName}`}
          >
            {label}
          </Button>
        );
      },
    });
  return columns;
}

export function buildSelectionColumn({
  rows,
  totalCount,
  selected,
  allSelected,
  blocked,
  toggleAll,
  onChange,
}: Selection): IColumn {
  const chosen = rows.filter((row) => selected.has(row.documentId)).length;
  return {
    id: 'select',
    label: '',
    minWidth: 56,
    align: 'center',
    sticky: true,
    isFilter: false,
    isSort: false,
    excludeFromExport: true,
    renderColumn: () => (
      <Checkbox
        inputProps={{
          'aria-label': `Select all ${totalCount} unpaid payslips shown in this list`,
        }}
        disabled={blocked || !rows.length}
        checked={allSelected}
        indeterminate={chosen > 0 && !allSelected}
        onChange={(event) => toggleAll(event.target.checked)}
      />
    ),
    render: (_, row) => (
      <Checkbox
        inputProps={{ 'aria-label': `Select salary payment for ${row.employeeName}` }}
        checked={selected.has(row.documentId)}
        disabled={blocked}
        onChange={(event) => onChange([row as SalaryPayment], event.target.checked)}
      />
    ),
  };
}
