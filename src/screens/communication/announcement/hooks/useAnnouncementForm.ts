import type { RootState } from 'src/redux/store';

import { useRef, useState } from 'react';
import { useFormik } from 'formik';
import { useSelector } from 'react-redux';
import { skipToken } from '@reduxjs/toolkit/query';
import { shikshaMitraToast } from 'src/components/toast';
import { useGetYearByIdQuery } from 'src/redux/year/yearApi';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { toChannelValue } from 'src/redux/communication/communicationMappers';
import { CommunicationImportanceLevel } from 'src/redux/communication/communicationTypes';
import {
  useAddAnnouncementMutation,
  useUpdateAnnouncementMutation,
  useScheduleAnnouncementMutation,
  useUploadAnnouncementAttachmentMutation,
} from 'src/redux/communication/announcement/schoolWiseAnnouncement';

import { schoolWiseValidationSchema } from '../validationSchema';
import { selectedAnnouncementAttachments } from '../announcementAttachments';
import { announcementInstant, getAnnouncementAcademicYearBounds } from '../announcementDateTime';
import { getSchoolWiseAnnouncementInitialValues } from '../components/getSchoolInitialValues';

import type { AnnouncementAttachment, ISchoolWiseAnnouncementFormProps } from '../type';

type SubmitIntent = 'draft' | 'schedule';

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
  const [scheduleAnnouncement, { isLoading: isScheduling }] = useScheduleAnnouncementMutation();
  const [confirmSchedule, setConfirmSchedule] = useState(false);
  const [activeAction, setActiveAction] = useState<SubmitIntent>('draft');
  const submitIntent = useRef<SubmitIntent>('draft');
  const scheduleConfirmed = useRef(false);
  const submitting = useRef(false);
  const savedId = useRef(initialValues?.id);
  const uploadedFiles = useRef(new WeakMap<File, AnnouncementAttachment>());
  const academicYearId = initialValues?.academicYearId ?? currentYear?.id;
  const matchingYear = academicYearId === currentYear?.id ? currentYear : undefined;
  const { currentData: storedYear, isFetching: isAcademicYearLoading } = useGetYearByIdQuery(
    academicYearId && !getAnnouncementAcademicYearBounds(matchingYear) ? academicYearId : skipToken
  );
  const academicYear = storedYear ?? matchingYear;

  const formik = useFormik({
    initialValues: getSchoolWiseAnnouncementInitialValues(initialValues),
    validationSchema: () => schoolWiseValidationSchema(academicYear, submitIntent.current),
    onSubmit: async (
      values,
      { setSubmitting, setFieldError, setFieldTouched, setValues, setStatus }
    ) => {
      setStatus(undefined);
      const scheduling = submitIntent.current === 'schedule';
      let draftSaved = false;
      try {
        if (!academicYearId) {
          setStatus({ submissionError: 'Select an academic year first.' });
          return;
        }
        if (scheduling && !scheduleConfirmed.current) {
          setConfirmSchedule(true);
          return;
        }
        const selectedFiles = selectedAnnouncementAttachments(values.attachment);
        const attachments: AnnouncementAttachment[] = [];
        // Limit multipart uploads to one at a time and reuse successful uploads after a failed save.
        // eslint-disable-next-line no-restricted-syntax
        for (const file of selectedFiles) {
          if (typeof file === 'string') {
            const saved = values.attachments?.find(({ url }) => url === file);
            attachments.push(saved ?? { name: file.split('/').pop() || 'Attachment', url: file });
          } else {
            let saved = uploadedFiles.current.get(file);
            if (!saved) {
              try {
                // eslint-disable-next-line no-await-in-loop
                const url = await upload(file).unwrap();
                saved = { name: file.name, url, contentType: file.type, sizeInBytes: file.size };
                uploadedFiles.current.set(file, saved);
              } catch {
                setFieldError('attachment', `Could not upload ${file.name}. Try saving again.`);
                setStatus({ submissionError: 'Could not upload the attachments.' });
                return;
              }
            }
            attachments.push(saved);
          }
        }
        const payloadData = {
          id: savedId.current,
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
          importance_level:
            values.priority == null ? undefined : CommunicationImportanceLevel[values.priority],
          startDate: announcementInstant(values.startDate),
          endDate: announcementInstant(values.endDate),
          channels: values.notification_preferences,
          notification_preferences: values.notification_preferences,
          requiresAcknowledgement:
            values.isAllowAcknoledgement &&
            values.notification_preferences.some((channel) =>
              ['in-app', 'inapp'].includes(channel.toLowerCase())
            ),
        };

        const existingId = savedId.current;
        const saved = existingId
          ? await updateAnnouncement({ academicYearId, id: existingId, data: payloadData }).unwrap()
          : await addAnnouncement({ academicYearId, data: payloadData }).unwrap();
        savedId.current = saved.id ?? existingId;
        draftSaved = true;
        if (selectedFiles.some((file) => typeof file !== 'string')) {
          setValues(
            { ...values, attachment: attachments.map(({ url }) => url), attachments },
            false
          );
        }

        if (scheduling) {
          if (!savedId.current) throw new Error('The saved announcement did not include an ID.');
          const result = await scheduleAnnouncement({
            id: savedId.current,
            academicYearId,
          }).unwrap();
          if (result.announcementStatus === 'Scheduled') {
            shikshaMitraToast.success({ message: 'Announcement scheduled.' });
          } else if (
            result.announcementStatus === 'Delivered' ||
            result.announcementStatus === 'Completed'
          ) {
            shikshaMitraToast.success({ message: 'Announcement delivered.' });
          } else {
            shikshaMitraToast.warning({
              message: 'Check the announcement status for the delivery outcome.',
            });
          }
          onClose(result, true);
        } else {
          shikshaMitraToast.success({ message: 'Announcement draft saved.' });
          onClose({ announcementStatus: 'Draft' }, true);
        }
      } catch (error) {
        const problem = (error as { data?: { detail?: string; errors?: Record<string, string[]> } })
          ?.data;
        (
          [
            'title',
            'type',
            'priority',
            'audienceMode',
            'autoGroup.roles',
            'audience',
            'notification_preferences',
            'description',
            'startDate',
            'endDate',
            'link',
          ] as const
        ).forEach((field) => {
          const message =
            problem?.errors?.[field]?.[0] ??
            (field === 'priority'
              ? (problem?.errors?.importance_level?.[0] ?? problem?.errors?.priorityId?.[0])
              : undefined);
          if (message) {
            setFieldTouched(field, true, false);
            setFieldError(field, message);
          }
        });
        const message = draftSaved
          ? `Draft saved. ${problem?.detail || 'Could not schedule the announcement.'}`
          : problem?.detail || 'Could not save the announcement draft.';
        setStatus({ ...problem?.errors, submissionError: message });
      } finally {
        scheduleConfirmed.current = false;
        setSubmitting(false);
      }
    },
  });

  const submit = async (intent: SubmitIntent, confirmed = false) => {
    if (submitting.current) return;
    submitting.current = true;
    submitIntent.current = intent;
    scheduleConfirmed.current = confirmed;
    setActiveAction(intent);
    if (!confirmed) setConfirmSchedule(false);
    try {
      await formik.submitForm();
    } finally {
      if (confirmed) setConfirmSchedule(false);
      submitting.current = false;
    }
  };

  return {
    formik,
    submit,
    confirmSchedule,
    closeSchedule: () => setConfirmSchedule(false),
    activeAction,
    isSubmitting:
      formik.isSubmitting || isAddLoading || isUpdateLoading || isUploading || isScheduling,
    academicYearId,
    academicYearLabel: academicYear?.name,
    academicYear,
    isAcademicYearLoading,
  };
};
