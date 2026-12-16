'use client';

import type { FormikProps } from 'formik';

import dayjs from 'dayjs';
import { Iconify } from 'src/components/iconify';
import { DatePicker } from '@mui/x-date-pickers';
import PhoneInput from 'src/components/phone-input';
import { ReligionTypeArray } from 'src/enums/religion';
import { HrBloodGroupArray } from 'src/enums/blood-group';
import ShakingTextField from 'src/components/shaking-text-field';
import { MaritalStatusTypeArray } from 'src/enums/marriatal-status';
import { EmployeeCastType, EmployeeCastTypeArray } from 'src/enums/employee-cast';
import { SectionCard } from 'src/screens/hr/employee/employee-form-fields/InformationFields';
import {
  Box,
  Grid,
  Radio,
  Select,
  Divider,
  MenuItem,
  TextField,
  RadioGroup,
  Typography,
  InputLabel,
  FormControl,
  Autocomplete,
  InputAdornment,
  FormHelperText,
  FormControlLabel,
} from '@mui/material';

import type { FinalizeFormState } from './finalize-validation';

export function FinalizePersonalDetails({ formik }: { formik: FormikProps<FinalizeFormState> }) {
  const form = formik.values;
  return (
    <>
      {' '}
      <SectionCard title="Basic Details">
        <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
          <ShakingTextField error={formik.touched.firstName && Boolean(formik.errors.firstName)}>
            <TextField
              fullWidth
              size="small"
              label="First Name *"
              {...formik.getFieldProps('firstName')}
              value={form.firstName}
              onChange={(e) => {
                const val = e.target.value;
                const newName = val ? val.charAt(0).toUpperCase() + val.slice(1) : '';
                if (/^[A-Za-z ]*$/.test(newName)) formik.setFieldValue('firstName', newName);
              }}
              error={formik.touched.firstName && Boolean(formik.errors.firstName)}
              helperText={formik.touched.firstName && formik.errors.firstName}
            />
          </ShakingTextField>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
          <TextField
            fullWidth
            size="small"
            label="Middle Name"
            {...formik.getFieldProps('middleName')}
            value={form.middleName}
            onChange={(e) => {
              const val = e.target.value;
              const newName = val ? val.charAt(0).toUpperCase() + val.slice(1) : '';
              if (/^[A-Za-z ]*$/.test(newName)) formik.setFieldValue('middleName', newName);
            }}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
          <ShakingTextField error={formik.touched.lastName && Boolean(formik.errors.lastName)}>
            <TextField
              fullWidth
              size="small"
              label="Last Name *"
              {...formik.getFieldProps('lastName')}
              value={form.lastName}
              onChange={(e) => {
                const val = e.target.value;
                const newName = val ? val.charAt(0).toUpperCase() + val.slice(1) : '';
                if (/^[A-Za-z ]*$/.test(newName)) formik.setFieldValue('lastName', newName);
              }}
              error={formik.touched.lastName && Boolean(formik.errors.lastName)}
              helperText={formik.touched.lastName && formik.errors.lastName}
            />
          </ShakingTextField>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
          <DatePicker
            label="Date of Birth"
            value={form.dob}
            onChange={(value) => formik.setFieldValue('dob', value)}
            disableFuture
            minDate={dayjs('1947-01-01')}
            format="DD-MM-YYYY"
            slotProps={{
              textField: {
                name: 'dob',
                size: 'small',
                fullWidth: true,
                error: formik.touched.dob && Boolean(formik.errors.dob),
                helperText: formik.touched.dob && formik.errors.dob,
              },
            }}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
          <ShakingTextField error={formik.touched.religion && Boolean(formik.errors.religion)}>
            <FormControl
              fullWidth
              size="small"
              error={formik.touched.religion && Boolean(formik.errors.religion)}
            >
              <InputLabel id="fin-religion-label">Religion *</InputLabel>
              <Select
                name="religion"
                labelId="fin-religion-label"
                value={form.religion ?? ''}
                onChange={(e) => formik.setFieldValue('religion', e.target.value)}
                label="Religion *"
              >
                {ReligionTypeArray.map((option) => (
                  <MenuItem key={option.value} value={option.value}>
                    {option.label}
                  </MenuItem>
                ))}
              </Select>
              {formik.touched.religion && formik.errors.religion && (
                <FormHelperText>{formik.errors.religion}</FormHelperText>
              )}
            </FormControl>
          </ShakingTextField>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
          <Autocomplete
            options={EmployeeCastTypeArray.map((_, index) => ({
              id: index,
              label: EmployeeCastType[index],
            }))}
            getOptionLabel={(option) => option.label}
            value={
              EmployeeCastTypeArray.map((_, index) => ({
                id: index,
                label: EmployeeCastType[index],
              })).find((item) => String(item.id) === form.casteType) || null
            }
            renderInput={(params) => (
              <TextField
                {...params}
                name="casteType"
                label="Category *"
                size="small"
                fullWidth
                error={formik.touched.casteType && Boolean(formik.errors.casteType)}
                helperText={formik.touched.casteType && formik.errors.casteType}
              />
            )}
            onChange={(_e, value) => {
              formik.setFieldValue('casteType', value ? String(value.id) : '');
              formik.setFieldTouched('casteType', true, false);
            }}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
          <ShakingTextField
            error={formik.touched.familyCaste && Boolean(formik.errors.familyCaste)}
          >
            <TextField
              fullWidth
              size="small"
              label="Family Caste *"
              value={form.familyCaste}
              onChange={(e) => {
                const value = e.target.value.replace(/[^A-Za-z\s]/g, '') || '';
                const newName = value ? value.charAt(0).toUpperCase() + value.slice(1) : '';
                formik.setFieldValue('familyCaste', newName);
              }}
              error={formik.touched.familyCaste && Boolean(formik.errors.familyCaste)}
              helperText={formik.touched.familyCaste && formik.errors.familyCaste}
            />
          </ShakingTextField>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
          <FormControl fullWidth size="small">
            <InputLabel id="fin-marital-label">Marital Status</InputLabel>
            <Select
              labelId="fin-marital-label"
              value={form.maritalStatus}
              onChange={(e) => formik.setFieldValue('maritalStatus', e.target.value)}
              label="Marital Status"
            >
              {MaritalStatusTypeArray.map((option) => (
                <MenuItem key={option.value} value={String(option.value)}>
                  {option.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
          <FormControl fullWidth size="small">
            <InputLabel id="fin-blood-label">Blood Group</InputLabel>
            <Select
              labelId="fin-blood-label"
              value={form.bloodGroup}
              onChange={(e) => formik.setFieldValue('bloodGroup', e.target.value)}
              label="Blood Group"
            >
              {HrBloodGroupArray.map((option) => (
                <MenuItem key={option.value} value={String(option.value)}>
                  {option.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <FormControl
            fullWidth
            sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 3 }}
          >
            <Typography variant="subtitle2" sx={{ minWidth: 70, color: 'text.secondary' }}>
              Gender *
            </Typography>
            <RadioGroup
              row
              name="gender"
              value={form.gender}
              onChange={(e) => formik.setFieldValue('gender', e.target.value)}
              sx={{ alignItems: 'center' }}
            >
              <FormControlLabel
                value="1"
                control={<Radio size="small" />}
                label="Male"
                sx={{ mr: 2 }}
              />
              <FormControlLabel value="2" control={<Radio size="small" />} label="Female" />
            </RadioGroup>
          </FormControl>
        </Grid>
      </SectionCard>
      {/* ── Contact Information ── */}
      <SectionCard title="Contact Information">
        <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
          <ShakingTextField error={formik.touched.email && Boolean(formik.errors.email)}>
            <TextField
              fullWidth
              size="small"
              label="Email *"
              {...formik.getFieldProps('email')}
              value={form.email}
              error={formik.touched.email && Boolean(formik.errors.email)}
              helperText={formik.touched.email && formik.errors.email}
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
          <ShakingTextField error={formik.touched.mobileNo && Boolean(formik.errors.mobileNo)}>
            <PhoneInput
              name="mobileNo"
              value={form.mobileNo || ''}
              onChange={(value) => {
                formik.setFieldValue('mobileNo', value);
                formik.validateField('mobileNo');
              }}
              onBlur={formik.handleBlur}
              label="Primary Contact No. *"
              error={formik.touched.mobileNo && Boolean(formik.errors.mobileNo)}
              helperText={formik.touched.mobileNo && formik.errors.mobileNo}
            />
          </ShakingTextField>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
          <PhoneInput
            name="secondaryMobileNo"
            value={form.secondaryMobileNo || ''}
            onChange={(value) => formik.setFieldValue('secondaryMobileNo', value)}
            onBlur={formik.handleBlur}
            label="Secondary Contact No."
            error={formik.touched.secondaryMobileNo && Boolean(formik.errors.secondaryMobileNo)}
            helperText={formik.touched.secondaryMobileNo && formik.errors.secondaryMobileNo}
          />
        </Grid>
      </SectionCard>
    </>
  );
}
