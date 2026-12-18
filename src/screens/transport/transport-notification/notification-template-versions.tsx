import type { TransportNotificationIdentity } from 'src/redux/transport/notifications-api';
import type { AcademicNotificationTemplate } from 'src/redux/academic-notifications/template-types';

import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { FormSectionCard } from 'src/components/form-section-card';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { Alert, Stack, Button, Skeleton, Typography, DialogActions } from '@mui/material';
import { useTransportNotificationTemplateHistoryQuery } from 'src/redux/transport/notifications-api';

import { transportNotificationTemplateName } from './notification-workspace';

export function TransportNotificationTemplateVersions({ identity, template, onClose }: {
  identity: TransportNotificationIdentity;
  template: AcademicNotificationTemplate;
  onClose: () => void;
}) {
  const history = useTransportNotificationTemplateHistoryQuery({ ...identity, id: template.templateId });

  return (
    <CustomDialog open title="Template Versions" maxWidth="sm" hasForm={false} handleClose={onClose}
      titleInfo="Review the subject and message saved for each version of this template.">
      <DialogScrollContent>
        <Stack spacing={2}>
          <Typography variant="body2" color="text.secondary">
            {transportNotificationTemplateName(template.templateName, template.eventKey)}
          </Typography>
          {history.isLoading && <Stack role="status" aria-label="Loading template versions">
            <Skeleton variant="text" width="45%" />
            <Skeleton variant="text" />
            <Skeleton variant="text" width="75%" />
          </Stack>}
          {history.isError && <Alert severity="error" action={<Button size="small" onClick={history.refetch}>Retry</Button>}>
            Versions could not be loaded.
          </Alert>}
          {history.isSuccess && !history.currentData?.length && (
            <Alert severity="info">This template has no saved versions.</Alert>
          )}
          {history.currentData?.map((item) => (
            <FormSectionCard key={item.revisionId} title={`Version ${item.revision}`} icon={GlobalIcons.history}
              descriptionTooltip="The subject and message saved for this version."
              action={<Label color={item.isPublished ? 'success' : 'default'}>{item.isPublished ? 'Published' : 'Draft'}</Label>}>
              <Stack component="dl" spacing={1} sx={{ m: 0, overflowWrap: 'anywhere' }}>
                <div>
                  <Typography component="dt" variant="caption" color="text.secondary">Subject</Typography>
                  <Typography component="dd" variant="body2" sx={{ m: 0 }}>{item.subject}</Typography>
                </div>
                <div>
                  <Typography component="dt" variant="caption" color="text.secondary">Message</Typography>
                  <Typography component="dd" variant="body2" sx={{ m: 0, whiteSpace: 'pre-wrap' }}>{item.body}</Typography>
                </div>
              </Stack>
            </FormSectionCard>
          ))}
        </Stack>
      </DialogScrollContent>
      <DialogActions>
        <Button size="small" variant="outlined" color="inherit" onClick={onClose}
          startIcon={<Iconify icon={GlobalIcons.cancel} />}>Close</Button>
      </DialogActions>
    </CustomDialog>
  );
}
