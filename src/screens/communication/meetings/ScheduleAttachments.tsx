'use client';

import type { ScheduleAttachment } from 'src/redux/communication/schoolScheduleApi';

import { useState } from 'react';
import { Alert, Button, Stack, Typography } from '@mui/material';
import {
  useUploadScheduleAttachmentMutation,
  useDownloadScheduleAttachmentMutation,
} from 'src/redux/communication/schoolScheduleApi';

export default function ScheduleAttachments({
  id,
  academicYearId,
  attachments,
  occurrenceKey,
  onChange,
}: {
  id: string;
  academicYearId: string;
  attachments: ScheduleAttachment[];
  occurrenceKey?: string;
  onChange?: (value: ScheduleAttachment[]) => void;
}) {
  const [upload, uploading] = useUploadScheduleAttachmentMutation();
  const [download, downloading] = useDownloadScheduleAttachmentMutation();
  const [error, setError] = useState('');
  const add = async (file?: File) => {
    if (!file || !onChange) return;
    setError('');
    if (file.size < 1 || file.size > 5 * 1024 * 1024) {
      setError('Choose a file of up to 5 MB.');
      return;
    }
    try {
      onChange([...attachments, await upload({ id, academicYearId, file }).unwrap()]);
    } catch {
      setError('The file could not be uploaded. Choose a supported file and try again.');
    }
  };
  const get = async (attachment: ScheduleAttachment) => {
    setError('');
    try {
      const content = await download({ id, fileId: attachment.id, occurrenceKey }).unwrap();
      const url = URL.createObjectURL(content);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = attachment.name;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setError('The file could not be downloaded.');
    }
  };
  return (
    <Stack spacing={1} alignItems="flex-start">
      {error && <Alert severity="error">{error}</Alert>}
      {attachments.map((attachment) => (
        <Stack direction="row" alignItems="center" spacing={1} key={attachment.id}>
          {onChange ? (
            <Typography variant="body2">{attachment.name}</Typography>
          ) : (
            <Button size="small" disabled={downloading.isLoading} onClick={() => get(attachment)}>
              {attachment.name}
            </Button>
          )}
          {onChange && (
            <Button
              size="small"
              disabled={uploading.isLoading}
              onClick={() => onChange(attachments.filter((item) => item.id !== attachment.id))}
            >
              Remove
            </Button>
          )}
        </Stack>
      ))}
      {onChange && (
        <Button
          component="label"
          variant="outlined"
          size="small"
          disabled={uploading.isLoading || attachments.length >= 5}
        >
          {uploading.isLoading ? 'Uploading…' : 'Add attachment'}
          <input
            hidden
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,.docx,.xlsx,.pptx"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              add(file);
            }}
          />
        </Button>
      )}
    </Stack>
  );
}
