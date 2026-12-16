import dayjs from 'dayjs';
import * as yup from 'yup';

export const maintenanceValidationSchema = yup.object().shape({
  serviceDate: yup
    .mixed()
    .required('Service Date is required')
    .test(
      'is-valid-dayjs',
      'Service Date must be a valid date',
      (value) => value && dayjs(value as dayjs.Dayjs).isValid()
    )
    .test(
      'not-future',
      'Service Date cannot be in the future',
      (value) => !value || !dayjs(value as dayjs.Dayjs).isAfter(dayjs(), 'day')
    ),
  serviceType: yup
    .array()
    .of(yup.string().required('Service Type is required'))
    .min(1, 'At least one Service Type is required')
    .test(
      'combined-name-length',
      'Selected service names are too long for one record. Record some services separately.',
      (services) => !services || services.join(', ').length <= 200
    ),
  serviceCost: yup.string().matches(/^\d+(?:\.\d{1,2})?$|^\.\d{1,2}$/, {
    message: 'Enter a non-negative service cost with up to two decimal places.',
    excludeEmptyString: true,
  }),
  nextServiceDate: yup
    .mixed()
    .nullable()
    .test(
      'is-valid-dayjs-or-null',
      'Next Service Date must be a valid date',
      (value) => !value || dayjs(value as dayjs.Dayjs).isValid()
    )
    .test(
      'not-past-if-set',
      'Next Service Date cannot be in the past',
      (value) => !value || !dayjs(value as dayjs.Dayjs).isBefore(dayjs(), 'day')
    ),
});
