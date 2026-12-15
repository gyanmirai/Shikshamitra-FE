import type { StudentOnboardingCase } from 'src/redux/student/onboarding/student-onboarding-types';

import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { StudentFeedback } from 'src/components/student-feedback';
import { FormSectionCard } from 'src/components/form-section-card';
import { skeletonReducedMotionSx } from 'src/theme/styles/skeleton';
import { DetailGrid, DetailField } from 'src/components/detail-view';
import { Box, Stack, Button, Skeleton, Typography } from '@mui/material';

import {
  onboardingCaseStage,
  onboardingStageMeta,
} from '../../onboarding/student-setup/student-onboarding-model';

type Props = {
  onboardingCase?: StudentOnboardingCase;
  hasCase: boolean;
  canView: boolean;
  loading: boolean;
  refreshing: boolean;
  error: boolean;
  onRetry: () => void;
};

export function ApplicationOnboardingHandover({
  onboardingCase: value,
  hasCase,
  canView,
  loading,
  refreshing,
  error,
  onRetry,
}: Props) {
  const meta = value ? onboardingStageMeta[onboardingCaseStage[value.status]] : undefined;
  // ActivateAsync stores this reference after creating the active enrollment.
  // completedAt is later: it records completion of the remaining access handoffs.
  const activated = Boolean(value?.studentEnrollmentId);
  const nextAction =
    value?.status === 5
      ? value.cancellationReason || 'Onboarding was cancelled.'
      : value?.primaryBlocker ||
        value?.lastError ||
        (activated
          ? value?.credentialsPending || value?.status === 6
            ? 'Complete pending Credentials tasks in Student Onboarding.'
            : value?.status === 4
              ? 'Onboarding completed. Review the student in Student Records.'
              : 'Review remaining onboarding tasks in Student Onboarding.'
          : value?.steps.find((step) => step.required && [0, 1, 3].includes(step.status))?.label ||
            (value?.status === 2
              ? 'Ready to activate in Student Onboarding.'
              : 'Review readiness in Student Onboarding.'));

  return (
    <FormSectionCard
      title="Onboarding Handover"
      aria-label="Onboarding Handover"
      icon={GlobalIcons.admissionStudent}
      titleTypographyProps={{ component: 'h3' }}
      descriptionTooltip="Placement, GR and roll numbers, fees, and accounts are completed in Student Onboarding. Fee confirmation does not record payment."
      action={meta && !error && <Label color={meta.color}>{meta.label}</Label>}
      sx={{ minWidth: 0, containerType: 'inline-size', ...skeletonReducedMotionSx }}
    >
      {!hasCase ? (
        <StudentFeedback
          notificationKey="STU-0201"
          presentation="persistent"
          severity="warning"
        >
          No onboarding case is linked to this application.
        </StudentFeedback>
      ) : !canView ? (
        <Typography variant="body2" color="text.secondary">
          Onboarding viewing access is required to see placement, identifiers and activation status.
        </Typography>
      ) : loading ? (
        <Stack
          role="status"
          spacing={1}
          aria-label="Loading Onboarding Handover"
          aria-busy
        >
          <Skeleton aria-hidden height={32} />
          <Skeleton aria-hidden height={32} />
          <Skeleton aria-hidden height={32} />
          <Skeleton aria-hidden variant="rounded" height={56} />
        </Stack>
      ) : error || !value ? (
        <StudentFeedback
          notificationKey="STU-0202"
          presentation="toast"
          severity="error"
          toastAction={
            <Button size="small" color="inherit" onClick={onRetry}>
              Retry
            </Button>
          }
        >
          Onboarding details could not be loaded.
        </StudentFeedback>
      ) : (
        <Stack spacing={2} aria-busy={refreshing}>
          {refreshing && (
            <Box role="status" aria-label="Refreshing Onboarding Handover" aria-busy>
              <Skeleton aria-hidden variant="text" width="35%" height={24} />
            </Box>
          )}
          <DetailGrid>
            <DetailField
              label="Class / division placement"
              labelAppearance="standard"
              value={
                value.divisionName ? (
                  `${value.intendedStandardName} / ${value.divisionName}`
                ) : (
                  <Label color="warning">Pending</Label>
                )
              }
            />
            <DetailField
              label="GR / Roll number"
              labelAppearance="standard"
              value={
                <Stack direction="row" spacing={0.5} useFlexGap flexWrap="wrap">
                  <Typography variant="body2">GR: {value.grNumber || 'Not Assigned'}</Typography>
                  <Typography variant="body2">
                    · Roll: {value.rollNumber ?? 'Not Assigned'}
                  </Typography>
                </Stack>
              }
            />
            <DetailField
              label="Student activation"
              labelAppearance="standard"
              value={
                <Label color={activated ? 'success' : value.status === 5 ? 'default' : 'warning'}>
                  {activated ? 'Activated' : value.status === 5 ? 'Cancelled' : 'Pending'}
                </Label>
              }
            />
          </DetailGrid>
          <Box sx={{ p: 1.5, bgcolor: 'background.neutral', borderRadius: 1 }}>
            <Typography variant="subtitle2">Next Action</Typography>
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ mt: 0.5, overflowWrap: 'anywhere' }}
            >
              {nextAction}
            </Typography>
          </Box>
        </Stack>
      )}
    </FormSectionCard>
  );
}
