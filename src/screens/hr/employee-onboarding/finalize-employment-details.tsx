'use client';

import type { FormikProps } from 'formik';
import type { WorkShift } from 'src/redux/hr/work-shifts-api';

import dayjs from 'dayjs';
import { DatePicker } from '@mui/x-date-pickers';
import { EmployeeGroupType, EmployeeGroupTypeArray } from 'src/enums/employee-group';
import { SectionCard } from 'src/screens/hr/employee/employee-form-fields/InformationFields';
import {
  Grid,
  Select,
  MenuItem,
  TextField,
  InputLabel,
  FormControl,
  FormHelperText,
} from '@mui/material';

import { toDatePickerValue } from './finalize-form-defaults';
import { useFinalizeRoles, FinalizeRoleField } from './finalize-role-field';

import type { FinalizeFormState } from './finalize-validation';

export function FinalizeEmploymentDetails({
  formik,
  roleLookup,
  disabled,
  shiftsData,
  shiftsLoading,
}: {
  formik: FormikProps<FinalizeFormState>;
  roleLookup: ReturnType<typeof useFinalizeRoles>;
  disabled: boolean;
  shiftsData?: { items: WorkShift[]; today: string };
  shiftsLoading: boolean;
}) {
  const form = formik.values;
  return (
    <>
      {' '}
      <SectionCard title="Professional Details">
        <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
          <DatePicker
            name="doj"
            label="Date of Joining *"
            value={formik.values.doj ? dayjs(formik.values.doj) : null}
            onChange={(value) => {
              formik.setFieldValue('doj', value ? value.format('YYYY-MM-DD') : '');
              formik.setFieldTouched('doj', true, false);
            }}
            format="DD-MM-YYYY"
            maxDate={dayjs().add(1, 'year')}
            slotProps={{
              textField: {
                size: 'small',
                fullWidth: true,
                error: formik.touched.doj && Boolean(formik.errors.doj),
                helperText: formik.touched.doj ? formik.errors.doj : '',
              },
            }}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
          <FormControl fullWidth size="small">
            <InputLabel id="fin-emp-group-label">Staff Group *</InputLabel>
            <Select
              labelId="fin-emp-group-label"
              value={formik.values.isTeaching ? '0' : '1'}
              onChange={(e) => formik.setFieldValue('isTeaching', e.target.value === '0')}
              label="Staff Group *"
            >
              {EmployeeGroupTypeArray.map((_, index) => (
                <MenuItem key={index} value={String(index)}>
                  {EmployeeGroupType[index]}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
          <TextField
            fullWidth
            size="small"
            label="Department"
            value={form.department}
            onChange={(e) => {
              const val = e.target.value;
              const newName = val ? val.charAt(0).toUpperCase() + val.slice(1) : '';
              if (/^[A-Za-z ]*$/.test(newName)) formik.setFieldValue('department', newName);
            }}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
          <TextField
            fullWidth
            size="small"
            label="Designation"
            value={form.designation}
            onChange={(e) => formik.setFieldValue('designation', e.target.value)}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
          <TextField
            fullWidth
            size="small"
            label="Qualification"
            value={form.qualification}
            onChange={(e) => formik.setFieldValue('qualification', e.target.value)}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
          <TextField
            fullWidth
            size="small"
            label="Identification Mark"
            value={form.identificationMark1}
            onChange={(e) => formik.setFieldValue('identificationMark1', e.target.value)}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
          <FinalizeRoleField
            lookup={roleLookup}
            value={form.roleId}
            error={formik.touched.roleId ? formik.errors.roleId : undefined}
            disabled={disabled}
            onChange={(value) => {
              formik.setFieldValue('roleId', value);
              formik.setFieldTouched('roleId', true, false);
            }}
            onBlur={() => formik.setFieldTouched('roleId', true)}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 6, lg: 4 }}>
          <FormControl
            fullWidth
            size="small"
            error={formik.touched.shiftId && Boolean(formik.errors.shiftId)}
          >
            <InputLabel id="fin-shift-label">Work shift *</InputLabel>
            <Select
              name="shiftId"
              labelId="fin-shift-label"
              value={form.shiftId}
              onChange={(e) => {
                formik.setFieldValue('shiftId', e.target.value);
                formik.setFieldTouched('shiftId', true, false);
              }}
              label="Work shift *"
              disabled={shiftsLoading}
            >
              {(shiftsData?.items || []).map((shift) => (
                <MenuItem key={shift.id} value={shift.id}>
                  {shift.shiftName}
                </MenuItem>
              ))}
            </Select>
            {formik.touched.shiftId && formik.errors.shiftId && (
              <FormHelperText>{formik.errors.shiftId}</FormHelperText>
            )}
          </FormControl>
        </Grid>
      </SectionCard>
      <SectionCard title="Work Schedule">
        <Grid size={{ xs: 12, sm: 6 }}>
          <DatePicker
            label="Shift effective from"
            format="DD-MM-YYYY"
            value={toDatePickerValue(form.shiftEffectiveFrom)}
            minDate={dayjs(shiftsData?.today)}
            onChange={(value) =>
              formik.setFieldValue('shiftEffectiveFrom', value?.format('YYYY-MM-DD') || '')
            }
            slotProps={{
              textField: {
                required: true,
                size: 'small',
                error: Boolean(
                  formik.touched.shiftEffectiveFrom && formik.errors.shiftEffectiveFrom
                ),
                helperText: formik.touched.shiftEffectiveFrom
                  ? formik.errors.shiftEffectiveFrom
                  : 'Today or a future date, no earlier than joining.',
              },
            }}
          />
        </Grid>
      </SectionCard>
    </>
  );
}
