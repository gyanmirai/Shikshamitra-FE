import dayjs from 'dayjs';
import * as Yup from 'yup';

const mobileDigits = (value: string) => value.replace(/\s/g, '').replace(/^\+91/, '');
const mobileNumber = Yup.string().test(
  'mobile-format',
  'Enter a 10-digit mobile number starting with 6, 7, 8 or 9',
  (value) => !value || /^[6-9]\d{9}$/.test(mobileDigits(value))
);

export const staffContactFields = {
  firstName: Yup.string()
    .trim()
    .required('First name is required')
    .max(256, 'First name must be 256 characters or fewer'),
  lastName: Yup.string()
    .trim()
    .required('Last name is required')
    .max(256, 'Last name must be 256 characters or fewer'),
  email: Yup.string()
    .required('Email is required')
    .matches(/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/, 'Enter a valid email address')
    .max(256, 'Email must be 256 characters or fewer'),
  mobileNo: mobileNumber.required('Primary mobile number is required'),
  secondaryMobileNo: mobileNumber
    .nullable()
    .test(
      'unique',
      'Enter a different mobile number or leave the secondary number blank',
      (value, { parent }) =>
        !value || !parent.mobileNo || mobileDigits(value) !== mobileDigits(parent.mobileNo)
    ),
};

// The directory uses Dayjs values and onboarding stores joining dates as ISO calendar strings.
const calendarDate = (value: unknown) => {
  const date = dayjs(value as dayjs.ConfigType);
  if (!value || !date.isValid()) return null;
  if (typeof value === 'string' && date.format('YYYY-MM-DD') !== value) return null;
  return date;
};

export const birthDate = Yup.mixed()
  .nullable()
  .test('birth-date', (value, context) => {
    if (value == null) return true;
    const date = calendarDate(value);
    if (!date) return context.createError({ message: 'Enter a valid date of birth' });
    if (date.isBefore('1947-01-01', 'day')) {
      return context.createError({ message: 'Enter a date of birth on or after 1 January 1947' });
    }
    return (
      date.isBefore(dayjs(), 'day') ||
      context.createError({ message: 'Date of birth must be before today' })
    );
  });

export const joiningDate = Yup.mixed()
  .required('Date of joining is required')
  .test('joining-date', (value, context) => {
    if (!value) return context.createError({ message: 'Date of joining is required' });
    const date = calendarDate(value);
    if (!date) return context.createError({ message: 'Enter a valid date of joining' });
    if (date.isAfter(dayjs().add(1, 'year'), 'day')) {
      return context.createError({
        message: 'Date of joining cannot be more than 1 year in the future',
      });
    }
    const dob = calendarDate(context.parent.dob);
    if (dob && dob.isBefore(dayjs(), 'day') && date.isBefore(dob.add(18, 'year'), 'day')) {
      return context.createError({
        message: 'Staff must be at least 18 years old at the time of joining',
      });
    }
    return true;
  });
