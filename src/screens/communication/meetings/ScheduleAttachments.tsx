'use client';

import type { FileData } from 'src/components/custom-upload';
import type { ScheduleAttachment } from 'src/redux/communication/schoolScheduleApi';

import { useCallback, useRef, useState } from 'react';
import { Button, Stack } from '@mui/material';
import { Iconify } from 'src/components/iconify';
import { GlobalIcons } from 'src/utils/icons';
import FileUploader from 'src/components/custom-upload';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import {
  useUploadScheduleAttachmentMutation,
  useDownloadScheduleAttachmentMutation,
} from 'src/redux/communication/schoolScheduleApi';

const photoExtensions = /\.(png|jpe?g)$/i;
const attachmentExtensions = /\.(pdf|png|jpe?g|docx|xlsx|pptx)$/i;
export const scheduleAttachmentLimit = 5;

export function isSchedulePhoto(attachment: ScheduleAttachment) {
  return photoExtensions.test(attachment.name);
}

function attachmentId(file: File | FileData) {
  return 'attachmentId' in file ? file.attachmentId : undefined;
}

export default function ScheduleAttachments({
  id,
  academicYearId,
  attachments,
  occurrenceKey,
  onChange,
  disabled,
  onUploadingChange,
  photosOnly = false,
  limit = scheduleAttachmentLimit,
  labelId,
}: {
  id: string;
  academicYearId: string;
  attachments: ScheduleAttachment[];
  occurrenceKey?: string;
  onChange?: (value: ScheduleAttachment[]) => void;
  disabled?: boolean;
  onUploadingChange?: (uploading: boolean) => void;
  photosOnly?: boolean;
  limit?: number;
  labelId?: string;
}) {
  const [upload] = useUploadScheduleAttachmentMutation();
  const [download] = useDownloadScheduleAttachmentMutation();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [failedFiles, setFailedFiles] = useState<File[]>([]);
  const pending = useRef(false);
  const localFiles = useRef(new Map<string, File>());
  const readOnly = !onChange;
  const allowedFiles = photosOnly ? 'PNG or JPG' : 'PDF, PNG, JPG, DOCX, XLSX or PPTX';

  const loadFile = useCallback(
    async (file: FileData, signal?: AbortSignal) => {
      const fileId = attachmentId(file);
      if (typeof fileId !== 'string') throw new Error('Missing attachment ID');
      const localFile = localFiles.current.get(fileId);
      if (localFile) return localFile;

      signal?.throwIfAborted();
      const request = download({ id, fileId, occurrenceKey });
      const abort = () => request.abort();
      signal?.addEventListener('abort', abort, { once: true });
      try {
        return await request.unwrap();
      } finally {
        signal?.removeEventListener('abort', abort);
      }
    },
    [download, id, occurrenceKey]
  );

  const uploadFiles = async (selected: File[], existing: ScheduleAttachment[]) => {
    if (!onChange || disabled || pending.current) return;
    const files = selected.slice(0, Math.max(0, limit - existing.length));
    const limitError =
      selected.length > files.length ? `Only ${scheduleAttachmentLimit} files can be saved here.` : '';
    setError(limitError);
    setFailedFiles([]);
    if (!files.length) {
      onChange(existing);
      return;
    }

    pending.current = true;
    setUploading(true);
    onUploadingChange?.(true);
    const saved = [...existing];
    const failed: File[] = [];
    const errors: string[] = [];
    try {
      // Send one multipart upload at a time and keep every successful file on partial failure.
      // eslint-disable-next-line no-restricted-syntax
      for (const file of files) {
        try {
          // eslint-disable-next-line no-await-in-loop
          const attachment = await upload({ id, academicYearId, file }).unwrap();
          localFiles.current.set(attachment.id, file);
          saved.push(attachment);
        } catch (failure) {
          failed.push(file);
          errors.push(`${file.name}: ${parseApiProblemDetail(failure).detail}`);
        }
      }
      onChange(saved);
      setFailedFiles(failed);
      if (errors.length) {
        setError((message) => [message, ...errors].filter(Boolean).join(' '));
      }
    } finally {
      pending.current = false;
      setUploading(false);
      onUploadingChange?.(false);
    }
  };

  return (
    <Stack spacing={1}>
      <FileUploader
        readOnly={readOnly}
        hideDropzone={attachments.length >= limit}
        primaryText={photosOnly ? 'Add event photos' : 'Add an attachment'}
        secondaryText={`${allowedFiles}. Up to 5 MB per file${photosOnly ? '.' : ', five files max.'}`}
        parentsProps={labelId ? { role: 'group', 'aria-labelledby': labelId } : undefined}
        dragProps={{
          sx: {
            height: photosOnly && !attachments.length ? 112 : 'auto',
            minHeight: !photosOnly && !attachments.length ? 88 : undefined,
          },
        }}
        maxFileSizeMb={5}
        isLoading={uploading}
        disabled={disabled}
        accept={photosOnly ? '.png,.jpg,.jpeg' : '.pdf,.png,.jpg,.jpeg,.docx,.xlsx,.pptx'}
        validateFile={(file) => {
          if (!file.size) return `${file.name}: Choose a non-empty file.`;
          const allowed = (photosOnly ? photoExtensions : attachmentExtensions).test(file.name);
          return allowed ? undefined : `${file.name}: Choose ${allowedFiles}.`;
        }}
        error={error}
        value={attachments.map((file) => ({
          attachmentId: file.id,
          name: file.name,
          filePath: undefined,
          size: file.size,
          type: file.contentType,
        }))}
        loadFile={loadFile}
        showRejectionToast={false}
        onReject={setError}
        onChange={(files) => {
          const retained = new Set(files.map(attachmentId));
          const existing = attachments.filter((file) => retained.has(file.id));
          const selected = files.filter((file): file is File => file instanceof File);
          if (selected.length) {
            uploadFiles(selected, existing);
          } else if (onChange && !pending.current) {
            attachments.forEach((file) => {
              if (!retained.has(file.id)) localFiles.current.delete(file.id);
            });
            onChange(existing);
          }
        }}
      />
      {failedFiles.length > 0 && (
        <Button
          type="button"
          size="small"
          color="inherit"
          sx={{ alignSelf: 'flex-start' }}
          startIcon={<Iconify icon={GlobalIcons.upload} />}
          disabled={disabled || uploading}
          onClick={() => uploadFiles(failedFiles, attachments)}
        >
          Retry upload
        </Button>
      )}
    </Stack>
  );
}
