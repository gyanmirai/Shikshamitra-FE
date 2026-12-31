import dayjs from 'dayjs';
import * as Yup from 'yup';
import { parseDateOnly } from 'src/utils/date-only';
import isSameOrAfter from 'dayjs/plugin/isSameOrAfter';
import isSameOrBefore from 'dayjs/plugin/isSameOrBefore';

dayjs.extend(isSameOrAfter);
dayjs.extend(isSameOrBefore);

const formatDate = (value: dayjs.Dayjs | null) =>
  value && value.isValid() ? value.format('DD/MM/YYYY') : '-';

export const holidayValidationSchema = (currentYear: {
  startDate: string | Date | import('dayjs').Dayjs;
  endDate: string | Date | import('dayjs').Dayjs;
}) => {
  const academicStart = parseDateOnly(currentYear?.startDate);
  const academicEnd = parseDateOnly(currentYear?.endDate);

  return Yup.object().shape({
    holidayName: Yup.string().required('Holiday Name is required'),
    holidayTypeId: Yup.string().required('Holiday Type is required'),
    startDate: Yup.mixed<string | Date | import('dayjs').Dayjs>()
      .required('Start Date is required')
      .test('is-valid-dayjs', 'Start Date must be a valid date', (value) =>
        Boolean(parseDateOnly(value))
      )
      .test(
        'min-date',
        () => `Start Date must be on or after ${formatDate(academicStart)}`,
        (value) =>
          !academicStart ||
          !academicStart.isValid() ||
          Boolean(parseDateOnly(value)?.isSameOrAfter(academicStart, 'day'))
      )
      .test(
        'max-date',
        () => `Start Date must be on or before ${formatDate(academicEnd)}`,
        (value) =>
          !academicEnd ||
          !academicEnd.isValid() ||
          Boolean(parseDateOnly(value)?.isSameOrBefore(academicEnd, 'day'))
      ),

    endDate: Yup.mixed<string | Date | import('dayjs').Dayjs>()
      .required('End Date is required')
      .test('is-valid-dayjs', 'End Date must be a valid date', (value) =>
        Boolean(parseDateOnly(value))
      )
      // eslint-disable-next-line func-names
      .test('is-after-start-date', 'End Date cannot be before Start Date', function (value) {
        const { startDate } = this.parent;
        if (!value || !startDate) return true;
        const end = parseDateOnly(value);
        const start = parseDateOnly(startDate);
        return Boolean(end && start && end.isSameOrAfter(start, 'day'));
      })
      .test(
        'min-date',
        () => `End Date must be on or after ${formatDate(academicStart)}`,
        (value) =>
          !academicStart ||
          !academicStart.isValid() ||
          Boolean(parseDateOnly(value)?.isSameOrAfter(academicStart, 'day'))
      )
      .test(
        'max-date',
        () => `End Date must be on or before ${formatDate(academicEnd)}`,
        (value) =>
          !academicEnd ||
          !academicEnd.isValid() ||
          Boolean(parseDateOnly(value)?.isSameOrBefore(academicEnd, 'day'))
      ),
  });
};
