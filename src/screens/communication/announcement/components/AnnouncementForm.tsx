'use client';

import type { AnnouncementPreview } from 'src/redux/communication/announcement/schoolWiseAnnouncement';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FormikProvider } from 'formik';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';
import { Alert, Box, Stack, Button, Typography, DialogActions } from '@mui/material';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { FormBusyRegion } from 'src/components/form-busy-region';
import { CompactHeaderHelpContext } from 'src/components/custom-tooltip/header-help-spacing';
import { CommunicationChannelType } from 'src/redux/communication/communicationTypes';
import { BackPopUpChecked } from 'src/components/back-popup-check/BackPopUpCheck';
import { useCommunicationYearGuard } from 'src/screens/communication/hooks/use-communication-year-guard';
import { usePreviewAnnouncementMutation } from 'src/redux/communication/announcement/schoolWiseAnnouncement';

import { clearDisabledAutoAudienceScope } from '../audienceSelection';
import { announcementPreviewRequest } from '../announcementPreviewRequest';
import EmailAudienceNotice from '../../components/EmailAudienceNotice';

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
  canPublish = false,
  onClose,
}: ISchoolWiseAnnouncementFormProps) {
  const {
    formik,
    submit,
    activeAction,
    confirmSchedule,
    closeSchedule,
    isSubmitting,
    academicYearId,
    academicYear,
    isAcademicYearLoading,
  } = useAnnouncementForm({
    initialValues,
    isEdit,
    canPublish,
    onClose,
  });
  const formRef = useRef<HTMLFormElement>(null);
  const lastFocusedSubmit = useRef(0);
  const { submitCount, isValidating, errors, status } = formik;
  const isSaving = isSubmitting && !isValidating;
  useEffect(() => {
    if (isSubmitting || isValidating || submitCount <= lastFocusedSubmit.current) return;
    const invalid = formRef.current?.querySelector<HTMLElement>(
      '[aria-invalid="true"], [data-announcement-invalid="true"]'
    );
    if (
      invalid &&
      (Object.keys(errors).length || status?.submissionError || status?.submissionWarning)
    ) {
      lastFocusedSubmit.current = submitCount;
      invalid.scrollIntoView?.({ block: 'center' });
      invalid.focus({ preventScroll: true });
    }
  }, [errors, isSubmitting, isValidating, status, submitCount]);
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

  const request = useMemo(
    () =>
      announcementPreviewRequest(
        { audienceMode, autoGroup, audience, notification_preferences },
        academicYearId
      ),
    [academicYearId, audienceMode, autoGroup, audience, notification_preferences]
  );
  const emailSelected = request?.channels.includes(CommunicationChannelType.Email) ?? false;
  const reviewKey = JSON.stringify(request);
  const currentReview = review?.key === reviewKey ? review : undefined;
  const canPreview = Boolean(
    request &&
    request.channels.length &&
    (audienceMode === 'AutoGroup' ? autoGroup?.roles.length : request.groupIds.length)
  );

  const handlePreview = useCallback(async () => {
    if (!request || !canPreview) return;
    try {
      setReview({ key: reviewKey, result: await previewAudience(request).unwrap() });
    } catch {
      setReview({ key: reviewKey, error: 'Could not check the audience and delivery channels.' });
    }
  }, [canPreview, previewAudience, request, reviewKey]);

  useEffect(() => {
    if (!emailSelected || !canPreview) return undefined;
    const timer = setTimeout(handlePreview, 300);
    return () => clearTimeout(timer);
  }, [canPreview, emailSelected, handlePreview]);

  return (
    <>
      {academicYearConfirmation}
      <BackPopUpChecked initialValues={formik.initialValues} currentValues={formik.values}>
        <FormikProvider value={formik}>
          <Box
            component="form"
            ref={formRef}
            noValidate
            onSubmit={async (event) => {
              event.preventDefault();
              if (!isSubmitting) await submit('draft');
            }}
            display="flex"
            flexDirection="column"
            height="100%"
            minHeight={0}
          >
            <FormBusyRegion busy={isSaving} fillContent flattenFieldset>
              <Scrollbar sx={{ flex: 1, minHeight: 0, p: { xs: 2, sm: 3 } }}>
                <CompactHeaderHelpContext.Provider value>
                  <Stack spacing={2} sx={{ minWidth: 0 }}>
                    <BasicInformationSection />
                    <AudienceSection
                      boardBesideRecipients
                      skeletonLoading
                      hideModeErrorText
                      academicYearId={academicYearId}
                      savedScopeWasCleared={savedScopeWasCleared}
                    />
                    <MessageSection />
                    <SchedulingSection
                      academicYear={academicYear}
                      isAcademicYearLoading={isAcademicYearLoading}
                    />
                    <DeliveryChannelsSection
                      academicYearId={academicYearId}
                      preview={currentReview?.result}
                      previewError={currentReview?.error}
                      isPreviewing={isPreviewing}
                      canPreview={canPreview}
                      onPreview={handlePreview}
                    />
                  </Stack>
                </CompactHeaderHelpContext.Provider>
              </Scrollbar>
            </FormBusyRegion>
            {(status?.submissionWarning || status?.submissionError) && (
              <Alert
                severity={status.submissionWarning ? 'warning' : 'error'}
                tabIndex={-1}
                data-announcement-invalid="true"
                sx={{ mx: { xs: 2, sm: 3 }, mb: 1, flexShrink: 0 }}
              >
                {status.submissionWarning || status.submissionError}
              </Alert>
            )}
            <DialogActions
              sx={{
                px: { xs: 2, sm: 3 },
                py: 1.5,
                borderTop: 1,
                borderColor: 'divider',
                flexWrap: 'wrap',
                rowGap: 1.5,
              }}
            >
              <Typography variant="caption" color="text.secondary" sx={{ mr: 'auto' }}>
                {canPublish ? '* Required to schedule. Only the title is required to save a draft.' : 'Only the title is required to save a draft.'}
              </Typography>
              <Button
                disabled={isSubmitting}
                variant="outlined"
                size="small"
                onClick={() => onClose(null, false)}
                startIcon={<Iconify icon={GlobalIcons.cancel} width={18} />}
              >
                Cancel
              </Button>
              <Button
                variant="outlined"
                size="small"
                type="submit"
                disabled={isSubmitting}
                loading={isSaving && activeAction === 'draft'}
                loadingPosition="start"
                startIcon={<Iconify icon={GlobalIcons.submit} width={18} />}
              >
                Save draft
              </Button>
              {canPublish && (
                <Button
                  variant="contained"
                  color="inherit"
                  type="button"
                  size="small"
                  disabled={isSubmitting}
                  loading={isSaving && activeAction === 'schedule' && !confirmSchedule}
                  loadingPosition="start"
                  startIcon={<Iconify icon={GlobalIcons.sendNotification} width={18} />}
                  onClick={() => submit('schedule')}
                >
                  Schedule
                </Button>
              )}
            </DialogActions>
          </Box>
          <ConfirmDialog
            open={canPublish && confirmSchedule}
            onClose={closeSchedule}
            title="Schedule Announcement"
            icon="info"
            cancelText="Keep editing"
            content={
              <Stack spacing={1.5}>
                <Typography variant="body2">
                  Schedule <strong>{formik.values.title.trim()}</strong> for the selected publish
                  date and time?
                </Typography>
                {emailSelected && (
                  <>
                    {isPreviewing || !currentReview ? (
                      <Typography role="status" variant="body2">
                        Checking email recipients…
                      </Typography>
                    ) : currentReview.error ? (
                      <Alert
                        severity="error"
                        action={
                          <Button size="small" onClick={handlePreview}>
                            Retry
                          </Button>
                        }
                      >
                        {currentReview.error}
                      </Alert>
                    ) : (
                      <>
                        {currentReview.result?.email && (
                          <EmailAudienceNotice {...currentReview.result.email} />
                        )}
                        {!currentReview.result?.canSchedule && (
                          <Alert severity="error">
                            {currentReview.result?.issues.join(' ') ||
                              'Review the audience and delivery channels before scheduling.'}
                          </Alert>
                        )}
                      </>
                    )}
                  </>
                )}
              </Stack>
            }
            action={
              <Button
                type="button"
                variant="contained"
                color="inherit"
                disabled={emailSelected && (isPreviewing || !currentReview?.result?.canSchedule)}
                startIcon={<Iconify icon={GlobalIcons.sendNotification} width={18} />}
                loading={isSubmitting}
                loadingPosition="start"
                onClick={() => submit('schedule', true)}
              >
                Schedule
              </Button>
            }
          />
        </FormikProvider>
      </BackPopUpChecked>
    </>
  );
}
