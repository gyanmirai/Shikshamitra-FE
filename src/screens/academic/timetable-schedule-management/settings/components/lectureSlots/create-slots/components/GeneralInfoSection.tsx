import { Box, Grid, TextField, Typography } from '@mui/material';
import CustomSelect from 'src/components/custom-select';
import ShakingTextField from 'src/components/shaking-text-field';
import type { useSlotForm } from '../useSlotForm';

interface IGeneralInfoSectionProps {
  slotForm: ReturnType<typeof useSlotForm>;
  disabled?: boolean;
  isEdit?: boolean;
  hasData?: boolean;
}

export default function GeneralInfoSection({
  slotForm,
  disabled,
  isEdit,
  hasData,
}: IGeneralInfoSectionProps) {
  const { formik, allClass, handleClassChange, classShiftMessage, isClassTimingLoading } = slotForm;
  const { className, previousClassSlots } = formik.values;
  const lockedByEdit = disabled || (isEdit && !!hasData);
  const classNameError =
    (formik.touched.className || formik.submitCount > 0) &&
    typeof formik.errors.className === 'string'
      ? formik.errors.className
      : undefined;
  const previousClassError =
    (formik.touched.previousClassSlots || formik.submitCount > 0) &&
    typeof formik.errors.previousClassSlots === 'string'
      ? formik.errors.previousClassSlots
      : undefined;

  return (
    <Box component="section" aria-labelledby="lecture-slot-general-heading" sx={{ mb: 1 }}>
      <Typography id="lecture-slot-general-heading" variant="subtitle1" sx={{ mb: 2 }}>
        General Information
      </Typography>
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <ShakingTextField error={Boolean(classNameError)}>
            <CustomSelect
              options={allClass}
              value={className}
              onChange={(val) => handleClassChange(val as string)}
              onBlur={() => formik.setFieldTouched('className', true)}
              label="Class"
              name="className"
              required
              labelKey="name"
              valueKey="id"
              formControlProps={{ fullWidth: true }}
              error={Boolean(classNameError)}
              helperText={classNameError}
              disabled={lockedByEdit}
            />
          </ShakingTextField>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <TextField
            fullWidth
            size="small"
            label="School hours"
            value={classShiftMessage}
            slotProps={{ input: { readOnly: true } }}
            helperText={isClassTimingLoading ? 'Loading class timing…' : undefined}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <CustomSelect
            label="Slots from other class"
            name="previousClassSlots"
            options={[
              { id: '', name: 'None' },
              ...allClass.filter((item) => item.id !== className),
            ]}
            value={previousClassSlots}
            labelKey="name"
            valueKey="id"
            formControlProps={{ fullWidth: true }}
            disabled={lockedByEdit}
            error={Boolean(previousClassError)}
            helperText={previousClassError || 'Reference class'}
            onBlur={() => formik.setFieldTouched('previousClassSlots', true)}
            onChange={(value) => formik.setFieldValue('previousClassSlots', value)}
          />
        </Grid>
      </Grid>
    </Box>
  );
}
