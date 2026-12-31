'use client';

import type { SalaryPayment } from 'src/redux/hr/salary-payments-api';

import { useRef, useState } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { shikshaMitraToast } from 'src/components/toast';
import { LoadingButton } from 'src/components/loading-button';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { HrNotice } from 'src/screens/hr/components/hr-notice';
import { formatPayrollCurrency } from 'src/utils/payroll-currency';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { Stack, Button, Checkbox, Typography, FormControlLabel } from '@mui/material';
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
  onRefresh: () => void;
  onClose: () => void;
};

export function BankSheetDialog({
  monthYear,
  monthLabel,
  rows,
  leftOutCount,
  onRefresh,
  onClose,
}: Props) {
  const [download, { isLoading }] = useDownloadSalaryBankSheetMutation();
  const busy = useRef(false);
  // Keep consent tied to the staff and accounts shown when the review began.
  const [batch] = useState(rows);
  const [confirmed, setConfirmed] = useState(false);
  const [rejected, setRejected] = useState(false);
  const total = batch.reduce((sum, row) => sum + row.netPay, 0);
  const changed = batch.filter((row) => row.bankDetailsChanged);
  const stale =
    rejected ||
    rows.length !== batch.length ||
    batch.some(
      (row, index) =>
        !row.bankRevision ||
        row.documentId !== rows[index]?.documentId ||
        row.bankRevision !== rows[index].bankRevision ||
        row.netPay !== rows[index].netPay ||
        row.bankDetailsChanged !== rows[index].bankDetailsChanged
    );
  const ready = !stale && batch.length > 0 && (!changed.length || confirmed);

  const handleDownload = async () => {
    if (busy.current || !ready) return;
    busy.current = true;
    try {
      await download({
        monthYear,
        documentIds: batch.map((row) => row.documentId),
        bankRevisions: Object.fromEntries(batch.map((row) => [row.documentId, row.bankRevision!])),
        confirmChangedDetails: confirmed,
        receive: (file) => downloadBlob(file, `Salary_bank_sheet_${monthYear}.xlsx`),
      }).unwrap();
      shikshaMitraToast.success({ message: 'Bank sheet downloaded. No payment has been made.' });
      onClose();
    } catch (problem) {
      if (parseApiProblemDetail(problem).errorCode === 'HR:Payroll:030059') setRejected(true);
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
            The sheet for {monthLabel} lists <strong>{countStaff(batch.length)}</strong> with a
            total of <strong>{formatPayrollCurrency(total)}</strong>.
            {leftOutCount > 0 &&
              ` ${countStaff(leftOutCount)} you selected cannot be included. The Bank sheet column shows why.`}
          </Typography>
          {stale ? (
            <HrNotice severity="warning">
              The payment details need another review. Refresh the list and check the accounts
              again.
            </HrNotice>
          ) : (
            changed.length > 0 && (
              <Stack spacing={1}>
                <HrNotice severity="warning">
                  Verify the accounts for {countStaff(changed.length)}. Bank details changed or
                  could not be compared with the issued payslip.
                </HrNotice>
                <Stack component="ul" spacing={0.5} sx={{ my: 0, pl: 2.5 }}>
                  {changed.map((row) => (
                    <Typography
                      key={row.documentId}
                      component="li"
                      variant="body2"
                      sx={{ overflowWrap: 'anywhere' }}
                    >
                      {[
                        row.employeeName,
                        row.employeeCode,
                        row.bankName,
                        row.maskedAccountNumber,
                        row.ifscCode,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </Typography>
                  ))}
                </Stack>
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={confirmed}
                      onChange={(_, checked) => setConfirmed(checked)}
                    />
                  }
                  label="I verified the bank details with each staff member listed above."
                />
              </Stack>
            )
          )}
          <HrNotice>
            The file shows full account numbers, so store it safely. It does not move money. Pay
            through your bank, then record the payments here.
          </HrNotice>
        </Stack>
      }
      action={
        stale ? (
          <Button variant="contained" onClick={onRefresh}>
            Refresh list
          </Button>
        ) : (
          <LoadingButton
            size="small"
            variant="contained"
            loading={isLoading}
            disabled={!ready}
            loadingPosition="start"
            startIcon={<Iconify icon={GlobalIcons.download} />}
            onClick={handleDownload}
          >
            Download
          </LoadingButton>
        )
      }
    />
  );
}
