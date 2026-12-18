import type { TransportNotificationIdentity } from 'src/redux/transport/notifications-api';
import type { AcademicNotificationTemplate, AcademicNotificationTemplatePreview } from 'src/redux/academic-notifications/template-types';

import { useState } from 'react';
import { useFormik } from 'formik';
import { object, string } from 'yup';
import { useRouter } from 'next/navigation';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { shikshaMitraToast } from 'src/components/toast';
import { FormBusyRegion } from 'src/components/form-busy-region';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormSectionCard } from 'src/components/form-section-card';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { CommunicationChannelType } from 'src/redux/communication/communicationTypes';
import { Alert, Stack, Button, TextField, Typography, DialogActions } from '@mui/material';
import {
  useSaveTransportNotificationTemplateMutation, useCreateTransportNotificationTemplateMutation,
  usePreviewTransportNotificationTemplateMutation,
} from 'src/redux/transport/notifications-api';

import { transportNotificationRecipient, transportNotificationTemplateName, transportNotificationMessageErrors } from './notification-workspace';

const templateSchema = object({
  templateName: string().trim().max(160, 'Use 160 characters or fewer.').required('Enter a template name.'),
  subject: string().trim().required('Enter a subject.'),
});

export function TransportNotificationTemplateDialog({ identity, eventKey, mediumId, variableKeys, template, onClose }: {
  identity: TransportNotificationIdentity;
  eventKey: string;
  mediumId?: string;
  variableKeys: readonly string[];
  template?: AcademicNotificationTemplate;
  onClose: () => void;
}) {
  const router = useRouter();
  const [sample, setSample] = useState<AcademicNotificationTemplatePreview>();
  const [preview, previewState] = usePreviewTransportNotificationTemplateMutation();
  const [create] = useCreateTransportNotificationTemplateMutation();
  const [save] = useSaveTransportNotificationTemplateMutation();
  const variant = {
    eventKey, channel: CommunicationChannelType.InApp, recipientKind: transportNotificationRecipient(eventKey),
    languageCode: 'en', academicMediumId: template ? template.academicMediumId : mediumId ?? null,
  } as const;
  const form = useFormik({
    initialValues: { templateName: template?.templateName ?? '', subject: template?.subject ?? '', body: template?.body ?? '' },
    validationSchema: templateSchema,
    validate: ({ subject, body }) => transportNotificationMessageErrors(subject.trim(), body.trim(), variableKeys),
    onSubmit: async (values, { setStatus }) => {
      setStatus(undefined);
      const subject = values.subject.trim();
      const body = values.body.trim();
      try {
        if (template && !template.isPublished) {
          await save({ ...identity, id: template.templateId, revisionId: template.revisionId,
            concurrencyStamp: template.concurrencyStamp, subject, body }).unwrap();
        } else {
          await create({ ...identity, draft: { ...variant, templateName: values.templateName.trim(), subject, body, existingTemplateId: template?.templateId,
            headerConcurrencyStamp: template?.headerConcurrencyStamp } }).unwrap();
        }
        shikshaMitraToast.success({ message: 'Template draft saved.' });
        onClose();
      } catch (error) {
        setStatus(parseApiProblemDetail(error).detail);
      }
    },
  });
  const busy = form.isSubmitting || previewState.isLoading;
  const { requestNavigation, confirmation } = useUnsavedNavigation(form.dirty, {
    blockNavigation: busy, guardContextChanges: true, onNavigationApproved: onClose, push: router.push,
  });
  const close = () => requestNavigation(() => {});
  const canSave = !busy && (!template || template.isPublished || form.dirty);
  const nameError = form.touched.templateName && form.errors.templateName;
  const subjectError = form.touched.subject && form.errors.subject;
  const messageError = form.touched.body && form.errors.body;
  async function previewDraft() {
    form.setStatus(undefined);
    setSample(undefined);
    const subject = form.values.subject.trim();
    const body = form.values.body.trim();
    const errors = transportNotificationMessageErrors(subject, body, variableKeys);
    if (errors.subject || errors.body) {
      form.setTouched({ ...form.touched, subject: true, body: true }, false);
      form.setErrors(errors);
      return;
    }
    try {
      setSample(await preview({ ...identity, draft: { ...variant, subject, body } }).unwrap());
    } catch (error) {
      form.setStatus(parseApiProblemDetail(error).detail);
    }
  }

  return (
    <>
      <CustomDialog open title={template && !template.isPublished ? 'Edit Template Draft' : 'New Template Draft'} maxWidth="sm"
        titleInfo="Drafts can be previewed and revised before publishing them for use in Transport rules."
        handleClose={close} guardUnsavedChanges={false} disableClose={busy} formProps={{ noValidate: true, onSubmit: (event) => {
          event.preventDefault();
          if (canSave) form.submitForm();
        } }}>
        <DialogScrollContent>
          <FormBusyRegion busy={busy} label={form.isSubmitting ? 'Saving draft…' : 'Rendering sample…'}>
            <Stack spacing={2}>
              {form.status && <Alert severity="error">{form.status}</Alert>}
              <FormSectionCard title="Message Details" icon={GlobalIcons.documentIcon}
                descriptionTooltip={variant.recipientKind === 'AssignedDriver'
                  ? 'This English message is delivered in-app to the assigned driver.'
                  : 'This English message is delivered in-app to the primary guardian.'}>
                <ShakingTextField error={Boolean(nameError)}>
                  <TextField label="Template name" size="small" fullWidth required={!template} disabled={Boolean(template)}
                    {...form.getFieldProps('templateName')} value={transportNotificationTemplateName(form.values.templateName, eventKey)}
                    error={Boolean(nameError)} helperText={nameError} />
                </ShakingTextField>
                <ShakingTextField error={Boolean(subjectError)}>
                  <TextField label="Subject" size="small" fullWidth required {...form.getFieldProps('subject')}
                    error={Boolean(subjectError)} helperText={subjectError}
                    onChange={(event) => { setSample(undefined); form.setStatus(undefined); form.handleChange(event); }} />
                </ShakingTextField>
                <ShakingTextField error={Boolean(messageError)}>
                  <TextField label="Message" size="small" fullWidth required multiline minRows={4} {...form.getFieldProps('body')}
                    error={Boolean(messageError)}
                    helperText={messageError || (variableKeys.length ? `Optional variables: ${variableKeys.map((key) => `{{${key}}}`).join(', ')}.` : undefined)}
                    onChange={(event) => { setSample(undefined); form.setStatus(undefined); form.handleChange(event); }} />
                </ShakingTextField>
                <Button size="small" color="inherit" variant="outlined" onClick={() => previewDraft()}
                  loading={previewState.isLoading} disabled={busy || !form.values.subject.trim() || !form.values.body.trim()}
                  startIcon={<Iconify icon={GlobalIcons.eye} />} sx={{ alignSelf: 'flex-end' }}>Preview sample</Button>
              </FormSectionCard>
              {sample && (sample.rendered.isSuccess
                ? <FormSectionCard title="Sample Preview" icon={GlobalIcons.eye} aria-label="Sample preview"
                    descriptionTooltip="This preview uses sample data.">
                    <Typography variant="subtitle2">{sample.rendered.subject}</Typography>
                    <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{sample.rendered.body}</Typography>
                  </FormSectionCard>
                : <Alert severity="error">{sample.rendered.errorCode?.endsWith(':RequiredVariableMissing')
                    ? 'Sample data is unavailable for this event. Try again or contact support if it continues.'
                    : 'The sample could not be rendered. Try again.'}</Alert>)}
            </Stack>
          </FormBusyRegion>
        </DialogScrollContent>
        <DialogActions>
          <Button size="small" color="inherit" variant="outlined" onClick={close} disabled={busy}
            startIcon={<Iconify icon={GlobalIcons.cancel} />}>Cancel</Button>
          <Button size="small" color="inherit" type="submit" variant="contained" disabled={!canSave}
            loading={form.isSubmitting} startIcon={<Iconify icon={GlobalIcons.submit} />}>Save draft</Button>
        </DialogActions>
      </CustomDialog>
      {confirmation}
    </>
  );
}
