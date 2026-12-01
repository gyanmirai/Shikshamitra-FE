import type { AdmissionApplicationWorkflow } from 'src/redux/student/admissions/admission-applications-api';

import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { StudentFeedback } from 'src/components/student-feedback';
import { FormSectionCard } from 'src/components/form-section-card';
import { Box, Stack, Button, Skeleton, Typography } from '@mui/material';
import { useGetAdmissionFeeSelectionQuery } from 'src/redux/student/admissions/admission-fee-selection-api';

import { getStageStatusColor, getStageStatusLabel } from './application-progress-model';

export function ApplicationFinalizedEvidence({
  applicationId,
  workflow,
  finalizationRecorded,
}: {
  applicationId: string;
  workflow?: AdmissionApplicationWorkflow;
  finalizationRecorded: boolean;
}) {
  // This read is authorized by the Applications.View grant already required by the workspace.
  const feeQuery = useGetAdmissionFeeSelectionQuery(applicationId, {
    refetchOnMountOrArgChange: true,
  });
  const fee =
    feeQuery.currentData?.applicationId === applicationId ? feeQuery.currentData : undefined;
  const feeConfirmed =
    fee?.onboardingConfirmed ||
    workflow?.stages.some((stage) => stage.id === fee?.ownerStageId && stage.status === 2);
  const documents =
    workflow?.stages.filter(
      (stage) => stage.documentVerificationEnabled || stage.stageType === 5
    ) ?? [];
  const documentCompleted = documents.length > 0 && documents.every((stage) => stage.status === 2);
  const documentSkipped = documents.some((stage) => stage.status === 3);
  return (
    <FormSectionCard
      title="Admission Evidence"
      aria-label="Admission Evidence"
      icon={GlobalIcons.prerequisites}
      titleTypographyProps={{ component: 'h3' }}
      descriptionTooltip="Review saved fee confirmation, document stage outcomes, and primary contact records."
      sx={{ minWidth: 0, containerType: 'inline-size' }}
    >
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1fr)',
          gap: 2,
          '& > :not(:first-child)': { borderTop: 1, borderColor: 'divider', pt: 2 },
          '@container (min-width: 680px)': {
            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            '& > :not(:first-child)': { borderTop: 0, borderLeft: 1, pt: 0, pl: 2 },
          },
        }}
      >
        <Stack spacing={0.5} sx={{ minWidth: 0 }}>
          <Stack direction="row" alignItems="center" spacing={0.75}>
            <Iconify
              icon={GlobalIcons.paymentSummary}
              width={20}
              aria-hidden
              sx={{ color: 'text.secondary' }}
            />
            <Typography variant="subtitle2" component="h4">Fee Structure</Typography>
          </Stack>
          {feeQuery.isLoading || (feeQuery.isFetching && !fee) ? (
            <Skeleton height={32} role="status" aria-label="Loading Fee Confirmation" />
          ) : feeQuery.isError || !fee ? (
            <StudentFeedback
              notificationKey="STU-0197"
              presentation="toast"
              severity="error"
              toastAction={
                <Button size="small" color="inherit" onClick={() => feeQuery.refetch()}>
                  Retry
                </Button>
              }
            >
              Fee confirmation could not be loaded.
            </StudentFeedback>
          ) : (
            <>
              <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
                {fee.selection
                  ? `${fee.selection.structureName} · Revision ${fee.selection.revisionNumber}`
                  : fee.available
                    ? 'No Fee Structure Selected.'
                    : 'No Fee Confirmation Stage Configured.'}
              </Typography>
              <Label
                color={
                  fee.selection && feeConfirmed ? 'success' : fee.available ? 'warning' : 'default'
                }
                sx={{ alignSelf: 'flex-start' }}
              >
                {fee.selection
                  ? feeConfirmed
                    ? 'Confirmed'
                    : 'Selected'
                  : fee.available
                    ? 'Not Confirmed'
                    : 'Not Configured'}
              </Label>
            </>
          )}
        </Stack>
        <Stack spacing={0.5} sx={{ minWidth: 0 }}>
          <Stack direction="row" alignItems="center" spacing={0.75}>
            <Iconify
              icon="mdi:file-check-outline"
              width={20}
              aria-hidden
              sx={{ color: 'text.secondary' }}
            />
            <Typography variant="subtitle2" component="h4">Documents</Typography>
          </Stack>
          <Typography variant="body2" color="text.secondary">
            {documentCompleted
              ? 'Document Verification Stages Completed.'
              : documentSkipped
                ? 'Document Verification Includes a Skipped Stage.'
                : documents.length
                  ? 'Review the Saved Document Stage Outcomes.'
                  : 'No Document Verification Stage Recorded.'}
          </Typography>
          {documents.map((stage) => (
            <Stack
              key={stage.id}
              direction="row"
              spacing={0.5}
              alignItems="center"
              useFlexGap
              flexWrap="wrap"
            >
              <Typography variant="caption" sx={{ overflowWrap: 'anywhere' }}>
                {stage.name}
              </Typography>
              <Label color={getStageStatusColor(stage.status)}>
                {getStageStatusLabel(stage.status)}
              </Label>
            </Stack>
          ))}
        </Stack>
        <Stack spacing={0.5} sx={{ minWidth: 0 }}>
          <Stack direction="row" alignItems="center" spacing={0.75}>
            <Iconify
              icon="mdi:account-check-outline"
              width={20}
              aria-hidden
              sx={{ color: 'text.secondary' }}
            />
            <Typography variant="subtitle2" component="h4">Primary Contact</Typography>
          </Stack>
          <Typography variant="body2" color="text.secondary">
            {finalizationRecorded
              ? 'Contact details retained from admission.'
              : 'Admission contact record unavailable.'}
          </Typography>
          <Label
            color={finalizationRecorded ? 'success' : 'default'}
            sx={{ alignSelf: 'flex-start' }}
          >
            {finalizationRecorded ? 'Saved' : 'Not Recorded'}
          </Label>
        </Stack>
      </Box>
    </FormSectionCard>
  );
}
