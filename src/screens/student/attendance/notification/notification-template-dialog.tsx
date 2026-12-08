import type { AcademicNotificationEvent } from 'src/redux/academic-notifications/types';
import type { StudentNotificationOwner } from 'src/redux/student/notifications/request-context';
import type { AcademicNotificationTemplate, PreviewAcademicNotificationDraft } from 'src/redux/academic-notifications/template-types';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { FormBusyRegion } from 'src/components/form-busy-region';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormSectionCard } from 'src/components/form-section-card';
import { DetailGrid, DetailField } from 'src/components/detail-view';
import { useFormikErrorFocus } from 'src/hooks/use-formik-error-focus';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { Alert, Stack, Button, TextField, Typography, DialogActions } from '@mui/material';
import { usePreviewStudentNotificationDraftMutation } from 'src/redux/student/notifications/template-api';
import { NotificationTemplateTextField } from 'src/screens/academic/AcademicNotification/Components/notification-template-text-field';

import { NotificationTemplateActions } from './notification-template-actions';
import { useNotificationTemplateForm } from './use-notification-template-form';
import { revisionTone, revisionStatus, templateChannel } from './notification-template-model';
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
        titleStatus={template && <Label color={revisionTone(template)}>{revisionStatus(template)} · Version {template.revision}</Label>}
        titleInfo="Use sample data to review the wording before publishing a draft."
        headerContent={<Typography variant="body2" color="text.secondary">{studentNotificationEventLabel(definition.eventKey)} · {scopeLabel}</Typography>}
        handleClose={requestClose} guardUnsavedChanges={false} disableClose={busy}
        formProps={{ noValidate: true, onSubmit: (submitEvent) => {
          submitEvent.preventDefault();
          if (editable && !busy && form.dirty) form.submitForm();
        } }}>
        <DialogScrollContent>
          <FormBusyRegion busy={form.isSubmitting} label="Saving draft…">
            <Stack gap={2}>
              <FormSectionCard title="Template Details" icon={GlobalIcons.admissionDetails} sx={{ containerType: 'inline-size' }}
                descriptionTooltip="The template name and language are set when the first draft is saved.">
                <DetailGrid>
                  <DetailField label="Recipient" value={studentNotificationRecipientLabel(recipientKind)} />
                  <DetailField label="Channel" value="In-app" />
                  {template && <>
                    <DetailField label="Template name" value={form.values.templateName} />
                    <DetailField label="Language code" value={form.values.languageCode} />
                  </>}
                </DetailGrid>
                {!template && <>
                  <ShakingTextField error={Boolean(displayError('templateName'))}>
                    <TextField {...form.getFieldProps('templateName')} label="Template name" required size="small" fullWidth
                      disabled={busy || !editable}
                      error={Boolean(displayError('templateName'))} helperText={displayError('templateName')} />
                  </ShakingTextField>
                  <ShakingTextField error={Boolean(displayError('languageCode'))}>
                    <TextField {...form.getFieldProps('languageCode')} label="Language code" required size="small" fullWidth
                      disabled={busy || !editable}
                      error={Boolean(displayError('languageCode'))} helperText={displayError('languageCode') ?? 'For example, en or hi.'} />
                  </ShakingTextField>
                </>}
              </FormSectionCard>
              <FormSectionCard title="Message" icon={GlobalIcons.documentIcon}
                descriptionTooltip="Use the available variables to insert details for this notification event.">
                {editable ? <>
                  <NotificationTemplateTextField input={form.getFieldProps('subject')} error={subjectError}
                    variables={definition.variables} disabled={busy} onValue={(value) => form.setFieldValue('subject', value)} />
                  <NotificationTemplateTextField input={form.getFieldProps('body')} error={bodyError}
                    variables={definition.variables} disabled={busy} onValue={(value) => form.setFieldValue('body', value)} />
                </> : <>
                  <DetailField label="Subject" value={subject} />
                  <DetailField label="Message" value={<Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{body}</Typography>} />
                </>}
                {editable && (!template || form.dirty) && (
                  <>
                    <Button size="small" color="inherit" variant="outlined" sx={{ alignSelf: 'flex-start' }}
                      startIcon={<Iconify icon={GlobalIcons.eye} width={16} />} loading={preview.isLoading}
                      disabled={busy || !body.trim() || Boolean(form.errors.subject || form.errors.body || form.errors.languageCode)}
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
                  <Button size="small" color="inherit" variant="outlined" sx={{ alignSelf: 'flex-start' }} disabled={busy}
                    startIcon={<Iconify icon={GlobalIcons.history} width={16} />}
                    aria-expanded={showVersions} onClick={() => setShowVersions(!showVersions)}>
                    {showVersions ? 'Hide version history' : 'Version history'}</Button>
                  {showVersions && <StudentTemplateVersions identity={identity} templateId={template.templateId} />}
                </>
              )}
              {typeof form.status === 'string' && <Alert severity="error">{form.status}</Alert>}
            </Stack>
          </FormBusyRegion>
        </DialogScrollContent>
        <DialogActions>
          <Button size="small" variant="outlined" color="inherit" disabled={busy} onClick={requestClose}
            startIcon={<Iconify icon={GlobalIcons.cancel} width={16} />}>{editable ? 'Cancel' : 'Close'}</Button>
          {editable && <Button size="small" type="submit" variant="contained" color="inherit"
            startIcon={<Iconify icon={GlobalIcons.submit} width={16} />}
            disabled={busy || !form.dirty} loading={form.isSubmitting}>{template?.isPublished ? 'Save new draft' : 'Save draft'}</Button>}
        </DialogActions>
      </CustomDialog>
      {confirmation}
    </>
  );
}
