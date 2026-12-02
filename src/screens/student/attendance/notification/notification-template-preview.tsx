import type { StudentNotificationOwner } from 'src/redux/student/notifications/request-context';
import type { AcademicNotificationTemplatePreview } from 'src/redux/academic-notifications/template-types';

import { useState } from 'react';
import { Alert, Stack, Button, Typography } from '@mui/material';
import { useStudentNotificationTemplateHistoryQuery, useLazyStudentNotificationTemplatePreviewQuery } from 'src/redux/student/notifications/template-api';

import { revisionStatus } from './notification-template-model';

export function NotificationSample({ result, loading, error }: {
  result?: AcademicNotificationTemplatePreview;
  loading: boolean;
  error: boolean;
}) {
  if (loading) return <Typography role="status" variant="body2">Loading sample preview…</Typography>;
  if (error) return <Alert severity="error">The sample preview could not be loaded. Try again.</Alert>;
  if (!result) return null;
  if (!result.isSynthetic || !result.rendered.isSuccess) {
    return <Alert severity="warning">The template could not render with sample data.</Alert>;
  }
  return (
    <Stack gap={0.5} aria-live="polite" sx={{ overflowWrap: 'anywhere' }}>
      <Typography variant="caption" color="text.secondary">Preview with sample data</Typography>
      <Typography variant="subtitle2">{result.rendered.subject}</Typography>
      <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>{result.rendered.body}</Typography>
    </Stack>
  );
}

export function SavedTemplatePreview({ identity, templateId, revisionId }: {
  identity: StudentNotificationOwner;
  templateId: string;
  revisionId: string;
}) {
  const [load, query] = useLazyStudentNotificationTemplatePreviewQuery();
  return (
    <Stack gap={1} alignItems="flex-start">
      <Button size="small" variant="outlined" disabled={query.isFetching}
        onClick={() => load({ ...identity, templateId, revisionId })}>Load sample preview</Button>
      <NotificationSample result={query.currentData} loading={query.isFetching} error={query.isError} />
    </Stack>
  );
}

export function StudentTemplateVersions({ identity, templateId }: {
  identity: StudentNotificationOwner;
  templateId: string;
}) {
  const [selectedRevision, setSelectedRevision] = useState('');
  const query = useStudentNotificationTemplateHistoryQuery({ ...identity, templateId }, { refetchOnMountOrArgChange: true });
  if (query.isError) return (
    <Alert severity="error" action={<Button size="small" onClick={query.refetch}>Retry</Button>}>Template versions could not be loaded.</Alert>
  );
  if (!query.currentData && query.isFetching) return <Typography role="status" variant="body2">Loading template versions…</Typography>;
  return (
    <Stack gap={1}>
      {(query.currentData ?? []).map((version) => (
        <Stack key={version.revisionId} gap={1} sx={{ borderBottom: 1, borderColor: 'divider', pb: 1 }}>
          <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1} flexWrap="wrap">
            <Typography variant="body2">Version {version.revision} · {revisionStatus(version)}</Typography>
            <Button size="small" aria-expanded={selectedRevision === version.revisionId}
              onClick={() => setSelectedRevision(selectedRevision === version.revisionId ? '' : version.revisionId)}>
              {selectedRevision === version.revisionId ? 'Hide preview' : 'Preview'}
            </Button>
          </Stack>
          {selectedRevision === version.revisionId && <SavedTemplatePreview identity={identity} templateId={templateId} revisionId={version.revisionId} />}
        </Stack>
      ))}
    </Stack>
  );
}
