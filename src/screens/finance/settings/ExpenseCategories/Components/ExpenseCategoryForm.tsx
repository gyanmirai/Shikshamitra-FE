'use client';

import type { RootState } from 'src/redux/store';
import type { UpdateExistingTransactionCategoryUses } from 'src/redux/finance/transactionCategoryVersions';

import { useFormik } from 'formik';
import { LoadingButton } from '@mui/lab';
import { useSelector } from 'react-redux';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import React, { useMemo, useState } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import { sanitizeFinanceName } from 'src/utils/finance-name';
import ShakingTextField from 'src/components/shaking-text-field';
import { DialogScrollContent } from 'src/components/customDialog';
import { FormSectionCard } from 'src/components/form-section-card';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { Grid, Alert, Button, TextField, DialogActions } from '@mui/material';
import { BackPopUpChecked } from 'src/components/back-popup-check/BackPopUpCheck';
import { getAccountSettingSaveError } from 'src/screens/finance/settings/components/account-setting-save-error';
import { TransactionCategoryVersionDialog } from 'src/screens/finance/settings/components/TransactionCategoryVersionDialog';
import {
  useGetExpenseCategoryQuery,
  usePutExpenseCategoryMutation,
  usePostExpenseCategoryMutation,
} from 'src/redux/finance/expenseCategory';

import { getExpenseCategoryInitialValues } from './ExpenseCategoryInitialValues';
import { expenseCategoryValidationSchema } from './ExpenseCategoryValidationSchema';

import type { IExpenseCategoryFormProps } from './type';

const ExpenseCategoryForm: React.FC<IExpenseCategoryFormProps> = ({ open, onClose, editData }) => {
  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const [saveError, setSaveError] = useState('');
  const [pendingValues, setPendingValues] = useState<ReturnType<typeof getExpenseCategoryInitialValues> | null>(null);

  const { data: expenseCategoryData } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetExpenseCategoryQuery,
    params: { academicYearId: currentYear?.id, page: 1, pageSize: 100 },
    options: {
      skip: !currentYear?.id || !open?.value,
    },
  });

  const existingNames = useMemo(
    () =>
      new Set<string>(
        (expenseCategoryData?.items ?? []).map((t: any) => t.name.trim().toLowerCase())
      ),
    [expenseCategoryData]
  );

  const [addExpenseCategory, { isLoading: isAddLoading }] = usePostExpenseCategoryMutation();
  const [updateExpenseCategory, { isLoading: isUpdateLoading }] = usePutExpenseCategoryMutation();

  const formik = useFormik({
    initialValues: getExpenseCategoryInitialValues(editData),
    enableReinitialize: true,
    validationSchema: expenseCategoryValidationSchema(existingNames, editData),
    onSubmit: async (values) => {
      if (editData?.id) {
        setSaveError('');
        setPendingValues(values);
      } else {
        await performSubmission(values);
      }
    },
  });

  // Perform the actual form submission
  const performSubmission = async (
    values: ReturnType<typeof getExpenseCategoryInitialValues>,
    uses?: UpdateExistingTransactionCategoryUses,
    refresh?: () => void
  ) => {
    setSaveError('');
    try {
      // Transform form data to API format
      const payload = {
        name: values.name.trim(),
        description: values.description || '',
        tags: editData?.tags || [],
      };

      if (editData?.id) {
        // Update existing expense category
        await updateExpenseCategory({
          expenseCategoryId: editData.id,
          body: { ...payload, concurrencyStamp: values.concurrencyStamp, ...uses },
        }).unwrap();

        shikshaMitraToast.success({
          message: `New version of ${values.name} created`,
        });
      } else {
        // Create new expense category
        await addExpenseCategory({
          academicYearId: currentYear?.id,
          body: payload,
        }).unwrap();

        shikshaMitraToast.success({
          message: `${values.name} Expense Category added successfully`,
        });
      }
      onClose(null, true);
    } catch (error) {
      if (parseApiProblemDetail(error).errorCode === 'Finance:Accounts:Settings:CategoryVersionImpactChanged') {
        refresh?.();
        shikshaMitraToast.error({ message: 'The eligible transactions changed. Review the updated usage and confirm again.' });
        return;
      }
      setPendingValues(null);
      const problem = getAccountSettingSaveError(error, 'category');
      if (problem.field) {
        formik.setFieldTouched(problem.field, true, false);
        formik.setFieldError(problem.field, problem.message);
      } else {
        setSaveError(problem.message);
      }
    }
  };

  return (
    <BackPopUpChecked initialValues={formik.initialValues} currentValues={formik.values}>
      <DialogScrollContent>
        {saveError && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {saveError}
          </Alert>
        )}
        <FormSectionCard
          descriptionTooltip="Name and describe this category to organize your expense records."
          icon="solar:wallet-money-bold-duotone"
          title="Expense category details"
        >
          <Grid container spacing={1.5}>
            {/* Expense Category Name */}
            <Grid size={12}>
              <ShakingTextField error={!!(formik.touched.name && formik.errors.name) || false}>
                <TextField
                  fullWidth
                  label="Expense Category Name *"
                  name="name"
                  size="small"
                  value={formik.values.name}
                  onChange={(event) =>
                    formik.setFieldValue(event.target.name, sanitizeFinanceName(event.target.value))
                  }
                  onBlur={formik.handleBlur}
                  error={formik.touched.name && Boolean(formik.errors.name)}
                  helperText={
                    formik.touched.name && formik.errors.name
                      ? formik.errors.name
                      : `${formik.values.name.length}/128 characters`
                  }
                  inputProps={{ maxLength: 128 }}
                />
              </ShakingTextField>
            </Grid>

            {/* Description */}
            <Grid size={12}>
              <TextField
                fullWidth
                multiline
                rows={3}
                label="Description"
                name="description"
                size="small"
                value={formik.values.description}
                onChange={formik.handleChange}
              />
            </Grid>
          </Grid>
        </FormSectionCard>
      </DialogScrollContent>

      <DialogActions sx={{ p: 2, boxShadow: 'var(--shadows-10)' }}>
        <Button
          startIcon={<Iconify icon={GlobalIcons.cancel} />}
          onClick={() => onClose(null, false)}
          variant="outlined"
          size="small"
          disabled={isAddLoading || isUpdateLoading}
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
          type="submit"
          variant="contained"
          size="small"
          loading={isAddLoading || isUpdateLoading}
          disabled={isAddLoading || isUpdateLoading}
          onClick={(e: any) => formik.handleSubmit(e)}
        >
          {editData ? 'Update' : 'Submit'}
        </LoadingButton>
      </DialogActions>
      {editData?.id && pendingValues && (
        <TransactionCategoryVersionDialog
          id={editData.id}
          kind="expense"
          name={editData.name}
          saving={isUpdateLoading}
          onCancel={() => setPendingValues(null)}
          onSave={(uses, refresh) => performSubmission(pendingValues, uses, refresh)}
        />
      )}
    </BackPopUpChecked>
  );
};

export default ExpenseCategoryForm;
