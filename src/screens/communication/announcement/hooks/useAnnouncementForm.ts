import type { RootState } from 'src/redux/store';

import dayjs from 'dayjs';
import { useFormik } from 'formik';
import { useSelector } from 'react-redux';
import { skipToken } from '@reduxjs/toolkit/query';
import { shikshaMitraToast } from 'src/components/toast';
import { useGetYearByIdQuery } from 'src/redux/year/yearApi';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { toChannelValue } from 'src/redux/communication/communicationMappers';
import {
  useAddAnnouncementMutation,
  useUpdateAnnouncementMutation,
  useUploadAnnouncementAttachmentMutation,
} from 'src/redux/communication/announcement/schoolWiseAnnouncement';

import { schoolWiseValidationSchema } from '../validationSchema';
import { getAnnouncementAcademicYearBounds } from '../announcementDateTime';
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

  const [upload, { isLoading: isUploading }] = useUploadAnnouncementAttachmentMutation();
  const academicYearId = initialValues?.academicYearId ?? currentYear?.id;
  const matchingYear = academicYearId === currentYear?.id ? currentYear : undefined;
  const { currentData: storedYear } = useGetYearByIdQuery(
    academicYearId && !getAnnouncementAcademicYearBounds(matchingYear) ? academicYearId : skipToken
  );
  const academicYear = storedYear ?? matchingYear;

  const formik = useFormik({
    initialValues: getSchoolWiseAnnouncementInitialValues(initialValues),
    validationSchema: schoolWiseValidationSchema(academicYear, 'draft'),
    onSubmit: async (values, { setSubmitting, setFieldError, setFieldTouched, setStatus }) => {
      setStatus(undefined);
      try {
        if (!academicYearId) {
          shikshaMitraToast.error({ message: 'Select an academic year first.' });
          return;
        }
        let attachments = values.attachment ? (values.attachments ?? []) : [];
        if (values.attachment instanceof File) {
          const file = values.attachment;
          const url = await upload(file).unwrap();
          attachments = [{ name: file.name, url, contentType: file.type, sizeInBytes: file.size }];
        }
        const payloadData = {
          id: initialValues?.id,
          title: values.title.trim(),
          description: values.description,
          body: values.description,
          message: values.description,
          audienceMode: values.audienceMode,
          autoGroup: values.audienceMode === 'AutoGroup' ? values.autoGroup : undefined,
          templateId: values.templateId,
          channelFormats: (values.channelFormats ?? []).filter((format) =>
            values.notification_preferences.some(
              (label) => toChannelValue(label) === format.channel
            )
          ),
          linkUrl: values.link.trim() || null,
          attachments,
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
          channels: values.notification_preferences,
          notification_preferences: values.notification_preferences,
          requiresAcknowledgement:
            values.isAllowAcknoledgement &&
            values.notification_preferences.some((channel) =>
              ['in-app', 'inapp'].includes(channel.toLowerCase())
            ),
        };

        if (initialValues) {
          const payload = {
            academicYearId,
            id: (initialValues as ISchoolWiseAnnouncement).id,
            data: payloadData,
          };
          await updateAnnouncement(payload).unwrap();
          shikshaMitraToast.success({
            message: `"${values.title}" Announcement updated successfully`,
          });
        } else {
          const payload = {
            academicYearId,
            data: payloadData,
          };
          await addAnnouncement(payload).unwrap();
          shikshaMitraToast.success({
            message: 'Announcement draft saved.',
          });
        }
        onClose(null, true);
      } catch (error) {
        const problem = (error as { data?: { detail?: string; errors?: Record<string, string[]> } })
          ?.data;
        (['startDate', 'endDate'] as const).forEach((field) => {
          const message = problem?.errors?.[field]?.[0];
          if (message) {
            setFieldTouched(field, true, false);
            setFieldError(field, message);
          }
        });
        setStatus(problem?.errors);
        shikshaMitraToast.error({
          message: problem?.detail || 'Could not save the announcement draft.',
        });
      } finally {
        setSubmitting(false);
      }
    },
  });

  return {
    formik,
    isSubmitting: formik.isSubmitting || isAddLoading || isUpdateLoading || isUploading,
    academicYearId,
    academicYearLabel: academicYear?.name,
    academicYear,
  };
};
