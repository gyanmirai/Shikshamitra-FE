'use client';

import type { AnnouncementPreview } from 'src/redux/communication/announcement/schoolWiseAnnouncement';

import { useState } from 'react';
import { FormikProvider } from 'formik';
import { LoadingButton } from '@mui/lab';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';
import { Box, Stack, Button, DialogActions } from '@mui/material';
import { toChannelValue } from 'src/redux/communication/communicationMappers';
import { BackPopUpChecked } from 'src/components/back-popup-check/BackPopUpCheck';
import { useCommunicationYearGuard } from 'src/screens/communication/hooks/use-communication-year-guard';
import { usePreviewAnnouncementMutation } from 'src/redux/communication/announcement/schoolWiseAnnouncement';

import { clearDisabledAutoAudienceScope } from '../audienceSelection';

import ReviewSection from './form/ReviewSection';
import MessageSection from './form/MessageSection';
import AudienceSection from './form/AudienceSection';
import SchedulingSection from './form/SchedulingSection';
import { useAnnouncementForm } from '../hooks/useAnnouncementForm';
import BasicInformationSection from './form/BasicInformationSection';
import DeliveryChannelsSection from './form/DeliveryChannelsSection';

import type { ISchoolWiseAnnouncementFormProps } from '../type';

export default function AnnouncementForm({
  initialValues = null,
  isEdit = false,
  onClose,
}: ISchoolWiseAnnouncementFormProps) {
  const { formik, isSubmitting, academicYearId, academicYearLabel, academicYear } =
    useAnnouncementForm({
      initialValues,
      isEdit,
      onClose,
    });
  const [previewAudience, { isLoading: isPreviewing }] = usePreviewAnnouncementMutation();
  const [review, setReview] = useState<{
    key: string;
    result?: AnnouncementPreview;
    error?: string;
  }>();
  const academicYearConfirmation = useCommunicationYearGuard(formik.dirty, isSubmitting);
  const { audienceMode, autoGroup, audience, notification_preferences } = formik.values;

  const savedAutoGroup = initialValues?.autoGroup;
  const savedScopeWasCleared =
    savedAutoGroup != null && clearDisabledAutoAudienceScope(savedAutoGroup) !== savedAutoGroup;

  const request =
    academicYearId && audienceMode
      ? {
          academicYearId,
          audienceMode,
          autoGroup: audienceMode === 'AutoGroup' ? (autoGroup ?? undefined) : undefined,
          groupIds:
            audienceMode === 'CustomGroup'
              ? audience.filter((item) => item.kind === 'group').map((item) => item.value)
              : [],
          channels: notification_preferences.flatMap((label) => {
            const channel = toChannelValue(label);
            return channel === undefined ? [] : [channel];
          }),
        }
      : null;
  const reviewKey = JSON.stringify(request);
  const currentReview = review?.key === reviewKey ? review : undefined;
  const canPreview = Boolean(
    request && (audienceMode === 'AutoGroup' ? autoGroup?.roles.length : request.groupIds.length)
  );

  const handlePreview = async () => {
    if (!request || !canPreview) return;
    try {
      setReview({ key: reviewKey, result: await previewAudience(request).unwrap() });
    } catch {
      setReview({ key: reviewKey, error: 'Could not check the audience and delivery channels.' });
    }
  };

  return (
    <>
      {academicYearConfirmation}
      <BackPopUpChecked initialValues={formik.initialValues} currentValues={formik.values}>
        <FormikProvider value={formik}>
          <Box
            component="form"
            onSubmit={formik.handleSubmit}
            display="flex"
            flexDirection="column"
            height="100%"
            minHeight={0}
          >
            <Scrollbar sx={{ flex: 1, minHeight: 0, p: { xs: 2, sm: 3 } }}>
              <Stack
                component="fieldset"
                disabled={isSubmitting}
                spacing={2}
                sx={{ border: 0, p: 0, m: 0, minWidth: 0 }}
              >
                <BasicInformationSection
                  academicYear={
                    academicYearLabel ??
                    (academicYearId ? 'Saved academic year' : 'Select an academic year')
                  }
                />
                <AudienceSection
                  academicYearId={academicYearId}
                  savedScopeWasCleared={savedScopeWasCleared}
                />
                <DeliveryChannelsSection
                  academicYearId={academicYearId}
                  preview={currentReview?.result}
                />
                <MessageSection academicYearId={academicYearId} />
                <SchedulingSection academicYear={academicYear} />
                <ReviewSection
                  academicYear={academicYearLabel ?? (academicYearId ? 'Saved academic year' : '—')}
                  preview={currentReview?.result}
                  error={currentReview?.error}
                  isPreviewing={isPreviewing}
                  canPreview={canPreview}
                  onPreview={handlePreview}
                />
              </Stack>
            </Scrollbar>
            <DialogActions
              sx={{ px: { xs: 2, sm: 3 }, py: 1.5, borderTop: 1, borderColor: 'divider' }}
            >
              <Button
                disabled={isSubmitting}
                variant="outlined"
                size="small"
                onClick={() => onClose(null, false)}
                startIcon={<Iconify icon={GlobalIcons.cancel} />}
              >
                Cancel
              </Button>
              <LoadingButton
                variant="contained"
                size="small"
                type="submit"
                loading={isSubmitting}
                startIcon={<Iconify icon={GlobalIcons.submit} />}
              >
                Save draft
              </LoadingButton>
            </DialogActions>
          </Box>
        </FormikProvider>
      </BackPopUpChecked>
    </>
  );
}
