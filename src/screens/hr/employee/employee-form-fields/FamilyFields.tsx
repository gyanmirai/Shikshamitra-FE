import type { FormikProps } from 'formik';

import { useBoolean } from 'src/hooks/use-boolean';
import PhoneInput from 'src/components/phone-input';
import ShakingTextField from 'src/components/shaking-text-field';
import CityComponent from 'src/components/stardard-address/city-component';
import StateComponent from 'src/components/stardard-address/state-component';
import CountryComponent from 'src/components/stardard-address/country-component';
import { Box, Grid, Checkbox, TextField, FormControlLabel } from '@mui/material';

import { CardActions, SectionCard } from './InformationFields';
import { profileCardActions, type SaveProfileCard } from './profile-card-actions';

import type { FieldsType } from './types';
import type { staffAddressInitialValues } from '../personal-info-initial-values';

import type { familyInformationInitialValues } from '../employee-form-initial-values';

type FamilyValues = ReturnType<typeof familyInformationInitialValues> & Partial<StaffAddress>;
type FamilyForm = FormikProps<FamilyValues>;
type FamilyProps = {
  formik: FamilyForm;
  isMainForm: boolean;
  saveProfileCard?: SaveProfileCard;
  staffAddress?: Partial<StaffAddress>;
};

const fieldMessage = (value: unknown) => (typeof value === 'string' ? value : undefined);

const pincodeInputProps = {
  maxLength: 6,
  inputMode: 'numeric',
  pattern: '[0-9]*',
} as const;

const setPincodeFieldValue = (formik: FamilyForm, fieldName: string, rawValue: string) => {
  const value = rawValue.replace(/\D/g, '');
  if (value.length <= 6) {
    formik.setFieldValue(fieldName, value);
    formik.validateField(fieldName);
  }
};

type StaffAddress = ReturnType<typeof staffAddressInitialValues>;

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
  staffAddress,
}: {
  type: FamilyMember;
  staffAddress?: Partial<StaffAddress>;
  formik: FamilyForm;
  disabled: boolean;
}) {
  const copyField = copyFields[type];
  const address1 = `${type}Address1` as const;
  const address2 = `${type}Address2` as const;
  const address3 = `${type}Address3` as const;
  const country = `${type}Country` as const;
  const state = `${type}State` as const;
  const city = `${type}City` as const;
  const pinCode = `${type}PinCode` as const;
  const isSameAsEmployeeAddress =
    Boolean(staffAddress) &&
    staffAddress?.addressLine1 === formik?.values?.[address1] &&
    staffAddress?.addressLine2 === formik?.values?.[address2] &&
    staffAddress?.addressLine3 === formik?.values?.[address3] &&
    staffAddress?.country?.name === formik?.values?.[country]?.name &&
    staffAddress?.state?.name === formik?.values?.[state]?.name &&
    staffAddress?.city?.name === formik?.values?.[city]?.name &&
    staffAddress?.pincode === formik?.values?.[pinCode];
  return (
    <Grid container spacing={3}>
      <Grid size={{ xs: 12 }}>
        <FormControlLabel
          disabled={disabled || !staffAddress}
          control={
            <Checkbox
              checked={isSameAsEmployeeAddress}
              onChange={(e) => {
                const isChecked = e.target.checked;
                formik.setFieldValue(copyField, isChecked);

                if (isChecked && staffAddress) {
                  formik.setFieldValue(address1, staffAddress.addressLine1);
                  formik.setFieldValue(address2, staffAddress.addressLine2);
                  formik.setFieldValue(address3, staffAddress.addressLine3);
                  formik.setFieldValue(country, staffAddress.country);
                  formik.setFieldValue(state, staffAddress.state);
                  formik.setFieldValue(city, staffAddress.city);
                  formik.setFieldValue(pinCode, staffAddress.pincode);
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
          helperText={formik.touched[country] && fieldMessage(formik.errors[country])}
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
          helperText={formik.touched[state] && fieldMessage(formik.errors[state])}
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
          helperText={formik.touched[city] && fieldMessage(formik.errors[city])}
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
  staffAddress,
  formik,
  isMainForm,
  saveProfileCard,
}: {
  type: FamilyMember;
  staffAddress?: Partial<StaffAddress>;
  title: string;
  formik: FamilyForm;
  isMainForm: boolean;
  saveProfileCard?: SaveProfileCard;
}) => {
  const isEditable = useBoolean(!!isMainForm);
  return (
    <SectionCard
      title={title}
      headerContent={
        !isMainForm &&
        saveProfileCard && (
          <CardActions
            isEdit={isEditable}
            isLoading={formik.isSubmitting}
            {...profileCardActions(
              formik,
              Object.keys(formik.values).filter((field): field is keyof FamilyValues =>
                field.startsWith(type)
              ),
              saveProfileCard
            )}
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
        <FamilyAddress
          type={type}
          formik={formik}
          staffAddress={isMainForm ? formik.values : staffAddress}
          disabled={formik.isSubmitting || !isEditable.value}
        />
      </Grid>
    </SectionCard>
  );
};

function RenderFamilyInformation(props: FamilyProps) {
  const { formik, isMainForm, saveProfileCard, staffAddress } = props;
  return (
    <Box sx={{ width: '100%' }}>
      <FamilyMemberSection
        type="father"
        title="Father Details"
        formik={formik}
        isMainForm={isMainForm}
        saveProfileCard={saveProfileCard}
        staffAddress={staffAddress}
      />
      <FamilyMemberSection
        type="mother"
        title="Mother Details"
        formik={formik}
        isMainForm={isMainForm}
        saveProfileCard={saveProfileCard}
        staffAddress={staffAddress}
      />
      <FamilyMemberSection
        type="spouse"
        title="Spouse Details"
        formik={formik}
        isMainForm={isMainForm}
        saveProfileCard={saveProfileCard}
        staffAddress={staffAddress}
      />
    </Box>
  );
}

export const FamilyFields: FieldsType[] = [
  {
    type: 'text',
    label: 'Father Name',
    name: 'fatherName',
    renderComp(props: FamilyProps) {
      return <RenderFamilyInformation {...props} />;
    },
  },
];
