import type { AcademicNotificationTemplatePreview } from 'src/redux/academic-notifications/template-types';
import type { AcademicNotificationChannel, AcademicNotificationCacheIdentity } from 'src/redux/academic-notifications/types';

import { useState } from 'react';
import { sanitizeHtml } from 'src/utils/sanitize-html';
import { CommunicationChannelType } from 'src/redux/communication/communicationTypes';
import { Box, Stack, Alert, Button, Typography, CircularProgress } from '@mui/material';
import { useLazyAcademicNotificationTemplatePreviewQuery } from 'src/redux/academic-notifications/template-api';

export function NotificationTemplatePreview({ identity, templateId, revisionId, channel }: {
  identity: AcademicNotificationCacheIdentity;
  templateId: string;
  revisionId: string;
  channel: AcademicNotificationChannel;
}) {
  const [trigger, query] = useLazyAcademicNotificationTemplatePreviewQuery();
  const [requested, setRequested] = useState(false);
  const result = query.currentData;

  function load() {
    setRequested(true);
    trigger({ ...identity, templateId, revisionId });
  }

  if (!requested) return <Button size="small" variant="outlined" onClick={() => load()}>Load sample preview</Button>;
  if (query.isFetching) return <CircularProgress size={20} aria-label="Loading sample preview" />;
  if (query.isError) return (
    <Alert severity="error" action={<Button size="small" onClick={() => load()}>Retry</Button>}>
      The sample preview could not be loaded.
    </Alert>
  );
  if (result?.isSynthetic !== true || !result.rendered.isSuccess) {
    return <Alert severity="warning">This revision could not render with sample data.</Alert>;
  }

  return (
    <Stack gap={1.5}>
      <Typography variant="caption" color="text.secondary">
        {channel === CommunicationChannelType.WebPush ? 'Saved browser push template with sample data' : 'Preview with sample data'}
      </Typography>
      <NotificationSampleMessage rendered={result.rendered} channel={channel} />
    </Stack>
  );
}

export function NotificationSampleMessage({ rendered, channel }: {
  rendered: AcademicNotificationTemplatePreview['rendered'];
  channel: AcademicNotificationChannel;
}) {
  return (
    <>
      <Typography variant="subtitle2" sx={{ overflowWrap: 'anywhere' }}>{rendered.subject}</Typography>
      <NotificationMessageBody body={rendered.body} channel={channel} />
    </>
  );
}

export function NotificationMessageBody({ body, channel }: {
  body: string | null;
  channel: AcademicNotificationChannel;
}) {
  if (channel === CommunicationChannelType.Email) {
    return (
      <Box sx={{ overflowWrap: 'anywhere' }}
        dangerouslySetInnerHTML={{ __html: sanitizeHtml(body) }} />
    );
  }

  return (
    <Typography component="div" variant="body2" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
      {body}
    </Typography>
  );
}
