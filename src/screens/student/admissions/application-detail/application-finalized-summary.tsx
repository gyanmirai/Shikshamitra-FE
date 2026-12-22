'use client';

import type { RootState } from 'src/redux/store';
import type {
  AdmissionApplication,
  AdmissionApplicationWorkflow,
  AdmissionApplicationDecisionHistory,
} from 'src/redux/student/admissions/admission-applications-api';

import { useSelector } from 'react-redux';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import Link, { useLinkStatus } from 'next/link';
import { Iconify } from 'src/components/iconify';
import { hasGrantedPermission } from 'src/utils/permissions';
import { FormSectionCard } from 'src/components/form-section-card';
import { DetailGrid, DetailField } from 'src/components/detail-view';
import { studentPaths, studentPermissions } from 'src/constants/student-menu';
import { Box, Stack, Button, Skeleton, CircularProgress } from '@mui/material';
import { useGetStudentOnboardingCaseQuery } from 'src/redux/student/onboarding/student-onboarding-api';

import { ApplicationStageHeader } from './application-stage-header';
import { ApplicationDecisionHistory } from './application-decision-history';
import { formatWorkflowDateTime } from '../workflow-list/workflow-list-format';
import { ApplicationFinalizedEvidence } from './application-finalized-evidence';
import { ApplicationOnboardingHandover } from './application-onboarding-handover';
import { AdmissionPaymentDisclosure } from '../fee-selection/admission-payment-disclosure';

type Props = {
  application: AdmissionApplication;
  workflow?: AdmissionApplicationWorkflow;
  history?: AdmissionApplicationDecisionHistory[];
  historyLoading: boolean;
  historyError: boolean;
  onRetryHistory: () => void;
  navigationDisabled?: boolean;
  hideActions?: boolean;
};

function useFinalizedOnboardingCase(application: AdmissionApplication) {
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const canViewOnboarding = hasGrantedPermission(permissions, studentPermissions.onboarding.setup);
  const caseQuery = useGetStudentOnboardingCaseQuery(application.onboardingCaseId ?? '', {
    skip: !application.onboardingCaseId || !canViewOnboarding,
    refetchOnMountOrArgChange: true,
  });
  // currentData prevents a previous applicant's handover appearing during navigation.
  const onboardingCase =
    canViewOnboarding &&
    !caseQuery.isError &&
    caseQuery.currentData?.id === application.onboardingCaseId &&
    caseQuery.currentData?.applicationId === application.id
      ? caseQuery.currentData
      : undefined;
  const caseLoading = caseQuery.isLoading || (caseQuery.isFetching && !onboardingCase);
  return { permissions, canViewOnboarding, caseQuery, onboardingCase, caseLoading };
}

export function ApplicationFinalizedSummary({
  application,
  workflow,
  history,
  historyLoading,
  historyError,
  onRetryHistory,
  navigationDisabled = false,
  hideActions = false,
}: Props) {
  const { canViewOnboarding, caseQuery, onboardingCase, caseLoading } =
    useFinalizedOnboardingCase(application);
  const finalization = historyError
    ? undefined
    : history
        ?.filter((item) => item.status === 11)
        .sort((a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt))[0];
  const unavailable = !canViewOnboarding ? 'Onboarding access required' : 'Not available';
  const academicValue = (value?: string | null) =>
    caseLoading ? <Skeleton width="75%" /> : value || unavailable;

  return (
    <Stack
      id="admission-decision"
      spacing={2}
      sx={{ p: 1.5, minWidth: 0, containerType: 'inline-size' }}
    >
      <ApplicationStageHeader title="Admission Finalized" />
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1fr)',
          gap: 2,
          '@container (min-width: 800px)': {
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          },
        }}
      >
        <FormSectionCard
          title="Admission Summary"
          aria-label="Admission Summary"
          icon={GlobalIcons.admissionDetails}
          titleTypographyProps={{ component: 'h3' }}
          descriptionTooltip="See the applicant details and who finalized the admission."
          sx={{ minWidth: 0, containerType: 'inline-size' }}
        >
          <DetailGrid>
            {[
              {
                label: 'Student',
                value: onboardingCase?.studentName || application.applicantName || 'Not recorded',
              },
              { label: 'Application', value: application.applicationNumber },
              {
                label: 'Class / Academic year',
                value: academicValue(
                  onboardingCase
                    ? `${onboardingCase.intendedStandardName || application.standardName || 'Not recorded'} / ${onboardingCase.academicYearName || 'Not recorded'}`
                    : undefined
                ),
              },
              {
                label: 'Board / Medium',
                value: academicValue(
                  onboardingCase
                    ? `${onboardingCase.intendedBoardName || 'Not recorded'} / ${onboardingCase.intendedMediumName || 'Not recorded'}`
                    : undefined
                ),
              },
              {
                label: 'Finalized on',
                value: application.finalizedAt
                  ? formatWorkflowDateTime(application.finalizedAt)
                  : 'Not recorded',
              },
              {
                label: 'Finalized by',
                value: historyLoading ? (
                  <Skeleton width="65%" />
                ) : (
                  finalization?.actorName || (historyError ? 'History unavailable' : 'Not recorded')
                ),
              },
            ].map(({ label, value }) => (
              <DetailField key={label} label={label} value={value} labelAppearance="standard" />
            ))}
          </DetailGrid>
        </FormSectionCard>
        <ApplicationOnboardingHandover
          onboardingCase={onboardingCase}
          hasCase={Boolean(application.onboardingCaseId)}
          canView={canViewOnboarding}
          loading={caseLoading}
          refreshing={caseQuery.isFetching && Boolean(onboardingCase)}
          error={caseQuery.isError}
          onRetry={() => caseQuery.refetch()}
        />
      </Box>
      <ApplicationFinalizedEvidence
        applicationId={application.id}
        workflow={workflow}
        finalizationRecorded={Boolean(finalization)}
      />
      <AdmissionPaymentDisclosure
        title="Decision & Finalization History"
        icon={GlobalIcons.history}
        help="Review who recorded each decision or finalized the admission, when it happened, and any reason provided."
        defaultExpanded={false}
      >
        <ApplicationDecisionHistory
          compact
          isLoading={historyLoading}
          isError={historyError}
          data={history}
          latestNote={application.decisionReason}
          onRetry={onRetryHistory}
        />
      </AdmissionPaymentDisclosure>
      {!hideActions && (
        <ApplicationFinalizedActions application={application} disabled={navigationDisabled} />
      )}
    </Stack>
  );
}

function StudentRecordsNavigationIcon() {
  const { pending } = useLinkStatus();

  return (
    <>
      {pending ? (
        <CircularProgress size={18} color="inherit" aria-hidden />
      ) : (
        <Iconify icon={GlobalIcons.eye} width={18} aria-hidden />
      )}
      <Box
        component="span"
        role="status"
        sx={{
          position: 'absolute',
          width: '1px',
          height: '1px',
          clipPath: 'inset(50%)',
          overflow: 'hidden',
        }}
      >
        {pending ? 'Opening Student Records…' : ''}
      </Box>
    </>
  );
}

export function ApplicationFinalizedActions({
  application,
  disabled,
}: {
  application: AdmissionApplication;
  disabled?: boolean;
}) {
  const { permissions, canViewOnboarding, onboardingCase, caseLoading } =
    useFinalizedOnboardingCase(application);
  const completed = onboardingCase?.status === 4;
  const canViewRecords = hasGrantedPermission(permissions, studentPermissions.records.studentList);
  const onwardHref = !onboardingCase
    ? undefined
    : completed
      ? canViewRecords && onboardingCase.studentId
        ? `${studentPaths.records.studentList}?student=${encodeURIComponent(onboardingCase.studentId)}`
        : undefined
      : `${studentPaths.onboarding.setup}?search=${encodeURIComponent(application.applicationNumber)}`;
  return (
    <Stack
      direction="row"
      spacing={1}
      useFlexGap
      flexWrap="wrap"
      sx={{ width: 1, alignItems: 'center', justifyContent: 'flex-end' }}
    >
      {!canViewOnboarding || !application.onboardingCaseId ? (
        <Label color="default">
          {application.onboardingCaseId
            ? 'Onboarding Access Required'
            : 'Onboarding Case Unavailable'}
        </Label>
      ) : caseLoading ? (
        <Skeleton
          variant="rounded"
          width={180}
          height={30}
          role="status"
          aria-label="Loading Onboarding Actions"
        />
      ) : !onboardingCase ? (
        <Label color="default">Onboarding Status Unavailable</Label>
      ) : onwardHref ? (
        <Button
          component={disabled ? 'button' : Link}
          href={disabled ? undefined : onwardHref}
          size="small"
          color="inherit"
          variant="contained"
          disabled={disabled}
          aria-label={completed ? 'View in Student Records' : undefined}
          startIcon={completed ? <StudentRecordsNavigationIcon /> : undefined}
          endIcon={completed ? undefined : <Iconify icon="mdi:arrow-right" />}
        >
          {completed ? 'View in Student Records' : 'Continue Onboarding'}
        </Button>
      ) : null}
    </Stack>
  );
}
