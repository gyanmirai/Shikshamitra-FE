import { useId, useState } from 'react';
import { useFormikContext } from 'formik';
import { Stack, FormLabel } from '@mui/material';
import FileUploader from 'src/components/custom-upload';

import {
  announcementAttachmentAccept,
  validateAnnouncementAttachment,
  announcementAttachmentMaxSizeMb,
  selectedAnnouncementAttachments,
} from '../../announcementAttachments';

import type { ISchoolWiseAnnouncement } from '../../type';

export function AnnouncementAttachments() {
  const labelId = useId();
  const { values, errors, setFieldValue, isSubmitting } =
    useFormikContext<ISchoolWiseAnnouncement>();
  const [rejection, setRejection] = useState('');
  const files = selectedAnnouncementAttachments(values.attachment).map((file) => {
    if (typeof file !== 'string') return file;
    const saved = values.attachments?.find(({ url }) => url === file);
    return {
      name: saved?.name ?? 'Attachment',
      filePath: file,
      url: file,
      announcementUrl: file,
      size: saved?.sizeInBytes,
      type: saved?.contentType,
    };
  });

  return (
    <Stack spacing={1}>
      <FormLabel id={labelId} component="div">
        Attachments
      </FormLabel>
      <FileUploader
        value={files}
        disabled={isSubmitting}
        parentsProps={{ role: 'group', 'aria-labelledby': labelId }}
        dragProps={{ sx: { height: 'auto', minHeight: files.length ? undefined : 88 } }}
        accept={announcementAttachmentAccept}
        maxFileSizeMb={announcementAttachmentMaxSizeMb}
        validateFile={validateAnnouncementAttachment}
        error={rejection || (typeof errors.attachment === 'string' ? errors.attachment : undefined)}
        onReject={setRejection}
        showRejectionToast={false}
        onChange={(next) => {
          setRejection('');
          setFieldValue(
            'attachment',
            next.flatMap<File | string>((file) => {
              if (file instanceof File) return [file];
              return 'announcementUrl' in file && typeof file.announcementUrl === 'string'
                ? [file.announcementUrl]
                : [];
            })
          );
        }}
        primaryText="Add attachments"
        secondaryText="PDF, PNG, JPG, DOCX, XLSX or PPTX. Up to 5 MB per file."
      />
    </Stack>
  );
}
