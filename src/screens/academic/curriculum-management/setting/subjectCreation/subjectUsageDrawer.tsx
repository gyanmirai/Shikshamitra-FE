'use client';

import { useRouter } from 'src/routes/hooks';
import { Label } from 'src/components/label';
import { Stack, Skeleton, Typography } from '@mui/material';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';

import { getSubjectMasterStatusLabel } from '../subjectMasterStatus';
import { DependencyUsageCard } from '../components/DependencyUsageCard';
import { SubjectRelatedRecords } from './components/SubjectRelatedRecords';
import { useSubjectUsageViewModel } from './hooks/useSubjectUsageViewModel';

import type { SubjectUsageDrawerProps } from './subjectUsage.types';

export default function SubjectUsageDrawer({
  open,
  onClose,
  selectedSubject,
  usageData,
  isLoading = false,
}: SubjectUsageDrawerProps) {
  const router = useRouter();
  const viewModel = useSubjectUsageViewModel(usageData);
  const statusLabel = getSubjectMasterStatusLabel(selectedSubject?.status);

  const navigateToDependency = (path: string) => {
    onClose();
    router.push(path);
  };

  return (
    <CustomDialog
      open={open}
      handleClose={onClose}
      hasForm={false}
      guardUnsavedChanges={false}
      titleInfo="See which classes, elective groups, and academic modules use this subject."
      maxWidth="md"
      title={
        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
          <Typography component="span" variant="subtitle1">
            {selectedSubject?.name || 'Subject Usage & Details'}
          </Typography>
          <Label color="default" variant="soft">
            {statusLabel}
          </Label>
        </Stack>
      }
      paperProps={{ sx: { maxWidth: 720, width: '100%', maxHeight: '90vh', borderRadius: 2 } }}
    >
      <DialogScrollContent
        sx={{
          bgcolor: 'background.neutral',
          display: 'flex',
          flexDirection: 'column',
          gap: 1.5,
          p: 2,
        }}
      >
        {isLoading ? (
          <Stack spacing={1.5}>
            <Skeleton variant="rounded" height={250} />
            <Skeleton variant="rounded" height={200} />
          </Stack>
        ) : (
          <>
            <DependencyUsageCard
              metrics={viewModel.metrics}
              helpText="Counts show the academic records currently linked to this subject in each module."
            />
            <SubjectRelatedRecords
              allocationLabels={viewModel.allocationLabels}
              electiveGroupLabels={viewModel.electiveGroupLabels}
              counts={viewModel.counts}
              isInUse={viewModel.isInUse}
              onNavigate={navigateToDependency}
            />
          </>
        )}
      </DialogScrollContent>
    </CustomDialog>
  );
}
