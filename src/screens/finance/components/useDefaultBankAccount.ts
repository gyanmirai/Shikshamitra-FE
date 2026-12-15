import type { FormikProps } from 'formik';

import { useEffect } from 'react';

export function useDefaultBankAccount<T extends { bankAccountId: string }>(
  formik: FormikProps<T>,
  defaultId: string | undefined
) {
  const { dirty, resetForm, setFieldValue, touched, values } = formik;
  useEffect(() => {
    if (!defaultId || values.bankAccountId || touched.bankAccountId) return;
    if (dirty) {
      void setFieldValue('bankAccountId', defaultId, false);
    } else {
      resetForm({ values: { ...values, bankAccountId: defaultId } });
    }
  }, [defaultId, dirty, resetForm, setFieldValue, touched.bankAccountId, values]);
}
