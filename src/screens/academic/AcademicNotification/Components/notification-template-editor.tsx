import type { RootState } from 'src/redux/store';
import type { AcademicNotificationTemplate } from 'src/redux/academic-notifications/template-types';
import type { AcademicNotificationEvent, AcademicNotificationQueueStatus, AcademicNotificationCacheIdentity } from 'src/redux/academic-notifications/types';

import { useId, useState } from 'react';
import { useSelector } from 'react-redux';
import { useRouter } from 'next/navigation';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';
import SubmitButton from 'src/components/submit-button';
import CustomTooltip from 'src/components/custom-tooltip';
import { hasGrantedPermission } from 'src/utils/permissions';
import { FormBusyRegion } from 'src/components/form-busy-region';
import { FormSectionCard } from 'src/components/form-section-card';
import { useFormikErrorFocus } from 'src/hooks/use-formik-error-focus';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import { communicationPermissions } from 'src/constants/comminication-menu';
import { InfoTooltipIcon } from 'src/components/custom-tooltip/info-tooltip-icon';
import { CommunicationChannelType } from 'src/redux/communication/communicationTypes';
import { Box, Stack, Alert, Button, Drawer, IconButton, Typography } from '@mui/material';
import { notificationEventLabel } from 'src/redux/academic-notifications/response-adapters';
import { WhatsAppApprovalStatus, useAcademicWhatsAppApprovalQuery } from 'src/redux/academic-notifications/whatsapp-approval-api';

import { NotificationDraftPreview } from './notification-draft-preview';
import { NotificationTemplateFields } from './notification-template-fields';
import { NotificationTemplatePreview } from './notification-template-preview';
import { NotificationTemplateActions } from './notification-template-actions';
import { NotificationWhatsAppApproval } from './notification-whatsapp-approval';
import { templateActionError, useNotificationTemplateForm } from '../use-notification-template-form';
import { templateRevisionStatus, NotificationTemplateVersions } from './notification-template-versions';

const drawerInset = { xs: 2, sm: 3 };

export function NotificationTemplateEditor({
  event, initialTemplate, identity, academicMediumId, scopeLabel, canManage, canDelete, queueStatus, onClose,
}: {
  event: AcademicNotificationEvent;
  initialTemplate?: AcademicNotificationTemplate;
  identity: AcademicNotificationCacheIdentity;
  academicMediumId: string | null;
  scopeLabel: string;
  canManage: boolean;
  canDelete: boolean;
  queueStatus?: AcademicNotificationQueueStatus;
  onClose: () => void;
}) {
  const titleId = useId();
  const router = useRouter();
  const [actionBusy, setActionBusy] = useState(false);
  const [showVersions, setShowVersions] = useState(false);
  const { form, template, applySavedTemplate } = useNotificationTemplateForm({
    event, initialTemplate, identity, academicMediumId,
  });
  useFormikErrorFocus(form);
  const busy = form.isSubmitting || actionBusy;
  const canEdit = canManage && !template?.isRetired;
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const canViewProvider = hasGrantedPermission(permissions, communicationPermissions.settings.providerSettings);
  const canManageProvider = canEdit && hasGrantedPermission(permissions, communicationPermissions.settings.manageProviderSettings);
  const whatsapp = form.values.channel === CommunicationChannelType.WhatsApp;
  const publishedWhatsApp = whatsapp && template?.isPublished === true && !template.isRetired;
  const approval = useAcademicWhatsAppApprovalQuery({
    ...identity, templateId: template?.templateId ?? '', revisionId: template?.revisionId ?? '',
  }, { skip: !publishedWhatsApp || !canViewProvider, refetchOnMountOrArgChange: true });
  const binding = approval.currentData?.binding;
  const approved = !approval.isFetching && !approval.isError && approval.currentData?.bindingMatchesProvider === true &&
    binding?.providerStatus === WhatsAppApprovalStatus.Approved && Boolean(binding.providerTemplateId && binding.lastSyncedAt);
  const testDisabled = whatsapp && (!publishedWhatsApp || (canViewProvider && !approved));
  const { requestNavigation, confirmation } = useUnsavedNavigation(form.dirty, {
    guardContextChanges: true, blockNavigation: busy, onNavigationApproved: onClose, push: router.push,
  });
  const requestClose = () => requestNavigation(() => {});
  const showDraftPreview = canEdit && (!template || form.dirty);

  return (
    <>
      <Drawer anchor="right" open onClose={requestClose} disableEscapeKeyDown={busy} slotProps={{ paper: {
        role: 'dialog', 'aria-modal': true, 'aria-labelledby': titleId,
        sx: { maxWidth: '100%', width: { xs: '100%', sm: 608 } },
      } }}>
        <Box component="form" noValidate onSubmit={form.handleSubmit}
          sx={{ display: 'flex', flexDirection: 'column', height: 1, minHeight: 0 }}>
          <Stack direction="row" alignItems="flex-start" justifyContent="space-between" gap={1}
            sx={{ px: drawerInset, py: 2, flexShrink: 0, borderBottom: 1, borderColor: 'divider' }}>
            <Stack gap={0.5} sx={{ minWidth: 0 }}>
              <Stack direction="row" gap={1} flexWrap="wrap" alignItems="center">
                <Typography variant="h6" component="h2" id={titleId}>
                  {initialTemplate ? 'Notification Template' : 'New Notification Template'}
                </Typography>
                {template && <Label>{templateRevisionStatus(template)} · Version {template.revision}</Label>}
                <InfoTooltipIcon compact label="Notification template information" disabled={busy}
                  title={canEdit
                    ? 'Publish a saved draft to make that version available to notification rules.'
                    : 'Inspect this template and preview its wording with sample data.'} />
              </Stack>
              <Typography variant="body2" color="text.secondary">{notificationEventLabel(event)}</Typography>
            </Stack>
            <CustomTooltip title={busy ? '' : 'Close template editor'} placement="left" describeChild disableInteractive>
              <IconButton type="button" aria-label="Close template editor" onClick={requestClose} disabled={busy}
                sx={{ width: 44, height: 44, flexShrink: 0 }}>
                <Iconify icon={GlobalIcons.cancel} width={20} aria-hidden sx={{ pointerEvents: 'none' }} />
              </IconButton>
            </CustomTooltip>
          </Stack>
          <Scrollbar sx={{ flex: 1, minHeight: 0, px: drawerInset, py: 2 }}>
            <FormBusyRegion busy={busy} showOverlay={false}>
              <Stack gap={2}>
                {typeof form.status === 'string' && <Alert severity="error">{form.status}</Alert>}
                <NotificationTemplateFields event={event} form={form} locked={Boolean(template) || !canEdit}
                  disabled={busy} readOnly={!canEdit} scopeLabel={scopeLabel} />
                {whatsapp && !publishedWhatsApp && <Alert severity="info">Publish this version before linking it for WhatsApp approval.</Alert>}
                {publishedWhatsApp && !canViewProvider && (
                  <Alert severity="info">Ask a staff member with Provider Settings access to check WhatsApp approval for this version.</Alert>
                )}
                {template && publishedWhatsApp && canViewProvider && (
                  <NotificationWhatsAppApproval key={template.revisionId} identity={identity} template={template}
                    context={approval.currentData} isFetching={approval.isFetching} isError={approval.isError}
                    reload={async () => { await approval.refetch(); }}
                    canManage={canManageProvider} disabled={form.dirty} busy={busy} onBusy={setActionBusy} />
                )}
                {(showDraftPreview || template) && (
                  <FormSectionCard
                    title={showDraftPreview ? 'Draft Preview with Sample Data' : 'Sample Preview'}
                    titleTypographyProps={{ component: 'h3' }}
                    icon={GlobalIcons.eye}
                    descriptionTooltip="The preview substitutes sample values for variables and does not send a notification."
                  >
                    {showDraftPreview ? (
                      <NotificationDraftPreview event={event} values={form.values} academicMediumId={academicMediumId} identity={identity} />
                    ) : template && (
                      <NotificationTemplatePreview key={template.concurrencyStamp} identity={identity}
                        templateId={template.templateId} revisionId={template.revisionId} channel={template.channel} />
                    )}
                  </FormSectionCard>
                )}
                {template && (
                  <FormSectionCard title="Versions and Actions" titleTypographyProps={{ component: 'h3' }}
                    icon={GlobalIcons.history} descriptionTooltip="Review earlier versions and use the actions available for the current version.">
                    <NotificationTemplateActions identity={identity} template={template} canManage={canEdit} canDelete={canDelete}
                      disabled={form.dirty} testDisabled={testDisabled} queueStatus={queueStatus} busy={busy}
                      onBusy={setActionBusy} onSaved={applySavedTemplate}
                      onDeleted={onClose} onError={(error, fallback) => form.setStatus(templateActionError(error, fallback))} />
                    <Button type="button" size="small" variant="outlined" aria-expanded={showVersions} sx={{ alignSelf: 'flex-start' }}
                      disabled={busy} onClick={() => setShowVersions(!showVersions)}>
                      {showVersions ? 'Hide version history' : 'Version history'}
                    </Button>
                    {showVersions && <NotificationTemplateVersions identity={identity} templateId={template.templateId} />}
                  </FormSectionCard>
                )}
              </Stack>
            </FormBusyRegion>
          </Scrollbar>
          {canEdit && (
            <Stack direction="row" gap={1} alignItems="center" justifyContent="flex-end"
              sx={{ px: drawerInset, py: 1.75, flexShrink: 0, bgcolor: 'background.paper', borderTop: 1, borderColor: 'divider' }}>
              <Button type="button" size="small" color="inherit" variant="outlined" disabled={busy}
                startIcon={<Iconify icon={GlobalIcons.cancel} width={18} />} onClick={requestClose}>
                Cancel
              </Button>
              <SubmitButton buttonText={template?.isPublished ? 'Save new draft' : 'Save draft'}
                startIcon={<Iconify icon={GlobalIcons.submit} width={18} />} disabled={!form.dirty || busy} loading={form.isSubmitting} />
            </Stack>
          )}
        </Box>
      </Drawer>
      {confirmation}
    </>
  );
}
