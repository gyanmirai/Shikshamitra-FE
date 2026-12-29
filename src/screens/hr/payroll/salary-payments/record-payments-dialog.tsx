'use client';

import type { SalaryPayment, SalaryPaymentResult } from 'src/redux/hr/salary-payments-api';

import dayjs from 'dayjs';
import * as Yup from 'yup';
import { useState } from 'react';
import { useFormik } from 'formik';
import { useRouter } from 'src/routes/hooks';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { shikshaMitraToast } from 'src/components/toast';
import { LoadingButton } from 'src/components/loading-button';
import { HrNotice } from 'src/screens/hr/components/hr-notice';
import { formatPayrollCurrency } from 'src/utils/payroll-currency';
import { FormSectionCard } from 'src/components/form-section-card';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import { Stack, Button, Typography, DialogActions } from '@mui/material';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { useRecordSalaryPaymentsMutation } from 'src/redux/hr/salary-payments-api';

import { countStaff, outcomeLabels } from './salary-payment-labels';
import { samePayment, validPaymentReceipt } from './payment-validation';
import { payslipActionError } from '../salarySlip-generate/payslip-action-error';
import { paymentFields, usePaymentRequestKey, PaymentEvidenceFields } from './payment-evidence';

type Props = {
  monthYear: string;
  monthLabel: string;
  /** Selected payslips this person may record as paid. */
  rows: SalaryPayment[];
  leftOutCount: number;
  onRecorded: () => void;
  onClose: () => void;
};

const schema = Yup.object(paymentFields);

export function RecordPaymentsDialog({
  monthYear,
  monthLabel,
  rows,
  leftOutCount,
  onRecorded,
  onClose,
}: Props) {
  const router = useRouter();
  const [record] = useRecordSalaryPaymentsMutation();
  const [skipped, setSkipped] = useState<{ recorded: number; items: SalaryPaymentResult[] } | null>(
    null
  );
  const requestKey = usePaymentRequestKey();
  // The list refreshes behind the dialog, so keep the reviewed payslips fixed.
  const [batch] = useState(rows);
  const [uncertain, setUncertain] = useState(false);
  const stale = rows.length !== batch.length || batch.some((row, i) => !samePayment(row, rows[i]));
  const total = batch.reduce((sum, row) => sum + row.netPay, 0);

  const form = useFormik({
    initialValues: { paidAt: dayjs() as dayjs.Dayjs | null, reference: '' },
    validationSchema: schema,
    onSubmit: async ({ paidAt, reference }) => {
      if (stale && !uncertain) return;
      const body = {
        monthYear,
        documentIds: batch.map((row) => row.documentId),
        paidAt: paidAt!.toISOString(),
        reference: reference.trim(),
      };
      try {
        const result = await record({ ...body, idempotencyKey: requestKey(body) }).unwrap();
        if (!validPaymentReceipt(batch, result?.items)) {
          setUncertain(true);
          return;
        }
        const { items } = result;
        const left = items.filter((item) => item.outcome !== 'RECORDED');
        const recorded = items.length - left.length;
        onRecorded();
        if (left.length) {
          setSkipped({ recorded, items: left });
          return;
        }
        shikshaMitraToast.success({ message: `Payment recorded for ${countStaff(recorded)}.` });
        onClose();
      } catch (problem) {
        setUncertain(
          !problem ||
            typeof problem !== 'object' ||
            !('status' in problem) ||
            typeof problem.status !== 'number' ||
            problem.status >= 500
        );
        shikshaMitraToast.error({
          message: payslipActionError(problem, 'The payments could not be recorded. Try again.'),
        });
      }
    },
  });
  const { requestNavigation, confirmation } = useUnsavedNavigation(form.dirty && !skipped, {
    push: router.push,
  });
  const close = () => {
    if (!form.isSubmitting) requestNavigation(onClose);
  };

  return (
    <>
      <CustomDialog
        open
        title="Record Salary Payments"
        titleInfo="Records payments your school has already made. It does not send money."
        handleClose={close}
        disableClose={form.isSubmitting}
        guardUnsavedChanges={false}
        hasForm={false}
      >
        {skipped ? (
          <>
            <DialogScrollContent>
              <Stack spacing={2}>
                <HrNotice severity="warning">
                  Payment recorded for {countStaff(skipped.recorded)}.{' '}
                  {countStaff(skipped.items.length)} not recorded.
                </HrNotice>
                <Stack component="ul" spacing={1.5} sx={{ m: 0, p: 0, listStyle: 'none' }}>
                  {skipped.items.map((item) => (
                    <li key={item.documentId}>
                      <Typography variant="subtitle2">
                        {item.employeeName ??
                          batch.find((row) => row.documentId === item.documentId)?.employeeName ??
                          'Staff member'}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {item.outcome !== 'RECORDED' && outcomeLabels[item.outcome]}
                      </Typography>
                    </li>
                  ))}
                </Stack>
              </Stack>
            </DialogScrollContent>
            <DialogActions>
              <Button size="small" variant="outlined" onClick={onClose}>
                Close
              </Button>
            </DialogActions>
          </>
        ) : (
          <form onSubmit={form.handleSubmit} noValidate>
            <DialogScrollContent>
              <Stack spacing={2}>
                <Typography variant="body2">
                  Record {monthLabel} salary as paid for <strong>{countStaff(batch.length)}</strong>
                  , total <strong>{formatPayrollCurrency(total)}</strong>.
                  {leftOutCount > 0 &&
                    ` ${countStaff(leftOutCount)} you selected will be left out because of a pending correction or because it is your own payslip.`}
                </Typography>
                <FormSectionCard
                  icon={GlobalIcons.paymentSummary}
                  title="Payment Details"
                  descriptionTooltip="The same date and reference are saved on every selected payslip."
                >
                  <Stack spacing={2}>
                    <PaymentEvidenceFields
                      form={form}
                      disabled={form.isSubmitting || uncertain || stale}
                    />
                  </Stack>
                </FormSectionCard>
                {uncertain ? (
                  <HrNotice severity="warning">
                    The full payment receipt could not be verified. Retry with the same details to
                    check the result.
                  </HrNotice>
                ) : (
                  stale && (
                    <HrNotice severity="warning">
                      These payslips changed. Close this dialog and select staff again.
                    </HrNotice>
                  )
                )}
                <HrNotice severity="warning">
                  A recorded payment cannot be removed. Check that the bank has completed these
                  payments first.
                </HrNotice>
              </Stack>
            </DialogScrollContent>
            <DialogActions>
              <Button size="small" variant="outlined" onClick={close} disabled={form.isSubmitting}>
                Cancel
              </Button>
              <LoadingButton
                size="small"
                type="submit"
                disabled={stale && !uncertain}
                variant="contained"
                loading={form.isSubmitting}
                loadingPosition="start"
                startIcon={<Iconify icon={GlobalIcons.submit} />}
              >
                Record payments
              </LoadingButton>
            </DialogActions>
          </form>
        )}
      </CustomDialog>
      {confirmation}
    </>
  );
}
