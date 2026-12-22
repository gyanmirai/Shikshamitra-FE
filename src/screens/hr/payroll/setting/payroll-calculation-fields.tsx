import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { formatNumber } from 'src/utils/formate_number';
import { HrNotice } from 'src/screens/hr/components/hr-notice';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormSectionCard } from 'src/components/form-section-card';
import NumericFormatCustom from 'src/components/custom-numeric-format';
import {
  Box,
  Grid,
  Alert,
  Button,
  MenuItem,
  FormLabel,
  TextField,
  Typography,
  FormControl,
  Autocomplete,
  ToggleButton,
  InputAdornment,
  ToggleButtonGroup,
} from '@mui/material';

import { grossSalaryOption } from './payroll-calculation-base';
import { calculationTypes, type CalculationFields } from './use-payroll-component';

export function PayrollCalculationFields({
  kind,
  earning,
  formik,
  busy,
  percentage,
  componentOptionsError,
  refetchComponentOptions,
  componentOptionsFetching,
  calculationBases,
  selectedBase,
}: CalculationFields) {
  return (
    <>
      {' '}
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
                error={formik.touched.calculationType && Boolean(formik.errors.calculationType)}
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
                  Unable to load {earning ? 'earning' : 'all'} calculation bases. Your entries are
                  still here. Retry or ask your administrator to review access.
                </Alert>
              )}
              <ShakingTextField
                error={formik.touched.selectedComponent && Boolean(formik.errors.selectedComponent)}
              >
                <Autocomplete
                  disabled={busy}
                  options={calculationBases}
                  groupBy={(option) => option.group || 'Earning Components'}
                  getOptionLabel={(option) => option.componentName || ''}
                  loading={componentOptionsFetching}
                  noOptionsText={
                    componentOptionsError
                      ? 'Calculation bases could not be loaded. Retry above.'
                      : 'No matching calculation bases'
                  }
                  isOptionEqualToValue={(option, value) => option.id === value.id}
                  value={selectedBase}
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
                        formik.touched.selectedComponent && Boolean(formik.errors.selectedComponent)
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
                <ShakingTextField error={formik.touched.amount && Boolean(formik.errors.amount)}>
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
                <ShakingTextField error={formik.touched.amount && Boolean(formik.errors.amount)}>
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
                percentage ? (
                  'Enter the percentage to apply.'
                ) : (
                  'Enter the fixed amount.'
                )
              ) : percentage ? (
                <>
                  This {kind} will be calculated as <strong>{formik.values.amount}%</strong> of{' '}
                  <strong>{selectedBase?.componentName || 'the selected component'} </strong>.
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
    </>
  );
}
