import type { Dayjs } from 'dayjs';
import type {
  PricingModel,
  PricingVersion,
  PricingFeePeriod,
  PricingModelKind,
} from 'src/redux/transport/pricing-model-api';

import dayjs from 'dayjs';
import * as yup from 'yup';
import { GlobalIcons } from 'src/utils/icons';

export const modelChoices = [
  {
    value: 'SchoolFixed',
    label: 'School Fixed',
    icon: GlobalIcons.transportFare,
    description: 'Same fare for every student.',
  },
  {
    value: 'StopBased',
    label: 'Stop-Based',
    icon: GlobalIcons.transportStops,
    description: 'One fare per stop.',
  },
  {
    value: 'DistanceBased',
    label: 'Distance-Based',
    icon: GlobalIcons.transportRoute,
    description: 'One-way distance × rate per km.',
  },
] as const;

export const feePeriods = ['Monthly', 'Quarterly', 'Yearly'] as const;
export const periodLabels: Record<PricingFeePeriod, string> = {
  Monthly: 'month',
  Quarterly: 'quarter',
  Yearly: 'year',
};
export const feePeriodOptions = feePeriods.map((value) => ({ label: value, value }));

export const maxPrice = 9_999_999.99;
const decimalPrice = /^\d+(\.\d{1,2})?$/;

export function isValidPrice(value: string) {
  const amount = value.trim();
  return decimalPrice.test(amount) && Number(amount) > 0 && Number(amount) <= maxPrice;
}
export const formatMoney = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
}).format;

export const modelLabel = (model: PricingModelKind) =>
  modelChoices.find((choice) => choice.value === model)?.label;

export type PricingFormValues = {
  model: PricingModelKind;
  feePeriod: PricingFeePeriod | '';
  effectiveFrom: Dayjs | null;
  amount: string;
  ratePerKm: string;
};

export function getPricingDates(config: PricingModel, latest?: PricingVersion | null) {
  const start = dayjs(config.academicYearStart);
  const maxDate = dayjs(config.academicYearEnd);
  const today = dayjs(config.today);

  if (latest) {
    const lastDate = dayjs(latest.effectiveFrom);
    const minDate = (lastDate.isAfter(today, 'day') ? lastDate : today).add(1, 'day');
    return { minDate, maxDate, initialDate: minDate };
  }
  const initialDate = today.isBefore(start, 'day') ? start : today;
  return {
    minDate: start,
    maxDate,
    initialDate: initialDate.isAfter(maxDate, 'day') ? maxDate : initialDate,
  };
}

export const initialValues = (
  date: Dayjs,
  latest?: PricingVersion | null,
  prefillRate = false
): PricingFormValues => ({
  model: latest?.model ?? 'SchoolFixed',
  feePeriod: latest?.feePeriod ?? '',
  effectiveFrom: date,
  amount: prefillRate && latest?.amount != null ? String(latest.amount) : '',
  ratePerKm: prefillRate && latest?.ratePerKm != null ? String(latest.ratePerKm) : '',
});

export const getPricingSchema = (minDate: Dayjs, maxDate: Dayjs) => {
  const priceSchema = yup
    .string()
    .trim()
    .matches(decimalPrice, {
      excludeEmptyString: true,
      message: 'Enter a valid amount with up to two decimal places.',
    })
    .test(
      'max-price',
      `Enter ${formatMoney(maxPrice)} or less.`,
      (value) => !value || !decimalPrice.test(value) || Number(value) <= maxPrice
    );

  return yup.object({
    model: yup
      .string()
      .required('Choose a pricing model.')
      .oneOf(
        modelChoices.map(({ value }) => value),
        'Choose a pricing model.'
      ),
    feePeriod: yup
      .string()
      .required('Select a fee period.')
      .oneOf([...feePeriods], 'Select a fee period.'),
    effectiveFrom: yup
      .mixed<Dayjs>()
      .required('Select an effective date.')
      .test('effective-date', (value, context) => {
        if (!dayjs.isDayjs(value) || !value.isValid())
          return context.createError({ message: 'Enter a valid date.' });
        if (value.isBefore(minDate, 'day') || value.isAfter(maxDate, 'day')) {
          return context.createError({
            message: `Select a date between ${minDate.format('DD MMM YYYY')} and ${maxDate.format('DD MMM YYYY')}.`,
          });
        }
        return true;
      }),
    amount: yup.string().when('model', {
      is: 'SchoolFixed',
      then: () =>
        priceSchema
          .required('Enter a fixed amount.')
          .test(
            'positive-amount',
            'Enter an amount greater than zero.',
            (value) => !value || !decimalPrice.test(value) || Number(value) > 0
          ),
    }),
    ratePerKm: yup.string().when('model', {
      is: 'DistanceBased',
      then: () =>
        priceSchema
          .required('Enter a rate per km.')
          .test(
            'positive-rate',
            'Enter a rate greater than zero.',
            (value) => !value || !decimalPrice.test(value) || Number(value) > 0
          ),
    }),
  });
};

export function priceInput(values: PricingFormValues) {
  return {
    effectiveFrom: values.effectiveFrom!.format('YYYY-MM-DD'),
    ...(values.model === 'SchoolFixed' && { amount: Number(values.amount) }),
    ...(values.model === 'DistanceBased' && { ratePerKm: Number(values.ratePerKm) }),
  };
}
