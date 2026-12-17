import dayjs from 'dayjs';
import * as Yup from 'yup';

export const eventAndHolidayValidationSchema = Yup.object().shape({
  name: Yup.string().trim().required('Enter a name for the event or holiday.'),
  startDate: Yup.date()
    .typeError('Enter a valid start date in DD-MM-YYYY format.')
    .required('Select a start date.'),
  endDate: Yup.date()
    .typeError('Enter a valid end date in DD-MM-YYYY format.')
    .required('Select an end date.')
    .test(
      'date-order',
      'Select an end date on or after the start date.',
      (end, { parent }) => !parent.startDate || !dayjs(end).isBefore(parent.startDate, 'day')
    ),
  reason: Yup.string().trim().required('Enter a description.'),
  documentSize: Yup.number().required('Document size is required'),
});
