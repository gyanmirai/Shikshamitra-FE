'use client';

import type { ScheduleDetail } from 'src/redux/communication/schoolScheduleApi';

import { useState } from 'react';
import { Alert, Button, DialogActions, FormLabel, Stack, Typography } from '@mui/material';
import { Iconify } from 'src/components/iconify';
import { GlobalIcons } from 'src/utils/icons';
import { shikshaMitraToast } from 'src/components/toast';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { renderUnsavedConfirmation } from 'src/components/confirm-dialog/render-unsaved-confirmation';
import { useSaveScheduleResourcesMutation } from 'src/redux/communication/schoolScheduleApi';

import { scheduleError } from './SchoolScheduleForm';
import ScheduleAttachments, { isSchedulePhoto, scheduleAttachmentLimit } from './ScheduleAttachments';

export default function EventPhotosDialog({
  detail,
  onClose,
}: {
  detail: ScheduleDetail;
  onClose: () => void;
}) {
  const { form, occurrence } = detail;
  const existing = detail.resourceFiles ?? [];
  const existingPhotos = existing.filter(isSchedulePhoto);
  const otherFiles = existing.filter((file) => !isSchedulePhoto(file));
  const [photos, setPhotos] = useState(existingPhotos);
  const [uploading, setUploading] = useState(false);
  const [discard, setDiscard] = useState(false);
  const [error, setError] = useState('');
  const [save, { isLoading: saving }] = useSaveScheduleResourcesMutation();
  const busy = uploading || saving;
  const dirty =
    photos.length !== existingPhotos.length ||
    photos.some((file, index) => file.id !== existingPhotos[index]?.id);
  const limit = scheduleAttachmentLimit - otherFiles.length;

  const requestClose = () => {
    if (busy) return;
    if (dirty) setDiscard(true);
    else onClose();
  };

  const savePhotos = async () => {
    if (!form.version || !occurrence || busy || !dirty) return;
    setError('');
    try {
      await save({
        id: form.id,
        version: form.version,
        occurrenceKey: occurrence.key,
        text: detail.resources ?? '',
        files: [...otherFiles, ...photos],
      }).unwrap();
      shikshaMitraToast.success({ message: 'Event photos saved' });
      onClose();
    } catch (failure) {
      setError(scheduleError(failure));
    }
  };

  return (
    <>
      <CustomDialog
        open
        maxWidth="sm"
        title="Upload Event Photos"
        titleIcon={<Iconify icon={GlobalIcons.image} />}
        titleInfo="Photos are shared with people who can view this event."
        closeButtonLabel="Close event photos"
        handleClose={requestClose}
        guardUnsavedChanges={false}
        disableClose={busy}
        hasForm={false}
      >
        <DialogScrollContent>
          <Stack spacing={1.5}>
            <Typography variant="subtitle1" sx={{ overflowWrap: 'anywhere' }}>
              {form.title}
            </Typography>
            {error && <Alert severity="error">{error}</Alert>}
            <FormLabel component="div" id="event-photos-label">Event photos</FormLabel>
            <ScheduleAttachments
              id={form.id}
              labelId="event-photos-label"
              academicYearId={form.academicYearId}
              occurrenceKey={occurrence?.key}
              attachments={photos}
              onChange={setPhotos}
              onUploadingChange={setUploading}
              disabled={saving}
              photosOnly
              limit={limit}
            />
            <Typography variant="caption" color="text.secondary">
              {limit > 0
                ? `Up to ${limit} ${limit === 1 ? 'photo' : 'photos'}.`
                : 'This event has reached the five-file limit.'}
            </Typography>
          </Stack>
        </DialogScrollContent>
        <DialogActions>
          <Button
            type="button"
            size="small"
            variant="outlined"
            color="inherit"
            disabled={busy}
            startIcon={<Iconify icon={GlobalIcons.cancel} />}
            onClick={requestClose}
          >
            Cancel
          </Button>
          <Button
            type="button"
            size="small"
            variant="contained"
            color="inherit"
            loading={saving}
            loadingPosition="start"
            disabled={!dirty || uploading || !form.version || !occurrence}
            startIcon={<Iconify icon={GlobalIcons.submit} />}
            onClick={savePhotos}
          >
            {saving ? 'Saving…' : 'Save photos'}
          </Button>
        </DialogActions>
      </CustomDialog>
      {discard && renderUnsavedConfirmation(() => setDiscard(false), onClose)}
    </>
  );
}
