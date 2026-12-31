import type { Dayjs } from 'dayjs';

import dayjs from 'dayjs';
import * as Yup from 'yup';

import {
  MIN_CHAPTER_NUMBER,
  MAX_CHAPTER_NUMBER,
  CHAPTER_NUMBER_RANGE_MESSAGE,
  CHAPTER_NUMBER_INTEGER_MESSAGE,
  CHAPTER_NUMBER_REQUIRED_MESSAGE,
} from './chapterNumber';

import type { IChapterFormValues } from './type';

export const getChapterValidationSchema = (
  currentYear: { startDate: string; endDate: string },
  existingChapters: Array<{ chapterNumber: number; id: string }> = [],
  editingChapterId?: string,
  savedDates?: Pick<IChapterFormValues, 'startDate' | 'endDate'>
) =>
  Yup.object({
    chapterNo: Yup.number()
      .transform((value, originalValue) => (originalValue === '' ? undefined : value))
      .typeError(CHAPTER_NUMBER_INTEGER_MESSAGE)
      .integer(CHAPTER_NUMBER_INTEGER_MESSAGE)
      .min(MIN_CHAPTER_NUMBER, CHAPTER_NUMBER_RANGE_MESSAGE)
      .max(MAX_CHAPTER_NUMBER, CHAPTER_NUMBER_RANGE_MESSAGE)
      .required(CHAPTER_NUMBER_REQUIRED_MESSAGE)
      .test('unique-chapter-no', 'This Chapter Number is already used', (value) => {
        if (value === undefined || value === null) return true;
        return !existingChapters.some(
          (ch) => ch.chapterNumber === Number(value) && ch.id !== editingChapterId
        );
      }),
    chapterName: Yup.string()
      .trim()
      .required('Chapter Name is required')
      .min(3, 'minimum 3 character required'),
    unitName: Yup.string().max(128, 'Unit name must be 128 characters or less'),
    termName: Yup.string().max(128, 'Term name must be 128 characters or less'),
    estimatedTeachingDays: Yup.number()
      .nullable()
      .transform((value, originalValue) => (originalValue === '' ? null : value))
      .min(0, 'Teaching days cannot be negative'),
    estimatedPeriods: Yup.number()
      .nullable()
      .transform((value, originalValue) => (originalValue === '' ? null : value))
      .min(0, 'Periods cannot be negative'),
    revisionDays: Yup.number()
      .nullable()
      .transform((value, originalValue) => (originalValue === '' ? null : value))
      .min(0, 'Revision days cannot be negative'),
    bufferDays: Yup.number()
      .nullable()
      .transform((value, originalValue) => (originalValue === '' ? null : value))
      .min(0, 'Buffer days cannot be negative'),
    healthScore: Yup.number()
      .nullable()
      .transform((value, originalValue) => (originalValue === '' ? 0 : value))
      .min(0, 'Health score cannot be below 0')
      .max(100, 'Health score cannot be above 100'),
    questionCount: Yup.number()
      .nullable()
      .transform((value, originalValue) => (originalValue === '' ? 0 : value))
      .min(0, 'Question count cannot be negative'),
    marksWeightage: Yup.number()
      .nullable()
      .transform((value, originalValue) => (originalValue === '' ? null : value))
      .min(0, 'Marks weightage cannot be negative'),
    startDate: Yup.mixed<string | Date | Dayjs>()
      .nullable()
      .required('Start Date is required')
      .test(
        'is-valid-dayjs',
        'Expected Start Date for all Division must be a valid date',
        (value) => !value || dayjs(value).isValid()
      )
      .test(
        'min-date',
        `Start Date must be on or after ${dayjs(currentYear.startDate).format('DD/MM/YYYY')} (academic year start)`,
        (value) => !value || !dayjs(value).isBefore(dayjs(currentYear.startDate), 'day')
      )
      .test(
        'max-date',
        `Start Date must be on or before ${dayjs(currentYear.endDate).format('DD/MM/YYYY')} (academic year end)`,
        (value) => !value || !dayjs(value).isAfter(dayjs(currentYear.endDate), 'day')
      )
      .test(
        'no-past-date',
        'Start Date cannot be in the past',
        (value) =>
          !value ||
          Boolean(savedDates?.startDate && dayjs(value).isSame(savedDates.startDate, 'day')) ||
          !dayjs(value).isBefore(dayjs(), 'day')
      ),

    endDate: Yup.mixed<string | Date | Dayjs>()
      .nullable()
      .required('End Date is required')
      .test(
        'is-valid-dayjs',
        'Expected End Date for all Division must be a valid date',
        (value) => !value || dayjs(value).isValid()
      )
      // eslint-disable-next-line func-names
      .test('is-after-start-date', 'End Date cannot be before Start Date', function (value) {
        const { startDate } = this.parent;
        if (!value || !startDate) return true;
        return !dayjs(value).isBefore(dayjs(startDate), 'day');
      })
      .test(
        'no-past-date',
        'End Date cannot be in the past',
        (value) =>
          !value ||
          Boolean(savedDates?.endDate && dayjs(value).isSame(savedDates.endDate, 'day')) ||
          !dayjs(value).isBefore(dayjs(), 'day')
      )
      .test(
        'min-date',
        `End Date must be on or after ${dayjs(currentYear.startDate).format('DD/MM/YYYY')} (academic year start)`,
        (value) => !value || !dayjs(value).isBefore(dayjs(currentYear.startDate), 'day')
      )
      .test(
        'max-date',
        `End Date must be on or before ${dayjs(currentYear.endDate).format('DD/MM/YYYY')} (academic year end)`,
        (value) => !value || !dayjs(value).isAfter(dayjs(currentYear.endDate), 'day')
      ),
  });
