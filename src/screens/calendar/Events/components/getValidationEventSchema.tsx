import type { Dayjs } from 'dayjs';

import dayjs from 'dayjs';
import * as Yup from 'yup';
import isSameOrAfter from 'dayjs/plugin/isSameOrAfter';
import isSameOrBefore from 'dayjs/plugin/isSameOrBefore';

import { isMeetingLink } from './event-fields';

dayjs.extend(isSameOrAfter);
dayjs.extend(isSameOrBefore);

const formatDate = (value: dayjs.Dayjs | null) =>
  value && value.isValid() ? value.format('DD/MM/YYYY') : '-';

const isValidClock = (value: unknown): value is Dayjs => dayjs.isDayjs(value) && value.isValid();

export const eventAnnouncementValidationSchema = (currentYear: {
  startDate: string | Date | import('dayjs').Dayjs;
  endDate: string | Date | import('dayjs').Dayjs;
}) => {
  const academicStart = currentYear?.startDate ? dayjs(currentYear.startDate) : null;
  const academicEnd = currentYear?.endDate ? dayjs(currentYear.endDate) : null;

  return Yup.object().shape({
    id: Yup.string().nullable(), // not required for creation
    title: Yup.string().required('Title is required'),
    description: Yup.string(),
    type: Yup.string().required('Event Type is required'),
    audience: Yup.array()
      .of(
        Yup.string()
          .trim()
          .min(1, 'Audience cannot be empty')
          .matches(/^[a-zA-Z0-9\s\-_]+$/, 'Audience contains invalid characters')
      )
      .min(1, 'At least one audience is required')
      .required('Audience is required'),
    // classes: Yup.array()
    //   .of(Yup.string())
    //   .min(1, 'At least one class must be selected')
    //   .required('Classes are required'),
    // divisions: Yup.array()
    //   .of(Yup.string())
    //   .min(1, 'At least one division must be selected')
    //   .required('Divisions are required'),

    startDate: Yup.mixed().when('isMeeting', {
      is: (isMeeting: boolean) => !isMeeting,
      then: (schema) =>
        schema
          .required('Start Date-Time is required')
          .test(
            'is-valid-dayjs',
            'Start Date-Time must be a valid date',
            (value) => value && dayjs(value as Dayjs).isValid()
          )
          .test(
            'min-date',
            () => `Start Date-Time must be on or after ${formatDate(academicStart)}`,
            (value) =>
              !academicStart ||
              !academicStart.isValid() ||
              (value && dayjs(value as Dayjs).isSameOrAfter(academicStart, 'day'))
          )
          .test(
            'max-date',
            () => `Start Date-Time must be on or before ${formatDate(academicEnd)}`,
            (value) =>
              !academicEnd ||
              !academicEnd.isValid() ||
              (value && dayjs(value as Dayjs).isSameOrBefore(academicEnd, 'day'))
          ),
      otherwise: (schema) => schema.nullable(),
    }),

    endDate: Yup.mixed().when('isMeeting', {
      is: (isMeeting: boolean) => !isMeeting,
      then: (schema) =>
        schema
          .required('End Date-Time is required')
          .test(
            'is-valid-dayjs',
            'End Date-Time must be a valid date',
            (value) => value && dayjs(value as Dayjs).isValid()
          )
          .test(
            'is-after-start-date',
            'End Date-Time must be after Start Date-Time',
            // eslint-disable-next-line func-names
            function (value) {
              const { startDate } = this.parent;
              if (!value || !startDate) return true;
              return dayjs(value as Dayjs).isAfter(dayjs(startDate));
            }
          ),
      otherwise: (schema) => schema.nullable(),
    }),

    link: Yup.string().url('Must be a valid URL').nullable(),

    attachment: Yup.mixed<File | { url?: string }>()
      .nullable()
      .test('fileSize', 'Upload a non-empty poster up to 5 MB', (file) => {
        if (!file || !(file instanceof File)) return true;
        return file.size > 0 && file.size <= 5 * 1024 * 1024;
      })
      .test('fileType', 'Upload a PNG, JPEG or PDF poster', (file) => {
        if (!(file instanceof File)) return true;
        if (file.type === 'application/pdf') return /\.pdf$/i.test(file.name);
        if (file.type === 'image/png') return /\.png$/i.test(file.name);
        return ['image/jpeg', 'image/jpg'].includes(file.type) && /\.jpe?g$/i.test(file.name);
      }),

    eventMode: Yup.string()
      .oneOf(['offline', 'online'], 'Invalid event mode')
      .required('Event mode is required'),

    onlineLink: Yup.string().when('eventMode', {
      is: 'online',
      then: (schema) =>
        schema
          .trim()
          .required('Online link is required for online events')
          .test(
            'meeting-link',
            'Enter an HTTP or HTTPS meeting link without embedded credentials',
            isMeetingLink
          ),
      otherwise: (schema) => schema.nullable(),
    }),

    venue: Yup.string().when('eventMode', {
      is: 'offline',
      then: (schema) => schema.trim().required('Venue is required for offline events'),
      otherwise: (schema) => schema.nullable(),
    }),

    active: Yup.number().nullable(),
    createdBy: Yup.string().nullable(),
    createdOn: Yup.mixed().nullable(),
    status: Yup.number().required('Status is required'),

    meetingDate: Yup.mixed<string | Date | import('dayjs').Dayjs>().when('isMeeting', {
      is: (isMeeting: boolean) => isMeeting,
      then: (schema) =>
        schema
          .required('Meeting date is required')
          .test(
            'is-valid-dayjs',
            'Meeting date must be valid',
            (value) => Boolean(value) && dayjs(value).isValid()
          ),
      otherwise: (schema) => schema.nullable(),
    }),
    // meetingTime: Yup.mixed().when('type', {
    //   is: 'meeting',
    //   then: (schema) => schema.required('Meeting time is required'),
    //   otherwise: (schema) => schema.nullable(),
    // }),
    startTime: Yup.mixed()
      .nullable()

      // eslint-disable-next-line func-names
      .test('start-before-end', 'Start Time must be before End Time', function (value) {
        const { endTime, isMeeting } = this.parent;
        if (isMeeting && !value) {
          return this.createError({ message: 'Start Time is required' });
        }
        if (!isMeeting) return true;
        if (!isValidClock(value)) return this.createError({ message: 'Enter a valid Start Time' });
        return !isValidClock(endTime) || value.format('HH:mm') < endTime.format('HH:mm');
      }),
    endTime: Yup.mixed()
      .nullable()

      // eslint-disable-next-line func-names
      .test('end-after-start', 'End Time must be after Start Time', function (value) {
        const { startTime, isMeeting } = this.parent;
        if (isMeeting && !value) {
          return this.createError({ message: 'End Time is required' });
        }
        if (!isMeeting) return true;
        if (!isValidClock(value)) return this.createError({ message: 'Enter a valid End Time' });
        return !isValidClock(startTime) || value.format('HH:mm') > startTime.format('HH:mm');
      }),
    isRecurring: Yup.boolean().when('isMeeting', {
      is: (isMeeting: boolean) => isMeeting,
      then: (schema) => schema,
      otherwise: (schema) => schema.nullable(),
    }),

    repeatFrequency: Yup.string().when(['isMeeting', 'isRecurring'], {
      is: (isMeeting: boolean, isRecurring: boolean) => isMeeting && isRecurring === true,
      then: (schema) => schema.required('Repeat frequency is required'),
      otherwise: (schema) => schema.nullable(),
    }),

    repeatUntil: Yup.mixed().when(['isMeeting', 'isRecurring'], {
      is: (isMeeting: boolean, isRecurring: boolean) => isMeeting && isRecurring === true,
      then: (schema) =>
        schema
          .required('Repeat until date is required')
          .test(
            'repeat-range',
            'Last date cannot be before the meeting date',
            (value, { parent }) => dayjs(value as Dayjs).isSameOrAfter(parent.meetingDate, 'day')
          ),
      otherwise: (schema) => schema.nullable(),
    }),

    // Custom recurrence validation
    customInterval: Yup.string().when(['isMeeting', 'isRecurring', 'repeatFrequency'], {
      is: (isMeeting: boolean, isRecurring: boolean, repeatFrequency: string) =>
        isMeeting && isRecurring && repeatFrequency === 'Custom',
      then: (schema) =>
        schema
          .oneOf(['days', 'weeks', 'months'], 'Invalid interval type')
          .required('Repeat Every is required'),
      otherwise: (schema) => schema.nullable(),
    }),

    customIntervalCount: Yup.number().when(['isMeeting', 'isRecurring', 'repeatFrequency'], {
      is: (isMeeting: boolean, isRecurring: boolean, repeatFrequency: string) =>
        isMeeting && isRecurring && repeatFrequency === 'Custom',
      then: (schema) =>
        schema
          .required('Interval count is required')
          .integer()
          .min(1, 'Interval must be at least 1'),
      otherwise: (schema) => schema.nullable(),
    }),

    customDays: Yup.array().when(
      ['isMeeting', 'isRecurring', 'repeatFrequency', 'customInterval'],
      {
        is: (
          isMeeting: boolean,
          isRecurring: boolean,
          repeatFrequency: string,
          customInterval: string
        ) => isMeeting && isRecurring && repeatFrequency === 'Custom' && customInterval === 'weeks',
        then: (schema) =>
          schema
            .of(
              Yup.string().oneOf([
                'Monday',
                'Tuesday',
                'Wednesday',
                'Thursday',
                'Friday',
                'Saturday',
                'Sunday',
              ])
            )
            .min(1, 'At least one day must be selected'),
        otherwise: (schema) => schema.nullable(),
      }
    ),
  });
};
