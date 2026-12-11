import { debounce } from 'lodash';
import { useFormik } from 'formik';
import { useState, useCallback } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import { useGetRolesQuery } from 'src/redux/role/roleApi';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { mapTemplateFormToPayload } from 'src/redux/communication/communicationMappers';
import {
  useAddNotificationTemplateMutation,
  useUpdateNotificationTemplateMutation,
} from 'src/redux/communication/notification/notificationTemplateApi';

import { notificationTemplateValidationSchema } from '../Components/notificationTemplateValidation';
import { getNotificationTemplateInitialValues } from '../Components/getNotificationTemplateInitialValues';

import type { INotificationTemplate, INotificationTemplateFormValues } from '../types';

interface UseNotificationTemplateFormProps {
  onClose: (event: any, isSubmit?: boolean) => void;
  editData?: INotificationTemplate | null;
}

export const useNotificationTemplateForm = ({
  onClose,
  editData,
}: UseNotificationTemplateFormProps) => {
  const [tag, setTag] = useState('');

  const [addNotificationTemplate, { isLoading: isAddLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useAddNotificationTemplateMutation,
  });

  const [updateNotificationTemplate, { isLoading: isUpdateLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateNotificationTemplateMutation,
  });

  const { data: roleOptions, isLoading: roleLoading } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetRolesQuery,
  });

  const handleSubmit = async (values: INotificationTemplateFormValues) => {
    try {
      const academicMediumId = editData?.academicMediumId ?? undefined;
      const payloadData = mapTemplateFormToPayload(values, academicMediumId);

      if (editData) {
        const payload = {
          academicMediumId,
          id: editData.id,
          data: payloadData,
        };
        await updateNotificationTemplate(payload).unwrap();
        shikshaMitraToast.success({
          message: `"${values.templateName}" Template updated successfully`,
        });
      } else {
        const payload = {
          data: payloadData,
        };
        await addNotificationTemplate(payload).unwrap();
        shikshaMitraToast.success({
          message: `"${values.templateName}" Template added successfully`,
        });
      }
      onClose(null, true);
    } catch (error: any) {
      console.error('Failed to save template', error);
      shikshaMitraToast.error({
        message: parseApiProblemDetail(error).detail || 'Failed to save template',
      });
    }
  };

  const formik = useFormik<INotificationTemplateFormValues>({
    initialValues: getNotificationTemplateInitialValues(editData),
    validationSchema: notificationTemplateValidationSchema,
    onSubmit: handleSubmit,
    enableReinitialize: true,
  });

  /**
   * Memoization Justification:
   * Debounced function to prevent excessive updates to formik state while typing in the editor.
   * Only recreated if setFieldValue changes (stable).
   */
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const handleEditorChange = useCallback(
    debounce((value: string) => {
      formik.setFieldValue('message', value);
    }, 300),
    []
  );

  const handleTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const trimmed = tag.trim();
      if (trimmed && !formik.values.hashtags.includes(trimmed)) {
        formik.setFieldValue('hashtags', [...formik.values.hashtags, trimmed]);
        setTag('');
      }
    }
  };

  const handleDeleteTag = (deleteTag: string) => {
    formik.setFieldValue(
      'hashtags',
      formik.values.hashtags.filter((t) => t !== deleteTag)
    );
  };

  return {
    formik,
    tag,
    setTag,
    roleOptions: roleOptions?.items || [],
    roleLoading,
    isSubmitting: isAddLoading || isUpdateLoading,
    handleEditorChange,
    handleTagKeyDown,
    handleDeleteTag,
  };
};
