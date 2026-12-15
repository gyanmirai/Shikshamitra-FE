import type { FormikErrors } from 'formik';

import * as Yup from 'yup';
import { useFormik } from 'formik';
import { useRef, useEffect } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import {
  useAddRoomTypeMutation,
  useUpdateRoomTypeMutation,
} from 'src/redux/InstituteSetup/RoomTypeApi/roomTypeApi';

import type { IRoomType } from '../types';

export type RoomTypeValues = { roomTypeName: string; shortName: string };
export type RoomTypeFormProps = {
  editData: IRoomType | null;
  onClose: (event: unknown, submitted?: boolean) => void;
};

const fields = ['roomTypeName', 'shortName'] as const;
const requiredMessages = {
  roomTypeName: 'Room type is required',
  shortName: 'Short name is required',
};

function roomTypeErrorMessage(message: string) {
  return message
    .replace(/The RoomTypeName field is required\.?/gi, requiredMessages.roomTypeName)
    .replace(/The ShortName field is required\.?/gi, requiredMessages.shortName)
    .replace(/\bRoomTypeName\b/gi, 'Room type')
    .replace(/\bShortName\b/gi, 'Short name');
}

function roomTypeFieldErrors(error: unknown) {
  const response = error as
    | {
        data?: { error?: { validationErrors?: { message?: string; members?: string[] }[] } };
      }
    | undefined;
  const fieldErrors: FormikErrors<RoomTypeValues> = {};
  const validationErrors = response?.data?.error?.validationErrors;
  if (!Array.isArray(validationErrors)) return fieldErrors;
  fields.forEach((field) => {
    const failure = validationErrors.find(({ members }) =>
      members?.some((member) => member.split('.').at(-1)?.toLowerCase() === field.toLowerCase())
    );
    if (failure?.message) fieldErrors[field] = roomTypeErrorMessage(failure.message);
  });
  return fieldErrors;
}

export function useRoomTypeForm({ editData, onClose }: RoomTypeFormProps) {
  const saving = useRef(false);
  const [addRoomType, { isLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useAddRoomTypeMutation,
    popupConfig: { error: false },
  });
  const [updateRoomType, { isLoading: isUpdateLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateRoomTypeMutation,
    popupConfig: { error: false },
  });
  const formik = useFormik<RoomTypeValues>({
    initialValues: {
      roomTypeName: editData?.roomTypeName || '',
      shortName: editData?.shortName || '',
    },
    validationSchema: Yup.object().shape({
      roomTypeName: Yup.string().trim().required(requiredMessages.roomTypeName),
      shortName: Yup.string().trim().required(requiredMessages.shortName),
    }),
    async onSubmit(values, helpers) {
      if (saving.current) return;
      saving.current = true;
      helpers.setStatus(undefined);
      const body = {
        roomTypeName: values.roomTypeName.trim(),
        shortName: values.shortName.trim(),
      };
      try {
        if (editData) {
          await updateRoomType({ id: editData.id, body }).unwrap();
        } else {
          await addRoomType(body).unwrap();
        }
        helpers.resetForm({ values: body });
        shikshaMitraToast.success({
          message: `"${body.roomTypeName}" Room type ${editData ? 'updated' : 'added'} successfully`,
        });
        onClose(null, true);
      } catch (error) {
        const errors = roomTypeFieldErrors(error);
        if (Object.keys(errors).length) helpers.setErrors(errors);
        else helpers.setStatus(roomTypeErrorMessage(parseApiProblemDetail(error).detail));
      } finally {
        saving.current = false;
      }
    },
  });
  useEffect(() => {
    if (!formik.submitCount || formik.isSubmitting || formik.isValid) return;
    const id = formik.errors.roomTypeName ? 'room-type-name' : 'room-type-short-name';
    document.getElementById(id)?.focus();
  }, [formik.submitCount, formik.isSubmitting, formik.isValid, formik.errors.roomTypeName]);
  return { formik, busy: formik.isSubmitting || isLoading || isUpdateLoading };
}
