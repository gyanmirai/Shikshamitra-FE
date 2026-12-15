import type { StudentNotificationOwner } from 'src/redux/student/notifications/request-context';
import type { AcademicNotificationTemplate } from 'src/redux/academic-notifications/template-types';

import { useState } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { shikshaMitraToast } from 'src/components/toast';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { Alert, Stack, Button, Typography } from '@mui/material';
import { FormSectionCard } from 'src/components/form-section-card';
import {
  usePublishStudentNotificationTemplateMutation,
  useDeleteStudentNotificationTemplateDraftMutation,
  useRestoreStudentNotificationTemplateDefaultMutation,
} from 'src/redux/student/notifications/template-api';

import { templateFailure } from './notification-template-model';

const actions = {
  publish: { title: 'Publish Draft', label: 'Publish draft', icon: GlobalIcons.publish, success: 'Template published.' },
  restore: { title: 'Restore Default Wording', label: 'Restore default as draft', icon: GlobalIcons.resetIcon, success: 'Default wording saved as a new draft.' },
  delete: { title: 'Discard Draft', label: 'Discard draft', icon: GlobalIcons.delete, success: 'Template draft discarded.' },
};

type Action = keyof typeof actions;

export function NotificationTemplateActions({ identity, template, canManage, canRemove, disabled, busy, onBusy, onSaved, onRemoved }: {
  identity: StudentNotificationOwner;
  template: AcademicNotificationTemplate;
  canManage: boolean;
  canRemove: boolean;
  disabled: boolean;
  busy: boolean;
  onBusy: (busy: boolean) => void;
  onSaved: (template: AcademicNotificationTemplate) => void;
  onRemoved: () => void;
}) {
  const [selected, setSelected] = useState<Action>();
  const [failure, setFailure] = useState('');
  const [publish] = usePublishStudentNotificationTemplateMutation();
  const [restore] = useRestoreStudentNotificationTemplateDefaultMutation();
  const [discard] = useDeleteStudentNotificationTemplateDraftMutation();
  const { templateId, revisionId, concurrencyStamp, headerConcurrencyStamp } = template;
  const draft = template.isCurrent && !template.isPublished && !template.isRetired;
  const allowed = {
    publish: canManage && draft,
    restore: canManage && template.isPublished && template.isCurrent && !template.isRetired && template.languageCode.toLowerCase() === 'en',
    delete: canRemove && draft,
  };
  const prompt = {
    publish: `Publish version ${template.revision} of ${template.templateName} for use in notification rules.`,
    restore: `Create a new draft of ${template.templateName} using the school starter wording.`,
    delete: `Discard draft version ${template.revision} of ${template.templateName}?`,
  };
  const availableActions = (Object.keys(actions) as Action[]).filter((action) => allowed[action]);

  async function run(action: Action) {
    if (!allowed[action] || busy || disabled) return;
    setFailure('');
    onBusy(true);
    const request = { ...identity, templateId, command: { revisionId, concurrencyStamp } };
    try {
      switch (action) {
        case 'publish': onSaved(await publish(request).unwrap()); break;
        case 'restore': onSaved(await restore({ ...identity, templateId, command: { headerConcurrencyStamp } }).unwrap()); break;
        case 'delete': await discard(request).unwrap(); onRemoved(); break;
        default: break;
      }
      setSelected(undefined);
      shikshaMitraToast.success({ message: actions[action].success });
    } catch (error) {
      setFailure(templateFailure(error));
    } finally {
      onBusy(false);
    }
  }

  if (!availableActions.length) return null;

  return (
    <>
      <FormSectionCard title="Template Actions" icon={GlobalIcons.academicFieldSettings}
        descriptionTooltip="Publish an available draft, restore starter wording, or discard a draft.">
        <Stack direction="row" gap={1} flexWrap="wrap">
          {availableActions.map((action) => (
            <Button key={action} size="small" variant="outlined" disabled={disabled || busy}
              color={action === 'delete' ? 'error' : 'inherit'}
              startIcon={<Iconify icon={actions[action].icon} width={16} />}
              onClick={() => { setFailure(''); setSelected(action); }}>{actions[action].label}</Button>
          ))}
        </Stack>
        {disabled && <Typography variant="caption" color="text.secondary">Save your changes to use these actions.</Typography>}
      </FormSectionCard>
      {selected && (
        <ConfirmDialog open title={actions[selected].title} icon={selected === 'delete' ? 'delete' : 'info'}
          onClose={() => setSelected(undefined)} disableCancel={busy} disableEscapeKeyDown={busy} disableBackdropClick={busy}
          content={<Stack gap={1}><Typography variant="body2">{prompt[selected]}</Typography>
            {failure && <Alert severity="error">{failure}</Alert>}</Stack>}
          action={<Button size="small" variant="contained" color={selected === 'delete' ? 'error' : 'inherit'} loading={busy}
            startIcon={<Iconify icon={actions[selected].icon} width={16} />}
            onClick={() => run(selected)}>{actions[selected].label}</Button>}
        />
      )}
    </>
  );
}
