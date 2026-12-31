import dayjs from 'dayjs';
import * as Yup from 'yup';
import { keyframes } from '@mui/material/styles';
import { CalendarDayStatus } from 'src/enums/academic-calendar';

export const statusColor: Record<number, 'success' | 'warning' | 'default'> = {
  [CalendarDayStatus.Active]: 'success',
  [CalendarDayStatus.Cancelled]: 'default',
  [CalendarDayStatus.Rescheduled]: 'warning',
};

export const closureAudiences = [
  ['notifyTeachers', 'Assigned teachers', 'mdi:account-tie-outline'],
  ['notifyParents', 'Guardians', 'mdi:account-heart-outline'],
  ['notifyStudents', 'Student accounts', 'mdi:school-outline'],
] as const;

export const shakeKeyframes = keyframes`
  0%, 100% { transform: translateX(0); }
  20%, 60% { transform: translateX(-6px); }
  40%, 80% { transform: translateX(6px); }
`;

export const getClosureId = (row: {
  id?: string;
  Id?: string;
  closureId?: string;
  closure_id?: string;
}): string | null => row?.id ?? row?.closureId ?? row?.closure_id ?? row?.Id ?? null;

export const emergencyClosureSchema = Yup.object().shape({
  startDate: Yup.mixed().required('Start date is required'),
  endDate: Yup.mixed()
    .required('End date is required')
    .test(
      'not-before-start',
      'End date cannot be before start date',
      function validateEndDate(value) {
        const { startDate } = this.parent;
        if (!startDate || !value) return true;
        return (
          dayjs(value as string).isSame(dayjs(startDate as string), 'day') ||
          dayjs(value as string).isAfter(dayjs(startDate as string), 'day')
        );
      }
    ),
  startTime: Yup.string().when('hasTimeRange', {
    is: true,
    then: (schema) => schema.required('Start time is required'),
  }),
  endTime: Yup.string().when('hasTimeRange', {
    is: true,
    then: (schema) =>
      schema
        .required('End time is required')
        .test(
          'after-start-time',
          'End time must be after start time',
          function validateEndTime(value) {
            const { startTime } = this.parent;
            if (!startTime || !value) return true;
            return value > startTime;
          }
        ),
  }),
  title: Yup.string().min(3, 'Title must be at least 3 characters').required('Title is required'),
  description: Yup.string().required('Reason/description is required'),
  standardIds: Yup.array().when('appliesToAll', {
    is: false,
    then: (schema) => schema.min(1, 'Select at least one class'),
    otherwise: (schema) => schema,
  }),
});
