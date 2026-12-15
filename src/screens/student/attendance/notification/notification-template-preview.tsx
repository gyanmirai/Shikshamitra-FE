import type { StudentNotificationOwner } from 'src/redux/student/notifications/request-context';
import type { AcademicNotificationTemplate , AcademicNotificationTemplatePreview } from 'src/redux/academic-notifications/template-types';

import { useState } from 'react';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { DetailSection } from 'src/components/detail-view';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { Alert, Stack, Button, Skeleton, Typography, DialogActions } from '@mui/material';
import { useStudentNotificationTemplateHistoryQuery, useLazyStudentNotificationTemplatePreviewQuery } from 'src/redux/student/notifications/template-api';

import { revisionTone, revisionStatus } from './notification-template-model';

export function NotificationSample({ result, loading, error }: {
  result?: AcademicNotificationTemplatePreview;
  loading: boolean;
  error: boolean;
}) {
  if (loading) return <Skeleton role="status" aria-label="Loading sample preview" variant="rounded" width="100%" height={72} />;
  if (error) return <Alert severity="error">The sample preview could not be loaded. Try again.</Alert>;
  if (!result) return null;
  if (!result.isSynthetic || !result.rendered.isSuccess) {
    return <Alert severity="warning">The template could not render with sample data.</Alert>;
  }
  return (
    <Stack gap={0.5} aria-live="polite" sx={{ width: 1, p: 1.5, borderRadius: 1, bgcolor: 'background.neutral', overflowWrap: 'anywhere' }}>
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
      <Button size="small" color="inherit" variant="outlined" loading={query.isFetching}
        startIcon={<Iconify icon={GlobalIcons.eye} width={16} />}
        onClick={() => load({ ...identity, templateId, revisionId })}>Load sample preview</Button>
      <NotificationSample result={query.currentData} loading={query.isFetching} error={query.isError} />
    </Stack>
  );
}

export function NotificationTemplateVersionsDialog({ identity, template, onClose }: {
  identity: StudentNotificationOwner;
  template: AcademicNotificationTemplate;
  onClose: () => void;
}) {
  return (
    <CustomDialog open maxWidth="sm" title="Template Version History" handleClose={onClose}
      titleInfo="Review saved versions and preview each one with sample data."
      headerContent={<Typography variant="body2" color="text.secondary">{template.templateName}</Typography>}>
      <DialogScrollContent>
        <StudentTemplateVersions identity={identity} templateId={template.templateId} />
      </DialogScrollContent>
      <DialogActions>
        <Button size="small" color="inherit" variant="outlined" onClick={onClose}
          startIcon={<Iconify icon={GlobalIcons.cancel} width={16} />}>Close</Button>
      </DialogActions>
    </CustomDialog>
  );
}

export function StudentTemplateVersions({ identity, templateId }: {
  identity: StudentNotificationOwner;
  templateId: string;
}) {
  const [selectedRevision, setSelectedRevision] = useState('');
  const query = useStudentNotificationTemplateHistoryQuery({ ...identity, templateId }, { refetchOnMountOrArgChange: true });
  const [load, preview] = useLazyStudentNotificationTemplatePreviewQuery();

  function togglePreview(revisionId: string) {
    if (selectedRevision === revisionId) {
      setSelectedRevision('');
      return;
    }
    setSelectedRevision(revisionId);
    load({ ...identity, templateId, revisionId });
  }
  return (
    <DetailSection title="Saved Versions" icon={GlobalIcons.history}
      helpText="Published and draft versions are shown with their current status." contentSpacing={1}>
      {query.isError && <Alert severity="error" action={<Button size="small" color="inherit" variant="outlined"
        onClick={query.refetch}>Retry</Button>}>Template versions could not be loaded.</Alert>}
      {!query.currentData && query.isFetching &&
        <Skeleton role="status" aria-label="Loading template versions" variant="rounded" height={56} />}
      {query.isSuccess && !query.currentData?.length &&
        <Typography variant="body2" color="text.secondary">No versions have been saved.</Typography>}
      {(query.currentData ?? []).map((version) => (
        <Stack key={version.revisionId} gap={1} sx={{ '&:not(:last-child)': { borderBottom: 1, borderColor: 'divider', pb: 1 } }}>
          <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1} flexWrap="wrap">
            <Stack direction="row" gap={1} alignItems="center" useFlexGap flexWrap="wrap">
              <Typography variant="subtitle2">Version {version.revision}</Typography>
              <Label color={revisionTone(version)}>{revisionStatus(version)}</Label>
            </Stack>
            <Button size="small" color="inherit" variant="outlined" aria-expanded={selectedRevision === version.revisionId}
              aria-label={`${selectedRevision === version.revisionId ? 'Hide' : 'Show'} preview for version ${version.revision}`}
              startIcon={<Iconify icon={GlobalIcons.eye} width={16} />}
              onClick={() => togglePreview(version.revisionId)}>
              {selectedRevision === version.revisionId ? 'Hide preview' : 'Preview'}
            </Button>
          </Stack>
          {selectedRevision === version.revisionId && preview.originalArgs?.revisionId === version.revisionId &&
            <NotificationSample result={preview.currentData} loading={preview.isFetching} error={preview.isError} />}
        </Stack>
      ))}
    </DetailSection>
  );
}
