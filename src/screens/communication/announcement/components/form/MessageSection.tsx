import { useFormikContext } from 'formik';
import { GlobalIcons } from 'src/utils/icons';
import { Editor } from 'src/components/editor';
import FileUploader from 'src/components/custom-upload';
import { FormSectionCard } from 'src/components/form-section-card';
import { Checkbox, FormControlLabel, Stack, TextField, Typography } from '@mui/material';

import ChannelFormats from './ChannelFormats';

import type { ISchoolWiseAnnouncement } from '../../type';

export default function MessageSection({ academicYearId }: { academicYearId?: string }) {
  const { values, errors, touched, setFieldValue, setFieldTouched, isSubmitting } =
    useFormikContext<ISchoolWiseAnnouncement>();
  const canAcknowledge = values.notification_preferences.includes('In-App');
  const file = Array.isArray(values.attachment) ? values.attachment[0] : values.attachment;

  return (
    <FormSectionCard
      title="Message"
      icon={GlobalIcons.doc}
      descriptionTooltip="Write the shared message, then customize and preview each selected channel."
    >
      <Stack spacing={2}>
        <Stack spacing={1}>
          <Typography variant="body2" fontWeight={600}>
            Message
          </Typography>
          <Editor
            editable={!isSubmitting}
            value={values.description}
            onChange={(value) => setFieldValue('description', value)}
            placeholder="Write the announcement"
            editorProps={{
              attributes: {
                role: 'textbox',
                'aria-label': 'Announcement message',
                'aria-multiline': 'true',
              },
            }}
          />
          {touched.description && errors.description && (
            <Typography color="error" variant="caption">
              {errors.description}
            </Typography>
          )}
        </Stack>
        <FileUploader
          value={
            file instanceof File
              ? file
              : file
                ? { name: values.attachments?.[0]?.name ?? 'Attachment', url: file, filePath: file }
                : undefined
          }
          multiple={false}
          disabled={isSubmitting}
          maxFileSizeMb={5}
          onChange={(value) => setFieldValue('attachment', value ?? null)}
          primaryText="Add an attachment"
          secondaryText="Maximum file size is 5 MB"
        />
        <TextField
          fullWidth
          size="small"
          label="Action link"
          name="link"
          value={values.link}
          onChange={(event) => setFieldValue('link', event.target.value)}
          onBlur={() => setFieldTouched('link', true)}
          error={Boolean(touched.link && errors.link)}
          helperText={touched.link ? errors.link : undefined}
        />
        <FormControlLabel
          control={
            <Checkbox
              checked={values.isAllowAcknoledgement && canAcknowledge}
              onChange={(event) => setFieldValue('isAllowAcknoledgement', event.target.checked)}
            />
          }
          disabled={!canAcknowledge}
          label="Require acknowledgement"
        />
        <ChannelFormats academicYearId={academicYearId} />
      </Stack>
    </FormSectionCard>
  );
}
