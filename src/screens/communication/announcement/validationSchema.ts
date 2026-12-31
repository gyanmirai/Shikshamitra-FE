import * as Yup from 'yup';
import dayjs, { type ConfigType } from 'dayjs';
import { toChannelValue } from 'src/redux/communication/communicationMappers';
import { CommunicationChannelType } from 'src/redux/communication/communicationTypes';

import { announcementPriorityOptions } from './announcementPriority';
import {
  validateAnnouncementAttachment,
  selectedAnnouncementAttachments,
} from './announcementAttachments';

import {
  getAnnouncementCurrentMinute,
  getAnnouncementAcademicYearBounds,
} from './announcementDateTime';

import type { ISchoolWiseAnnouncement } from './type';
import type { AnnouncementAcademicYearDates } from './announcementDateTime';

export const SMS_UNAVAILABLE_MESSAGE =
  'SMS delivery is currently unavailable. Remove SMS and choose another notification channel.';

export const schoolWiseValidationSchema = (
  academicYear: AnnouncementAcademicYearDates | null | undefined,
  intent: 'draft' | 'schedule' = 'schedule'
) => {
  const bounds = getAnnouncementAcademicYearBounds(academicYear);
  const optionalDateTime = (label: string, futureOnly = false) =>
    Yup.mixed<NonNullable<ConfigType>>()
      .nullable()
      .test(
        'valid-date',
        `Enter a valid ${label}`,
        (value) => value == null || dayjs(value).isValid()
      )
      .test('within-academic-year', (value, context) => {
        if (value == null || !dayjs(value).isValid()) return true;
        if (!bounds)
          return context.createError({
            message: 'Load the academic year dates before setting announcement timing',
          });
        const time = dayjs(value);
        if (time.isBefore(bounds.start) || time.isAfter(bounds.end))
          return context.createError({
            message: 'Select a date and time within the academic year',
          });
        const currentMinute = getAnnouncementCurrentMinute();
        if (time.isBefore(currentMinute.startOf('day')))
          return context.createError({ message: 'Select today or a future date' });
        if (futureOnly ? !time.isAfter(dayjs()) : time.isBefore(currentMinute))
          return context.createError({
            message: futureOnly
              ? 'Choose a due time after the current time'
              : 'Choose the current time or a future time',
          });
        return true;
      });

  const publishAt = optionalDateTime('publish date and time');
  const dueAt = optionalDateTime('due date and time', true).test(
    'after-publication',
    'Due date and time must be after publish date and time',
    (value, context) => {
      const start = context.parent.startDate;
      if (value == null || start == null || !dayjs(start).isValid() || !dayjs(value).isValid())
        return true;

      return dayjs(value).isAfter(dayjs(start));
    }
  );

  const base = Yup.object({
    title: Yup.string()
      .trim()
      .required('Title is required')
      .max(256, 'Use 256 characters or fewer'),
    startDate: publishAt,
    endDate: dueAt,
    attachment: Yup.mixed<NonNullable<ISchoolWiseAnnouncement['attachment']>>()
      .nullable()
      .test('valid-attachments', (value, context) => {
        const invalid = selectedAnnouncementAttachments(value)
          .filter((file): file is File => typeof file !== 'string')
          .map((file) => ({ name: file.name, error: validateAnnouncementAttachment(file) }))
          .find(({ error }) => error);
        return invalid
          ? context.createError({ message: `Check ${invalid.name}. ${invalid.error}` })
          : true;
      }),
    link: Yup.string()
      .trim()
      .url('Enter a valid URL')
      .test(
        'http-link',
        'Enter an HTTP or HTTPS link',
        (value) => !value || /^https?:\/\//i.test(value)
      )
      .optional(),
  });

  if (intent === 'draft') return base;

  return base.shape({
    type: Yup.array().min(1, 'Select an announcement type').required('Select an announcement type'),
    priority: Yup.number()
      .oneOf(
        announcementPriorityOptions.map(({ value }) => value),
        'Select a priority'
      )
      .required('Select a priority'),
    audienceMode: Yup.string()
      .oneOf(['AutoGroup', 'CustomGroup'])
      .required('Choose an audience mode'),
    autoGroup: Yup.mixed()
      .nullable()
      .test(
        'selected-recipients',
        (value, context) =>
          context.parent.audienceMode !== 'AutoGroup' ||
          Boolean((value as { roles?: string[] } | null)?.roles?.length) ||
          context.createError({
            path: 'autoGroup.roles',
            message: 'Select Parents, Staff, or Students',
          })
      ),
    audience: Yup.array().test(
      'selected-groups',
      'Select at least one saved group',
      (value, context) =>
        context.parent.audienceMode !== 'CustomGroup' ||
        Boolean(value?.some((item: { kind?: string }) => item.kind === 'group'))
    ),
    description: Yup.string().test('message', 'Enter an announcement message', (value) =>
      Boolean(value?.replace(/<[^>]*>|&nbsp;|&#160;/gi, '').trim())
    ),
    startDate: publishAt.required('Publish date and time is required'),
    endDate: dueAt.required('Due date and time is required'),
    notification_preferences: Yup.array()
      .of(Yup.string())
      .min(1, 'Select at least one delivery channel')
      .test(
        'sms-available',
        SMS_UNAVAILABLE_MESSAGE,
        (channels) =>
          !channels?.some((channel) => toChannelValue(channel) === CommunicationChannelType.Sms)
      )
      .required('Select at least one delivery channel'),
  });
};
