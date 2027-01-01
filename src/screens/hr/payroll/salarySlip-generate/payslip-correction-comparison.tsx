import type { PayslipCorrection } from 'src/redux/hr/payslip-api';

import dayjs from 'dayjs';
import { Box, Alert, Stack, Typography } from '@mui/material';
import CustomizableTable from 'src/screens/hr/components/hr-table';
import { formatPayrollCurrency } from 'src/utils/payroll-currency';
import { PAYROLL_ISSUE_LABELS } from 'src/constants/payroll-issues';

import { compareComponents } from './payslip-correction-lines';

type Props = {
  correction: PayslipCorrection;
  paid: boolean;
  dirty: boolean;
  exportDisabled: boolean;
};

export function PayslipCorrectionComparison({ correction, paid, dirty, exportDisabled }: Props) {
  const { candidate } = correction;
  if (!candidate) return null;
  const attentionIssues = candidate.issueCodes.filter(
    (code) => PAYROLL_ISSUE_LABELS[code]?.severity !== 'INFO'
  );
  return (
    <>
      <Box role="region" aria-label="Correction comparison" tabIndex={0} sx={{ minWidth: 0 }}>
        <CustomizableTable
          tableId="hr-payslip-correction-comparison"
          tableTitle="Correction comparison"
          noDataText="No changes to compare."
          variant="embedded"
          showColumns
          showExport
          showFullScreen
          exportScope="all"
          isSearch={false}
          isFilter={false}
          isPagination={false}
          isShowedDense={false}
          exportDisabled={exportDisabled}
          columns={[
            { id: 'label', label: 'Amount', minWidth: 180 },
            {
              filterType: 'number',
              id: 'before',
              label: 'Issued',
              valueType: 'money',
              align: 'right',
              render: formatPayrollCurrency,
            },
            {
              filterType: 'number',
              id: 'after',
              label: 'Recalculated',
              valueType: 'money',
              align: 'right',
              render: formatPayrollCurrency,
            },
          ]}
          data={[
            {
              id: 'gross',
              label: 'Earned gross',
              before: correction.originalEarnings,
              after: candidate.totalEarnings,
            },
            {
              id: 'deductions',
              label: 'Employee deductions',
              before: correction.originalDeductions,
              after: candidate.totalDeduction,
            },
            {
              id: 'net',
              label: 'Net pay',
              before: correction.originalNetPay,
              after: candidate.netPay,
            },
            {
              id: 'cost',
              label: 'School cost',
              before: correction.originalEmployerCost,
              after: candidate.employerCost,
            },
          ]}
        />
      </Box>
      {dirty && <Typography variant="body2">Recalculate to include your changes.</Typography>}
      {!!attentionIssues.length && (
        <Alert
          severity={
            attentionIssues.some((code) => PAYROLL_ISSUE_LABELS[code]?.severity === 'CRITICAL')
              ? 'error'
              : 'warning'
          }
          sx={{ overflowWrap: 'anywhere' }}
        >
          Payroll issues:{' '}
          {attentionIssues.map((code) => PAYROLL_ISSUE_LABELS[code]?.label || code).join(', ')}
        </Alert>
      )}
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
        {(
          [
            [
              'Earnings',
              compareComponents(correction.originalEarningComponents, candidate.earningComponents),
            ],
            [
              'Employee deductions',
              compareComponents(
                correction.originalDeductionComponents,
                candidate.deductionComponents
              ),
            ],
            ['Employer contributions', compareComponents(null, candidate.employerContributions)],
          ] as const
        )
          .filter(([, components]) => components.length > 0)
          .map(([label, components]) => (
            <Stack key={label} spacing={0.5} flex={1}>
              <Typography variant="subtitle2">{label}</Typography>
              {components.map((item) => (
                <Typography key={item.name} variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                  {item.name}: {item.text}
                </Typography>
              ))}
            </Stack>
          ))}
      </Stack>
      {!paid && (
        <Typography variant="body2">
          Reissuing changes this month&apos;s PF, ESI, professional tax and TDS reports. If you have
          already filed returns for {dayjs(`${correction.sourceMonth}-01`).format('MMM YYYY')},
          check whether they need revising.
        </Typography>
      )}
    </>
  );
}
