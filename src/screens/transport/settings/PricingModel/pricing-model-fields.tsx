import type { Dayjs } from 'dayjs';
import type { FormikProps } from 'formik';

import { useId } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import CustomSelect from 'src/components/custom-select';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import ShakingTextField from 'src/components/shaking-text-field';
import {
  Box,
  Stack,
  Radio,
  alpha,
  FormLabel,
  RadioGroup,
  Typography,
  FormControl,
  FormHelperText,
  FormControlLabel,
  TextField,
} from '@mui/material';

import { modelChoices, feePeriodOptions, type PricingFormValues } from './pricing-model-form';

type Props = { form: FormikProps<PricingFormValues>; disabled: boolean };
const horizontalLayout = '@container (min-width: 640px)';

function fieldError(form: Props['form'], name: keyof PricingFormValues) {
  const error = form.errors[name];
  return form.touched[name] && typeof error === 'string' ? error : undefined;
}

export function PricingModelChoices({ form, disabled }: Props) {
  const id = useId();
  const error = fieldError(form, 'model');
  return (
    <ShakingTextField error={Boolean(error)}>
      <FormControl fullWidth error={Boolean(error)} disabled={disabled}>
        <FormLabel
          id={`${id}-label`}
          sx={{
            position: 'absolute',
            width: 1,
            height: 1,
            overflow: 'hidden',
            clipPath: 'inset(50%)',
          }}
        >
          Pricing model
        </FormLabel>
        <RadioGroup
          aria-labelledby={`${id}-label`}
          aria-describedby={error ? `${id}-error` : undefined}
          name="model"
          value={form.values.model}
          onBlur={form.handleBlur}
          onChange={form.handleChange}
          sx={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1fr)',
            gap: 1.5,
            [horizontalLayout]: {
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            },
          }}
        >
          {modelChoices.map(({ value, label, description, icon }) => {
            const selected = value === form.values.model;
            return (
              <FormControlLabel
                key={value}
                value={value}
                disabled={disabled}
                disableTypography
                control={
                  <Radio
                    size="small"
                    inputProps={{ 'aria-label': label, 'aria-describedby': `${id}-${value}` }}
                  />
                }
                label={
                  <Stack
                    component="span"
                    direction="row"
                    spacing={1}
                    useFlexGap
                    alignItems="center"
                    sx={{
                      minWidth: 0,
                      flex: 1,
                      [horizontalLayout]: {
                        flexDirection: 'column',
                        alignItems: 'flex-start',
                      },
                    }}
                  >
                    <Box
                      component="span"
                      sx={(theme) => ({
                        display: 'grid',
                        placeItems: 'center',
                        flexShrink: 0,
                        width: 36,
                        height: 36,
                        borderRadius: 0.75,
                        bgcolor: selected
                          ? alpha(theme.palette.primary.main, 0.16)
                          : 'background.neutral',
                        color: selected ? 'primary.main' : 'text.secondary',
                      })}
                    >
                      <Iconify icon={icon} width={20} aria-hidden />
                    </Box>
                    <Stack component="span" sx={{ minWidth: 0 }}>
                      <Typography component="span" variant="subtitle2">
                        {label}
                      </Typography>
                      <Typography
                        id={`${id}-${value}`}
                        component="span"
                        variant="body2"
                        color="text.secondary"
                      >
                        {description}
                      </Typography>
                    </Stack>
                  </Stack>
                }
                sx={(theme) => ({
                  m: 0,
                  p: 1,
                  minWidth: 0,
                  position: 'relative',
                  alignItems: 'center',
                  gap: 0.5,
                  border: 1,
                  borderRadius: 1.5,
                  borderColor: selected ? 'primary.main' : 'divider',
                  bgcolor: selected ? alpha(theme.palette.primary.main, 0.08) : 'background.paper',
                  '&:hover': {
                    bgcolor: selected ? alpha(theme.palette.primary.main, 0.12) : 'action.hover',
                  },
                  '&:has(.Mui-focusVisible)': {
                    outline: '2px solid',
                    outlineColor: 'primary.main',
                    outlineOffset: 2,
                  },
                  [horizontalLayout]: {
                    p: 1.5,
                    alignItems: 'stretch',
                    '& .MuiRadio-root': {
                      position: 'absolute',
                      top: 4,
                      right: 4,
                    },
                  },
                })}
              />
            );
          })}
        </RadioGroup>
        {error && <FormHelperText id={`${id}-error`}>{error}</FormHelperText>}
      </FormControl>
    </ShakingTextField>
  );
}

export function FeePeriodField({ form, disabled }: Props) {
  const error = fieldError(form, 'feePeriod');
  return (
    <ShakingTextField error={Boolean(error)}>
      <CustomSelect
        fullWidth
        required
        size="small"
        name="feePeriod"
        label="Fee Period"
        options={feePeriodOptions}
        value={form.values.feePeriod}
        onChange={(value) => form.setFieldValue('feePeriod', value)}
        onBlur={form.handleBlur}
        error={Boolean(error)}
        helperText={error}
        disabled={disabled}
      />
    </ShakingTextField>
  );
}

export function EffectiveDateField({
  form,
  disabled,
  minDate,
  maxDate,
}: Props & { minDate: Dayjs; maxDate: Dayjs }) {
  const error = fieldError(form, 'effectiveFrom');
  return (
    <ShakingTextField error={Boolean(error)}>
      <DatePicker
        name="effectiveFrom"
        label="Effective From"
        format="DD/MM/YYYY"
        value={form.values.effectiveFrom}
        minDate={minDate}
        maxDate={maxDate}
        onChange={(value) => form.setFieldValue('effectiveFrom', value)}
        disabled={disabled}
        slotProps={{
          textField: {
            size: 'small',
            required: true,
            fullWidth: true,
            onBlur: () => form.setFieldTouched('effectiveFrom'),
            error: Boolean(error),
            helperText: error,
          },
        }}
      />
    </ShakingTextField>
  );
}

export function PriceField({ form, disabled }: Props) {
  const { model } = form.values;
  if (model === 'StopBased') return null;

  const name = model === 'SchoolFixed' ? 'amount' : 'ratePerKm';
  const error = fieldError(form, name);
  return (
    <ShakingTextField error={Boolean(error)}>
      <TextField
        fullWidth
        required
        size="small"
        name={name}
        label={name === 'amount' ? 'Fixed Amount (₹)' : 'Rate per km (₹)'}
        value={form.values[name]}
        onChange={form.handleChange}
        slotProps={{ htmlInput: { inputMode: 'decimal' } }}
        onBlur={form.handleBlur}
        error={Boolean(error)}
        helperText={error}
        disabled={disabled}
      />
    </ShakingTextField>
  );
}

export const pricingIcons = {
  details: GlobalIcons.transportFare,
  preview: GlobalIcons.eye,
  schedule: GlobalIcons.transportSchedules,
  lock: 'mdi:lock-outline',
  unlock: GlobalIcons.unlockIcon,
};
