import type { FormikProps } from 'formik';

import { setNestedObjectValues } from 'formik';
import { useBoolean } from 'src/hooks/use-boolean';
import ShakingTextField from 'src/components/shaking-text-field';
import { focusFirstFormikError } from 'src/components/custom-stepper/formik-validation';
import {
  Box,
  Grid,
  Switch,
  Select,
  MenuItem,
  TextField,
  InputLabel,
  FormControl,
  FormHelperText,
  FormControlLabel,
} from '@mui/material';

import { SectionCard, CardActions } from './InformationFields';

import type { FieldsType } from './types';
import type { EmployeeFormValues } from '../employee-form-initial-values';

const AdditionalDetailsAllFields = ({
  formik,
  isMainForm,
}: {
  formik: FormikProps<EmployeeFormValues>;
  isMainForm?: boolean;
}) => {
  const isEditable = useBoolean(!!isMainForm);

  const handleSave = async (): Promise<void | false | undefined> => {
    const validation = await formik.validateForm();
    if (Object.keys(validation).length > 0) {
      focusFirstFormikError(validation);
      formik.setTouched(setNestedObjectValues(validation, true));
      return false;
    }
    const submitted: unknown = await formik.submitForm();
    if (submitted === false) return false;
    formik.resetForm({ values: formik.values });
    return undefined;
  };
  const handleCancel = () => {
    formik.resetForm();
  };

  return (
    <Box>
      <SectionCard
        title="Additional Details"
        headerContent={
          !isMainForm && (
            <CardActions
              isEdit={isEditable}
              isLoading={formik.isSubmitting}
              onSave={handleSave}
              onCancel={handleCancel}
            />
          )
        }
      >
        <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
          <ShakingTextField error={formik.touched.bplCardNo && Boolean(formik.errors.bplCardNo)}>
            <TextField
              fullWidth
              size="small"
              label="BPL Card No."
              {...formik.getFieldProps('bplCardNo')}
              value={formik.values.bplCardNo || ''}
              onChange={(e) => {
                const val = e.target.value;
                if (/^[A-Za-z0-9 ]*$/.test(val)) {
                  formik.setFieldValue('bplCardNo', val);
                }
              }}
              error={formik.touched.bplCardNo && Boolean(formik.errors.bplCardNo)}
              helperText={formik.touched.bplCardNo && formik.errors.bplCardNo}
              disabled={formik.isSubmitting || !isEditable.value}
            />
          </ShakingTextField>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
          <ShakingTextField
            error={
              formik.touched.personWithDisability && Boolean(formik.errors.personWithDisability)
            }
          >
            <FormControl
              fullWidth
              size="small"
              error={
                formik.touched.personWithDisability && Boolean(formik.errors.personWithDisability)
              }
            >
              <InputLabel>Person with Disability</InputLabel>
              <Select
                label="Person with Disability"
                {...formik.getFieldProps('personWithDisability')}
                value={formik.values.personWithDisability || 'No'}
                disabled={formik.isSubmitting || !isEditable.value}
              >
                <MenuItem value="Yes">Yes</MenuItem>
                <MenuItem value="No">No</MenuItem>
              </Select>
              {formik.touched.personWithDisability && formik.errors.personWithDisability && (
                <FormHelperText>{formik.errors.personWithDisability}</FormHelperText>
              )}
            </FormControl>
          </ShakingTextField>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
          <ShakingTextField
            error={formik.touched.secondLanguage && Boolean(formik.errors.secondLanguage)}
          >
            <TextField
              fullWidth
              size="small"
              label="Second Language"
              {...formik.getFieldProps('secondLanguage')}
              value={formik.values.secondLanguage || ''}
              onChange={(e) => {
                const val = e.target.value;
                const newName = val ? val.charAt(0).toUpperCase() + val.slice(1) : '';
                if (/^[A-Za-z ]*$/.test(newName)) {
                  formik.setFieldValue('secondLanguage', newName);
                }
              }}
              error={formik.touched.secondLanguage && Boolean(formik.errors.secondLanguage)}
              helperText={formik.touched.secondLanguage && formik.errors.secondLanguage}
              disabled={formik.isSubmitting || !isEditable.value}
            />
          </ShakingTextField>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
          <FormControlLabel
            control={
              <Switch
                checked={Boolean(formik.values.libraryMember)}
                onChange={(e, val) => formik.setFieldValue('libraryMember', val)}
                name="libraryMember"
                disabled={formik.isSubmitting || !isEditable.value}
              />
            }
            label="Library Member?"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
          <FormControlLabel
            control={
              <Switch
                checked={Boolean(formik.values.transportMember)}
                onChange={(e, val) => formik.setFieldValue('transportMember', val)}
                name="transportMember"
                disabled={formik.isSubmitting || !isEditable.value}
              />
            }
            label="Transport Member?"
          />
        </Grid>
      </SectionCard>
    </Box>
  );
};

export const AdditionalDetailsFields: FieldsType[] = [
  {
    type: 'text',
    label: ' ',
    name: ' ',
    gridProps: { size: { xs: 12, md: 12 } },
    renderComp: (props) => <AdditionalDetailsAllFields {...props} />,
  },
];
