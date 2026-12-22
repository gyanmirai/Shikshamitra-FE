import { setNestedObjectValues } from 'formik';
import { useBoolean } from 'src/hooks/use-boolean';
import PhoneInput from 'src/components/phone-input';
import ShakingTextField from 'src/components/shaking-text-field';
import CityComponent from 'src/components/stardard-address/city-component';
import StateComponent from 'src/components/stardard-address/state-component';
import CountryComponent from 'src/components/stardard-address/country-component';
import { Box, Grid, Checkbox, TextField, FormControlLabel } from '@mui/material';
import { focusFirstFormikError } from 'src/components/custom-stepper/formik-validation';

import { CardActions, SectionCard } from './InformationFields';

import type { FieldsType } from './types';

const pincodeInputProps = {
  maxLength: 6,
  inputMode: 'numeric',
  pattern: '[0-9]*',
} as const;

const setPincodeFieldValue = (formik: any, fieldName: string, rawValue: string) => {
  const value = rawValue.replace(/\D/g, '');
  if (value.length <= 6) {
    formik.setFieldValue(fieldName, value);
    formik.validateField(fieldName);
  }
};

type FamilyMember = 'father' | 'mother' | 'spouse';

const copyFields = {
  father: 'sameAsEmployeeAddressForFather',
  mother: 'sameAsEmployeeAddressForMother',
  spouse: 'sameAsEmployeeAddressForSpouse',
} as const;

function FamilyAddress({
  type,
  formik,
  disabled,
}: {
  type: FamilyMember;
  formik: any;
  disabled: boolean;
}) {
  const copyField = copyFields[type];
  const address1 = `${type}Address1`;
  const address2 = `${type}Address2`;
  const address3 = `${type}Address3`;
  const country = `${type}Country`;
  const state = `${type}State`;
  const city = `${type}City`;
  const pinCode = `${type}PinCode`;
  const isSameAsEmployeeAddress =
    formik?.values?.addressLine1 === formik?.values?.[address1] &&
    formik?.values?.addressLine2 === formik?.values?.[address2] &&
    formik?.values?.addressLine3 === formik?.values?.[address3] &&
    formik?.values?.country?.name === formik?.values?.[country]?.name &&
    formik?.values?.state?.name === formik?.values?.[state]?.name &&
    formik?.values?.city?.name === formik?.values?.[city]?.name &&
    formik?.values?.pincode === formik?.values?.[pinCode];
  return (
    <Grid container spacing={3}>
      <Grid size={{ xs: 12 }}>
        <FormControlLabel
          disabled={disabled}
          control={
            <Checkbox
              checked={isSameAsEmployeeAddress}
              onChange={(e) => {
                const isChecked = e.target.checked;
                formik.setFieldValue(copyField, isChecked);

                if (isChecked) {
                  formik.setFieldValue(address1, formik.values.addressLine1);
                  formik.setFieldValue(address2, formik.values.addressLine2);
                  formik.setFieldValue(address3, formik.values.addressLine3);
                  formik.setFieldValue(country, formik.values.country);
                  formik.setFieldValue(state, formik.values.state);
                  formik.setFieldValue(city, formik.values.city);
                  formik.setFieldValue(pinCode, formik.values.pincode);
                } else {
                  formik.setFieldValue(address1, '');
                  formik.setFieldValue(address2, '');
                  formik.setFieldValue(address3, '');
                  formik.setFieldValue(country, { name: '', isoCode: '' });
                  formik.setFieldValue(state, { name: '', isoCode: '' });
                  formik.setFieldValue(city, null);
                  formik.setFieldValue(pinCode, '');
                }
              }}
              name={copyField}
            />
          }
          label="Same as Staff Address"
        />
      </Grid>

      <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
        <ShakingTextField error={formik.touched[address1] && Boolean(formik.errors[address1])}>
          <TextField
            name={address1}
            label="Building No./Flat/House No."
            value={formik.values[address1] || ''}
            onChange={formik.handleChange}
            error={formik.touched[address1] && Boolean(formik.errors[address1])}
            helperText={formik.touched[address1] && formik.errors[address1]}
            fullWidth
            size="small"
            disabled={disabled}
          />
        </ShakingTextField>
      </Grid>

      <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
        <ShakingTextField error={formik.touched[address2] && Boolean(formik.errors[address2])}>
          <TextField
            name={address2}
            label="Area/Locality/Road Name"
            value={formik.values[address2] || ''}
            onChange={formik.handleChange}
            error={formik.touched[address2] && Boolean(formik.errors[address2])}
            helperText={formik.touched[address2] && formik.errors[address2]}
            fullWidth
            size="small"
            disabled={disabled}
          />
        </ShakingTextField>
      </Grid>

      <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
        <ShakingTextField error={formik.touched[address3] && Boolean(formik.errors[address3])}>
          <TextField
            name={address3}
            label="Landmark"
            value={formik.values[address3] || ''}
            onChange={formik.handleChange}
            error={formik.touched[address3] && Boolean(formik.errors[address3])}
            helperText={formik.touched[address3] && formik.errors[address3]}
            fullWidth
            size="small"
            disabled={disabled}
          />
        </ShakingTextField>
      </Grid>

      <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
        <CountryComponent
          value={formik.values[country]}
          onChange={(_e, value) => {
            formik.setFieldValue(state, null);
            formik.setFieldValue(city, null);
            formik.setFieldValue(country, value);
          }}
          error={formik.touched[country] && Boolean(formik.errors[country])}
          helperText={formik.touched[country] && formik.errors[country]}
          textFieldProps={{ label: 'Country' }}
          disabled={disabled}
        />
      </Grid>

      <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
        <StateComponent
          value={formik.values[state]}
          countryValue={formik.values[country]}
          onChange={(_e, value) => {
            formik.setFieldValue(state, {
              ...(value || {}),
              name: value?.name,
              isoCode: value?.isoCode,
              countryCode: formik.values[country]?.isoCode,
            });
            formik.setFieldValue(city, null);
          }}
          disabled={disabled}
          error={formik.touched[state] && Boolean(formik.errors[state])}
          helperText={formik.touched[state] && formik.errors[state]}
        />
      </Grid>

      <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
        <CityComponent
          value={formik.values[city]}
          onChange={(_e, value) => {
            formik.setFieldValue(city, value);
          }}
          disabled={disabled}
          stateValue={formik.values[state]}
          error={formik.touched[city] && Boolean(formik.errors[city])}
          helperText={formik.touched[city] && formik.errors[city]}
        />
      </Grid>

      <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
        <ShakingTextField error={formik.touched[pinCode] && Boolean(formik.errors[pinCode])}>
          <TextField
            name={pinCode}
            label="PIN Code"
            value={formik.values[pinCode] || ''}
            onChange={(e) => {
              setPincodeFieldValue(formik, pinCode, e.target.value);
            }}

            error={formik.touched[pinCode] && Boolean(formik.errors[pinCode])}
            helperText={formik.touched[pinCode] && formik.errors[pinCode]}
            fullWidth
            type="text"
            inputProps={pincodeInputProps}
            size="small"
            disabled={disabled}
          />
        </ShakingTextField>
      </Grid>
    </Grid>
  );
}

const FamilyMemberSection = ({
  type,
  title,
  formik,
  isMainForm,
  saveFamily,
}: {
  type: FamilyMember;
  title: string;
  formik: any;
  isMainForm: boolean;
  saveFamily?: (values: Record<string, unknown>) => Promise<boolean>;
}) => {
  const isEditable = useBoolean(!!isMainForm);
  const handleSave = async (): Promise<void | false | undefined> => {
    // The API replaces the whole family, but each card saves independently.
    // Carry the other members' persisted values, leaving their drafts in the editor.
    const next = { ...formik.initialValues };
    Object.keys(formik.values)
      .filter((field) => field.startsWith(type))
      .forEach((field) => {
        next[field] = formik.values[field];
      });
    const validation = await formik.validateForm(saveFamily ? next : formik.values);
    if (Object.keys(validation).length > 0) {
      focusFirstFormikError(validation);
      formik.setTouched(setNestedObjectValues(validation, true));
      return false;
    }
    if (!saveFamily) {
      if ((await formik.submitForm()) === false) return false;
      formik.resetForm({ values: formik.values });
      return undefined;
    }
    formik.setSubmitting(true);
    try {
      if (!(await saveFamily(next))) return false;
      formik.resetForm({ values: next });
      formik.setValues(formik.values, false);
    } finally {
      formik.setSubmitting(false);
    }
    return undefined;
  };
  const handleCancel = () => {
    const memberFields = Object.keys(formik.initialValues).filter((field) => field.startsWith(type));
    const restored = { ...formik.values };
    const touched = { ...formik.touched };
    const errors = { ...formik.errors };
    memberFields.forEach((field) => {
      restored[field] = formik.initialValues[field];
      delete touched[field];
      delete errors[field];
    });
    formik.setValues(restored, false);
    formik.setTouched(touched, false);
    formik.setErrors(errors);
  };
  return (
    <SectionCard
      title={title}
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
        <ShakingTextField
          error={formik.touched[`${type}Name`] && Boolean(formik.errors[`${type}Name`])}
        >
          <TextField
            name={`${type}Name`}
            value={formik.values[`${type}Name`] || ''}
            label="Full Name"
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
            error={formik.touched[`${type}Name`] && Boolean(formik.errors[`${type}Name`])}
            helperText={formik.touched[`${type}Name`] && formik.errors[`${type}Name`]}
            fullWidth
            size="small"
            disabled={formik.isSubmitting || !isEditable.value}
          />
        </ShakingTextField>
      </Grid>

      <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
        <TextField
          name={`${type}Occupation`}
          value={formik.values[`${type}Occupation`] || ''}
          label="Occupation"
          onChange={formik.handleChange}
          onBlur={formik.handleBlur}
          error={formik.touched[`${type}Occupation`] && Boolean(formik.errors[`${type}Occupation`])}
          helperText={formik.touched[`${type}Occupation`] && formik.errors[`${type}Occupation`]}
          fullWidth
          size="small"
          disabled={formik.isSubmitting || !isEditable.value}
        />
      </Grid>

      <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
        <ShakingTextField
          error={formik.touched[`${type}ContactNo`] && Boolean(formik.errors[`${type}ContactNo`])}
        >
          <PhoneInput
            name={`${type}ContactNo`}
            value={formik.values[`${type}ContactNo`] || ''}
            label="Mobile No."
            onChange={(value) => {
              formik.setFieldValue(`${type}ContactNo`, value);
              formik.validateField(`${type}ContactNo`);
            }}
            error={formik.touched[`${type}ContactNo`] && Boolean(formik.errors[`${type}ContactNo`])}
            helperText={formik.touched[`${type}ContactNo`] && formik.errors[`${type}ContactNo`]}
            disabled={formik.isSubmitting || !isEditable.value}
          />
        </ShakingTextField>
      </Grid>

      <Grid size={{ xs: 12 }}>
        <FamilyAddress type={type} formik={formik} disabled={formik.isSubmitting || !isEditable.value} />
      </Grid>
    </SectionCard>
  );
};

function RenderFamilyInformation(props: any) {
  const { formik, isMainForm, saveFamily } = props;
  return (
    <Box sx={{ width: '100%' }}>
      <FamilyMemberSection
        type="father"
        title="Father Details"
        formik={formik}
        isMainForm={isMainForm}
        saveFamily={saveFamily}
      />
      <FamilyMemberSection
        type="mother"
        title="Mother Details"
        formik={formik}
        isMainForm={isMainForm}
        saveFamily={saveFamily}
      />
      <FamilyMemberSection
        type="spouse"
        title="Spouse Details"
        formik={formik}
        isMainForm={isMainForm}
        saveFamily={saveFamily}
      />
    </Box>
  );
}

export const FamilyFields: FieldsType[] = [
  {
    type: 'text',
    label: 'Father Name',
    name: 'fatherName',
    renderComp(props: any) {
      return <RenderFamilyInformation {...props} />;
    },
  },
];
