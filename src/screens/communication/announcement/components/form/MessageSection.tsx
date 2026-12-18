import { useFormikContext } from 'formik';
import { GlobalIcons } from 'src/utils/icons';
import { Editor } from 'src/components/editor';
import { FormSectionCard } from 'src/components/form-section-card';
import ShakingTextField from 'src/components/shaking-text-field';
import { Grid, FormControl, FormHelperText, FormLabel } from '@mui/material';

import { AnnouncementAttachments } from './AnnouncementAttachments';

import type { ISchoolWiseAnnouncement } from '../../type';

export default function MessageSection() {
  const { values, errors, touched, setFieldValue, setFieldTouched, isSubmitting, submitCount } =
    useFormikContext<ISchoolWiseAnnouncement>();
  const messageError = touched.description || submitCount > 0 ? errors.description : undefined;

  return (
    <FormSectionCard
      title="Message"
      icon={GlobalIcons.doc}
      descriptionTooltip="Write the shared message for the selected delivery channels."
    >
      <Grid container spacing={2}>
        <Grid size={12}>
          <ShakingTextField error={Boolean(messageError)}>
            <FormControl
              required
              fullWidth
              error={Boolean(messageError)}
              data-announcement-invalid={Boolean(messageError)}
              tabIndex={messageError ? -1 : undefined}
              onBlur={() => setFieldTouched('description', true)}
            >
              <FormLabel id="announcement-message-label" sx={{ mb: 1 }}>
                Message
              </FormLabel>
              <Editor
                editable={!isSubmitting}
                error={Boolean(messageError)}
                value={values.description}
                onChange={(value) => setFieldValue('description', value)}
                placeholder="Write the announcement"
                sx={{ minHeight: 128, '& .tiptap': { minHeight: 80 } }}
                editorProps={{
                  attributes: {
                    role: 'textbox',
                    'aria-label': 'Announcement message',
                    'aria-multiline': 'true',
                    'aria-required': 'true',
                    'aria-invalid': String(Boolean(messageError)),
                    ...(messageError ? { 'aria-describedby': 'announcement-message-error' } : {}),
                  },
                }}
              />
              {messageError && (
                <FormHelperText id="announcement-message-error">{messageError}</FormHelperText>
              )}
            </FormControl>
          </ShakingTextField>
        </Grid>
        <Grid size={12}>
          <AnnouncementAttachments />
        </Grid>
      </Grid>
    </FormSectionCard>
  );
}
