import dayjs from 'dayjs';
import { vi, it, expect, describe } from 'vitest';

import {
  finalizeEmployeeFieldsSchema,
  validateFinalizeEmployeeValues,
  applyFinalizeEmployeeValidation,
} from './finalize-validation';

import type { FinalizeFormState } from './finalize-validation';

const validValues = (): FinalizeFormState => ({
  firstName: 'Riya',
  middleName: '',
  lastName: 'Shah',
  dob: dayjs('1990-01-01'),
  gender: '2',
  religion: 0,
  casteType: '0',
  familyCaste: 'General',
  maritalStatus: '0',
  bloodGroup: '',
  email: 'riya@example.com',
  mobileNo: '9876543210',
  secondaryMobileNo: '8876543210',
  panNo: 'ABCDE1234F',
  adharNo: '234567890123',
  doj: '2026-07-26',
  isTeaching: false,
  department: 'Administration',
  designation: 'Coordinator',
  qualification: '',
  identificationMark1: '',
  roleId: 'employee-role',
  shiftId: 'day-shift',
  shiftEffectiveFrom: '2026-11-02',
  academicPermissionStageIds: '',
  address1: 'House 1',
  address2: 'School Road',
  address3: '',
  countryName: 'India',
  countryIsoCode: 'IN',
  stateName: 'Gujarat',
  stateIsoCode: 'GJ',
  city: 'Ahmedabad',
  pinCode: '380001',
  useSubmittedPhoto: true,
  attachResumeAsDocument: true,
});

describe('staff application finalization validation', () => {
  it.each(['023456789012', '123456789012'])('rejects an invalid Aadhaar prefix for %s', async (adharNo) => {
    const errors = await validateFinalizeEmployeeValues({ ...validValues(), adharNo });
    expect(errors.adharNo).toContain('cannot start with 0 or 1');
  });

  it('reports missing values separately from invalid formats', async () => {
    const values = { ...validValues(), firstName: '   ', mobileNo: '', email: '' };
    expect(await validateFinalizeEmployeeValues(values)).toMatchObject({
      firstName: 'First name is required',
      mobileNo: 'Primary mobile number is required',
      email: 'Email is required',
    });
  });

  it('checks calendar dates and age before salary setup', async () => {
    const values = { ...validValues(), dob: dayjs('2004-02-29'), doj: '2022-02-27' };
    expect((await validateFinalizeEmployeeValues(values)).doj).toContain('at least 18');
    values.doj = '2022-02-28';
    expect(await validateFinalizeEmployeeValues(values)).toEqual({});
    values.doj = '2022-02-31';
    expect((await validateFinalizeEmployeeValues(values)).doj).toBe('Enter a valid date of joining');
    values.doj = dayjs().add(1, 'year').add(1, 'day').format('YYYY-MM-DD');
    expect((await validateFinalizeEmployeeValues(values)).doj).toContain('1 year');
    values.dob = dayjs('invalid');
    expect((await validateFinalizeEmployeeValues(values)).dob).toBe('Enter a valid date of birth');
  });

  it('accepts a complete staff record', () => {
    expect(finalizeEmployeeFieldsSchema.isValidSync(validValues(), { abortEarly: false })).toBe(
      true
    );
  });

  it.each([
    ['casteType', ''],
    ['familyCaste', ' '],
    ['panNo', 'abc'],
    ['mobileNo', '123'],
  ] as const)('blocks finalization when %s is invalid', async (field, value) => {
    const values = validValues();
    values[field] = value as never;

    const errors = await validateFinalizeEmployeeValues(values);

    expect(errors[field]).toBeTruthy();
    expect(finalizeEmployeeFieldsSchema.isValidSync(values, { abortEarly: false })).toBe(false);
  });

  it('keeps explicit errors after marking every staff field touched', async () => {
    const values = validValues();
    values.familyCaste = '';
    let renderedErrors = {};
    const setTouched = vi.fn(async () => undefined);
    const setErrors = vi.fn((errors) => {
      renderedErrors = errors;
    });

    await applyFinalizeEmployeeValidation({
      values,
      setTouched,
      setErrors,
    });

    expect(setTouched).toHaveBeenCalledWith(
      expect.objectContaining({ familyCaste: true, casteType: true }),
      false
    );
    expect(setErrors).toHaveBeenCalledWith(
      expect.objectContaining({ familyCaste: 'Family Caste is required' })
    );
    expect(renderedErrors).toMatchObject({ familyCaste: 'Family Caste is required' });
  });
});
