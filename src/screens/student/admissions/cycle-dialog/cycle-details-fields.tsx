import type { FormikProps } from 'formik';
import type { CreateUpdateAdmissionCycle } from 'src/redux/student/admissions/admission-cycles-api';

import { Grid, TextField } from '@mui/material';
import CustomSelect from 'src/components/custom-select';
import ShakingTextField from 'src/components/shaking-text-field';

import type { AdmissionCycleDialogProps } from '../admission-cycle-dialog';

export function CycleDetailsFields({
  formik,
  academicYears,
  academicYearsError,
  academicYearsLoading,
  saving,
}: Pick<
  AdmissionCycleDialogProps,
  'academicYears' | 'academicYearsError' | 'academicYearsLoading' | 'saving'
> & { formik: FormikProps<CreateUpdateAdmissionCycle> }) {
  return (
    <>
      <Grid size={{ xs: 12 }}>
        <ShakingTextField error={Boolean(formik.touched.name && formik.errors.name)}>
          <TextField
            fullWidth
            size="small"
            required
            label="Cycle name"
            {...formik.getFieldProps('name')}
            error={Boolean(formik.touched.name && formik.errors.name)}
          />
        </ShakingTextField>
      </Grid>
      <Grid size={{ xs: 12 }}>
        <ShakingTextField
          error={
            Boolean(formik.touched.academicYearId && formik.errors.academicYearId) ||
            academicYearsError
          }
        >
          <CustomSelect
            label="Academic year"
            name="academicYearId"
            value={formik.values.academicYearId}
            options={academicYears.map((year) => ({ value: year.id, label: year.name }))}
            onChange={(value) => formik.setFieldValue('academicYearId', String(value))}
            onBlur={formik.handleBlur}
            formControlProps={{ required: true }}
            error={
              Boolean(formik.touched.academicYearId && formik.errors.academicYearId) ||
              academicYearsError
            }
            isLoading={academicYearsLoading}
            disabled={saving}
            noOptionsMessage={
              academicYearsError
                ? 'Academic years unavailable'
                : 'No academic years available'
            }
          />
        </ShakingTextField>
      </Grid>
      <Grid size={{ xs: 12 }}>
        <TextField
          fullWidth
          multiline
          minRows={2}
          maxRows={4}
          size="small"
          label="Description"
          placeholder="Internal purpose or audience, e.g. Nursery to Grade 9"
          slotProps={{
            inputLabel: { shrink: true },
            htmlInput: {
              sx: {
                '&::placeholder': {
                  color: 'text.secondary',
                  WebkitTextFillColor: (theme) => theme.vars.palette.text.secondary,
                },
              },
              maxLength: 1000,
            },
          }}
          {...formik.getFieldProps('description')}
          error={Boolean(formik.touched.description && formik.errors.description)}
        />
      </Grid>
    </>
  );
}
