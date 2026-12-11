import type { Dayjs } from 'dayjs';

import dayjs from 'dayjs';
import * as yup from 'yup';
import { useFormik } from 'formik';
import { shikshaMitraToast } from 'src/components/toast';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import {
  useAddShiftMutation,
  useUpdateShiftMutation,
} from 'src/redux/shiftManagement/shift-management-api';

export interface ShiftRecord {
  id: string;
  shiftName: string;
  startTime: string;
  endTime: string;
}

const endTimeRule = 'End time must be after start time.';

const isCompleteTime = (value: unknown): value is Dayjs =>
  dayjs.isDayjs(value) && value.isValid();

const timeSchema = (label: string) => {
  const message = `Enter a complete ${label}.`;
  return yup.mixed<Dayjs>().nullable().required(message).test('complete-time', message, isCompleteTime);
};

export function useShiftForm(handleClose: () => void, editData: ShiftRecord | null) {
  const [addShift, { isLoading: isAddLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useAddShiftMutation,
    popupConfig: { error: false },
  });
  const [updateShift, { isLoading: isUpdateLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateShiftMutation,
    popupConfig: { error: false },
  });
  const formik = useFormik<{ name: string; startTime: Dayjs | null; endTime: Dayjs | null }>({
    initialValues: {
      name: editData?.shiftName || '',
      startTime: editData?.startTime ? dayjs(editData?.startTime, 'HH:mm:ss') : null,
      endTime: editData?.endTime ? dayjs(editData?.endTime, 'HH:mm:ss') : null,
    },
    validationSchema: yup.object({
      name: yup.string().trim().required('Shift name is required'),
      startTime: timeSchema('start time'),
      endTime: timeSchema('end time').test('time-order', endTimeRule, (endTime, context) => {
        const { startTime } = context.parent;
        return (
          !isCompleteTime(startTime) ||
          !isCompleteTime(endTime) ||
          endTime.format('HH:mm:ss') > startTime.format('HH:mm:ss')
        );
      }),
    }),
    onSubmit: async (values, { setFieldError, setFieldTouched }) => {
      const body = {
        shiftName: values.name.trim(),
        startTime: values.startTime?.format('HH:mm:ss'),
        endTime: values.endTime?.format('HH:mm:ss'),
      };
      try {
        if (editData) {
          await updateShift({ id: editData.id, body }).unwrap();
          shikshaMitraToast.success({ message: 'Shift updated successfully.' });
        } else {
          await addShift(body).unwrap();
          shikshaMitraToast.success({ message: 'Shift added successfully.' });
        }
        handleClose();
      } catch (error) {
        const problem = parseApiProblemDetail(error);
        if (problem.errorCode === 'HR:Attendance:020311') {
          setFieldError('endTime', endTimeRule);
          setFieldTouched('endTime', true, false);
        } else if (problem.errorCode === 'ShikshaMitra.TenantSettings:DivisionRoomAlreadyAssigned') {
          setFieldError('endTime', problem.detail);
          setFieldTouched('endTime', true, false);
        } else {
          shikshaMitraToast.error({ message: problem.detail || 'Unable to save the shift.' });
        }
      }
    },
  });
  return { formik, busy: isAddLoading || isUpdateLoading || formik.isSubmitting };
}
