'use client';

import type { SalaryPayment, SalaryPaymentResult } from 'src/redux/hr/salary-payments-api';

import dayjs from 'dayjs';
import * as Yup from 'yup';
import { useFormik } from 'formik';
import { useRef, useState } from 'react';
import { useRouter } from 'src/routes/hooks';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { shikshaMitraToast } from 'src/components/toast';
import { LoadingButton } from 'src/components/loading-button';
import { HrNotice } from 'src/screens/hr/components/hr-notice';
import ShakingTextField from 'src/components/shaking-text-field';
import { formatPayrollCurrency } from 'src/utils/payroll-currency';
import { FormSectionCard } from 'src/components/form-section-card';
import { DateTimePicker } from '@mui/x-date-pickers/DateTimePicker';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { useRecordSalaryPaymentsMutation } from 'src/redux/hr/salary-payments-api';
import { Stack, Button, TextField, Typography, DialogActions } from '@mui/material';

import { countStaff, outcomeLabels } from './salary-payment-labels';
import { payslipActionError } from '../salarySlip-generate/payslip-action-error';

type Props = {
  monthYear: string;
  monthLabel: string;
  /** Selected payslips this person may record as paid. */
  rows: SalaryPayment[];
  leftOutCount: number;
  onRecorded: () => void;
  onClose: () => void;
};

const schema = Yup.object({
  paidAt: Yup.mixed<dayjs.Dayjs>()
    .required('Enter the payment date and time.')
    .test(
      'valid',
      'Enter a valid date and time.',
      (value) => dayjs.isDayjs(value) && value.isValid()
    )
    .test('past', 'The payment date cannot be in the future.', (value) => !value?.isAfter(dayjs())),
  reference: Yup.string()
    .trim()
    .required('Enter a payment reference.')
    .max(200, 'Use up to 200 characters.'),
});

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
  const request = useRef<{ payload: string; key: string } | null>(null);
  // The list refreshes behind the dialog, so keep the reviewed payslips fixed.
  const [batch] = useState(rows);
  const total = batch.reduce((sum, row) => sum + row.netPay, 0);

  const form = useFormik({
    initialValues: { paidAt: dayjs() as dayjs.Dayjs | null, reference: '' },
    validationSchema: schema,
    onSubmit: async ({ paidAt, reference }) => {
      const body = {
        monthYear,
        documentIds: batch.map((row) => row.documentId),
        paidAt: paidAt!.toISOString(),
        reference: reference.trim(),
      };
      // An unanswered request is retried with the same key, so nobody is recorded twice.
      const payload = JSON.stringify(body);
      if (request.current?.payload !== payload)
        request.current = { payload, key: crypto.randomUUID() };
      try {
        const { items } = await record({ ...body, idempotencyKey: request.current.key }).unwrap();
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
  const dateError = form.touched.paidAt ? (form.errors.paidAt as string | undefined) : undefined;
  const referenceError = form.touched.reference ? form.errors.reference : undefined;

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
                    <ShakingTextField error={!!dateError}>
                      <DateTimePicker
                        label="Payment date and time"
                        format="DD/MM/YYYY hh:mm A"
                        disableFuture
                        disabled={form.isSubmitting}
                        value={form.values.paidAt}
                        onChange={(value) => form.setFieldValue('paidAt', value)}
                        slotProps={{
                          textField: {
                            size: 'small',
                            fullWidth: true,
                            required: true,
                            name: 'paidAt',
                            onBlur: () => form.setFieldTouched('paidAt'),
                            error: !!dateError,
                            helperText: dateError,
                          },
                        }}
                      />
                    </ShakingTextField>
                    <ShakingTextField error={!!referenceError}>
                      <TextField
                        label="Payment reference"
                        name="reference"
                        size="small"
                        fullWidth
                        required
                        disabled={form.isSubmitting}
                        value={form.values.reference}
                        onChange={form.handleChange}
                        onBlur={form.handleBlur}
                        error={!!referenceError}
                        helperText={
                          referenceError || 'For example, the bank batch or transaction number.'
                        }
                      />
                    </ShakingTextField>
                  </Stack>
                </FormSectionCard>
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
