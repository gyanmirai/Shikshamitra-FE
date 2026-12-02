import type { AcademicNotificationEvent } from 'src/redux/academic-notifications/types';
import type { StudentNotificationOwner } from 'src/redux/student/notifications/request-context';
import type { AcademicNotificationTemplate, PreviewAcademicNotificationDraft } from 'src/redux/academic-notifications/template-types';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Label } from 'src/components/label';
import SubmitButton from 'src/components/submit-button';
import { FormBusyRegion } from 'src/components/form-busy-region';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormSectionCard } from 'src/components/form-section-card';
import { useFormikErrorFocus } from 'src/hooks/use-formik-error-focus';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { Alert, Stack, Button, TextField, Typography, DialogActions } from '@mui/material';
import { usePreviewStudentNotificationDraftMutation } from 'src/redux/student/notifications/template-api';
import { NotificationTemplateTextField } from 'src/screens/academic/AcademicNotification/Components/notification-template-text-field';

import { NotificationTemplateActions } from './notification-template-actions';
import { useNotificationTemplateForm } from './use-notification-template-form';
import { revisionStatus, templateChannel } from './notification-template-model';
import { studentNotificationEventLabel, studentNotificationRecipientLabel } from './notification-events';
import { NotificationSample, SavedTemplatePreview, StudentTemplateVersions } from './notification-template-preview';

export function NotificationTemplateDialog({
  identity, event, initialTemplate, academicMediumId, scopeLabel, canManage, canRemove, onClose,
}: {
  identity: StudentNotificationOwner;
  event: AcademicNotificationEvent;
  initialTemplate?: AcademicNotificationTemplate;
  academicMediumId: string | null;
  scopeLabel: string;
  canManage: boolean;
  canRemove: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const [acting, setActing] = useState(false);
  const [showVersions, setShowVersions] = useState(false);
  const [previewDraft, preview] = usePreviewStudentNotificationDraftMutation();
  const { form, template, recipientKind, applySavedTemplate } = useNotificationTemplateForm({ identity, event, academicMediumId, initialTemplate });
  useFormikErrorFocus(form);

  const { definition } = event;
  const busy = form.isSubmitting || acting;
  const editable = canManage && (!template || (template.isCurrent && !template.isRetired));
  const { requestNavigation, confirmation } = useUnsavedNavigation(form.dirty, {
    blockNavigation: busy, guardContextChanges: true, onNavigationApproved: onClose, push: router.push,
  });
  const requestClose = () => requestNavigation(() => {});
  const displayError = (field: keyof typeof form.values) => (form.touched[field] || form.submitCount) ? form.errors[field] : undefined;
  const subjectError = displayError('subject');
  const bodyError = displayError('body');
  const { subject, body, languageCode } = form.values;
  const command: PreviewAcademicNotificationDraft = { eventKey: definition.eventKey, academicMediumId, recipientKind,
    channel: templateChannel, subject, body, languageCode: languageCode.trim().toLowerCase() };
  const previewMatches = JSON.stringify(preview.originalArgs?.command) === JSON.stringify(command);

  return (
    <>
      <CustomDialog open maxWidth="sm" title={initialTemplate ? 'Notification Template' : 'New Notification Template'}
        titleStatus={template && <Label>{revisionStatus(template)} · Version {template.revision}</Label>}
        titleInfo="Use sample data to review the wording before publishing a draft."
        headerContent={<Typography variant="body2">{studentNotificationEventLabel(definition.eventKey)} · {scopeLabel}</Typography>}
        handleClose={requestClose} guardUnsavedChanges={false} disableClose={busy}
        formProps={{ noValidate: true, onSubmit: (submitEvent) => {
          submitEvent.preventDefault();
          if (editable && !busy && form.dirty) form.submitForm();
        } }}>
        <DialogScrollContent>
          <FormBusyRegion busy={busy} showOverlay={false}>
            <Stack gap={2}>
              {typeof form.status === 'string' && <Alert severity="error">{form.status}</Alert>}
              <FormSectionCard title="Template Details">
                <Typography variant="body2" color="text.secondary">{studentNotificationRecipientLabel(recipientKind)} · In-app</Typography>
                <ShakingTextField error={Boolean(displayError('templateName'))}>
                  <TextField {...form.getFieldProps('templateName')} label="Template name" required size="small" fullWidth
                    disabled={busy || !editable || Boolean(template)}
                    error={Boolean(displayError('templateName'))} helperText={displayError('templateName')} />
                </ShakingTextField>
                <ShakingTextField error={Boolean(displayError('languageCode'))}>
                  <TextField {...form.getFieldProps('languageCode')} label="Language code" required size="small" fullWidth
                    disabled={busy || !editable || Boolean(template)}
                    error={Boolean(displayError('languageCode'))} helperText={displayError('languageCode') ?? 'For example, en or hi.'} />
                </ShakingTextField>
              </FormSectionCard>
              <FormSectionCard title="Message">
                <NotificationTemplateTextField input={form.getFieldProps('subject')} error={subjectError}
                  variables={definition.variables} disabled={busy} readOnly={!editable} onValue={(value) => form.setFieldValue('subject', value)} />
                <NotificationTemplateTextField input={form.getFieldProps('body')} error={bodyError}
                  variables={definition.variables} disabled={busy} readOnly={!editable} onValue={(value) => form.setFieldValue('body', value)} />
                {editable && (!template || form.dirty) && (
                  <>
                    <Button size="small" variant="outlined" sx={{ alignSelf: 'flex-start' }}
                      disabled={busy || preview.isLoading || !body.trim() || Boolean(form.errors.subject || form.errors.body || form.errors.languageCode)}
                      onClick={() => previewDraft({ ...identity, command })}>Preview draft</Button>
                    {previewMatches && <NotificationSample result={preview.data} loading={preview.isLoading} error={preview.isError} />}
                  </>
                )}
                {template && !form.dirty && <SavedTemplatePreview key={template.revisionId} identity={identity}
                  templateId={template.templateId} revisionId={template.revisionId} />}
              </FormSectionCard>
              {template && (
                <>
                  <NotificationTemplateActions identity={identity} template={template} canManage={editable} canRemove={canRemove}
                    disabled={form.dirty} busy={busy} onBusy={setActing} onSaved={applySavedTemplate} onRemoved={onClose} />
                  <Button size="small" variant="outlined" sx={{ alignSelf: 'flex-start' }} disabled={busy}
                    aria-expanded={showVersions} onClick={() => setShowVersions(!showVersions)}>
                    {showVersions ? 'Hide version history' : 'Version history'}
                  </Button>
                  {showVersions && <StudentTemplateVersions identity={identity} templateId={template.templateId} />}
                </>
              )}
            </Stack>
          </FormBusyRegion>
        </DialogScrollContent>
        <DialogActions sx={{ p: 2, flexWrap: 'wrap' }}>
          <Button size="small" variant="outlined" color="inherit" disabled={busy} onClick={requestClose}>Close</Button>
          {editable && <SubmitButton buttonText={template?.isPublished ? 'Save new draft' : 'Save draft'}
            disabled={busy || !form.dirty} loading={form.isSubmitting} />}
        </DialogActions>
      </CustomDialog>
      {confirmation}
    </>
  );
}
