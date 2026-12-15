import * as Yup from 'yup';
import dayjs, { type ConfigType } from 'dayjs';

import { getAnnouncementAcademicYearBounds } from './announcementDateTime';

import type { AnnouncementAcademicYearDates } from './announcementDateTime';

export const schoolWiseValidationSchema = (
  academicYear: AnnouncementAcademicYearDates | null | undefined,
  intent: 'draft' | 'schedule' = 'schedule'
) => {
  const bounds = getAnnouncementAcademicYearBounds(academicYear);
  const optionalDateTime = (label: string) =>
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
        return (
          (!time.isBefore(bounds.start) && !time.isAfter(bounds.end)) ||
          context.createError({ message: 'Select a date and time within the academic year' })
        );
      });

  const publishAt = optionalDateTime('publish date and time');
  const dueAt = optionalDateTime('due date and time').test(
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
    priorityId: Yup.string().required('Select a priority'),
    audienceMode: Yup.string()
      .oneOf(['AutoGroup', 'CustomGroup'])
      .required('Choose an audience mode')
      .test('selected-audience', (value, context) => {
        if (value === 'AutoGroup' && !context.parent.autoGroup?.roles?.length)
          return context.createError({ message: 'Select Parents, Staff, or Students' });
        if (
          value === 'CustomGroup' &&
          !context.parent.audience?.some((item: { kind?: string }) => item.kind === 'group')
        )
          return context.createError({ message: 'Select at least one saved group' });
        return true;
      }),
    description: Yup.string().test(
      'message',
      'Enter a message or choose a template',
      (value, context) =>
        Boolean(context.parent.templateId || value?.replace(/<[^>]*>|&nbsp;/g, '').trim())
    ),
    startDate: publishAt
      .required('Publish date and time is required')
      .test(
        'current-or-future',
        'Publish date and time must be now or in the future',
        (value) => !value || !dayjs(value).isValid() || !dayjs(value).isBefore(dayjs(), 'minute')
      ),
    endDate: dueAt.required('Due date and time is required'),
    notification_preferences: Yup.array()
      .of(Yup.string())
      .min(1, 'Select at least one delivery channel')
      .required('Select at least one delivery channel'),
  });
};
