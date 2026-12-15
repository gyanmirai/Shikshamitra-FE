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
  useGetIncomeCategoriesQuery,
  usePutIncomeCategoryMutation,
  usePostIncomeCategoryMutation,
} from 'src/redux/finance/incomeCategory';

import { getIncomeCategoryInitialValues } from './IncomeCategoryInitialValues';
import { incomeCategoryValidationSchema, normalizeIncomeCategoryName } from './IncomeCategoryValidationSchema';

import type { IIncomeCategoryFormProps } from './type';

const IncomeCategoryForm: React.FC<IIncomeCategoryFormProps> = ({ open, onClose, editData }) => {
  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const academicYearId = currentYear?.id;
  const needsAcademicYear = !editData?.id && !academicYearId;
  const [saveError, setSaveError] = useState('');
  const [pendingValues, setPendingValues] = useState<ReturnType<typeof getIncomeCategoryInitialValues> | null>(null);

  const { data: incomeCategoryData } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetIncomeCategoriesQuery,
    params: { academicYearId, page: 1, pageSize: 100 },
    options: {
      skip: !academicYearId || !open?.value,
    },
  });

  const existingNames = useMemo(
    () =>
      new Set<string>(
        (incomeCategoryData?.items ?? []).map((t: any) => normalizeIncomeCategoryName(t.name).toLowerCase())
      ),
    [incomeCategoryData]
  );

  // POST mutation for creating
  const [addIncomeCategory, { isLoading: isAddLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: usePostIncomeCategoryMutation,
    popupConfig: { error: false },
  });

  // PUT mutation for updating
  const [updateIncomeCategory, { isLoading: isUpdateLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: usePutIncomeCategoryMutation,
    popupConfig: { error: false },
  });

  const formik = useFormik({
    initialValues: getIncomeCategoryInitialValues(editData),
    enableReinitialize: true,
    validationSchema: incomeCategoryValidationSchema(existingNames, editData),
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
    values: ReturnType<typeof getIncomeCategoryInitialValues>,
    uses?: UpdateExistingTransactionCategoryUses,
    refresh?: () => void
  ) => {
    setSaveError('');
    try {
      // Transform form data to API format
      const payload = {
        name: normalizeIncomeCategoryName(values.name),
        description: values.description || '',
        tags: editData?.tags || [],
        concurrencyStamp: editData ? values.concurrencyStamp : null,
      };

      if (editData?.id) {
        // Update existing income category
        await updateIncomeCategory({
          incomeCategoryId: editData.id,
          body: { ...payload, ...uses },
        }).unwrap();

        shikshaMitraToast.success({
          message: `New version of ${values.name} created`,
        });
      } else {
        if (!academicYearId) return;
        // Create new income category
        await addIncomeCategory({
          academicYearId,
          body: payload,
        }).unwrap();

        shikshaMitraToast.success({
          message: `Income category “${payload.name}” added.`,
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
        {needsAcademicYear && (
          <Alert severity="info" sx={{ mb: 2 }}>
            Select an academic year before adding this income category.
          </Alert>
        )}
        {saveError && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {saveError}
          </Alert>
        )}
        <FormSectionCard
          descriptionTooltip="Name and describe this category to organize your income records."
          icon="solar:wallet-money-bold-duotone"
          title="Income category details"
        >
          <Grid container spacing={1.5}>
            {/* Income Category Name */}
            <Grid size={12}>
              <ShakingTextField error={!!(formik.touched.name && formik.errors.name) || false}>
                <TextField
                  fullWidth
                  label="Income Category Name *"
                  name="name"
                  size="small"
                  value={formik.values.name}
                  onChange={(event) =>
                    formik.setFieldValue(event.target.name, sanitizeFinanceName(event.target.value))
                  }
                  onBlur={formik.handleBlur}
                  error={formik.touched.name && Boolean(formik.errors.name)}
                  helperText={
                    (formik.touched.name && formik.errors.name ? formik.errors.name : undefined) ||
                    undefined
                  }
                  inputProps={{ maxLength: 40 }}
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
          disabled={isAddLoading || isUpdateLoading || needsAcademicYear}
          onClick={(e: any) => formik.handleSubmit(e)}
        >
          {editData ? 'Update' : 'Submit'}
        </LoadingButton>
      </DialogActions>
      {editData?.id && pendingValues && (
        <TransactionCategoryVersionDialog
          id={editData.id}
          kind="income"
          name={editData.name}
          saving={isUpdateLoading}
          onCancel={() => setPendingValues(null)}
          onSave={(uses, refresh) => performSubmission(pendingValues, uses, refresh)}
        />
      )}
    </BackPopUpChecked>
  );
};

export default IncomeCategoryForm;
