'use client';

import type { UseBooleanReturn } from 'src/hooks/use-boolean';

import dayjs from 'dayjs';
import { useSelector } from 'react-redux';
import { DatePicker } from '@mui/x-date-pickers';
import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import PhoneInput from 'src/components/phone-input';
import { UploadAvatar } from 'src/components/upload';
import ShakingTextField from 'src/components/shaking-text-field';
import { REGEXP_ONLY_DIGITS, REGEXP_ONLY_DIGITS_AND_CHARS } from 'input-otp';
import { EmployeeCastType, EmployeeCastTypeArray } from 'src/enums/employee-cast';
import {
  Box,
  Grid,
  Radio,
  Divider,
  TextField,
  RadioGroup,
  Typography,
  FormControl,
  Autocomplete,
  InputAdornment,
  FormControlLabel,
} from '@mui/material';

import RenderShift from './RenderShift';
import { RenderRole } from './RenderRole';
import { useStaffPhotoInput } from './use-staff-photo-input';
import { IdentityNumberField } from './identity-number-field';
import { SectionCard, CardActions } from './staff-information-card';
import {
  profileCardActions,
  type SaveProfileCard,
  canEditStaffInformation,
} from './profile-card-actions';
import {
  fieldFeedback,
  StaffNameField,
  StaffSelectField,
  StaffAddressFields,
  type StaffInformationForm,
} from './staff-information-inputs';

import type { FieldsType } from './types';

export { SectionCard, CardActions };
const categoryOptions = EmployeeCastTypeArray.map((_, id) => ({ id, label: EmployeeCastType[id] }));
export const EMPLOYEE_CREATION_POLICY_SECTION_TITLE = 'System Policies';
export const EMPLOYEE_CREATION_POLICY_SUMMARY_LABEL =
  'Staff use the applicable school policies automatically. An authorized administrator can assign individual policies later.';

export const shouldDisableEmployeeEmailField = (
  isContactDetailsEditable: boolean,
  editData?: { id?: string | null } | null
) => !isContactDetailsEditable || Boolean(editData?.id);

type StaffInformationProps = {
  formik: StaffInformationForm;
  isMainForm?: boolean;
  saveProfileCard?: SaveProfileCard;
  editData?: {
    id?: string | null;
    roleName?: string | null;
    hasSubsequentEmployment?: boolean;
    isRehire?: boolean;
  } | null;
};

const InformationAllFields = ({
  formik,
  isMainForm,
  saveProfileCard,
  editData = null,
}: StaffInformationProps) => {
  const archived = !!editData?.hasSubsequentEmployment;
  const lockIdentity = archived || !!editData?.isRehire;
  const startEditing = !!isMainForm && !archived;
  const isBasicDetailsEditable = useBoolean(startEditing);
  const { savedPhoto, canUploadPhoto, selectPhoto } = useStaffPhotoInput(
    formik,
    editData?.id || formik.values.employeeId,
    isBasicDetailsEditable.value
  );
  const isContactDetailsEditable = useBoolean(startEditing);
  const canReadIdentification = useSelector(canEditStaffInformation);
  const isIdentificationEditable = useBoolean(startEditing && !lockIdentity);
  const isProfessionalDetailsEditable = useBoolean(startEditing);
  const isAddressDetailsEditable = useBoolean(startEditing);
  const actions = (isEdit: UseBooleanReturn, fields: (keyof StaffInformationForm['values'])[]) =>
    !isMainForm &&
    !archived &&
    saveProfileCard && (
      <CardActions
        isEdit={isEdit}
        isLoading={formik.isSubmitting}
        {...profileCardActions(formik, fields, saveProfileCard)}
      />
    );
  return (
    <Box sx={{ overflowX: 'hidden' }}>
      {lockIdentity && (
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          {archived
            ? 'A later employment period exists. Personal details on this record are read-only.'
            : 'Date of birth, joining date, PAN and Aadhaar are fixed for this employment period.'}
        </Typography>
      )}
      <SectionCard
        title="Basic Details"
        headerContent={actions(isBasicDetailsEditable, [
          'photo',
          'photoFile',
          'firstName',
          'middleName',
          'lastName',
          'shortName',
          'dob',
          'religion',
          'castType',
          'familyCast',
          'maritalStatus',
          'bloodGroup',
          'gender',
        ])}
      >
        <Grid size={{ xs: 12, md: 3, lg: 2.4 }} sx={{ display: 'flex', justifyContent: 'center' }}>
          <UploadAvatar
            onDrop={selectPhoto}
            value={formik.values.photo || savedPhoto.url || ''}
            error={!!formik.errors.photo && (!!formik.touched.photo || formik.submitCount > 0)}
            helperText={
              ((formik.touched.photo || formik.submitCount > 0) && formik.errors.photo) ||
              (!formik.values.photo && savedPhoto.failed ? 'Saved photo unavailable.' : undefined)
            }
            disabled={!canUploadPhoto}
            title={canUploadPhoto ? undefined : 'Profile photo'}
          />
        </Grid>
        <Grid size={{ xs: 12, md: 9, lg: 9.5 }}>
          <Grid container spacing={3}>
            <StaffNameField
              name="firstName"
              formik={formik}
              disabled={!isBasicDetailsEditable.value}
            />
            <StaffNameField
              name="middleName"
              formik={formik}
              disabled={!isBasicDetailsEditable.value}
            />
            <StaffNameField
              name="lastName"
              formik={formik}
              disabled={!isBasicDetailsEditable.value}
            />
            <StaffNameField
              name="shortName"
              formik={formik}
              disabled={!isBasicDetailsEditable.value}
            />
            <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
              <ShakingTextField error={fieldFeedback(formik, 'dob').error}>
                <DatePicker
                  label="Date of Birth *"
                  value={formik.values.dob ?? null}
                  onChange={(value) => {
                    formik.setFieldValue('dob', value);
                  }}
                  disableFuture
                  minDate={dayjs('1947-01-01')}
                  maxDate={dayjs()}
                  disabled={lockIdentity || !isBasicDetailsEditable.value}
                  format="DD-MM-YYYY"
                  slotProps={{
                    textField: {
                      size: 'small',
                      fullWidth: true,
                      ...fieldFeedback(formik, 'dob'),
                    },
                  }}
                />
              </ShakingTextField>
            </Grid>

            <StaffSelectField
              name="religion"
              formik={formik}
              disabled={!isBasicDetailsEditable.value}
            />
            <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
              <ShakingTextField error={fieldFeedback(formik, 'castType').error}>
                <Autocomplete
                  options={categoryOptions}
                  getOptionLabel={(option) => option.label}
                  disabled={!isBasicDetailsEditable.value}
                  value={
                    categoryOptions.find((option) => option.id === formik.values.castType) ?? null
                  }
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      label="Category *"
                      size="small"
                      fullWidth
                      {...fieldFeedback(formik, 'castType')}
                    />
                  )}
                  onChange={(e, value) => {
                    formik.setFieldValue('castType', value?.id ?? '');
                  }}
                />
              </ShakingTextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
              <ShakingTextField error={fieldFeedback(formik, 'familyCast').error}>
                <TextField
                  fullWidth
                  size="small"
                  label="Family Caste *"
                  {...formik.getFieldProps('familyCast')}
                  value={formik.values.familyCast || ''}
                  onChange={(e) => {
                    const value = e?.target?.value?.replace(/[^A-Za-z\s]/g, '') || '';
                    const newName = value ? value.charAt(0).toUpperCase() + value.slice(1) : '';
                    formik.setFieldValue('familyCast', newName);
                  }}
                  onBlur={(e) => {
                    formik.setFieldValue('familyCast', e.target.value.trim());
                    formik.handleBlur(e);
                  }}
                  {...fieldFeedback(formik, 'familyCast')}
                  disabled={!isBasicDetailsEditable.value}
                />
              </ShakingTextField>
            </Grid>
            <StaffSelectField
              name="maritalStatus"
              formik={formik}
              disabled={!isBasicDetailsEditable.value}
            />
            <StaffSelectField
              name="bloodGroup"
              formik={formik}
              disabled={!isBasicDetailsEditable.value}
            />
            <Grid size={{ xs: 12, md: 6 }}>
              <ShakingTextField error={fieldFeedback(formik, 'gender').error}>
                <FormControl
                  disabled={!isBasicDetailsEditable.value}
                  fullWidth
                  sx={{
                    display: 'flex',
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 3,
                  }}
                >
                  <Typography
                    variant="subtitle2"
                    sx={{
                      minWidth: 70,
                      color: (theme) =>
                        formik.touched.gender && formik.errors.gender
                          ? theme.palette.error.main
                          : theme.palette.text.secondary,
                    }}
                  >
                    Gender *
                  </Typography>

                  <RadioGroup
                    row
                    name="gender"
                    value={formik.values.gender ?? ''}
                    onChange={formik.handleChange}
                    sx={{
                      alignItems: 'center',
                    }}
                  >
                    <FormControlLabel
                      value={1}
                      control={<Radio size="small" />}
                      label="Male"
                      sx={{ mr: 2 }}
                    />
                    <FormControlLabel value={2} control={<Radio size="small" />} label="Female" />
                  </RadioGroup>
                </FormControl>
              </ShakingTextField>
            </Grid>
          </Grid>
        </Grid>
      </SectionCard>
      <SectionCard
        title="Contact Information"
        headerContent={actions(isContactDetailsEditable, ['mobileNo', 'secondaryMobileNo'])}
      >
        <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
          <ShakingTextField error={fieldFeedback(formik, 'email').error}>
            <TextField
              fullWidth
              size="small"
              label="Email *"
              {...formik.getFieldProps('email')}
              value={formik.values.email || ''}
              {...fieldFeedback(formik, 'email')}
              disabled={shouldDisableEmployeeEmailField(isContactDetailsEditable.value, editData)}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mr: 0.5 }}>
                      <Iconify icon="mdi-light:email" width={22} color="text.disabled" />
                      <Divider orientation="vertical" flexItem sx={{ height: 20, my: 'auto' }} />
                    </Box>
                  </InputAdornment>
                ),
              }}
            />
          </ShakingTextField>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
          <ShakingTextField error={fieldFeedback(formik, 'mobileNo').error}>
            <PhoneInput
              name="mobileNo"
              value={formik.values.mobileNo || ''}
              onChange={(value) => {
                formik.setFieldValue('mobileNo', value);
                formik.validateField('mobileNo');
              }}
              label="Primary Contact No. *"
              error={fieldFeedback(formik, 'mobileNo').error}
              disabled={!isContactDetailsEditable.value}
              helperText={formik.touched.mobileNo && formik.errors.mobileNo}
              onBlur={formik.handleBlur}
            />
          </ShakingTextField>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
          <PhoneInput
            name="secondaryMobileNo"
            value={formik.values.secondaryMobileNo || ''}
            onChange={(value) => {
              formik.setFieldValue('secondaryMobileNo', value);
            }}
            label="Secondary Contact No. "
            error={fieldFeedback(formik, 'secondaryMobileNo').error}
            disabled={!isContactDetailsEditable.value}
            helperText={formik.touched.secondaryMobileNo && formik.errors.secondaryMobileNo}
            onBlur={formik.handleBlur}
          />
        </Grid>
      </SectionCard>

      {((isMainForm && !editData?.id) || canReadIdentification) && (
        <SectionCard
          title="Identification Details"
          headerContent={!lockIdentity && actions(isIdentificationEditable, ['adharNo', 'panNo'])}
        >
          <Grid size={{ xs: 12, md: 6.5 }}>
            <ShakingTextField error={fieldFeedback(formik, 'adharNo').error}>
              <IdentityNumberField
                label="Aadhaar No. *"
                name="adharNo"
                maxLength={12}
                pattern={REGEXP_ONLY_DIGITS}
                groupBy={4}
                value={String(formik.values.adharNo || '')}
                onChange={(val) => {
                  formik.setFieldValue('adharNo', val);
                }}
                onBlur={() => formik.setFieldTouched('adharNo', true, true)}
                {...fieldFeedback(formik, 'adharNo')}
                disabled={!isIdentificationEditable.value}
                pasteTransformer={(s) => s.replace(/\D/g, '').slice(0, 12)}
              />
            </ShakingTextField>
          </Grid>

          <Grid size={{ xs: 12, md: 5.5 }}>
            <ShakingTextField error={fieldFeedback(formik, 'panNo').error}>
              <IdentityNumberField
                label="PAN No. *"
                name="panNo"
                maxLength={10}
                pattern={REGEXP_ONLY_DIGITS_AND_CHARS}
                inputMode="text"
                groupBy={5}
                value={String(formik.values.panNo ?? '').toUpperCase()}
                onChange={(val) => {
                  formik.setFieldValue('panNo', val.toUpperCase());
                }}
                onBlur={() => formik.setFieldTouched('panNo', true, true)}
                {...fieldFeedback(formik, 'panNo')}
                disabled={!isIdentificationEditable.value}
                pasteTransformer={(s) =>
                  s
                    .replace(/[^A-Za-z0-9]/g, '')
                    .toUpperCase()
                    .slice(0, 10)
                }
              />
            </ShakingTextField>
          </Grid>
        </SectionCard>
      )}

      <SectionCard
        title="Professional Details"
        headerContent={actions(isProfessionalDetailsEditable, [
          'dateOfJoining',
          'employeeGroup',
          'department',
          'role',
        ])}
      >
        <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
          <ShakingTextField error={fieldFeedback(formik, 'dateOfJoining').error}>
            <DatePicker
              label="Date of Joining *"
              value={formik.values.dateOfJoining ?? null}
              onChange={(value) => formik.setFieldValue('dateOfJoining', value)}
              format="DD-MM-YYYY"
              maxDate={dayjs().add(1, 'year')}
              disabled={lockIdentity || !isProfessionalDetailsEditable.value}
              slotProps={{
                textField: {
                  size: 'small',
                  fullWidth: true,
                  ...fieldFeedback(formik, 'dateOfJoining'),
                },
              }}
            />
          </ShakingTextField>
        </Grid>
        <StaffSelectField
          name="employeeGroup"
          formik={formik}
          disabled={!isProfessionalDetailsEditable.value}
        />
        <StaffNameField
          name="department"
          formik={formik}
          disabled={!isProfessionalDetailsEditable.value}
        />
        <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
          <RenderRole currentRoleName={editData?.roleName} formik={formik} disabled={!isProfessionalDetailsEditable.value} />
        </Grid>
        <Grid
          size={{ xs: 12, sm: 6, md: 6, lg: 4.5 }}
          sx={{ pb: formik.touched.shift && formik.errors.shift ? 3 : 0 }}
        >
          {!formik.values.employeeId ? (
            <RenderShift formik={formik} disabled={!isProfessionalDetailsEditable.value} />
          ) : (
            <TextField
              label="Work schedule"
              value="Manage shifts from the employee Work Schedule section"
              size="small"
              fullWidth
              slotProps={{ input: { readOnly: true } }}
            />
          )}
        </Grid>
      </SectionCard>

      {!editData?.id && !formik.values.employeeId ? (
        <SectionCard title={EMPLOYEE_CREATION_POLICY_SECTION_TITLE}>
          <Grid size={{ xs: 12 }}>
            <Typography variant="body2" color="text.secondary">
              {EMPLOYEE_CREATION_POLICY_SUMMARY_LABEL}
            </Typography>
          </Grid>
        </SectionCard>
      ) : null}

      <SectionCard
        title="Address Details"
        headerContent={actions(isAddressDetailsEditable, [
          'addressLine1',
          'addressLine2',
          'addressLine3',
          'country',
          'state',
          'city',
          'pincode',
        ])}
      >
        <StaffAddressFields formik={formik} disabled={!isAddressDetailsEditable.value} />
      </SectionCard>
    </Box>
  );
};

export const InformationFields: FieldsType[] = [
  {
    type: 'text',
    label: ' ',
    name: ' ',
    gridProps: { size: { xs: 12, md: 12 } },
    renderComp: (props) => <InformationAllFields {...props} />,
  },
];
