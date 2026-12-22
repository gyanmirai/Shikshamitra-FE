'use client';

import type { RootState } from 'src/redux/store';
import type { PayrollImpactPreview } from 'src/redux/hr/employee-payroll-api';

import * as Yup from 'yup';
import { useFormik } from 'formik';
import { useSelector } from 'react-redux';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { formatNumber } from 'src/utils/formate_number';
import { shikshaMitraToast } from 'src/components/toast';
import React, { useRef, useState, useEffect } from 'react';
import { HrNotice } from 'src/screens/hr/components/hr-notice';
import ShakingTextField from 'src/components/shaking-text-field';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { FormSectionCard } from 'src/components/form-section-card';
import NumericFormatCustom from 'src/components/custom-numeric-format';
import { parseApiProblemDetail, payrollComponentNameCodes } from 'src/utils/api-problem-details';
import {
  SetupEditorBody,
  SetupEditorGuard,
  SetupEditorActions,
  useHrSetupEditorState,
} from 'src/screens/hr/setup/hr-setup-editor-context';
import {
  Box,
  Grid,
  Stack,
  Alert,
  Button,
  Dialog,
  MenuItem,
  FormLabel,
  TextField,
  Typography,
  DialogTitle,
  FormControl,
  Autocomplete,
  ToggleButton,
  DialogActions,
  DialogContent,
  InputAdornment,
  ToggleButtonGroup,
} from '@mui/material';
import {
  useAddEarningComponentMutation,
  useAddDeductionComponentMutation,
  useUpdateEarningComponentMutation,
  useGetEarningComponentOptionsQuery,
  useUpdateDeductionComponentMutation,
  useGetDeductionComponentOptionsQuery,
  usePreviewEarningComponentUpdateImpactMutation,
  usePreviewDeductionComponentUpdateImpactMutation,
} from 'src/redux/hr/employee-payroll-api';

import { componentFields } from './payroll-component-fields';
import { grossSalaryOption, getCalculationBase } from './payroll-calculation-base';
import {
  isEarningComponentDependencyError,
  getEligibleEarningDependencyOptions,
} from './earning-component-dependency-options';

import type { ComponentKind } from './payroll-component-fields';

const componentTypes = ['Fixed', 'Variable'];
const calculationTypes = [
  { value: 'Amount', label: 'Amount Based' },
  { value: 'Percentage', label: 'Percentage Based' },
];

const componentSchema = (label: string) =>
  Yup.object({
    componentName: Yup.string().required(`${label} Name is required`),
    description: Yup.string(),
    componentType: Yup.string().required(`${label} Type is required`),
    calculationType: Yup.string().required('Calculation Type is required'),
    selectedComponent: Yup.string()
      .nullable()
      .when('calculationType', {
        is: 'Percentage',
        then: (schema) => schema.required('Calculation base is required'),
        otherwise: (schema) => schema.notRequired(),
      }),
    amount: Yup.string()
      .test('required-if-fixed', 'Amount is required', function amountRequired(value) {
        const { componentType, calculationType } = this.parent;
        if (componentType === 'Variable') return true;

        if (value === undefined || value === null || value === '') {
          if (calculationType === 'Percentage') {
            return this.createError({ message: 'Percentage is required' });
          }
          return this.createError({ message: 'Amount is required' });
        }
        return true;
      })
      .test(
        'percentage-range',
        'Percentage must be between 0 and 100',
        function percentageRange(value) {
          const { componentType, calculationType } = this.parent;
          if (componentType === 'Variable') return true;
          if (calculationType !== 'Percentage') return true;

          if (value === undefined || value === null || value === '') {
            return this.createError({ message: 'Percentage is required' });
          }

          const num = parseFloat(value);
          if (Number.isNaN(num)) return this.createError({ message: 'Invalid percentage' });
          if (num < 0) return this.createError({ message: 'Percentage must be at least 0' });
          if (num > 100) return this.createError({ message: 'Percentage must be at most 100' });
          return true;
        }
      ),
  });

export type ComponentFormProps = {
  editData: any;
  handleClose: (e: any, isSubmit: boolean) => void;
  onBusyChange?: (busy: boolean) => void;
};

export const PayrollComponentForm = ({
  kind,
  editData,
  handleClose,
  onBusyChange,
}: ComponentFormProps & { kind: ComponentKind }) => {
  const earning = kind === 'earning';
  const fields = componentFields[kind];
  const { label } = fields;
  const validationSchema = React.useMemo(() => componentSchema(label), [label]);
  const requestPending = useRef(false);
  const nameInput = useRef<HTMLInputElement>(null);
  const [duplicateNameError, setDuplicateNameError] = useState('');
  const [requestBusy, setRequestBusy] = useState(false);
  const [addComponent, { isLoading: addComponentLoading }] = useQueryAndMutation({
    type: 'mutation',
    popupConfig: { error: false },
    currentQueryAndMutation: earning
      ? useAddEarningComponentMutation
      : useAddDeductionComponentMutation,
  });
  const [updateComponent, { isLoading: updateComponentLoading }] = useQueryAndMutation({
    type: 'mutation',
    popupConfig: { error: false },
    currentQueryAndMutation: earning
      ? useUpdateEarningComponentMutation
      : useUpdateDeductionComponentMutation,
  });
  const [previewUpdateImpact, { isLoading: previewUpdateImpactLoading }] = useQueryAndMutation({
    type: 'mutation',
    popupConfig: { error: false },
    currentQueryAndMutation: earning
      ? usePreviewEarningComponentUpdateImpactMutation
      : usePreviewDeductionComponentUpdateImpactMutation,
  });
  const [impactPreview, setImpactPreview] = useState<PayrollImpactPreview | null>(null);
  const [pendingPayload, setPendingPayload] = useState<Record<string, unknown> | null>(null);
  const { currentYear } = useSelector((state: RootState) => state.globalState);

  const selectedId = editData?.[fields.dependency];
  const formik = useFormik({
    initialValues: {
      componentName: editData?.[fields.name] || '',
      description: editData?.description || '',
      componentType: editData?.[fields.type]?.toUpperCase() === 'VARIABLE' ? 'Variable' : 'Fixed',
      calculationType:
        calculationTypes.find(
          ({ value }) => value.toUpperCase() === editData?.calculationType?.toUpperCase()
        )?.value || '',
      selectedComponent:
        editData?.calculationBase === 'GROSS'
          ? grossSalaryOption.id
          : earning && selectedId === editData?.id
            ? null
            : selectedId || null,
      amount:
        editData?.calculationType?.toLowerCase() === 'percentage'
          ? (editData?.percentage ?? '')
          : (editData?.amount ?? ''),
      showOnPayslip: editData?.visibleInPayslip ?? true,
    },
    enableReinitialize: true,
    validationSchema,
    onSubmit: async (values) => {
      if (requestPending.current) return;
      requestPending.current = true;
      setRequestBusy(true);
      try {
        const base = getCalculationBase(values.calculationType, values.selectedComponent);
        const payload = {
          [fields.name]: values.componentName,
          description: values.description,
          [fields.type]: values.componentType,
          calculationType: values.calculationType,
          amount:
            values.componentType === 'Fixed' && values.calculationType === 'Amount'
              ? Number(values.amount) || 0
              : 0,
          percentage:
            values.componentType === 'Fixed' && values.calculationType === 'Percentage'
              ? Number(values.amount) || 0
              : 0,
          calculationBase: base.calculationBase,
          [fields.dependency]: base.componentId,
          visibleInPayslip: values.showOnPayslip,
        };

        if (editData) {
          const preview = await previewUpdateImpact({
            id: editData.id,
            body: payload,
          }).unwrap();
          setPendingPayload(payload);
          setImpactPreview(preview);
        } else {
          await addComponent({ body: payload }).unwrap();
          shikshaMitraToast.success({ message: `${label} Component added successfully` });
          handleClose(null, true);
        }
      } catch (error) {
        await handleSaveError(error);
      } finally {
        requestPending.current = false;
        setRequestBusy(false);
      }
    },
  });

  async function handleSaveError(error: unknown) {
    if (error && typeof error === 'object' && 'name' in error && error.name === 'AbortError') return;
    const parsed = parseApiProblemDetail(error);
    if (
      error &&
      typeof error === 'object' &&
      'status' in error &&
      Number(error.status) === 400 &&
      parsed.errorCode === payrollComponentNameCodes[kind]
    ) {
      setDuplicateNameError(parsed.detail);
    } else {
      shikshaMitraToast.error({ message: parsed.detail });
      if (!earning || !isEarningComponentDependencyError(parsed.errorCode)) return;
      await formik.setFieldTouched('selectedComponent', true, false);
      formik.setFieldError('selectedComponent', parsed.detail);
    }
    setImpactPreview(null);
    setPendingPayload(null);
  }

  const confirmUpdate = async (applyMode: 'SyncedOnly' | 'ForceApply') => {
    if (!editData || !pendingPayload || !impactPreview || requestPending.current) return;
    requestPending.current = true;
    setRequestBusy(true);

    try {
      await updateComponent({
        id: editData.id,
        body: {
          ...pendingPayload,
          applyMode,
          effectiveMonth: impactPreview.effectiveMonth,
          previewHash: impactPreview.previewHash,
        },
      }).unwrap();
      setImpactPreview(null);
      setPendingPayload(null);
      shikshaMitraToast.success({ message: `${label} Component updated successfully` });
      handleClose(null, true);
    } catch (error) {
      await handleSaveError(error);
    } finally {
      requestPending.current = false;
      setRequestBusy(false);
    }
  };

  const percentage = formik.values.calculationType === 'Percentage';
  const scope = { academicYearId: currentYear?.id };
  const earnings = useGetEarningComponentOptionsQuery(scope, { skip: !percentage });
  const deductions = useGetDeductionComponentOptionsQuery(scope, { skip: earning || !percentage });
  const componentOptionsError = earnings.isError || deductions.isError;
  const componentOptionsFetching = earnings.isFetching || deductions.isFetching;
  const refetchComponentOptions = () => {
    if (earnings.isError) earnings.refetch();
    if (deductions.isError) deductions.refetch();
  };
  const componentOptions = React.useMemo(() => {
    const bases = (earnings.currentData?.items ?? []).map((item) => ({
      ...item,
      componentName: item.earningComponentName || item.componentName || 'Unnamed Earning',
      group: 'Earning Components',
    }));
    const options = earning
      ? getEligibleEarningDependencyOptions(bases, editData?.id)
      : [
          ...bases,
          ...(deductions.currentData?.items ?? []).map((item) => ({
            ...item,
            componentName: item.deductionComponentName || item.componentName || 'Unnamed Deduction',
            group: 'Deduction Components',
          })),
        ];
    const saved = editData?.customComponent;
    if (
      selectedId &&
      saved?.componentName &&
      (!earning || (!earnings.currentData && selectedId !== editData.id)) &&
      !options.some((item) => item.id === selectedId)
    ) {
      options.push({
        id: selectedId,
        componentName: saved.componentName,
        group:
          earning || saved.componentOf === 'EARNING_COMPONENT'
            ? 'Earning Components'
            : 'Deduction Components',
      });
    }
    return options;
  }, [earning, editData, selectedId, earnings.currentData, deductions.currentData]);

  const busy =
    requestBusy ||
    addComponentLoading ||
    updateComponentLoading ||
    previewUpdateImpactLoading ||
    formik.isSubmitting;
  const nameError =
    duplicateNameError || (formik.touched.componentName && formik.errors.componentName);
  useEffect(() => {
    if (!busy && duplicateNameError) nameInput.current?.focus();
  }, [busy, duplicateNameError]);
  useEffect(() => onBusyChange?.(busy), [busy, onBusyChange]);
  useEffect(() => () => onBusyChange?.(false), [onBusyChange]);
  useHrSetupEditorState({
    dirty: formik.dirty,
    busy,
    save: formik.submitForm,
  });

  return (
    <>
      <SetupEditorGuard initialValues={formik.initialValues} currentValues={formik.values}>
        <SetupEditorBody>
          <Stack spacing={2}>
            <FormSectionCard
              title={`${label} Details`}
              icon={GlobalIcons.receiptIcon}
              descriptionTooltip={
                earning
                  ? 'Earning components define how staff salary is structured, such as Basic Pay or HRA.'
                  : 'Deduction components define how amount is deducted from staff salary, such as PF or Tax.'
              }
            >
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <ShakingTextField error={Boolean(nameError)}>
                    <TextField
                      size="small"
                      fullWidth
                      label={`${label} Name *`}
                      name="componentName"
                      inputRef={nameInput}
                      disabled={busy}
                      value={formik.values.componentName}
                      onChange={(e) => {
                        const value = e.target.value.replace(/[^a-zA-Z0-9-_\s]/g, '');
                        setDuplicateNameError('');
                        formik.setFieldValue('componentName', value);
                      }}
                      error={Boolean(nameError)}
                      helperText={nameError as string}
                    />
                  </ShakingTextField>
                </Grid>

                <Grid size={{ xs: 12, sm: 6 }}>
                  <ShakingTextField
                    error={formik.touched.componentType && Boolean(formik.errors.componentType)}
                  >
                    <TextField
                      size="small"
                      select
                      fullWidth
                      label={`${label} Type *`}
                      name="componentType"
                      disabled={busy}
                      value={formik.values.componentType}
                      onChange={(e) => {
                        formik.handleChange(e);
                        if (e.target.value === 'Variable') {
                          formik.setFieldValue('amount', '');
                        }
                      }}
                      error={formik.touched.componentType && Boolean(formik.errors.componentType)}
                      helperText={
                        (formik.touched.componentType && formik.errors.componentType) as string
                      }
                    >
                      {componentTypes.map((type) => (
                        <MenuItem key={type} value={type}>
                          {type}
                        </MenuItem>
                      ))}
                    </TextField>
                  </ShakingTextField>
                </Grid>

                <Grid size={{ xs: 12, sm: 12 }}>
                  <ShakingTextField
                    error={formik.touched.description && Boolean(formik.errors.description)}
                  >
                    <TextField
                      size="small"
                      fullWidth
                      label="Description"
                      name="description"
                      disabled={busy}
                      multiline
                      rows={2}
                      value={formik.values.description}
                      onChange={formik.handleChange}
                    />
                  </ShakingTextField>
                </Grid>
              </Grid>
            </FormSectionCard>

            <FormSectionCard
              title="Calculation Rules"
              icon={GlobalIcons.receiptIcon}
              descriptionTooltip={
                earning
                  ? 'Calculation rules define how the earning component is calculated, such as percentage of Basic Pay or a fixed amount.'
                  : 'Calculation rules define how the deduction is calculated, such as percentage of Basic Pay or a fixed amount.'
              }
            >
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, sm: 6, md: 6 }}>
                  <ShakingTextField
                    error={formik.touched.calculationType && Boolean(formik.errors.calculationType)}
                  >
                    <TextField
                      size="small"
                      select
                      fullWidth
                      label="Calculation Type *"
                      name="calculationType"
                      disabled={busy}
                      value={formik.values.calculationType}
                      onChange={(e) => {
                        formik.setFieldValue('calculationType', e.target.value);
                        formik.setFieldValue('amount', '');
                      }}
                      error={
                        formik.touched.calculationType && Boolean(formik.errors.calculationType)
                      }
                      helperText={
                        (formik.touched.calculationType && formik.errors.calculationType) as string
                      }
                    >
                      {calculationTypes.map((type) => (
                        <MenuItem key={type.value} value={type.value}>
                          {type.label}
                        </MenuItem>
                      ))}
                    </TextField>
                  </ShakingTextField>
                </Grid>

                {formik.values.calculationType === 'Percentage' && (
                  <Grid size={{ xs: 12, sm: 6, md: 6 }}>
                    {componentOptionsError && (
                      <Alert
                        severity="error"
                        sx={{ mb: 1 }}
                        action={
                          <Button size="small" onClick={() => refetchComponentOptions()}>
                            Retry
                          </Button>
                        }
                      >
                        Unable to load {earning ? 'earning' : 'all'} calculation bases. Your entries
                        are still here. Retry or ask your administrator to review access.
                      </Alert>
                    )}
                    <ShakingTextField
                      error={
                        formik.touched.selectedComponent && Boolean(formik.errors.selectedComponent)
                      }
                    >
                      <Autocomplete
                        disabled={busy}
                        options={[grossSalaryOption, ...componentOptions]}
                        groupBy={(option) => option.group || 'Earning Components'}
                        getOptionLabel={(option) => option.componentName || ''}
                        loading={componentOptionsFetching}
                        noOptionsText={
                          componentOptionsError
                            ? 'Calculation bases could not be loaded. Retry above.'
                            : 'No matching calculation bases'
                        }
                        isOptionEqualToValue={(option, value) => option.id === value.id}
                        value={
                          [grossSalaryOption, ...componentOptions].find(
                            (opt) => opt.id === formik.values.selectedComponent
                          ) || null
                        }
                        onChange={(_, value) => {
                          formik.setFieldValue('selectedComponent', value?.id || null);
                        }}
                        renderGroup={(params) => (
                          <Box key={params.key}>
                            <Box
                              sx={{
                                px: 2,
                                pt: 1.2,
                                pb: 0.5,
                                fontWeight: 600,
                                fontSize: '14px',
                                color: 'text.primary',
                              }}
                            >
                              {params.group}
                            </Box>

                            <Box sx={{ pl: 2 }}>{params.children}</Box>
                          </Box>
                        )}
                        renderInput={(params) => (
                          <TextField
                            {...params}
                            label="Calculation base *"
                            size="small"
                            error={
                              formik.touched.selectedComponent &&
                              Boolean(formik.errors.selectedComponent)
                            }
                            helperText={
                              (formik.touched.selectedComponent &&
                                formik.errors.selectedComponent) as string
                            }
                          />
                        )}
                      />
                    </ShakingTextField>
                  </Grid>
                )}

                {formik.values.componentType === 'Fixed' &&
                  formik.values.calculationType === 'Percentage' && (
                    <Grid size={{ xs: 12, sm: 6, md: 6 }}>
                      <ShakingTextField
                        error={formik.touched.amount && Boolean(formik.errors.amount)}
                      >
                        <TextField
                          size="small"
                          fullWidth
                          label="Percentage"
                          required={formik.values.componentType === 'Fixed'}
                          name="amount"
                          type="number"
                          disabled={busy}
                          value={formik.values.amount}
                          onChange={(e) => {
                            const { value } = e.target;

                            if (value === '') {
                              formik.setFieldValue('amount', value);
                              return;
                            }

                            const numericValue = Number(value);

                            if (numericValue >= 0 && numericValue <= 100) {
                              formik.setFieldValue('amount', numericValue);
                            }
                          }}
                          inputProps={{
                            min: 0,
                            max: 100,
                          }}
                          InputProps={{
                            endAdornment: <InputAdornment position="end">%</InputAdornment>,
                          }}
                          error={formik.touched.amount && Boolean(formik.errors.amount)}
                          helperText={(formik.touched.amount && formik.errors.amount) as string}
                        />
                      </ShakingTextField>
                    </Grid>
                  )}
                {formik.values.componentType === 'Fixed' &&
                  formik.values.calculationType === 'Amount' && (
                    <Grid size={{ xs: 12, sm: 6, md: 6 }}>
                      <ShakingTextField
                        error={formik.touched.amount && Boolean(formik.errors.amount)}
                      >
                        <NumericFormatCustom
                          size="small"
                          fullWidth
                          label="Amount *"
                          name="amount"
                          disabled={busy}
                          value={formik.values.amount || ''}
                          onChange={(e) => {
                            let val = e.target.value;
                            val = val.replace(/[^0-9.]/g, '');

                            // Prevent multiple dots
                            const parts = val.split('.');
                            if (parts.length > 2) {
                              val = `${parts[0]}.${parts.slice(1).join('')}`;
                            }

                            if (/^\d*\.?\d*$/.test(val)) {
                              formik.setFieldValue('amount', val);
                            }
                          }}
                          sx={{
                            width: '100%',
                            padding: '0',
                            borderRadius: 1,
                          }}
                          error={!!(formik.touched.amount && formik.errors.amount)}
                          helperText={(formik.touched.amount && formik.errors.amount) as string}
                        />
                      </ShakingTextField>
                    </Grid>
                  )}
                <Grid size={{ xs: 12 }} display="flex">
                  <FormControl fullWidth>
                    <FormLabel sx={{ mb: 0.5, fontSize: 13 }}>Payslip Visibility *</FormLabel>

                    <Box display="flex" gap={1}>
                      <ToggleButtonGroup
                        disabled={busy}
                        exclusive
                        size="small"
                        value={formik.values.showOnPayslip ? 'VISIBLE' : 'HIDDEN'}
                        onChange={(_, value) => {
                          if (value !== null) {
                            formik.setFieldValue('showOnPayslip', value === 'VISIBLE');
                          }
                        }}
                        sx={{ p: 0 }}
                      >
                        <ToggleButton
                          value="VISIBLE"
                          sx={{
                            textTransform: 'none',
                            px: 1.5,
                            py: 0.5,
                            fontSize: 12,
                            gap: 0.5,
                            '&.Mui-selected': {
                              backgroundColor: 'success.light',
                              color: 'success.dark',
                            },
                          }}
                        >
                          <Iconify icon="lucide:eye" fontSize={14} />
                          Visible
                        </ToggleButton>

                        <ToggleButton
                          value="HIDDEN"
                          sx={{
                            textTransform: 'none',
                            px: 1.5,
                            py: 0.5,
                            fontSize: 12,
                            gap: 0.5,
                            '&.Mui-selected': {
                              backgroundColor: 'warning.light',
                              color: 'warning.dark',
                            },
                          }}
                        >
                          <Iconify icon="lucide:eye-off" fontSize={14} />
                          Internal
                        </ToggleButton>
                      </ToggleButtonGroup>
                    </Box>
                  </FormControl>
                </Grid>
              </Grid>
            </FormSectionCard>
            <Grid size={{ xs: 12 }}>
              <Box
                sx={{
                  mt: 2,
                  minHeight: 110,
                  transition: 'opacity 0.2s ease',
                }}
              >
                <HrNotice icon={<Iconify icon="lucide:info" />} severity="info" variant="outlined">
                  <Typography variant="body2">
                    {formik.values.componentType === 'Variable' ? (
                      'The amount can vary by staff member.'
                    ) : !formik.values.calculationType ? (
                      'Choose how to calculate this component.'
                    ) : formik.values.amount === '' ? (
                      percentage ? 'Enter the percentage to apply.' : 'Enter the fixed amount.'
                    ) : percentage ? (
                      <>
                        This {kind} will be calculated as{' '}
                        <strong>{formik.values.amount}%</strong> of{' '}
                        <strong>
                          {[grossSalaryOption, ...componentOptions].find(
                            (c) => c.id === formik.values.selectedComponent
                          )?.componentName || 'the selected component'}
                        </strong>
                        .
                        {earning && formik.values.selectedComponent === grossSalaryOption.id && (
                          <>
                            <br />
                            Gross Salary is the regular monthly gross adjusted for payable days.
                            Additional earnings do not increase this base.
                          </>
                        )}
                      </>
                    ) : (
                      <>
                        This {kind} has a fixed amount of{' '}
                        <strong>{formatNumber(formik.values.amount, 'INR')}</strong>.
                      </>
                    )}
                  </Typography>

                  <Typography
                    variant="body2"
                    sx={{
                      mt: 0.5,
                      visibility: formik.values.showOnPayslip ? 'hidden' : 'visible',
                    }}
                  >
                    ⚠️ This {kind} will <strong>not</strong> appear on staff payslips.
                  </Typography>
                </HrNotice>
              </Box>
            </Grid>
          </Stack>
        </SetupEditorBody>

        <SetupEditorActions>
          <DialogActions>
            <Button
              startIcon={<Iconify icon={GlobalIcons.cancel} />}
              size="small"
              variant="outlined"
              disabled={busy}
              onClick={(e: any) => handleClose(e, false)}
            >
              Cancel
            </Button>
            <Button
              size="small"
              variant="contained"
              type="submit"
              startIcon={<Iconify icon={GlobalIcons.submit} />}
              onClick={(e: any) => formik.handleSubmit(e)}
              loading={busy}
            >
              Submit
            </Button>
          </DialogActions>
        </SetupEditorActions>
      </SetupEditorGuard>
      <Dialog
        open={Boolean(impactPreview)}
        onClose={() => {
          if (!busy) setImpactPreview(null);
        }}
        disableEscapeKeyDown={busy}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Payroll Impact Preview</DialogTitle>
        <DialogContent>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: 1.5,
              my: 1,
            }}
          >
            <HrNotice severity="info">
              Synced staff: {impactPreview?.syncedEmployeeCount ?? 0}
            </HrNotice>
            <Alert severity="warning">
              Manual overrides: {impactPreview?.manualOverrideEmployeeCount ?? 0}
            </Alert>
            <Alert severity="success">Draft slips: {impactPreview?.draftSlipCount ?? 0}</Alert>
            <Alert severity="error">
              Finalized slips: {impactPreview?.finalizedSlipCount ?? 0}
            </Alert>
          </Box>
          <Typography variant="body2" color="text.secondary">
            Effective month: {impactPreview?.effectiveMonth}. Normal save updates only staff still
            following the master value. Force apply overwrites manual staff overrides for this
            component and makes them follow the master again.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button
            size="small"
            variant="outlined"
            startIcon={<Iconify icon="mdi:arrow-left" />}
            disabled={busy}
            onClick={() => setImpactPreview(null)}
          >
            Review
          </Button>
          <Button
            size="small"
            loading={busy}
            variant="outlined"
            startIcon={<Iconify icon="mdi:content-save-outline" />}
            onClick={() => confirmUpdate('SyncedOnly')}
          >
            Save synced only
          </Button>
          <Button
            size="small"
            color="warning"
            startIcon={<Iconify icon="mdi:content-save-all-outline" />}
            variant="contained"
            loading={busy}
            onClick={() => confirmUpdate('ForceApply')}
          >
            Force apply
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};
