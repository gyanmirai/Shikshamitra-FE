import type { Dispatch, SetStateAction } from 'react';
import type { IColumn } from 'src/components/customizabaleTable/types';

import { Label } from 'src/components/label';
import { hrPaths } from 'src/constants/hr-menus';
import { RouterLink } from 'src/routes/components';
import ThreeDotsActions from 'src/components/three-dots-actions';
import { formatPayrollCurrency } from 'src/utils/payroll-currency';
import { PAYROLL_ISSUE_LABELS as ISSUE_LABELS } from 'src/constants/payroll-issues';
import { Box, Chip, Stack, Avatar, Tooltip, Checkbox, Typography } from '@mui/material';

import { statusColor, isPayrollReviewBlocked } from './payroll-register-row';
import {
  payrollIssueOptions,
  payrollStatusOptions,
  payrollReviewFilterOptions,
} from './register-table-criteria';

import type { PayrollRow } from './payroll-register-row';

const formatDelta = (value: number | null, percent: number | null) => {
  if (value === null || value === undefined) return '-';
  const sign = value > 0 ? '+' : '';
  const pct = percent === null || percent === undefined ? '' : ` (${sign}${percent.toFixed(1)}%)`;
  return `${sign}${formatPayrollCurrency(value)}${pct}`;
};

export function buildPayrollRegisterColumns(
  selectableRows: PayrollRow[],
  selectedEmployeeIds: ReadonlySet<string>,
  setSelectedEmployeeIds: Dispatch<SetStateAction<string[]>>,
  setActiveRow: (row: PayrollRow) => void,
  showReviewsToRepeat: boolean,
  showMonthlyGroups: boolean
): IColumn[] {
  return [
    {
      id: 'checkBox',
      label: '',
      minWidth: 56,
      align: 'center',
      sticky: true,
      isFilter: false,
      isSort: false,
      renderColumn() {
        const isAllSelected =
          selectableRows.length > 0 &&
          selectableRows.every((row) => selectedEmployeeIds.has(row.id));
        return (
          <Checkbox
            inputProps={{ 'aria-label': 'Select all eligible payroll rows on this page' }}
            disabled={!selectableRows.length}
            checked={isAllSelected}
            indeterminate={
              selectedEmployeeIds.size > 0 &&
              selectableRows.some((row) => selectedEmployeeIds.has(row.id)) &&
              !isAllSelected
            }
            onChange={(event) =>
              setSelectedEmployeeIds(
                event.target.checked ? selectableRows.map((row) => row.id) : []
              )
            }
          />
        );
      },
      render(_value, row) {
        const reviewBlocked = isPayrollReviewBlocked(row as PayrollRow);
        const disabled = row.isOwnPayroll || reviewBlocked || row.status === 'LOCKED' || row.status === 'SUBMITTED';
        return (
          <Checkbox
            inputProps={{ 'aria-label': `Select payroll for ${row.employeeName}` }}
            disabled={disabled}
            checked={selectedEmployeeIds.has(row.id)}
            onChange={(event) =>
              setSelectedEmployeeIds((prev) =>
                event.target.checked ? [...prev, row.id] : prev.filter((id) => id !== row.id)
              )
            }
          />
        );
      },
    },
    {
      id: 'employeeName',
      label: 'Staff',
      minWidth: 200,
      align: 'left',
      sticky: true,
      render(value, row) {
        return (
          <Stack direction="row" spacing={1} alignItems="center">
            <Avatar sx={{ width: 32, height: 32 }}>{String(value || '?').slice(0, 1)}</Avatar>
            <Box>
              <Typography
                component={RouterLink}
                href={`${hrPaths.employee.list}?employee=${row.id}&tab=leaveBalance`}
                variant="subtitle2"
                sx={{
                  color: 'inherit',
                  textDecoration: 'none',
                  '&:hover': {
                    color: 'primary.main',
                    textDecoration: 'underline',
                  },
                }}
              >
                {value}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {[row.employeeIdentifier, row.employeeGroup].filter(Boolean).join(' • ')}
              </Typography>
            </Box>
          </Stack>
        );
      },
    },
    {
      id: 'payableDays',
      label: 'Payable days',
      minWidth: 120,
      align: 'center',
      filterType: 'number',
      render(_value, row) {
        if (row.issuedWithoutRegisterDetails) return 'Unavailable';
        const absentDays = Number(row.absentDays || 0);

        return (
          <Stack spacing={0.25} alignItems="center">
            <Typography variant="body2" fontWeight={600} sx={{ whiteSpace: 'nowrap' }}>
              {row.payableDays} / {row.totalWorkingDays}
            </Typography>
            <Typography
              variant="caption"
              color={absentDays > 0 ? 'error.main' : 'success.main'}
              sx={{ lineHeight: 1.2 }}
            >
              {absentDays > 0 ? `${absentDays} absent` : 'Full payable'}
            </Typography>
          </Stack>
        );
      },
    },
    {
      id: 'fullGrossSalary',
      label: 'Full-month gross',
      minWidth: 140,
      defaultHidden: true,
      align: 'right',
      filterType: 'number',
      render: (v, row) =>
        row.issuedWithoutRegisterDetails ? 'Unavailable' : formatPayrollCurrency(v),
    },
    {
      id: 'grossSalary',
      label: 'Gross salary',
      minWidth: 130,
      defaultHidden: true,
      align: 'right',
      filterType: 'number',
      render: (v, row) =>
        row.issuedWithoutRegisterDetails ? 'Unavailable' : formatPayrollCurrency(v),
    },
    {
      id: 'additionalEarnings',
      label: 'Additional earnings',
      minWidth: 140,
      defaultHidden: true,
      align: 'right',
      filterType: 'number',
      render: (v, row) =>
        row.issuedWithoutRegisterDetails ? 'Unavailable' : formatPayrollCurrency(v),
    },
    {
      id: 'totalEarnings',
      label: 'Total earnings',
      minWidth: 125,
      align: 'right',
      filterType: 'number',
      render: (v) => formatPayrollCurrency(v),
    },
    {
      id: 'totalDeduction',
      label: 'Deductions',
      minWidth: 110,
      align: 'right',
      filterType: 'number',
      render: (v) => formatPayrollCurrency(v),
    },
    {
      id: 'netSalary',
      label: 'Net pay',
      minWidth: 115,
      align: 'right',
      filterType: 'number',
      render: (v) => (
        <Typography variant="body2" fontWeight={600}>
          {formatPayrollCurrency(v)}
        </Typography>
      ),
    },
    {
      id: 'previousMonthNetPay',
      label: 'Last month',
      minWidth: 130,
      defaultHidden: true,
      align: 'right',
      filterType: 'number',
      render: (v) => (typeof v === 'number' ? formatPayrollCurrency(v) : '-'),
    },
    {
      id: 'netPayDelta',
      label: 'Variance',
      minWidth: 120,
      align: 'right',
      render(_value, row) {
        const isHighVariance = row.issueCodes?.includes('LARGE_SALARY_VARIANCE');
        return (
          <Typography variant="body2" color={isHighVariance ? 'warning.main' : 'text.primary'}>
            {formatDelta(row.netPayDelta, row.netPayDeltaPercent)}
          </Typography>
        );
      },
    },
    {
      id: 'issueFilter',
      label: 'Issues',
      minWidth: 130,
      align: 'left',
      filterType: 'enum',
      enumOptions: payrollIssueOptions,
      render(_value, row) {
        const issues = row.issueCodes || [];
        if (!issues.length) {
          return <Chip size="small" label="Clear" color="success" variant="outlined" />;
        }

        const state = row.issueSeverity;
        const attendanceMissing =
          issues.includes('NO_ATTENDANCE') || issues.includes('PAYROLL_DAY_COVERAGE_REQUIRED');
        const chipColor = state === 'CRITICAL' ? 'error' : state === 'WARNING' ? 'warning' : 'info';
        const issueLabels = issues
          .filter((code: string | number) => code !== 'NO_ATTENDANCE')
          .slice(0, 5)
          .map((code: string | number) => ISSUE_LABELS[code]?.label || 'Additional payroll issue')
          .join(', ');

        const chip = (
          <Chip
            size="small"
            color={chipColor}
            variant="outlined"
            tabIndex={attendanceMissing && issueLabels ? 0 : undefined}
            label={
              attendanceMissing
                ? ISSUE_LABELS.NO_ATTENDANCE.label
                : `${state === 'CRITICAL' ? 'Critical' : state === 'WARNING' ? 'Warning' : 'Info'} • ${issues.length}`
            }
          />
        );
        return issueLabels ? (
          <Tooltip title={issueLabels} arrow describeChild>
            {chip}
          </Tooltip>
        ) : (
          chip
        );
      },
    },
    {
      id: 'status',
      label: 'Status',
      minWidth: 145,
      align: 'left',
      filterType: 'enum',
      sticky: true,
      stickyPosition: 'right' as const,
      enumOptions: payrollReviewFilterOptions.filter(({ value }) => {
        if (value === 'RECHECK') return showReviewsToRepeat;
        if (value === 'BLOCKED' || value === 'READY') return showMonthlyGroups;
        return true;
      }),
      render(value: PayrollRow['status'], row) {
        if (row.hasPendingSectionReview) return <Label color="info">Awaiting section review</Label>;
        return (
          <Label variant="soft" color={statusColor[value]}>
            {payrollStatusOptions.find((option) => option.value === value)?.label ?? value}
          </Label>
        );
      },
    },
    {
      id: 'actions',
      label: 'Action',
      minWidth: 72,
      align: 'center',
      isFilter: false,
      isSort: false,
      sticky: true,
      stickyPosition: 'right',
      render(_value, row) {
        if (row.issuedWithoutRegisterDetails) return 'Unavailable';
        return (
          <ThreeDotsActions
            showViewIcon
            showThreeDots={false}
            handleViewClick={() => setActiveRow(row as PayrollRow)}
          />
        );
      },
    },
  ];
}
