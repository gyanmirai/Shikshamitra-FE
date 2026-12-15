'use client';

import type { RoutingOption } from 'src/redux/finance/financeRoutingApi';

import * as Yup from 'yup';
import { useFormik } from 'formik';
import { useDefaultBankAccount } from 'src/screens/finance/components/useDefaultBankAccount';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useRef, useState, useEffect } from 'react';
import { formatNumber } from 'src/utils/formate_number';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { LoadingButton } from 'src/components/loading-button';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormBusyRegion } from 'src/components/form-busy-region';
import { FormSectionCard } from 'src/components/form-section-card';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import {
  Box,
  Grid,
  Alert,
  Button,
  MenuItem,
  TextField,
  Typography,
  DialogActions,
} from '@mui/material';

import RefundRoutingField from './RefundRoutingField';
import FinancePrerequisiteState from '../../components/FinancePrerequisiteState';
import { useRefreshFinancePrerequisites } from '../../hooks/useRefreshFinancePrerequisites';
import {
  normalizeRefundMethod,
  getAllowedRefundMethodOptions,
} from '../NewRefundForm/refundPayoutMethods';
import {
  type FinancePrerequisite,
  isFinancePrerequisiteMissing,
} from '../../components/financePrerequisites';

import RefundDialogStudentDetails from './RefundDialogStudentDetails';

import type { IStudentFeeData } from '../type';

export interface RefundPaymentValues {
  method: string;
  externalReference: string;
  bankAccountId: string;
  expenseCategoryId: string;
}

interface Props {
  refund: IStudentFeeData;
  bankAccounts: RoutingOption[];
  expenseCategories: RoutingOption[];
  bankAccountsLoading: boolean;
  routingError?: boolean;
  routingUninitialized?: boolean;
  onRefreshRouting?: () => void;
  loading: boolean;
  onClose: () => void;
  onSubmit: (values: RefundPaymentValues) => Promise<void>;
}

export default function RefundPaymentDialog({
  refund,
  bankAccounts,
  expenseCategories,
  bankAccountsLoading,
  routingError,
  routingUninitialized,
  onRefreshRouting,
  loading,
  onClose,
  onSubmit,
}: Props) {
  useRefreshFinancePrerequisites(onRefreshRouting);
  const [confirmClose, setConfirmClose] = useState(false);
  const submitting = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  const focusedSubmission = useRef(0);
  const methodOptions = getAllowedRefundMethodOptions(refund._allowedPayoutMethods);
  const savedCategoryId = refund._expenseCategoryId ?? refund._defaultExpenseCategoryId;
  const categoryOptions = savedCategoryId && !expenseCategories.some(({ id }) => id === savedCategoryId)
    ? [...expenseCategories, { id: savedCategoryId, label: refund._expenseCategoryName ?? 'Saved refund expense category' }]
    : expenseCategories;
  const payoutBankId = refund._payingBankAccountId;
  const policyBankId = bankAccounts.find(({ id }) => id === refund._defaultPayingBankAccountId)?.id;
  const bankOptions = refund._payoutPending && payoutBankId &&
    !bankAccounts.some(({ id }) => id === payoutBankId)
    ? [...bankAccounts, { id: payoutBankId, label: refund._payingBankLabel ?? 'Recorded payout bank account' }]
    : bankAccounts;
  const formik = useFormik<RefundPaymentValues>({
    initialValues: {
      method: normalizeRefundMethod(refund._refundMethod ?? ''),
      externalReference: refund._payoutReference ?? '',
      bankAccountId:
        normalizeRefundMethod(refund._refundMethod ?? '') === 'Cash'
          ? ''
          : (payoutBankId ?? policyBankId ?? ''),
      expenseCategoryId: savedCategoryId ?? '',
    },
    validationSchema: Yup.object({
      method: Yup.string()
        .oneOf(
          methodOptions.map((method) => method.value),
          'Select a payout method allowed by the refund policy'
        )
        .required('Payout method is required'),
      externalReference: Yup.string()
        .max(200)
        .when('method', {
          is: (method: string) => Boolean(method) && method !== 'Cash' && !refund._payoutPending,
          then: (schema) => schema.trim().required('Payment reference is required'),
        }),
      bankAccountId: Yup.string().when('method', {
        is: (method: string) => method !== 'Cash',
        then: (schema) => schema
          .required('Source school bank account is required')
          .test('available-bank', 'Select an available school bank account', (id) =>
            bankOptions.some((bank) => bank.id === id)
          ),
      }),
      expenseCategoryId: Yup.string().required('Expense category is required'),
    }),
    onSubmit: async (values) => {
      if (submitting.current || loading || routingUnavailable || !refund._refundRequestId) return;
      submitting.current = true;
      formik.setStatus(undefined);
      try {
        await onSubmit(values);
      } catch (error) {
        formik.setStatus(error instanceof Error ? error.message : 'Refund processing failed.');
      } finally {
        submitting.current = false;
      }
    },
  });
  const requirements: FinancePrerequisite[] = [];
  const routingState = {
    isLoading: bankAccountsLoading,
    isError: routingError,
    isUninitialized: routingUninitialized,
  };
  if (isFinancePrerequisiteMissing({ ...routingState, options: categoryOptions }))
    requirements.push({ key: 'expense-category' });
  if (
    formik.values.method !== 'Cash' &&
    isFinancePrerequisiteMissing({ ...routingState, options: bankOptions })
  )
    requirements.push({ key: 'bank-account' });
  const setupMissing = requirements.length > 0;
  const routingUnavailable =
    bankAccountsLoading || routingError || routingUninitialized || setupMissing;
  useEffect(() => {
    if (
      formik.isSubmitting ||
      formik.isValidating ||
      formik.submitCount <= focusedSubmission.current
    )
      return;
    focusedSubmission.current = formik.submitCount;
    formRef.current
      ?.querySelector<HTMLElement>(
        '[aria-invalid="true"]:not(:disabled):not([aria-disabled="true"])'
      )
      ?.focus();
  }, [formik.submitCount, formik.isSubmitting, formik.isValidating]);
  const busy = loading || formik.isSubmitting;
  const nonCash = Boolean(formik.values.method) && formik.values.method !== 'Cash';
  useDefaultBankAccount(
    formik,
    nonCash && !busy && !routingUnavailable
      ? (policyBankId ?? bankAccounts.find((bank) => bank.isDefault)?.id)
      : undefined
  );
  const requestClose = () => {
    if (busy) return;
    if (formik.dirty) setConfirmClose(true);
    else onClose();
  };
  const fieldError = (name: keyof RefundPaymentValues) =>
    formik.touched[name] ? formik.errors[name] : undefined;
  const referenceLabel =
    formik.values.method === 'Cheque'
      ? 'Cheque number'
      : formik.values.method === 'Demand Draft (DD)'
        ? 'DD number'
        : formik.values.method === 'UPI'
          ? 'UPI transaction ID'
          : 'Bank UTR / transaction reference';

  return (
    <>
      <CustomDialog
        titleInfo="Record the refund payment, create its expense, and mark the refund Completed."
        open
        title="Record Refund Payment"

        maxWidth="sm"
        hasForm={false}
        guardUnsavedChanges={false}
        disableClose={busy}
        handleClose={requestClose}
      >
        <Box
          component="form"
          ref={formRef}
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            event.stopPropagation();
            if (busy || submitting.current) return;
            formik.handleSubmit(event);
          }}
          sx={{ display: 'flex', flexDirection: 'column', minHeight: 0, flex: 1 }}
        >
          <DialogScrollContent
            scrollBarProps={{ fillContent: true }}
            sx={{ p: 2, flex: 1, display: 'flex', flexDirection: 'column' }}
          >
            <Box sx={{ mb: 2 }}>
              <RefundDialogStudentDetails student={refund} />
            </Box>
            <FormBusyRegion fillContent busy={busy} label="Recording payment…">
              {setupMissing ? (
                <FinancePrerequisiteState
                  requirements={requirements}
                  onRefresh={onRefreshRouting}
                />
              ) : routingError ? (
                <Alert
                  severity="error"
                  action={
                    onRefreshRouting && (
                      <Button size="small" onClick={onRefreshRouting}>
                        Retry
                      </Button>
                    )
                  }
                >
                  Unable to load refund payment routing. Try again.
                </Alert>
              ) : (
                <FormSectionCard
                  descriptionTooltip={
                    nonCash
                      ? 'Choose the expense category and source school bank account. Recording payment completes the refund and adds it to Expenses.'
                      : 'Choose the expense category. Recording payment completes the cash refund and adds it to Expenses.'
                  }
                  icon={GlobalIcons.receiptIcon}
                  title="Payment Details"
                  titleTypographyProps={{ variant: 'subtitle1', fontWeight: 600 }}
                >
                  <Grid container spacing={2}>
                    <Grid size={12}>
                      <Typography variant="caption" color="text.secondary">
                        Approved amount
                      </Typography>
                      <Typography variant="body2" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                        {formatNumber(refund._approvedAmount ?? 0, 'INR')}
                      </Typography>
                    </Grid>
                    <Grid size={12}>
                      <ShakingTextField error={Boolean(fieldError('method'))}>
                        <TextField
                          fullWidth
                          size="small"
                          required
                          label="Payout method"
                          name="method"
                          value={formik.values.method}
                          select={!refund._refundMethod}
                          disabled={
                            busy || Boolean(refund._refundMethod) || methodOptions.length === 0
                          }
                          onChange={formik.handleChange}
                          onBlur={formik.handleBlur}
                          error={Boolean(fieldError('method'))}
                          helperText={
                            fieldError('method') ||
                            (methodOptions.length === 0
                              ? 'No payment methods are available under this refund policy.'
                              : undefined)
                          }
                        >
                          {methodOptions.map((method) => (
                            <MenuItem key={method.value} value={method.value}>
                              {method.label}
                            </MenuItem>
                          ))}
                        </TextField>
                      </ShakingTextField>
                    </Grid>
                    <RefundRoutingField
                      field="expenseCategoryId"
                      value={formik.values.expenseCategoryId}
                      options={categoryOptions}
                      loading={bankAccountsLoading && !busy}
                      disabled={busy}
                      error={fieldError('expenseCategoryId')}
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                    />
                    {nonCash && (
                      <Grid size={12}>
                        <ShakingTextField error={Boolean(fieldError('externalReference'))}>
                          <TextField
                            fullWidth
                            size="small"
                            required
                            label={referenceLabel}
                            name="externalReference"
                            value={formik.values.externalReference}
                            onChange={formik.handleChange}
                            onBlur={formik.handleBlur}
                            disabled={busy || Boolean(refund._payoutPending)}
                            inputProps={{ maxLength: 200 }}
                            error={Boolean(fieldError('externalReference'))}
                            helperText={fieldError('externalReference')}
                          />
                        </ShakingTextField>
                      </Grid>
                    )}
                    {nonCash && (
                      <RefundRoutingField
                        field="bankAccountId"
                        value={bankOptions.some(({ id }) => id === formik.values.bankAccountId)
                          ? formik.values.bankAccountId
                          : ''}
                        options={bankOptions}
                        loading={bankAccountsLoading && !busy}
                        disabled={
                          busy || Boolean(refund._payoutPending && refund._payingBankAccountId)
                        }
                        error={fieldError('bankAccountId')}
                        onChange={(event) => {
                          void formik.setFieldTouched('bankAccountId', true, false);
                          formik.handleChange(event);
                        }}
                        onBlur={formik.handleBlur}
                      />
                    )}
                  </Grid>
                  {formik.status && <Alert severity="error">{formik.status}</Alert>}
                </FormSectionCard>
              )}
            </FormBusyRegion>
          </DialogScrollContent>
          <DialogActions sx={{ p: 2, flexShrink: 0, flexWrap: 'wrap', rowGap: 1 }}>
            <Button
              type="button"
              size="small"
              variant="outlined"
              disabled={busy}
              startIcon={<Iconify icon={GlobalIcons.cancel} width={18} />}
              onClick={requestClose}
            >
              Cancel
            </Button>
            <LoadingButton
              type="submit"
              size="small"
              variant="contained"
              loading={busy}
              disabled={
                busy || routingUnavailable || !refund._refundRequestId || methodOptions.length === 0
              }
              startIcon={<Iconify icon={GlobalIcons.submit} width={18} />}
            >
              Record Payment
            </LoadingButton>
          </DialogActions>
        </Box>
      </CustomDialog>
      <ConfirmDialog
        open={confirmClose}
        onClose={() => setConfirmClose(false)}
        title="Discard Changes?"
        content="Your changes to this refund payment form will be lost if you discard them."
        cancelText="Keep Editing"
        action={
          <Button
            type="button"
            size="small"
            variant="contained"
            color="error"
            startIcon={<Iconify icon={GlobalIcons.delete} width={18} />}
            onClick={onClose}
          >
            Discard Changes
          </Button>
        }
      />
    </>
  );
}
