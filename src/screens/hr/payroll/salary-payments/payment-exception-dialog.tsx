'use client';

import type { Dayjs } from 'dayjs';
import type { SalaryPayment, SalaryPaymentException } from 'src/redux/hr/salary-payments-api';

import * as Yup from 'yup';
import { useFormik } from 'formik';
import { useRouter } from 'src/routes/hooks';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useRef, useState, useEffect } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import { LoadingButton } from 'src/components/loading-button';
import { HrNotice } from 'src/screens/hr/components/hr-notice';
import ShakingTextField from 'src/components/shaking-text-field';
import { formatPayrollCurrency } from 'src/utils/payroll-currency';
import { FormSectionCard } from 'src/components/form-section-card';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { focusFirstFormikError } from 'src/components/custom-stepper/formik-validation';
import { Stack, Button, MenuItem, TextField, Typography, DialogActions } from '@mui/material';
import {
  useOpenSalaryPaymentExceptionMutation,
  useResolveSalaryPaymentExceptionMutation,
} from 'src/redux/hr/salary-payments-api';

import { exceptionLabels } from './salary-payment-labels';
import { payslipActionError } from '../salarySlip-generate/payslip-action-error';
import { paymentFields, usePaymentRequestKey, PaymentEvidenceFields } from './payment-evidence';

type Props = {
  row: SalaryPayment;
  monthLabel: string;
  mode: 'open' | 'resolve';
  current: boolean;
  onClose: () => void;
};

type Values = {
  kind: SalaryPaymentException['kind'] | '';
  note: string;
  resolution: NonNullable<SalaryPaymentException['resolution']> | '';
  paidAt: Dayjs | null;
  reference: string;
};

const note = Yup.string()
  .trim()
  .required('Explain your decision.')
  .max(500, 'Use up to 500 characters.');
const reportSchema = Yup.object({
  kind: Yup.string().required('Choose the payment issue.'),
  note,
});
const resolveSchema = Yup.object({
  resolution: Yup.string().required('Select the verified outcome.'),
  note,
  reference: paymentFields.reference,
  paidAt: Yup.mixed()
    .nullable()
    .when('resolution', {
      is: 'CONFIRMED',
      then: () => paymentFields.paidAt,
    }),
});

export function PaymentExceptionDialog({ row, monthLabel, mode, current, onClose }: Props) {
  const router = useRouter();
  const [report] = useOpenSalaryPaymentExceptionMutation();
  const [resolve] = useResolveSalaryPaymentExceptionMutation();
  const requestKey = usePaymentRequestKey();
  const [stale, setStale] = useState(false);
  const submitting = useRef(false);
  const resolving = mode === 'resolve';
  const { paymentException: issue, documentId } = row;
  const form = useFormik<Values>({
    initialValues: {
      kind: row.isPaid ? '' : 'UNKNOWN',
      note: '',
      resolution: row.isPaid ? 'CONFIRMED' : '',
      reference: '',
      paidAt: null,
    },
    validationSchema: resolving ? resolveSchema : reportSchema,
    onSubmit: async ({ kind, resolution, note: reason, reference, paidAt }) => {
      if (!current || stale || submitting.current) return;
      submitting.current = true;
      try {
        if (resolving) {
          if (!issue?.canResolve || !resolution || (row.isPaid && resolution === 'UNPAID')) return;
          const body = {
            id: issue.id,
            documentId,
            reference: reference.trim(),
            resolutionNote: reason.trim(),
            ...(resolution === 'CONFIRMED'
              ? { resolution, paidAt: paidAt!.toISOString() }
              : { resolution }),
          };
          const receipt = await resolve({ ...body, idempotencyKey: requestKey(body) }).unwrap();
          if (
            receipt?.id !== issue.id ||
            receipt.kind !== issue.kind ||
            receipt.resolution !== resolution
          ) {
            setStale(true);
            return;
          }
        } else {
          if (!row.canOpenException || !kind || (!row.isPaid && kind !== 'UNKNOWN')) return;
          const body = { documentId, kind, reason: reason.trim() };
          const receipt = await report({ ...body, idempotencyKey: requestKey(body) }).unwrap();
          if (!receipt?.id || receipt.kind !== kind || receipt.resolution !== null) {
            setStale(true);
            return;
          }
        }
        shikshaMitraToast.success({
          message: resolving ? 'Payment review completed.' : 'Payment held for independent review.',
        });
        onClose();
      } catch (problem) {
        if (parseApiProblemDetail(problem).errorCode === 'HR:Payroll:030063') setStale(true);
        shikshaMitraToast.error({
          message: payslipActionError(problem, 'The payment review could not be saved. Try again.'),
        });
      } finally {
        submitting.current = false;
      }
    },
  });
  const { requestNavigation, confirmation } = useUnsavedNavigation(form.dirty, {
    push: router.push,
  });
  const close = () => {
    if (!form.isSubmitting) requestNavigation(onClose);
  };
  const focused = useRef(0);
  useEffect(() => {
    if (!form.isSubmitting && !form.isValidating && form.submitCount > focused.current) {
      focused.current = form.submitCount;
      focusFirstFormikError(form.errors);
    }
  }, [form.errors, form.isSubmitting, form.isValidating, form.submitCount]);

  const disabled = form.isSubmitting || !current || stale;
  const field = (name: 'kind' | 'resolution' | 'note') => ({
    ...form.getFieldProps(name),
    required: true,
    fullWidth: true,
    disabled,
    size: 'small' as const,
    error: Boolean(form.touched[name] && form.errors[name]),
    helperText: form.touched[name] && form.errors[name],
  });
  return (
    <>
      <CustomDialog
        open
        title={resolving ? 'Resolve Payment Issue' : 'Report Payment Issue'}
        titleInfo="Keep a record of a transfer that needs independent verification. This does not move money."
        handleClose={close}
        disableClose={form.isSubmitting}
        guardUnsavedChanges={false}
        hasForm={false}
      >
        <form onSubmit={form.handleSubmit} noValidate>
          <DialogScrollContent>
            <Stack spacing={2} sx={{ overflowWrap: 'anywhere' }}>
              <Typography variant="subtitle2">
                {row.employeeName} · {monthLabel} · {formatPayrollCurrency(row.netPay)}
              </Typography>
              {(!current || stale) && (
                <HrNotice severity="warning">
                  This payment could not be verified. Close the dialog and check the latest payment
                  status before trying again.
                </HrNotice>
              )}
              {issue && (
                <Stack spacing={0.5}>
                  <Typography variant="subtitle2">
                    {resolving ? 'Reported issue' : 'Previous review'} ·{' '}
                    {exceptionLabels[issue.kind]}
                  </Typography>
                  <Typography variant="body2">{issue.reason}</Typography>
                  {issue.resolutionNote && (
                    <Typography variant="body2">{issue.resolutionNote}</Typography>
                  )}
                </Stack>
              )}
              <FormSectionCard
                title={resolving ? 'Verified Outcome' : 'Transfer Review'}
                icon={GlobalIcons.paymentSummary}
                descriptionTooltip="Only an independent Finance reviewer can resolve a reported issue."
              >
                <Stack spacing={2}>
                  {resolving ? (
                    <>
                      {row.isPaid ? (
                        <HrNotice severity="warning">
                          Verify the completed transfer or replacement before confirming payment.
                          The original payment stays on record.
                        </HrNotice>
                      ) : (
                        <TextField select label="Verified outcome" {...field('resolution')}>
                          <MenuItem value="CONFIRMED">Payment completed</MenuItem>
                          <MenuItem value="UNPAID">No payment made</MenuItem>
                        </TextField>
                      )}
                      <PaymentEvidenceFields
                        form={form}
                        disabled={disabled}
                        showPaidAt={form.values.resolution === 'CONFIRMED'}
                      />
                    </>
                  ) : row.isPaid ? (
                    <TextField select label="Payment issue" {...field('kind')}>
                      {Object.entries(exceptionLabels).map(([key, label]) => (
                        <MenuItem key={key} value={key}>
                          {label}
                        </MenuItem>
                      ))}
                    </TextField>
                  ) : (
                    <HrNotice>
                      Use this when a transfer may have gone through. Bank sheets and payment entry
                      stay on hold until an independent reviewer checks the transfer.
                    </HrNotice>
                  )}
                  <ShakingTextField error={field('note').error}>
                    <TextField
                      label={resolving ? 'Resolution note' : 'Reason for review'}
                      multiline
                      minRows={2}
                      {...field('note')}
                      helperText={
                        field('note').helperText ||
                        'Visible to payslip viewers. Exclude personal and bank details.'
                      }
                      slotProps={{ htmlInput: { maxLength: 500 } }}
                    />
                  </ShakingTextField>
                </Stack>
              </FormSectionCard>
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
              disabled={disabled}
              loading={form.isSubmitting}
              loadingPosition="start"
              startIcon={<Iconify icon={GlobalIcons.submit} />}
            >
              {resolving
                ? form.values.resolution === 'UNPAID'
                  ? 'Confirm unpaid'
                  : 'Confirm payment'
                : 'Report issue'}
            </LoadingButton>
          </DialogActions>
        </form>
      </CustomDialog>
      {confirmation}
    </>
  );
}
