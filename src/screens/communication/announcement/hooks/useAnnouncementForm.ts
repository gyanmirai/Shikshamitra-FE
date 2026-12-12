import type { RootState } from 'src/redux/store';

import dayjs from 'dayjs';
import { useFormik } from 'formik';
import { useSelector } from 'react-redux';
import { shikshaMitraToast } from 'src/components/toast';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import {
  useAddAnnouncementMutation,
  useUpdateAnnouncementMutation,
} from 'src/redux/communication/announcement/schoolWiseAnnouncement';

import { schoolWiseValidationSchema } from '../validationSchema';
import { getSchoolWiseAnnouncementInitialValues } from '../components/getSchoolInitialValues';

import type { ISchoolWiseAnnouncement, ISchoolWiseAnnouncementFormProps } from '../type';

export const useAnnouncementForm = ({
  initialValues,
  onClose,
}: ISchoolWiseAnnouncementFormProps) => {
  const { currentYear } = useSelector((state: RootState) => state.globalState);

  const [addAnnouncement, { isLoading: isAddLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useAddAnnouncementMutation,
  });

  const [updateAnnouncement, { isLoading: isUpdateLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateAnnouncementMutation,
  });

  const formik = useFormik({
    initialValues: getSchoolWiseAnnouncementInitialValues(initialValues),
    validationSchema: schoolWiseValidationSchema(currentYear),
    onSubmit: async (values, { setSubmitting }) => {
      try {
        if (!currentYear?.id) {
          shikshaMitraToast.error({ message: 'Select an academic year first.' });
          return;
        }
        const payloadData = {
          id: initialValues?.id,
          title: values.title,
          description: values.description,
          body: values.description,
          message: values.description,
          studentIds: values.audience
            .filter((item) => item.kind === 'student')
            .map((item) => item.value),
          groupIds: values.audience
            .filter((item) => item.kind === 'group')
            .map((item) => item.value),
          type: values.type || [],
          importance_level: values.importance_level,
          ...(values.priorityId ? { priorityId: values.priorityId } : {}),
          startDate: values.startDate ? dayjs(values.startDate).toISOString() : null,
          endDate: values.endDate ? dayjs(values.endDate).toISOString() : null,
          duration: Number(values.duration),
          durationUnit: values.durationUnit === 'days' ? 'DAY' : 'HOUR',
          documents: values.attachment ? ['string'] : [], // Mocking file upload for now as per original
          channels: values.notification_preferences,
          notification_preferences: values.notification_preferences,
          isAllowAcknoledgement: values.isAllowAcknoledgement,
        };

        if (initialValues) {
          const payload = {
            academicYearId: currentYear.id,
            id: (initialValues as ISchoolWiseAnnouncement).id,
            data: payloadData,
          };
          await updateAnnouncement(payload).unwrap();
          shikshaMitraToast.success({
            message: `"${values.title}" Announcement updated successfully`,
          });
        } else {
          const payload = {
            academicYearId: currentYear.id,
            data: payloadData,
          };
          await addAnnouncement(payload).unwrap();
          shikshaMitraToast.success({
            message: `"${values.title}" Announcement added successfully`,
          });
        }
        onClose(null, true);
      } catch (error) {
        console.error('Failed to save announcement', error);
      } finally {
        setSubmitting(false);
      }
    },
  });

  return {
    formik,
    isSubmitting: isAddLoading || isUpdateLoading,
    currentYear,
  };
};
