'use client';

import type { FormikProps } from 'formik';

import { Grid, TextField } from '@mui/material';
import ShakingTextField from 'src/components/shaking-text-field';
import CityComponent from 'src/components/stardard-address/city-component';
import StateComponent from 'src/components/stardard-address/state-component';
import { REGEXP_ONLY_DIGITS, REGEXP_ONLY_DIGITS_AND_CHARS } from 'input-otp';
import CountryComponent from 'src/components/stardard-address/country-component';
import { SectionCard } from 'src/screens/hr/employee/employee-form-fields/InformationFields';

import { IdentityNumberField } from '../employee/employee-form-fields/identity-number-field';

import type { FinalizeFormState } from './finalize-validation';

export function FinalizeIdentification({ formik }: { formik: FormikProps<FinalizeFormState> }) {
  return (
    <SectionCard title="Identification Details">
      <Grid size={{ xs: 12, md: 6.5 }}>
        <ShakingTextField error={formik.touched.adharNo && Boolean(formik.errors.adharNo)}>
          <IdentityNumberField
            label="Aadhaar No. *"
            name="adharNo"
            ariaLabel="Aadhaar number"
            maxLength={12}
            pattern={REGEXP_ONLY_DIGITS}
            groupBy={4}
            value={String(formik.values.adharNo || '')}
            onChange={(val) => {
              formik.setFieldValue('adharNo', val);
              formik.setFieldTouched('adharNo', true, false);
            }}
            onBlur={() => formik.setFieldTouched('adharNo', true, true)}
            error={formik.touched.adharNo && Boolean(formik.errors.adharNo)}
            helperText={formik.touched.adharNo && formik.errors.adharNo}
            pasteTransformer={(s) => s.replace(/\D/g, '').slice(0, 12)}
          />
        </ShakingTextField>
      </Grid>

      <Grid size={{ xs: 12, md: 5.5 }}>
        <ShakingTextField error={formik.touched.panNo && Boolean(formik.errors.panNo)}>
          <IdentityNumberField
            label="PAN No. *"
            name="panNo"
            ariaLabel="PAN number"
            maxLength={10}
            pattern={REGEXP_ONLY_DIGITS_AND_CHARS}
            inputMode="text"
            groupBy={5}
            value={String(formik.values.panNo ?? '').toUpperCase()}
            onChange={(val) => {
              formik.setFieldValue('panNo', val.toUpperCase());
              formik.setFieldTouched('panNo', true, false);
            }}
            onBlur={() => formik.setFieldTouched('panNo', true, true)}
            error={formik.touched.panNo && Boolean(formik.errors.panNo)}
            helperText={formik.touched.panNo && formik.errors.panNo}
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
  );
}
export function FinalizeAddress({ formik }: { formik: FormikProps<FinalizeFormState> }) {
  const form = formik.values;
  return (
    <SectionCard title="Address Details">
      <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
        <ShakingTextField error={formik.touched.address1 && Boolean(formik.errors.address1)}>
          <TextField
            fullWidth
            size="small"
            label="Building No./Flat/House No. *"
            {...formik.getFieldProps('address1')}
            value={form.address1}
            onBlur={(e) => {
              formik.setFieldValue('address1', e.target.value.trim());
              formik.handleBlur(e);
            }}
            error={formik.touched.address1 && Boolean(formik.errors.address1)}
            helperText={formik.touched.address1 && formik.errors.address1}
          />
        </ShakingTextField>
      </Grid>
      <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
        <ShakingTextField error={formik.touched.address2 && Boolean(formik.errors.address2)}>
          <TextField
            fullWidth
            size="small"
            label="Area/Locality/Road Name *"
            {...formik.getFieldProps('address2')}
            value={form.address2}
            onBlur={(e) => {
              formik.setFieldValue('address2', e.target.value.trim());
              formik.handleBlur(e);
            }}
            error={formik.touched.address2 && Boolean(formik.errors.address2)}
            helperText={formik.touched.address2 && formik.errors.address2}
          />
        </ShakingTextField>
      </Grid>
      <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
        <TextField
          fullWidth
          size="small"
          label="Landmark"
          {...formik.getFieldProps('address3')}
          value={form.address3}
        />
      </Grid>
      <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
        <CountryComponent
          value={{ name: form.countryName, isoCode: form.countryIsoCode }}
          onChange={(_e, value) => {
            formik.setFieldValue('stateName', '');
            formik.setFieldValue('stateIsoCode', '');
            formik.setFieldValue('city', '');
            formik.setFieldValue('countryName', value?.name || '');
            formik.setFieldValue('countryIsoCode', value?.isoCode || '');
            formik.setFieldTouched('countryName', true, false);
          }}
          error={formik.touched.countryName && Boolean(formik.errors.countryName)}
          helperText={formik.touched.countryName && formik.errors.countryName}
          textFieldProps={{ name: 'countryName', label: 'Country *' }}
        />
      </Grid>
      <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
        <StateComponent
          value={{ name: form.stateName, isoCode: form.stateIsoCode }}
          countryValue={{ name: form.countryName, isoCode: form.countryIsoCode }}
          onChange={(_e, value) => {
            formik.setFieldValue('city', '');
            formik.setFieldValue('stateName', value?.name || '');
            formik.setFieldValue('stateIsoCode', value?.isoCode || '');
            formik.setFieldTouched('stateName', true, false);
          }}
          error={formik.touched.stateName && Boolean(formik.errors.stateName)}
          helperText={formik.touched.stateName && formik.errors.stateName}
          textFieldProps={{ name: 'stateName', label: 'State *' }}
        />
      </Grid>
      <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
        <CityComponent
          value={{ name: form.city }}
          countryValue={{ name: form.countryName, isoCode: form.countryIsoCode }}
          stateValue={{ name: form.stateName, isoCode: form.stateIsoCode }}
          onChange={(_e, value) => {
            formik.setFieldValue('city', value?.name || '');
            formik.setFieldTouched('city', true, false);
          }}
          error={formik.touched.city && Boolean(formik.errors.city)}
          helperText={formik.touched.city && formik.errors.city}
          textFieldProps={{ name: 'city', label: 'City *' }}
        />
      </Grid>
      <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
        <TextField
          fullWidth
          size="small"
          label="PIN Code"
          {...formik.getFieldProps('pinCode')}
          value={form.pinCode}
          onChange={(e) => {
            const value = e.target.value.replace(/\D/g, '');
            if (value.length <= 6) formik.setFieldValue('pinCode', value);
          }}
          error={formik.touched.pinCode && Boolean(formik.errors.pinCode)}
          helperText={formik.touched.pinCode && formik.errors.pinCode}
          inputProps={{ maxLength: 6, inputMode: 'numeric', pattern: '[0-9]*' }}
        />
      </Grid>
    </SectionCard>
  );
}
