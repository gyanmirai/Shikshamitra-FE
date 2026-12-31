'use client';

import NumericFormatCustom from 'src/components/custom-numeric-format';
import type { RootState } from 'src/redux/store';
import type { BankAccountExistingUsesUpdate } from 'src/redux/finance/BankAccountManage/bankAccountApi';

import { useFormik } from 'formik';
import FileUploader from 'src/components/custom-upload';
import { fileToBase64 } from 'src/utils/file-to-base64';
import { LoadingButton } from '@mui/lab';
import { useSelector } from 'react-redux';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import React, { useState, useCallback } from 'react';
import CustomSelect from 'src/components/custom-select';
import { shikshaMitraToast } from 'src/components/toast';
import { sanitizeFinanceName } from 'src/utils/finance-name';
import ShakingTextField from 'src/components/shaking-text-field';
import { DialogScrollContent } from 'src/components/customDialog';
import { FormSectionCard } from 'src/components/form-section-card';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { BackPopUpChecked } from 'src/components/back-popup-check/BackPopUpCheck';
import { Grid, Alert, Stack, Button, TextField, DialogActions } from '@mui/material';
import { usageCount } from 'src/screens/finance/settings/components/FinanceLifecycleImpact';
import { FinanceVersionImpactDialog } from 'src/screens/finance/settings/components/FinanceVersionImpactDialog';
import { getAccountSettingSaveError } from 'src/screens/finance/settings/components/account-setting-save-error';
import {
  usePutBankAccountMutation,
  usePostBankAccountMutation,
  useGetBankAccountVersionImpactQuery,
  useDownloadBankAccountDocumentMutation,
} from 'src/redux/finance/BankAccountManage/bankAccountApi';

import { getBankAccountInitialValues } from './bankInitialValues';
import { BankAccountType, type IBankAccountFormProps } from './type';
import { bankAccountValidationSchema } from './BankValidationSchema';

const BankAccountForm: React.FC<IBankAccountFormProps> = ({ open, onClose, editData }) => {
  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const [saveError, setSaveError] = useState('');
  const [documentError, setDocumentError] = useState('');
  const [encodingDocument, setEncodingDocument] = useState(false);
  const [downloadDocument, downloadState] = useDownloadBankAccountDocumentMutation();

  const [pendingFormValues, setPendingFormValues] = useState<ReturnType<
    typeof getBankAccountInitialValues
  > | null>(null);
  const impact = useGetBankAccountVersionImpactQuery(
    { id: editData?.id ?? '', bankName: pendingFormValues?.bankName.trim() ?? '' },
    { skip: !editData?.id || !pendingFormValues, refetchOnMountOrArgChange: true }
  );

  // POST mutation for creating
  const [addBankAccount, { isLoading: isAddLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: usePostBankAccountMutation,
    popupConfig: { error: false },
  });

  // PUT mutation for updating
  const [updateBankAccount, { isLoading: isUpdateLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: usePutBankAccountMutation,
    popupConfig: { error: false },
  });

  const formik = useFormik({
    initialValues: getBankAccountInitialValues(editData),
    validationSchema: bankAccountValidationSchema,
    onSubmit: async (values) => {
      if (documentError) return;
      if (editData?.id) {
        setSaveError('');
        setPendingFormValues(values);
        return;
      }

      await performSubmission(values);
    },
  });

  const performSubmission = async (
    values: ReturnType<typeof getBankAccountInitialValues>,
    existingUses?: BankAccountExistingUsesUpdate
  ) => {
    setSaveError('');
    setEncodingDocument(true);
    try {
      const document =
        values.document instanceof File
          ? {
              fileName: values.document.name,
              content: (await fileToBase64(values.document)).split(',')[1],
            }
          : undefined;
      // Transform form data to API format
      const payload = {
        document,
        ...(editData && values.documentChanged && !values.document ? { removeDocument: true } : {}),
        bankName: values.bankName.trim(),
        openingBalance: values.openingBalance === '' ? null : Number(values.openingBalance),
        branchName: values.branchName.trim(),
        branchAddress: values.branchAddress || '',
        accountHolderName: values.accountHolderName.trim(),
        accountType: values.accountType,
        accountNumber: String(values.accountNumber),
        purpose: values.purpose || '',
        ifscCode: values.ifscCode,
        upiId: values.upiId?.trim().toLowerCase() || '',
        effectiveFrom:
          editData && !editData.effectiveFrom
            ? null
            : `${values.effectiveFrom!.format('YYYY-MM-DD')}T00:00:00.000Z`,
        effectiveTo: values.effectiveTo
          ? `${values.effectiveTo.format('YYYY-MM-DD')}T23:59:59.000Z`
          : null,
        concurrencyStamp: editData ? values.concurrencyStamp : null,
      };

      if (editData?.id) {
        await updateBankAccount({
          bankAccountId: editData.id,
          body: { ...payload, ...existingUses },
        }).unwrap();

        shikshaMitraToast.success({ message: `Bank Account updated successfully` });
      } else {
        // Create new bank account
        await addBankAccount({
          academicYearId: currentYear?.id,
          body: payload,
        }).unwrap();

        shikshaMitraToast.success({ message: `Bank Account added successfully` });
      }
      onClose(null, true);
    } catch (error) {
      const problem = getAccountSettingSaveError(error, 'bank');
      if (problem.field) {
        formik.setFieldTouched(problem.field, true, false);
        formik.setFieldError(problem.field, problem.message);
      } else {
        setSaveError(problem.message);
      }
    } finally {
      setEncodingDocument(false);
    }
  };
  const handleSubmit = useCallback(() => {
    formik.submitForm();
  }, [formik]);
  const updateCount = impact.currentData?.updatableUseCount ?? 0;
  const token = impact.currentData?.existingUsesToken;
  const usageAreas = [
    ...(editData?.usageAreas ?? []),
    usageCount(
      impact.currentData?.updatableIncomeCount ?? 0,
      'eligible manual income entry',
      'eligible manual income entries'
    ),
    usageCount(
      impact.currentData?.updatableExpenseCount ?? 0,
      'eligible manual expense entry',
      'eligible manual expense entries'
    ),
  ].filter(Boolean);
  const saving = isAddLoading || isUpdateLoading || encodingDocument;

  return (
    <BackPopUpChecked initialValues={formik.initialValues} currentValues={formik.values}>
      <DialogScrollContent>
        {saveError && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {saveError}
          </Alert>
        )}
        <Stack spacing={2}>
          {/* Section: Bank Details */}
          <FormSectionCard
            descriptionTooltip="Identify the bank and branch that hold this account."
            icon={GlobalIcons.bankAccount}
            title="Bank details"
          >
            <Grid container spacing={1.5}>
              {/* Bank Name */}
              <Grid size={{ xs: 12 }}>
                <ShakingTextField
                  error={formik.touched.bankName && Boolean(formik.errors.bankName)}
                >
                  <TextField
                    fullWidth
                    size="small"
                    label="Bank Name *"
                    name="bankName"
                    value={formik.values.bankName}
                    onChange={(event) =>
                      formik.setFieldValue(
                        event.target.name,
                        sanitizeFinanceName(event.target.value)
                      )
                    }
                    onBlur={formik.handleBlur}
                    error={formik.touched.bankName && Boolean(formik.errors.bankName)}
                    helperText={
                      formik.touched.bankName && formik.errors.bankName
                        ? formik.errors.bankName
                        : `${formik.values.bankName.length}/100 characters`
                    }
                    inputProps={{ maxLength: 100 }}
                  />
                </ShakingTextField>
              </Grid>
              {/* Branch Name */}
              <Grid size={12}>
                <ShakingTextField
                  error={formik.touched.branchName && Boolean(formik.errors.branchName)}
                >
                  <TextField
                    fullWidth
                    size="small"
                    label="Branch Name *"
                    name="branchName"
                    value={formik.values.branchName}
                    onChange={(event) =>
                      formik.setFieldValue(
                        event.target.name,
                        sanitizeFinanceName(event.target.value)
                      )
                    }
                    onBlur={formik.handleBlur}
                    error={formik.touched.branchName && Boolean(formik.errors.branchName)}
                    helperText={
                      formik.touched.branchName && formik.errors.branchName
                        ? formik.errors.branchName
                        : `${formik.values.branchName.length}/100 characters`
                    }
                    inputProps={{ maxLength: 100 }}
                  />
                </ShakingTextField>
              </Grid>

              {/* Branch Address */}
              <Grid size={{ xs: 12 }}>
                <TextField
                  fullWidth
                  multiline
                  rows={3}
                  size="small"
                  label="Branch Address"
                  name="branchAddress"
                  value={formik.values.branchAddress}
                  onChange={formik.handleChange}
                />
              </Grid>
            </Grid>
          </FormSectionCard>

          {/* Section: Account Details */}
          <FormSectionCard
            descriptionTooltip="Enter the account holder and account information used for Finance transactions."
            icon="solar:wallet-money-bold-duotone"
            title="Account details"
          >
            <Grid container spacing={1.5}>
              {/* Account Name */}
              <Grid size={{ xs: 12, sm: 6 }}>
                <ShakingTextField
                  error={
                    formik.touched.accountHolderName && Boolean(formik.errors.accountHolderName)
                  }
                >
                  <TextField
                    fullWidth
                    size="small"
                    label="Account Holder Name *"
                    name="accountHolderName"
                    value={formik.values.accountHolderName}
                    onChange={(event) =>
                      formik.setFieldValue(
                        event.target.name,
                        sanitizeFinanceName(event.target.value)
                      )
                    }
                    onBlur={formik.handleBlur}
                    error={
                      formik.touched.accountHolderName && Boolean(formik.errors.accountHolderName)
                    }
                    helperText={
                      formik.touched.accountHolderName && formik.errors.accountHolderName
                        ? formik.errors.accountHolderName
                        : `${formik.values.accountHolderName.length}/100 characters`
                    }
                    inputProps={{ maxLength: 100 }}
                  />
                </ShakingTextField>
              </Grid>

              {/* Account Type */}
              <Grid size={{ xs: 12, sm: 6 }}>
                <ShakingTextField
                  error={formik.touched.accountType && Boolean(formik.errors.accountType)}
                >
                  <CustomSelect
                    label="Account Type *"
                    options={[
                      { value: BankAccountType.Saving, label: 'Saving' },
                      { value: BankAccountType.Current, label: 'Current' },
                    ]}
                    value={formik.values.accountType}
                    onChange={(val) => formik.setFieldValue('accountType', val)}
                    formControlProps={{ fullWidth: true, size: 'small' }}
                    error={formik.touched.accountType && Boolean(formik.errors.accountType)}
                    helperText={
                      ((formik.touched.accountType && formik.errors.accountType) as string) ||
                      undefined
                    }
                  />
                </ShakingTextField>
              </Grid>

              {/* Account Number */}
              <Grid size={12}>
                <ShakingTextField
                  error={formik.touched.accountNumber && Boolean(formik.errors.accountNumber)}
                >
                  <TextField
                    size="small"
                    fullWidth
                    label="Account Number *"
                    name="accountNumber"
                    type="text"
                    value={formik.values.accountNumber}
                    onChange={formik.handleChange}
                    onBlur={(e) => {
                      formik.setFieldValue('accountNumber', e.target.value.trim());
                      formik.handleBlur(e);
                    }}
                    inputProps={{ inputMode: 'numeric' }}
                    error={formik.touched.accountNumber && Boolean(formik.errors.accountNumber)}
                    helperText={
                      (formik.touched.accountNumber && formik.errors.accountNumber) ||
                      'Enter 6–18 digits.'
                    }
                  />
                </ShakingTextField>
              </Grid>

              {/* Account Purpose */}
              <Grid size={{ xs: 12 }}>
                <TextField
                  fullWidth
                  size="small"
                  multiline
                  rows={3}
                  label="Account Purpose"
                  name="purpose"
                  value={formik.values.purpose}
                  onChange={formik.handleChange}
                  inputProps={{ maxLength: 500 }}
                  onBlur={formik.handleBlur}
                  error={Boolean(formik.touched.purpose && formik.errors.purpose)}
                  helperText={
                    formik.touched.purpose && formik.errors.purpose
                      ? formik.errors.purpose
                      : `${formik.values.purpose?.length ?? 0}/500`
                  }
                  FormHelperTextProps={{ sx: { textAlign: 'right', mr: 0 } }}
                />
              </Grid>
            </Grid>
          </FormSectionCard>

          {/* Section: Payment Info */}
          <FormSectionCard
            descriptionTooltip="Add the routing codes used to identify this bank account for payments."
            icon="solar:card-bold-duotone"
            title="Payment information"
          >
            <Grid container spacing={1.5}>
              {/* IFSC Code */}
              <Grid size={{ xs: 12, sm: 6 }}>
                <ShakingTextField
                  error={formik.touched.ifscCode && Boolean(formik.errors.ifscCode)}
                >
                  <TextField
                    fullWidth
                    size="small"
                    label="IFSC Code *"
                    name="ifscCode"
                    value={formik.values.ifscCode}
                    onChange={(e) => {
                      const value = e.target.value
                        .toUpperCase()
                        .replace(/[^A-Z0-9]/g, '')
                        .slice(0, 11);
                      formik.setFieldValue('ifscCode', value);
                    }}
                    error={formik.touched.ifscCode && Boolean(formik.errors.ifscCode)}
                    helperText={(formik.touched.ifscCode && formik.errors.ifscCode) || undefined}
                  />
                </ShakingTextField>
              </Grid>

              {/* UPI ID */}
              <Grid size={{ xs: 12, sm: 6 }}>
                <ShakingTextField error={formik.touched.upiId && Boolean(formik.errors.upiId)}>
                  <TextField
                    fullWidth
                    size="small"
                    label="UPI ID"
                    name="upiId"
                    value={formik.values.upiId}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                    error={formik.touched.upiId && Boolean(formik.errors.upiId)}
                    helperText={
                      (formik.touched.upiId && formik.errors.upiId) ||
                      'Use a UPI ID such as name@bank.'
                    }
                  />
                </ShakingTextField>
              </Grid>
            </Grid>
          </FormSectionCard>

          <FormSectionCard
            title="Opening balance"
            icon={GlobalIcons.bankAccount}
            descriptionTooltip="Balance at the beginning of the academic year, before recorded credits and debits."
          >
            <NumericFormatCustom
              name="openingBalance"
              label="Opening balance"
              fullWidth
              size="small"
              value={formik.values.openingBalance}
              valueIsNumericString
              decimalScale={2}
              roundToWholeRupees={false}
              isAllowed={({ floatValue }) =>
                floatValue === undefined || (floatValue >= 0 && floatValue <= 999999999999.99)
              }
              onValueChange={(values, source) => {
                if (source.source === 'event') formik.setFieldValue('openingBalance', values.value);
              }}
              onBlur={formik.handleBlur}
              error={Boolean(formik.touched.openingBalance && formik.errors.openingBalance)}
              helperText={
                formik.errors.openingBalance ||
                'Enter 0 explicitly when there is no opening balance.'
              }
            />
          </FormSectionCard>
          <FormSectionCard
            title="Documents"
            icon="solar:document-bold-duotone"
            descriptionTooltip="Attach a supporting bank account document, such as a cancelled cheque or account statement."
          >
            <FileUploader
              value={formik.values.document ?? undefined}
              multiple={false}
              showVisibleDocumentCount={1}
              disabled={saving || !!pendingFormValues || downloadState.isLoading}
              accept=".pdf,.docx,.png,.jpg,.jpeg"
              maxFileSizeMb={5}
              loadFile={editData?.id ? () => downloadDocument(editData.id).unwrap() : undefined}
              primaryText="Upload Document"
              secondaryText="Supports PDF, DOCX, PNG, JPG/JPEG (Max 5MB)"
              dragProps={{
                sx: { flexDirection: formik.values.document ? 'row' : 'column', gap: 1 },
              }}
              validateFile={(file) => {
                if (!file.size) return 'Select a non-empty file.';
                if (file.name.length > 255 || !/\.(pdf|docx|png|jpe?g)$/i.test(file.name))
                  return 'Select a PDF, DOCX, PNG or JPG/JPEG document.';
                return undefined;
              }}
              onChange={(file) => {
                setDocumentError('');
                formik.setFieldValue('document', file ?? null);
                formik.setFieldValue('documentChanged', !!file || !!editData?.document);
              }}
              onReject={setDocumentError}
            />
            {documentError && (
              <Alert
                severity="error"
                action={
                  <Button color="inherit" size="small" onClick={() => setDocumentError('')}>
                    Dismiss
                  </Button>
                }
              >
                {documentError}
              </Alert>
            )}
          </FormSectionCard>
        </Stack>
      </DialogScrollContent>

      <DialogActions sx={{ p: 2, boxShadow: 'var(--shadows-10)' }}>
        <Button
          startIcon={<Iconify icon={GlobalIcons.cancel} />}
          onClick={() => onClose(null, false)}
          disabled={saving}
          variant="outlined"
          size="small"
        >
          Cancel
        </Button>
        <LoadingButton
          startIcon={
            <Iconify
              icon={editData ? GlobalIcons.edit : GlobalIcons.submit}
              width={editData ? 16 : 20}
              height={editData ? 16 : 20}
            />
          }
          type="button"
          variant="contained"
          size="small"
          loading={saving}
          disabled={saving || !!documentError}
          onClick={handleSubmit}
        >
          {editData ? 'Update' : 'Submit'}
        </LoadingButton>
      </DialogActions>

      {editData && pendingFormValues && (
        <FinanceVersionImpactDialog
          name={editData.bankName}
          usages={usageAreas}
          canUpdateExisting={updateCount > 0 && !!token}
          requireReason
          reasonTarget="existing uses"
          unavailableMessage={
            pendingFormValues.bankName.trim() === editData.bankName
              ? 'Change the bank name to refresh existing register labels.'
              : 'There are no eligible register labels you can update.'
          }
          loading={impact.isFetching || (!impact.currentData && !impact.isError)}
          error={impact.isError}
          saving={saving}
          onRetry={impact.refetch}
          onCancel={() => setPendingFormValues(null)}
          onSave={async (updateExisting, reason) => {
            if (updateExisting && (!token || !updateCount || !reason)) return;
            await performSubmission(
              pendingFormValues,
              updateExisting && token && reason
                ? {
                    updateExistingUses: true,
                    expectedExistingUseCount: updateCount,
                    existingUsesToken: token,
                    existingUsesChangeReason: reason,
                  }
                : undefined
            );
            setPendingFormValues(null);
          }}
        />
      )}
    </BackPopUpChecked>
  );
};

export default BankAccountForm;
