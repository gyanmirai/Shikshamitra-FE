import type { FormikProps } from 'formik';

import CustomSelect from 'src/components/custom-select';
import ShakingTextField from 'src/components/shaking-text-field';

import { numberingCycles } from './admission-numbering-model';

import type { NumberingFormValues } from './admission-numbering-model';

type Props = { form: FormikProps<NumberingFormValues>; disabled: boolean };

export function AdmissionNumberingCycle({ form, disabled }: Props) {
  const error = form.touched.resetPolicy ? form.errors.resetPolicy : undefined;
  return (
    <ShakingTextField error={Boolean(error)}>
      <CustomSelect
        label="Numbering Cycle"
        name="resetPolicy"
        value={form.values.resetPolicy}
        options={numberingCycles.map(({ value, label }) => ({ value, label }))}
        size="small"
        fullWidth
        formControlProps={{ required: true }}
        disabled={disabled}
        error={Boolean(error)}
        helperText={error}
        onBlur={form.handleBlur}
        onChange={(value) => {
          const next = numberingCycles.find((option) => option.value === Number(value));
          if (!next || disabled) return;
          form.setValues({ ...form.values, resetPolicy: next.value, yearFormat: next.value });
          form.setFieldTouched('resetPolicy', true, false);
        }}
      />
    </ShakingTextField>
  );
}

export function AdmissionNumberingYear({ form, disabled }: Props) {
  const error = form.touched.yearFormat ? form.errors.yearFormat : undefined;
  return (
    <ShakingTextField error={Boolean(error)}>
      <CustomSelect
        label="Year in Number"
        name="yearFormat"
        value={form.values.yearFormat}
        options={[
          { value: 0, label: 'No Year' },
          { value: 1, label: 'Calendar Year' },
          { value: 2, label: 'Academic Year' },
        ]}
        size="small"
        fullWidth
        formControlProps={{ required: true }}
        disabled={disabled}
        error={Boolean(error)}
        helperText={error}
        onBlur={form.handleBlur}
        onChange={(value) => form.setFieldValue('yearFormat', Number(value))}
      />
    </ShakingTextField>
  );
}
