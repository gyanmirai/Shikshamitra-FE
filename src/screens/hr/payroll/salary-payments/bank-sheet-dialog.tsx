'use client';

import type { SalaryPayment } from 'src/redux/hr/salary-payments-api';

import { useRef } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Stack, Typography } from '@mui/material';
import { shikshaMitraToast } from 'src/components/toast';
import { LoadingButton } from 'src/components/loading-button';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { HrNotice } from 'src/screens/hr/components/hr-notice';
import { formatPayrollCurrency } from 'src/utils/payroll-currency';
import { useDownloadSalaryBankSheetMutation } from 'src/redux/hr/salary-payments-api';
import { downloadBlob } from 'src/screens/hr/biometricAttendance/attendance-import-download-utils';

import { countStaff } from './salary-payment-labels';
import { payslipActionError } from '../salarySlip-generate/payslip-action-error';

type Props = {
  monthYear: string;
  monthLabel: string;
  /** Selected payslips that can be paid by bank transfer. */
  rows: SalaryPayment[];
  leftOutCount: number;
  onClose: () => void;
};

export function BankSheetDialog({ monthYear, monthLabel, rows, leftOutCount, onClose }: Props) {
  const [download, { isLoading }] = useDownloadSalaryBankSheetMutation();
  const busy = useRef(false);
  const total = rows.reduce((sum, row) => sum + row.netPay, 0);
  const changed = rows.filter((row) => row.bankDetailsChanged).length;

  const handleDownload = async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      await download({
        monthYear,
        documentIds: rows.map((row) => row.documentId),
        receive: (file) => downloadBlob(file, `Salary_bank_sheet_${monthYear}.xlsx`),
      }).unwrap();
      shikshaMitraToast.success({ message: 'Bank sheet downloaded. No payment has been made.' });
      onClose();
    } catch (problem) {
      shikshaMitraToast.error({
        message: payslipActionError(problem, 'The bank sheet could not be prepared. Try again.'),
      });
    } finally {
      busy.current = false;
    }
  };

  return (
    <ConfirmDialog
      open
      title="Download Bank Sheet"
      icon={null}
      onClose={onClose}
      content={
        <Stack spacing={2}>
          <Typography variant="body2">
            The sheet for {monthLabel} lists <strong>{countStaff(rows.length)}</strong> with a total
            of <strong>{formatPayrollCurrency(total)}</strong>.
            {leftOutCount > 0 &&
              ` ${countStaff(leftOutCount)} you selected cannot be included. The Bank sheet column shows why.`}
          </Typography>
          {changed > 0 && (
            <HrNotice severity="warning">
              Bank details changed for {countStaff(changed)} after their payslips were issued.
              Confirm the new account with them before paying.
            </HrNotice>
          )}
          <HrNotice>
            The file shows full account numbers, so store it safely. It does not move money. Pay
            through your bank, then record the payments here.
          </HrNotice>
        </Stack>
      }
      action={
        <LoadingButton
          size="small"
          variant="contained"
          loading={isLoading}
          loadingPosition="start"
          startIcon={<Iconify icon={GlobalIcons.download} />}
          onClick={handleDownload}
        >
          Download
        </LoadingButton>
      }
    />
  );
}
