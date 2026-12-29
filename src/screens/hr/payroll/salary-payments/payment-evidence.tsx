import type { FormikProps } from 'formik';

import dayjs from 'dayjs';
import * as Yup from 'yup';
import { useRef } from 'react';
import { TextField } from '@mui/material';
import ShakingTextField from 'src/components/shaking-text-field';
import { DateTimePicker } from '@mui/x-date-pickers/DateTimePicker';

export const paymentFields = {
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
};

type PaymentEvidence = { paidAt: dayjs.Dayjs | null; reference: string };
type Props = {
  form: Pick<
    FormikProps<PaymentEvidence>,
    | 'values'
    | 'errors'
    | 'touched'
    | 'setFieldTouched'
    | 'setFieldValue'
    | 'handleChange'
    | 'handleBlur'
  >;
  showPaidAt?: boolean;
  disabled: boolean;
};

export function PaymentEvidenceFields({ form, showPaidAt = true, disabled }: Props) {
  const dateError = form.touched.paidAt ? (form.errors.paidAt as string | undefined) : undefined;
  const referenceError = form.touched.reference ? form.errors.reference : undefined;
  return (
    <>
      {showPaidAt && (
        <ShakingTextField error={!!dateError}>
          <DateTimePicker
            label="Payment date and time"
            format="DD/MM/YYYY hh:mm A"
            disableFuture
            disabled={disabled}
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
      )}
      <ShakingTextField error={!!referenceError}>
        <TextField
          label="Payment reference"
          name="reference"
          size="small"
          fullWidth
          required
          disabled={disabled}
          value={form.values.reference}
          onChange={form.handleChange}
          onBlur={form.handleBlur}
          error={!!referenceError}
          helperText={
            referenceError ||
            'Use a bank transaction or case reference. Exclude account and personal details.'
          }
        />
      </ShakingTextField>
    </>
  );
}

// Keep the key in this dialog only. Retrying unchanged evidence must replay the original write.
export function usePaymentRequestKey() {
  const request = useRef<{ payload: string; key: string } | null>(null);
  return (body: object) => {
    const payload = JSON.stringify(body);
    if (request.current?.payload !== payload)
      request.current = { payload, key: crypto.randomUUID() };
    return request.current.key;
  };
}
