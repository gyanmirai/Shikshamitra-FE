import * as Yup from 'yup';
import { useEffect } from 'react';
import { useFormik } from 'formik';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormSectionCard } from 'src/components/form-section-card';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import NumericFormatCustom from 'src/components/custom-numeric-format';
import {
  Box,
  Grid,
  Stack,
  Button,
  Switch,
  TextField,
  DialogActions,
  FormControlLabel,
} from '@mui/material';
import {
  SetupEditorBody,
  SetupEditorActions,
  useHrSetupEditorState,
} from 'src/screens/hr/setup/hr-setup-editor-context';
import {
  useAddProfessionalTaxMutation,
  useUpdateProfessionalTaxMutation,
} from 'src/redux/ProfessionalTax/ProfessionalTaxApi';

import { ProfessionalTaxState, professionalTaxStates } from '../professional-tax-state';

export interface IProfessionalTaxRange {
  id: string;
  creationTime: string;
  creatorId: string;
  lastModificationTime: string;
  lastModifierId: string;
  tenantId: string;
  jurisdictionCode: string;
  effectiveFrom: string;
  effectiveTo?: string | null;
  fromSalary: number;
  toSalary?: number | null;
  taxAmount: number;
  isActive: boolean;
  deductInCessationMonth: boolean;
}
export const ProfessionalTaxForm = ({
  handleClose,
  editData,
  onBusyChange,
  onDirtyChange,
}: {
  editData: IProfessionalTaxRange | null;
  handleClose: (saved?: boolean) => void;
  onBusyChange?: (busy: boolean) => void;
  onDirtyChange?: (dirty: boolean) => void;
}) => {
  const [createTax, { isLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useAddProfessionalTaxMutation,
    popupConfig: {
      success: true,
      successMessage: 'Professional Tax created successfully',
    },
  });
  const [updateTax, { isLoading: isUpdatePFLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateProfessionalTaxMutation,
    popupConfig: {
      success: true,
      successMessage: 'Professional Tax updated successfully',
    },
  });
  const formik = useFormik({
    initialValues: {
      jurisdictionCode: editData?.jurisdictionCode || '',
      effectiveFrom: editData?.effectiveFrom?.slice(0, 10) || '',
      effectiveTo: editData?.effectiveTo?.slice(0, 10) || '',
      fromSalary: editData?.fromSalary?.toString() ?? '',
      toSalary: editData?.toSalary?.toString() ?? '',
      taxAmount: editData?.taxAmount?.toString() ?? '',
      isActive: editData?.isActive ?? true,
      deductInCessationMonth: editData?.deductInCessationMonth ?? true,
    },
    validationSchema: Yup.object().shape({
      jurisdictionCode: Yup.string()
        .oneOf(Object.keys(professionalTaxStates), 'Choose a supported state or union territory.')
        .required('Choose a state or union territory.'),
      effectiveFrom: Yup.string().required('Effective date is required'),
      effectiveTo: Yup.string().test(
        'effective-range',
        'Effective to must be on or after Effective from.',
        (end, { parent }) => !end || !parent.effectiveFrom || end >= parent.effectiveFrom
      ),
      fromSalary: Yup.number()
        .min(0, 'From salary cannot be negative.')
        .required('From salary is required'),
      toSalary: Yup.number()
        .transform((value, original) => (original === '' ? null : value))
        .nullable()
        .min(Yup.ref('fromSalary'), 'To salary must be greater than or equal to From salary.'),
      taxAmount: Yup.number()
        .min(0, 'Tax amount cannot be negative.')
        .required('Tax amount is required'),
    }),
    onSubmit: async (values) => {
      const body = {
        jurisdictionCode: values.jurisdictionCode,
        effectiveFrom: values.effectiveFrom,
        effectiveTo: values.effectiveTo || null,
        fromSalary: Number(values.fromSalary),
        toSalary: values.toSalary ? Number(values.toSalary) : null,
        taxAmount: Number(values.taxAmount),
        isActive: values.isActive,
        deductInCessationMonth: values.deductInCessationMonth,
      };
      const result = editData ? await updateTax({ id: editData.id, body }) : await createTax(body);
      if (!result.error) handleClose(true);
    },
  });

  const busy = isLoading || isUpdatePFLoading || formik.isSubmitting;
  useEffect(() => {
    onBusyChange?.(busy);
    return () => onBusyChange?.(false);
  }, [busy, onBusyChange]);
  useEffect(() => {
    onDirtyChange?.(formik.dirty);
    return () => onDirtyChange?.(false);
  }, [formik.dirty, onDirtyChange]);
  useHrSetupEditorState({ dirty: formik.dirty, busy, save: formik.submitForm });

  return (
    <Box component="form" noValidate onSubmit={formik.handleSubmit}>
      <SetupEditorBody>
        <Box
          component="fieldset"
          disabled={busy}
          inert={busy || undefined}
          aria-busy={busy}
          sx={{ border: 0, p: 0, m: 0, minWidth: 0 }}
        >
          <FormSectionCard
            title="Tax Range Details"
            icon={GlobalIcons.receiptIcon}
            descriptionTooltip="Define the effective period, salary limits, and tax amount. An empty upper salary limit means there is no maximum."
          >
            <Grid container spacing={2}>
              <Grid size={12}>
                <ProfessionalTaxState
                  value={formik.values.jurisdictionCode}
                  disabled={busy}
                  onChange={(code) => formik.setFieldValue('jurisdictionCode', code)}
                  error={
                    formik.touched.jurisdictionCode ? formik.errors.jurisdictionCode : undefined
                  }
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <ShakingTextField
                  error={Boolean(formik.touched.effectiveFrom && formik.errors.effectiveFrom)}
                >
                  <TextField
                    fullWidth
                    size="small"
                    type="date"
                    label="Effective from"
                    required
                    {...formik.getFieldProps('effectiveFrom')}
                    InputLabelProps={{ shrink: true }}
                    error={Boolean(formik.touched.effectiveFrom && formik.errors.effectiveFrom)}
                    helperText={
                      (formik.touched.effectiveFrom && formik.errors.effectiveFrom) ||
                      'Applies when active on the first day of the payroll month.'
                    }
                  />
                </ShakingTextField>
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  fullWidth
                  size="small"
                  type="date"
                  label="Effective to"
                  {...formik.getFieldProps('effectiveTo')}
                  InputLabelProps={{ shrink: true }}
                  error={Boolean(formik.touched.effectiveTo && formik.errors.effectiveTo)}
                  helperText={
                    (formik.touched.effectiveTo && formik.errors.effectiveTo) || 'Optional'
                  }
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <ShakingTextField
                  error={Boolean(formik.touched.fromSalary && formik.errors.fromSalary)}
                >
                  <NumericFormatCustom
                    valueIsNumericString
                    roundToWholeRupees={false}
                    decimalScale={2}
                    fullWidth
                    size="small"
                    label="From salary"
                    required
                    name="fromSalary"
                    value={formik.values.fromSalary}
                    onBlur={formik.handleBlur}
                    onValueChange={({ value }, { source }) => {
                      if (source === 'event') formik.setFieldValue('fromSalary', value);
                    }}
                    error={Boolean(formik.touched.fromSalary && formik.errors.fromSalary)}
                    helperText={formik.touched.fromSalary && formik.errors.fromSalary}
                  />
                </ShakingTextField>
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <NumericFormatCustom
                  valueIsNumericString
                  roundToWholeRupees={false}
                  decimalScale={2}
                  fullWidth
                  size="small"
                  label="To salary"
                  name="toSalary"
                  value={formik.values.toSalary}
                  onBlur={formik.handleBlur}
                  onValueChange={({ value }, { source }) => {
                    if (source === 'event') formik.setFieldValue('toSalary', value);
                  }}
                  error={Boolean(formik.touched.toSalary && formik.errors.toSalary)}
                  helperText={
                    (formik.touched.toSalary && formik.errors.toSalary) ||
                    'Optional. Paise up to the next range are included. If tax starts just above ₹12,000, start the next range at 12,000.01.'
                  }
                />
              </Grid>
              <Grid size={12}>
                <ShakingTextField
                  error={Boolean(formik.touched.taxAmount && formik.errors.taxAmount)}
                >
                  <NumericFormatCustom
                    valueIsNumericString
                    roundToWholeRupees={false}
                    decimalScale={2}
                    fullWidth
                    size="small"
                    label="Tax amount"
                    required
                    name="taxAmount"
                    value={formik.values.taxAmount}
                    onBlur={formik.handleBlur}
                    onValueChange={({ value }, { source }) => {
                      if (source === 'event') formik.setFieldValue('taxAmount', value);
                    }}
                    error={Boolean(formik.touched.taxAmount && formik.errors.taxAmount)}
                    helperText={formik.touched.taxAmount && formik.errors.taxAmount}
                  />
                </ShakingTextField>
              </Grid>
              <Grid size={12}>
                <Stack spacing={1}>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={formik.values.isActive}
                        onChange={(_, checked) => formik.setFieldValue('isActive', checked)}
                      />
                    }
                    label="Active rule"
                  />
                  <FormControlLabel
                    control={
                      <Switch
                        checked={formik.values.deductInCessationMonth}
                        onChange={(_, checked) =>
                          formik.setFieldValue('deductInCessationMonth', checked)
                        }
                      />
                    }
                    label="Deduct in employment cessation month"
                  />
                </Stack>
              </Grid>
            </Grid>
          </FormSectionCard>
        </Box>
      </SetupEditorBody>
      <SetupEditorActions>
        <DialogActions>
          <Button
            size="small"
            variant="outlined"
            disabled={busy}
            startIcon={<Iconify icon={GlobalIcons.cancel} />}
            onClick={() => handleClose()}
          >
            Cancel
          </Button>
          <Button
            size="small"
            startIcon={<Iconify icon={GlobalIcons.submit} />}
            loading={isLoading || isUpdatePFLoading}
            variant="contained"
            type="submit"
          >
            Submit
          </Button>
        </DialogActions>
      </SetupEditorActions>
    </Box>
  );
};
