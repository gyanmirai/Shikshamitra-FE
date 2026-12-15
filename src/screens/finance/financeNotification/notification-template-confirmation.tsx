import type { FinanceNotificationIdentity } from 'src/redux/finance/notifications/api';
import type { AcademicNotificationTemplate } from 'src/redux/academic-notifications/template-types';

import { useState } from 'react';
import { Alert, Stack, Button } from '@mui/material';
import { shikshaMitraToast } from 'src/components/toast';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { useDeleteFinanceNotificationDraftMutation, usePublishFinanceNotificationTemplateMutation } from 'src/redux/finance/notifications/api';

import { financeNotificationTemplateName } from './notification-workspace';

export function FinanceNotificationTemplateConfirmation({ action, identity, template, onClose }: {
  action: 'publish' | 'delete';
  identity: FinanceNotificationIdentity;
  template: AcademicNotificationTemplate;
  onClose: () => void;
}) {
  const [error, setError] = useState('');
  const [publish, publishing] = usePublishFinanceNotificationTemplateMutation();
  const [remove, removing] = useDeleteFinanceNotificationDraftMutation();
  const isPublish = action === 'publish';
  const name = financeNotificationTemplateName(template.templateName, template.eventKey);
  const isWorking = publishing.isLoading || removing.isLoading;

  async function confirm() {
    setError('');
    const { templateId: id, revisionId, concurrencyStamp } = template;
    try {
      await (isPublish ? publish : remove)({ ...identity, id, revisionId, concurrencyStamp }).unwrap();
      shikshaMitraToast.success({ message: isPublish ? 'Template published.' : 'Draft deleted.' });
      onClose();
    } catch (failure) {
      setError(parseApiProblemDetail(failure).detail);
    }
  }

  return (
    <ConfirmDialog open title={isPublish ? 'Publish Template' : 'Delete Draft'}
      icon={isPublish ? 'info' : 'error'} onClose={onClose}
      content={<Stack spacing={1}>
        <span>{isPublish
          ? `Publish “${name}” so it can be used by notification rules?`
          : `Delete the draft for “${name}”?`}</span>
        {error && <Alert severity="error">{error}</Alert>}
      </Stack>}
      action={<Button variant="contained" color={isPublish ? 'inherit' : 'error'}
        loading={isWorking} onClick={() => confirm()}>{isPublish ? 'Publish' : 'Delete draft'}</Button>} />
  );
}
