import type { RootState } from 'src/redux/store';

import { useMemo } from 'react';
import { useFormik } from 'formik';
import { useSelector } from 'react-redux';
import { shikshaMitraToast } from 'src/components/toast';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { dateFormat, dateConvertor } from 'src/utils/dateConvertor';
import { PaymentMethodLabels } from 'src/enums/finance-payment-method';
import { useGetIncomeCategoriesQuery } from 'src/redux/finance/incomeCategory';
import {
  useAddIncomeTrackingMutation,
  useUpdateIncomeTrackingMutation,
} from 'src/redux/finance/incomeTrackingManagement/incomeTracking';

import { getInitialIncomeData } from '../Components/IncomeInitialValues';
import { getIncomeFormSchema } from '../Components/IncomeValidationSchema';

import type { IIncomeRecord } from '../types';

// Payment method options derived directly from the enum
export const paymentMethodOptions = Object.entries(PaymentMethodLabels).map(([value, label]) => ({
  value: Number(value),
  label,
}));

export const useIncomeForm = (
  onClose: (e: any, isSubmit?: boolean) => void,
  editData: IIncomeRecord | null
) => {
  const { currentYear } = useSelector((state: RootState) => state.globalState);

  // Fetch income category options
  const { data: incomeOptionsData, isLoading: incomeOptionsLoading } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetIncomeCategoriesQuery,
    params: {
      academicYearId: currentYear?.id,
    },
  });

  // Mutations
  const [addIncomeTracking, { isLoading: addLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useAddIncomeTrackingMutation,
  });

  const [updateIncomeTracking, { isLoading: updateLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateIncomeTrackingMutation,
  });

  const initialValues = useMemo(() => getInitialIncomeData(editData), [editData]);
  const validationSchema = useMemo(() => getIncomeFormSchema(currentYear), [currentYear]);

  const formik = useFormik({
    initialValues,
    validationSchema,
    enableReinitialize: true,
    onSubmit: async (values) => {
      try {
        // Payload matches the API contract exactly
        const payload = {
          categoryId: values.categoryId,
          name: values.name,
          categoryTags: values.categoryTags || [],
          amount: values.amount,
          paymentMethod: values.paymentMethod, // integer enum
          paymentDate: dateConvertor(values.paymentDate?.format(dateFormat) || '') || '',
          notes: values.notes || null,
        };

        if (editData?.id) {
          await updateIncomeTracking({
            incomeId: editData.id,
            academicYearId: currentYear?.id,
            body: payload,
          }).unwrap();
          shikshaMitraToast.success({
            message: `Income Tracking "${values.name}" updated successfully!`,
          });
        } else {
          await addIncomeTracking({
            academicYearId: currentYear?.id,
            body: payload,
          }).unwrap();
          shikshaMitraToast.success({
            message: `Income Tracking "${values.name}" added successfully!`,
          });
        }
        onClose(null, true);
      } catch (error) {
        console.error('Save operation failed:', error);
        shikshaMitraToast.error({
          message: `Failed to ${editData ? 'update' : 'create'} income tracking`,
        });
      }
    },
  });

  /**
   * Memoization Justification:
   * Memoize options to prevent unnecessary re-renders of Select components.
   */
  const incomeCategoryOptions = useMemo(() => {
    const items: { id: string; name: string }[] = incomeOptionsData?.items ?? [];
    const savedCategoryId = editData?.categoryId;
    if (!savedCategoryId || items.some((item) => item.id === savedCategoryId)) return { items };
    return { items: [...items, { id: savedCategoryId, name: editData.categoryName }] };
  }, [incomeOptionsData, editData]);

  return {
    formik,
    incomeCategoryOptions,
    paymentMethodOptions,
    currentYear,
    addLoading,
    updateLoading,
    incomeOptionsLoading,
  };
};
