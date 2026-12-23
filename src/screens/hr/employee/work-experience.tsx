import type { FormikProps } from 'formik';

import dayjs from 'dayjs';
import { useState } from 'react';
import { DatePicker } from '@mui/x-date-pickers';
import { useBoolean } from 'src/hooks/use-boolean';
import { getIn, setNestedObjectValues } from 'formik';
import { Add, RemoveCircle } from '@mui/icons-material';
import { EmptyContent } from 'src/components/empty-content';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import ShakingTextField from 'src/components/shaking-text-field';
import CityComponent from 'src/components/stardard-address/city-component';
import StateComponent from 'src/components/stardard-address/state-component';
import { Box, Alert, Paper, Button, TextField, IconButton } from '@mui/material';
import CountryComponent from 'src/components/stardard-address/country-component';
import { focusFirstFormikError } from 'src/components/custom-stepper/formik-validation';

import { CardActions } from './employee-form-fields/InformationFields';
import { indiaToday } from '../hr-dashboard/operational-dashboard-state';

import type { EmployeeFormValues } from './employee-form-initial-values';

const locationTextFieldProps = {
  FormHelperTextProps: { sx: { margin: 0, position: 'static', whiteSpace: 'normal' } },
  InputLabelProps: { sx: { lineHeight: '1.2em' } },
};

const WorkExperiences = (props: {
  formik: FormikProps<EmployeeFormValues>;
  isMainForm?: boolean;
}) => {
  const deleteExperienceDialog = useBoolean();
  const [selectedExperience, setSelectedExperience] = useState<number | null>();
  const { formik, isMainForm } = props;
  const { values, setFieldValue } = formik;
  const isEditable = useBoolean(isMainForm);
  const today = dayjs(indiaToday());
  const fieldFeedback = (index: number, name: string) => {
    const message = getIn(formik.errors, ['experiences', String(index), name]);
    const helperText =
      getIn(formik.touched, ['experiences', String(index), name]) && typeof message === 'string'
        ? message
        : undefined;
    return { error: Boolean(helperText), helperText };
  };

  const handleSave = async (): Promise<void | false | undefined> => {
    const validation = await formik.validateForm();
    if (Object.keys(validation).length > 0) {
      formik.setTouched(setNestedObjectValues(validation, true));
      focusFirstFormikError(validation);
      return false;
    }
    const submitted: unknown = await formik.submitForm();
    if (submitted === false) return false;
    return undefined;
  };
  const handleCancel = () => {
    setFieldValue('experiences', formik.initialValues.experiences, false);
    formik.setFieldTouched('experiences', false, false);
    formik.setFieldError('experiences', undefined);
  };
  return (
    <Box width="100%">
      {!isMainForm && (
        <Box display="flex" justifyContent="flex-end" p={1}>
          <CardActions
            isLoading={formik.isSubmitting}
            isEdit={isEditable}
            onSave={handleSave}
            onCancel={handleCancel}
          />
        </Box>
      )}
      <Box width="100%" display="flex" justifyContent="flex-end">
        {isEditable.value && (
          <Button
            disabled={formik.isSubmitting}
            variant="contained"
            size="small"
            startIcon={<Add />}
            onClick={() => {
              setFieldValue('experiences', [
                ...values.experiences,
                {
                  mediumStageName: '',
                  country: { name: 'India', isoCode: 'IN' },
                  state: { name: '', isoCode: '' },
                  city: { name: '' },
                  startDate: null,
                  endDate: null,
                  department: '',
                  designation: '',
                },
              ]);
            }}
          >
            Experience
          </Button>
        )}
      </Box>

      <Box display="flex" flexDirection="column" gap={1} mt={2} width="100%">
        {values.experiences.length === 0 && <EmptyContent title="No work experience added yet." />}
        {values.experiences.map((experience, index) => (
          <Paper
            key={index}
            elevation={3}
            sx={{
              gap: 2,
              display: 'flex',
              alignItems: 'flex-start',
              p: 2,
              width: '100%',
              mb: values.experiences.length - 1 === index ? 2 : 0,
            }}
          >
            <Box
              sx={{
                height: '24px',
                minWidth: '24px',
                borderRadius: '50%',
                background: (theme) => theme.palette.primary.main,
                color: 'white',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 'bold',
              }}
            >
              {index + 1}
            </Box>

            <Box
              sx={{
                display: 'grid',
                flexGrow: 1,
                gap: 2,
                gridTemplateColumns: {
                  xs: '1fr',
                  sm: 'repeat(2, minmax(0, 1fr))',
                  md: 'repeat(4, minmax(0, 1fr))',
                },
              }}
            >
              {experience.originalAddress && (
                <Alert severity="info" sx={{ gridColumn: '1 / -1', overflowWrap: 'anywhere' }}>
                  Check the city, state and country before saving. The original address was{' '}
                  {experience.originalAddress}
                </Alert>
              )}
              <Box sx={{ width: '100%' }}>
                <ShakingTextField error={fieldFeedback(index, 'mediumStageName').error}>
                  <TextField
                    fullWidth
                    size="small"
                    name={`experiences.${index}.mediumStageName`}
                    label="Organization Name"
                    required
                    value={experience.mediumStageName}
                    onChange={formik.handleChange}
                    onBlur={(e) => {
                      formik.setFieldValue(
                        `experiences.${index}.mediumStageName`,
                        e.target.value.trim()
                      );
                      formik.handleBlur(e);
                    }}
                    {...fieldFeedback(index, 'mediumStageName')}
                    FormHelperTextProps={{
                      sx: {
                        margin: 0,
                        position: 'static',
                        whiteSpace: 'normal',
                      },
                    }}
                    InputLabelProps={{ sx: { lineHeight: '1.2em' } }}
                    disabled={formik.isSubmitting || !isEditable.value}
                  />
                </ShakingTextField>
              </Box>
              <Box sx={{ width: '100%' }}>
                <ShakingTextField error={fieldFeedback(index, 'designation').error}>
                  <TextField
                    fullWidth
                    size="small"
                    name={`experiences.${index}.designation`}
                    label="Designation"
                    required
                    value={experience.designation}
                    disabled={formik.isSubmitting || !isEditable.value}
                    onChange={formik.handleChange}
                    onBlur={(e) => {
                      formik.setFieldValue(
                        `experiences.${index}.designation`,
                        e.target.value.trim()
                      );
                      formik.handleBlur(e);
                    }}
                    {...fieldFeedback(index, 'designation')}
                    FormHelperTextProps={{
                      sx: {
                        margin: 0,
                        position: 'static',
                        whiteSpace: 'normal',
                      },
                    }}
                    InputLabelProps={{ sx: { lineHeight: '1.2em' } }}
                  />
                </ShakingTextField>
              </Box>
              <Box sx={{ width: '100%' }}>
                <TextField
                  fullWidth
                  size="small"
                  name={`experiences.${index}.department`}
                  label="Department"
                  value={experience.department ?? ''}
                  {...fieldFeedback(index, 'department')}
                  disabled={formik.isSubmitting || !isEditable.value}
                  onChange={formik.handleChange}
                  onBlur={(e) => {
                    formik.setFieldValue(`experiences.${index}.department`, e.target.value.trim());
                    formik.handleBlur(e);
                  }}
                  FormHelperTextProps={{
                    sx: {
                      margin: 0,
                      position: 'static',
                      whiteSpace: 'normal',
                    },
                  }}
                  InputLabelProps={{ sx: { lineHeight: '1.2em' } }}
                />
              </Box>

              <Box sx={{ width: '100%' }}>
                <CountryComponent
                  value={experience.country}
                  onChange={(e, value) => {
                    setFieldValue(`experiences.${index}.country`, value);
                    if (experience.country?.isoCode !== value?.isoCode) {
                      setFieldValue(`experiences.${index}.state`, null);
                      setFieldValue(`experiences.${index}.city`, { name: '' });
                    }
                  }}
                  disabled={formik.isSubmitting || !isEditable.value}
                  {...fieldFeedback(index, 'country')}
                  textFieldProps={{
                    ...locationTextFieldProps,
                    label: 'Country',
                    name: `experiences.${index}.country`,
                  }}
                />
              </Box>
              <Box sx={{ width: '100%' }}>
                <StateComponent
                  value={experience.state}
                  onChange={(e, value) => {
                    setFieldValue(`experiences.${index}.state`, value);
                    setFieldValue(`experiences.${index}.city`, { name: '' });
                  }}
                  disabled={formik.isSubmitting || !isEditable.value || !experience.country}
                  countryValue={experience.country ?? undefined}
                  {...fieldFeedback(index, 'state')}
                  textFieldProps={{
                    ...locationTextFieldProps,
                    label: 'State',
                    name: `experiences.${index}.state`,
                  }}
                />
              </Box>
              <Box sx={{ width: '100%' }}>
                <CityComponent
                  value={experience.city}
                  onChange={(e, value) => {
                    setFieldValue(`experiences.${index}.city`, value);
                  }}
                  disabled={formik.isSubmitting || !isEditable.value || !experience.state?.isoCode}
                  stateValue={experience.state ?? undefined}
                  {...fieldFeedback(index, 'city')}
                  textFieldProps={{
                    ...locationTextFieldProps,
                    label: 'City',
                    name: `experiences.${index}.city`,
                  }}
                  countryValue={experience.country ?? undefined}
                />
              </Box>
              <Box sx={{ width: '100%' }}>
                <ShakingTextField error={fieldFeedback(index, 'startDate').error}>
                  <DatePicker
                    label="Start Date"
                    name={`experiences.${index}.startDate`}
                    maxDate={today}
                    format="DD/MM/YYYY"
                    value={experience.startDate}
                    onChange={(date) => {
                      setFieldValue(`experiences.${index}.startDate`, date);
                    }}
                    disabled={formik.isSubmitting || !isEditable.value}
                    slotProps={{
                      textField: {
                        required: true,
                        size: 'small',
                        fullWidth: true,
                        ...fieldFeedback(index, 'startDate'),
                        FormHelperTextProps: {
                          sx: {
                            margin: 0,
                            position: 'static',
                            whiteSpace: 'normal',
                          },
                        },
                        InputLabelProps: { sx: { lineHeight: '1.2em' } },
                      },
                    }}
                  />
                </ShakingTextField>
              </Box>
              <Box sx={{ width: '100%' }}>
                <ShakingTextField error={fieldFeedback(index, 'endDate').error}>
                  <DatePicker
                    label="End Date"
                    minDate={experience.startDate?.isValid() ? experience.startDate : undefined}
                    name={`experiences.${index}.endDate`}
                    format="DD/MM/YYYY"
                    maxDate={today}
                    value={experience.endDate}
                    onChange={(date) => {
                      setFieldValue(`experiences.${index}.endDate`, date);
                    }}
                    disabled={formik.isSubmitting || !isEditable.value}
                    slotProps={{
                      textField: {
                        size: 'small',
                        fullWidth: true,
                        ...fieldFeedback(index, 'endDate'),
                        FormHelperTextProps: {
                          sx: {
                            margin: 0,
                            position: 'static',
                            whiteSpace: 'normal',
                          },
                        },
                        InputLabelProps: { sx: { lineHeight: '1.2em' } },
                      },
                    }}
                  />
                </ShakingTextField>
              </Box>
            </Box>
            <Box>
              <IconButton
                disabled={formik.isSubmitting || !isEditable.value}
                onClick={() => {
                  deleteExperienceDialog.onTrue();
                  setSelectedExperience(index);
                }}
              >
                <RemoveCircle sx={{ color: 'error.main' }} />
              </IconButton>
            </Box>
          </Paper>
        ))}
      </Box>
      <ConfirmDialog
        open={deleteExperienceDialog.value}
        onClose={() => {
          setSelectedExperience(null);
          deleteExperienceDialog.onFalse();
        }}
        title="Delete"
        content={<>Are you sure you want to delete experience?</>}
        action={
          <Button
            variant="contained"
            color="error"
            size="small"
            onClick={() => {
              deleteExperienceDialog.onFalse();
              setFieldValue(
                'experiences',
                values.experiences.filter((_e, i) => i !== selectedExperience)
              );
            }}
          >
            Yes
          </Button>
        }
      />
    </Box>
  );
};

export default WorkExperiences;
