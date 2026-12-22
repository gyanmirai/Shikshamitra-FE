import type { FormikProps } from 'formik';

import { useId } from 'react';
import { ReligionTypeArray } from 'src/enums/religion';
import { HrBloodGroupArray } from 'src/enums/blood-group';
import ShakingTextField from 'src/components/shaking-text-field';
import { MaritalStatusTypeArray } from 'src/enums/marriatal-status';
import CityComponent from 'src/components/stardard-address/city-component';
import StateComponent from 'src/components/stardard-address/state-component';
import CountryComponent from 'src/components/stardard-address/country-component';
import { EmployeeGroupType, EmployeeGroupTypeArray } from 'src/enums/employee-group';
import {
  Grid,
  Select,
  MenuItem,
  TextField,
  InputLabel,
  FormControl,
  FormHelperText,
} from '@mui/material';

import type { personalInformationInitialValues } from '../personal-info-initial-values';

type StaffValues = ReturnType<typeof personalInformationInitialValues>;
export type StaffInformationForm = FormikProps<StaffValues>;
type FieldProps = { formik: StaffInformationForm; disabled: boolean };

export function fieldFeedback(formik: StaffInformationForm, name: keyof StaffValues) {
  const error = formik.errors[name];
  const helperText = formik.touched[name] && typeof error === 'string' ? error : undefined;
  return { error: Boolean(helperText), helperText };
}

const textFields = {
  firstName: 'First Name *',
  middleName: 'Middle Name',
  lastName: 'Last Name *',
  shortName: 'Short Name',
  department: 'Department',
};

export function StaffNameField({
  formik,
  disabled,
  name,
}: FieldProps & { name: keyof typeof textFields }) {
  const feedback = fieldFeedback(formik, name);
  return (
    <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
      <ShakingTextField error={feedback.error}>
        <TextField
          size="small"
          fullWidth
          label={textFields[name]}
          {...formik.getFieldProps(name)}
          value={formik.values[name] || ''}
          disabled={disabled}
          onChange={({ target: { value } }) => {
            const next = value.charAt(0).toUpperCase() + value.slice(1);
            if (name === 'shortName' || /^[A-Za-z ]*$/.test(next)) formik.setFieldValue(name, next);
          }}
          {...feedback}
        />
      </ShakingTextField>
    </Grid>
  );
}
const selectFields = {
  religion: { label: 'Religion *', options: ReligionTypeArray },
  maritalStatus: { label: 'Marital Status *', options: MaritalStatusTypeArray },
  bloodGroup: { label: 'Blood Group', options: HrBloodGroupArray },
  employeeGroup: {
    label: 'Staff Group *',
    options: EmployeeGroupTypeArray.map((value) => ({ value, label: EmployeeGroupType[value] })),
  },
};
export function StaffSelectField({
  formik,
  disabled,
  name,
}: FieldProps & { name: keyof typeof selectFields }) {
  const { label, options } = selectFields[name];
  const { error, helperText } = fieldFeedback(formik, name);
  const labelId = useId();
  return (
    <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
      <ShakingTextField error={error}>
        <FormControl fullWidth disabled={disabled} error={error}>
          <InputLabel id={labelId} size="small">
            {label}
          </InputLabel>
          <Select
            labelId={labelId}
            id={name}
            name={name}
            size="small"
            label={label}
            value={formik.values[name] ?? ''}
            onChange={formik.handleChange}
          >
            {options.map((option) => (
              <MenuItem key={option.value} value={option.value}>
                {option.label}
              </MenuItem>
            ))}
          </Select>
          {error && <FormHelperText>{helperText}</FormHelperText>}
        </FormControl>
      </ShakingTextField>
    </Grid>
  );
}

const lines = [
  ['addressLine1', 'Building No./Flat/House No. *'],
  ['addressLine2', 'Area/Locality/Road Name *'],
  ['addressLine3', 'Landmark'],
] as const;

export function StaffAddressFields({ formik, disabled }: FieldProps) {
  const locationFeedback = (name: 'country' | 'state' | 'city') => {
    const issue = formik.errors[name];
    const message =
      typeof issue === 'string'
        ? issue
        : issue?.name || (issue && 'isoCode' in issue ? issue.isoCode : undefined);
    const helperText = formik.touched[name] && typeof message === 'string' ? message : undefined;
    return { error: Boolean(helperText), helperText };
  };
  const country = locationFeedback('country');
  const state = locationFeedback('state');
  const city = locationFeedback('city');
  return (
    <>
      {lines.map(([name, label]) => {
        const feedback = fieldFeedback(formik, name);
        return (
          <Grid key={name} size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
            <ShakingTextField error={feedback.error}>
              <TextField
                fullWidth
                size="small"
                label={label}
                {...formik.getFieldProps(name)}
                value={formik.values[name] || ''}
                onChange={formik.handleChange}
                onBlur={(event) => {
                  formik.setFieldValue(name, event.target.value.trim());
                  formik.handleBlur(event);
                }}
                {...feedback}
                disabled={disabled}
              />
            </ShakingTextField>
          </Grid>
        );
      })}
      <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
        <ShakingTextField error={country.error}>
          <CountryComponent
            value={formik.values.country}
            onChange={(_e, value) => {
              formik.setFieldValue('state', { name: '', isoCode: '' });
              formik.setFieldValue('country', { name: value?.name, isoCode: value?.isoCode });
            }}
            {...country}
            textFieldProps={{ label: 'Country *' }}
            disabled={disabled}
            onBlur={formik.handleBlur}
          />
        </ShakingTextField>
      </Grid>
      <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
        <ShakingTextField error={state.error}>
          <StateComponent
            value={formik.values.state}
            countryValue={formik.values.country}
            onChange={(_e, value) => {
              formik.setFieldValue('state', {
                ...(value || {}),
                name: value?.name,
                isoCode: value?.isoCode,
                countryCode: formik.values.country?.isoCode,
              });
              formik.setFieldValue('city', { name: '' });
            }}
            {...state}
            disabled={disabled}
            textFieldProps={{ label: 'State *' }}
            onBlur={formik.handleBlur}
          />
        </ShakingTextField>
      </Grid>
      <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
        <ShakingTextField error={city.error}>
          <CityComponent
            value={formik.values.city}
            onChange={(_e, value) => {
              formik.setFieldValue('city', { name: value?.name });
            }}
            stateValue={formik.values.state}
            {...city}
            disabled={disabled}
            textFieldProps={{ label: 'City *' }}
            onBlur={formik.handleBlur}
          />
        </ShakingTextField>
      </Grid>
      <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
        <ShakingTextField error={formik.touched.pincode && Boolean(formik.errors.pincode)}>
          <TextField
            fullWidth
            size="small"
            label="PIN Code"
            type="text"
            {...formik.getFieldProps('pincode')}
            value={formik.values.pincode || ''}
            error={formik.touched.pincode && Boolean(formik.errors.pincode)}
            helperText={formik.touched.pincode && formik.errors.pincode}
            disabled={disabled}
            name="pincode"
            inputProps={{
              maxLength: 6,
              inputMode: 'numeric',
              pattern: '[0-9]*',
            }}
            onChange={(e) => {
              const value = e.target.value.replace(/\D/g, '');
              if (value.length <= 6) {
                formik.setFieldValue('pincode', value);
                formik.validateField('pincode');
              }
            }}
          />
        </ShakingTextField>
      </Grid>
    </>
  );
}
