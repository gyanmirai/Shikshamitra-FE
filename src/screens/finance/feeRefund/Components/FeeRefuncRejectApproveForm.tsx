import React from 'react';
import * as Yup from 'yup';
import { getIn, useFormik } from 'formik';
import { LoadingButton } from '@mui/lab';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Label } from 'src/components/label';
import CustomSelect from 'src/components/custom-select';
import ShakingTextField from 'src/components/shaking-text-field';
import { DialogScrollContent } from 'src/components/customDialog';
import { FormSectionCard } from 'src/components/form-section-card';
import { Grid, Alert, Button, TextField, DialogActions } from '@mui/material';
import { BackPopUpChecked } from 'src/components/back-popup-check/BackPopUpCheck';

import CashRefundRouting, { type CashRefundRoutingValues } from './CashRefundRouting';
import RefundDialogStudentDetails from './RefundDialogStudentDetails';
import { buildFieldValidation } from '../NewRefundForm/initialValuesAndValidation';
import {
  getAllowedRefundMethodOptions,
  normalizeRefundMethod,
} from '../NewRefundForm/refundPayoutMethods';
import {
  isRefundRequestField,
  refundPaymentMethodsConfig,
} from '../NewRefundForm/refundPaymentDetailsConfig';

import type { RefundDialogStudent } from './RefundDialogStudentDetails';

export interface ParentRefundApprovalDetails {
  method: string;
  reason: string;
  paymentDetails: Record<string, unknown>;
}

interface ParentRefundRequest {
  method?: string;
  reason?: string;
  paymentDetails?: Record<string, unknown>;
  allowedPayoutMethods?: string[];
  canPayCash: boolean;
}

/** Extended props that also pass the entered notes/reason back on close. */
interface IFeeRefundApprovalFormProps {
  onClose: (
    e: any,
    isSubmit: boolean,
    notes?: string,
    routing?: CashRefundRoutingValues,
    parentDetails?: ParentRefundApprovalDetails
  ) => void | Promise<void>;
  mode: string;
  student?: RefundDialogStudent | null;
  loading?: boolean;
  cashRefund?: boolean;
  academicYearId?: string;
  defaultExpenseCategoryId?: string | null;
  parentRequest?: ParentRefundRequest;
}

const requestFields = (method: string) =>
  (refundPaymentMethodsConfig[method] ?? []).filter((field) => isRefundRequestField(field.name));

const initialPaymentDetails = (method: string, saved?: Record<string, unknown>) =>
  Object.fromEntries(requestFields(method).map(({ name }) => [name, String(saved?.[name] ?? '')]));

const FeeRefundReasonApprovalForm = ({
  onClose,
  mode,
  student,
  loading,
  cashRefund,
  academicYearId = '',
  defaultExpenseCategoryId,
  parentRequest,
}: IFeeRefundApprovalFormProps) => {
  const parentApproval = mode === 'Approve' && Boolean(parentRequest);
  const methodOptions = getAllowedRefundMethodOptions(parentRequest?.allowedPayoutMethods).filter(
    ({ value }) => value !== 'Cash' || parentRequest?.canPayCash
  );
  const savedMethod = normalizeRefundMethod(parentRequest?.method ?? '');
  const initialMethod = methodOptions.some(({ value }) => value === savedMethod) ? savedMethod : '';
  const [cashRouting, setCashRouting] = React.useState<CashRefundRoutingValues | null>(null);
  const formik = useFormik({
    enableReinitialize: true,
    validateOnMount: parentApproval,
    initialValues: {
      reason: parentApproval ? (parentRequest?.reason ?? '') : '',
      method: initialMethod,
      paymentDetails: initialPaymentDetails(initialMethod, parentRequest?.paymentDetails),
    },
    validationSchema: Yup.object().shape({
      reason: parentApproval
        ? Yup.string().trim().max(1000).required('Reason is required')
        : mode === 'Reject' || mode === 'Cancel'
          ? Yup.string().trim().required('Reason is required')
          : Yup.string(),
      ...(parentApproval && {
        method: Yup.string()
          .oneOf(
            methodOptions.map(({ value }) => value),
            'Select an available refund method'
          )
          .required('Refund method is required'),
        paymentDetails: Yup.object().when('method', ([method]) =>
          Yup.object(
            Object.fromEntries(
              requestFields(method).map((field) => {
                const validation = buildFieldValidation(field, {}, {});
                const saved = parentRequest?.paymentDetails?.[field.name];
                const preserveMasked =
                  savedMethod === method &&
                  ['beneficiaryAccountNumber', 'upiId'].includes(field.name) &&
                  typeof saved === 'string' &&
                  saved.includes('*');
                return [
                  field.name,
                  preserveMasked
                    ? Yup.lazy((value) =>
                        value === saved ? Yup.string().oneOf([saved]) : validation
                      )
                    : validation,
                ];
              })
            )
          )
        ),
      }),
    }),
    onSubmit: async (values) => {
      if (parentApproval) {
        if (loading || (values.method === 'Cash' && !cashRouting)) return;
        await onClose(null, true, undefined, values.method === 'Cash' ? cashRouting! : undefined, {
          method: values.method,
          reason: values.reason.trim(),
          paymentDetails: Object.fromEntries(
            requestFields(values.method).map(({ name }) => [
              name,
              (values.paymentDetails[name] ?? '').trim(),
            ])
          ),
        });
        return;
      }
      if (mode === 'Approve' && cashRefund) {
        if (!cashRouting) return;
        onClose(null, true, values.reason || undefined, cashRouting);
      } else onClose(null, true, values.reason || undefined);
    },
  });
  const isCashApproval =
    mode === 'Approve' && (parentApproval ? formik.values.method === 'Cash' : cashRefund);
  const detailsFieldError = (name: string) => {
    const path = `paymentDetails.${name}`;
    const error = getIn(formik.errors, path);
    return getIn(formik.touched, path) && typeof error === 'string' ? error : undefined;
  };

  return (
    <BackPopUpChecked initialValues={formik.initialValues} currentValues={formik.values}>
      <DialogScrollContent>
        <Grid container spacing={2} sx={{ mb: 2 }}>
          {student && (
            <Grid size={12}>
              <RefundDialogStudentDetails student={student} />
            </Grid>
          )}
          {parentApproval && (
            <Grid size={12}>
              <FormSectionCard
                title="Refund details"
                icon="solar:wallet-bold-duotone"
                descriptionTooltip="Confirm the refund method and recipient details for this parent request."
              >
                <Grid container spacing={2}>
                  <Grid size={12}>
                    <Label color="info">Requested by Parent</Label>
                  </Grid>
                  <Grid size={12}>
                    <ShakingTextField
                      error={Boolean(formik.touched.method && formik.errors.method)}
                    >
                      <CustomSelect
                        options={methodOptions}
                        label="Refund method *"
                        name="method"
                        value={formik.values.method}
                        disabled={loading || methodOptions.length === 0}
                        onChange={(value) => {
                          const method = String(value);
                          formik.setValues({
                            ...formik.values,
                            method,
                            paymentDetails: initialPaymentDetails(
                              method,
                              method === savedMethod ? parentRequest?.paymentDetails : undefined
                            ),
                          });
                          formik.setFieldTouched('paymentDetails', false, false);
                          setCashRouting(null);
                        }}
                        onBlur={() => formik.setFieldTouched('method', true)}
                        error={Boolean(formik.touched.method && formik.errors.method)}
                        helperText={
                          methodOptions.length === 0
                            ? 'No refund methods are available for your permissions and this policy.'
                            : formik.touched.method && formik.errors.method
                        }
                      />
                    </ShakingTextField>
                  </Grid>
                  {requestFields(formik.values.method).map((field) => (
                    <Grid size={12} key={field.name}>
                      <ShakingTextField error={Boolean(detailsFieldError(field.name))}>
                        <TextField
                          fullWidth
                          size="small"
                          label={`${field.label}${field.required ? ' *' : ''}`}
                          name={`paymentDetails.${field.name}`}
                          value={formik.values.paymentDetails[field.name] ?? ''}
                          disabled={loading}
                          onChange={(event) => {
                            let value = event.target.value;
                            if (field.type === 'uppercase') value = value.toUpperCase();
                            formik.setFieldValue(event.target.name, value);
                          }}
                          onBlur={(event) => {
                            const { name, value } = event.target;
                            if (value !== value.trim()) formik.setFieldValue(name, value.trim());
                            formik.setFieldTouched(name, true, value === value.trim());
                          }}
                          inputProps={{
                            maxLength: field.maxLength,
                            inputMode: field.type === 'numbers' ? 'numeric' : undefined,
                          }}
                          error={Boolean(detailsFieldError(field.name))}
                          helperText={detailsFieldError(field.name)}
                        />
                      </ShakingTextField>
                    </Grid>
                  ))}
                </Grid>
              </FormSectionCard>
            </Grid>
          )}
          {parentApproval && formik.values.method && !isCashApproval && (
            <Grid size={12}>
              <Alert severity="info">
                Approval records the confirmed refund details. Payment is recorded in the existing
                payout workflow.
              </Alert>
            </Grid>
          )}
          {isCashApproval && (
            <Grid size={12}>
              <Alert severity="info">
                Approval completes the cash payout to the named recipient using the selected expense
                routing.
              </Alert>
            </Grid>
          )}
          {isCashApproval && (
            <Grid size={12}>
              <CashRefundRouting
                academicYearId={academicYearId}
                defaultExpenseCategoryId={defaultExpenseCategoryId}
                busy={loading}
                onChange={setCashRouting}
              />
            </Grid>
          )}
          <Grid size={12}>
            <ShakingTextField error={!!(formik.touched.reason && formik.errors.reason)}>
              <TextField
                fullWidth
                label={`Reason${parentApproval || mode === 'Reject' || mode === 'Cancel' ? ' *' : ''}`}
                name="reason"
                size="small"
                multiline
                rows={3}
                value={formik.values.reason}
                disabled={parentApproval && loading}
                inputProps={parentApproval ? { maxLength: 1000 } : undefined}
                onChange={(e) => {
                  formik.setFieldValue('reason', e.target.value);
                  formik.setFieldTouched('reason', true, false);
                }}
                error={formik.touched.reason && Boolean(formik.errors.reason)}
                helperText={
                  (formik.touched.reason && formik.errors.reason) ||
                  (parentApproval ? 'Visible to the parent in refund details.' : undefined)
                }
              />
            </ShakingTextField>
          </Grid>
        </Grid>
      </DialogScrollContent>

      <DialogActions sx={{ p: 2, boxShadow: 'var(--shadows-10)' }}>
        <Button
          onClick={() => {
            onClose(null, false);
          }}
          variant="outlined"
          disabled={loading}
          size="small"
          startIcon={<Iconify icon={GlobalIcons.cancel} />}
        >
          Cancel
        </Button>

        <LoadingButton
          size="small"
          variant="contained"
          color={mode === 'Reject' || mode === 'Cancel' ? 'error' : 'inherit'}
          startIcon={<Iconify icon={mode === 'Reject' ? GlobalIcons.cancel : GlobalIcons.tick} />}
          loading={loading}
          disabled={Boolean(
            (isCashApproval && !cashRouting) ||
            (parentApproval && (!formik.isValid || formik.isValidating || formik.isSubmitting))
          )}
          onClick={(e: any) => {
            e.preventDefault();
            formik.handleSubmit(e);
          }}
        >
          {isCashApproval ? 'Approve and pay cash' : mode}
        </LoadingButton>
      </DialogActions>
    </BackPopUpChecked>
  );
};

export default FeeRefundReasonApprovalForm;
