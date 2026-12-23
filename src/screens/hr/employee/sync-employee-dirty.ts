import type { FormikProps } from 'formik';

import dayjs from 'dayjs';
import { useEffect } from 'react';
import { useDispatch } from 'react-redux';
import { setIsChanges } from 'src/redux/confirmPopup/confirmPopupSlice';

import type { EmployeeFormValues } from './employee-form-initial-values';

type Props = {
  formik: Pick<FormikProps<EmployeeFormValues>, 'dirty' | 'initialValues' | 'values'>;
  dirtyOverride?: boolean;
};

export const SyncReduxDirty = ({ formik, dirtyOverride }: Props) => {
  const dispatch = useDispatch();
  useEffect(() => {
    if (dirtyOverride !== undefined) {
      dispatch(setIsChanges(dirtyOverride));
      return;
    }
    let isReallyDirty = false;

    if (formik.dirty) {
      isReallyDirty = Object.keys(formik.values).some((field) => {
        const key = field as keyof EmployeeFormValues;
        const val1 = formik.values[key];
        const val2 = formik.initialValues[key];

        if (val1 === val2) return false;

        if (val1 instanceof FormData || val2 instanceof FormData) return false;

        if (dayjs.isDayjs(val1) || dayjs.isDayjs(val2)) {
          if (dayjs.isDayjs(val1) && dayjs.isDayjs(val2)) {
            return val1.format('YYYY-MM-DD') !== val2.format('YYYY-MM-DD');
          }
          return val1 !== val2;
        }

        if (key === 'mobileNo' || key === 'secondaryMobileNo') {
          const clean1 = String(val1 ?? '').replace(/[^0-9]/g, '');
          const clean2 = String(val2 ?? '').replace(/[^0-9]/g, '');

          if (clean1 !== clean2) {
            if (!clean2 && clean1.length <= 2) return false;
            return true;
          }
          return false;
        }

        if (Array.isArray(val1) && Array.isArray(val2)) {
          return JSON.stringify(val1) !== JSON.stringify(val2);
        }

        if (val1 && val2 && typeof val1 === 'object' && typeof val2 === 'object') {
          return JSON.stringify(val1) !== JSON.stringify(val2);
        }
        return val1 !== val2;
      });
    }
    dispatch(setIsChanges(isReallyDirty));
  }, [dispatch, dirtyOverride, formik.dirty, formik.values, formik.initialValues]);

  return null;
};
