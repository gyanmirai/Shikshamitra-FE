import type {
  AdmissionApplication,
  AdmissionApplicationStage,
  AdmissionApplicationWorkflow,
} from 'src/redux/student/admissions/admission-applications-api';

import { Stack } from '@mui/material';

import { ApplicationFormStage } from '../form-stage/application-form-stage';
import { ApplicationAssessments } from '../assessments/application-assessments';
import { ApplicationDocuments } from '../document-verification/application-documents';
import { ApplicationSeatStage, ApplicationPaymentStage } from './application-workspace-panels';

import type { ApplicationStageReadinessHandler } from './application-stage-readiness';
import type { AdmissionFeeSelectionEditorState } from '../fee-selection/admission-fee-selection-editor';

export type { ApplicationStageReadiness } from './application-stage-readiness';

export function ApplicationManagedStages({
  application,
  workflow,
  onFeeSelectionStateChange,
  onDeferFeeCollection,
  compact = false,
  selectedStage,
  documentHeaderActions,
  paymentHeaderActions,
  showStageTitle = true,
  showCompletionAction = true,
  onReadinessChange,
  onOpenAssessments,
  openAssessmentBooking,
  onAssessmentBookingOpened,
  ...actions
}: {
  application: AdmissionApplication;
  workflow?: AdmissionApplicationWorkflow;
  canAdvance: boolean;
  advancing: boolean;
  onComplete: (concurrencyStamp?: string) => void;
  onFeeSelectionStateChange?: (state: AdmissionFeeSelectionEditorState) => void;
  onDeferFeeCollection?: (reason: string) => Promise<boolean>;
  compact?: boolean;
  selectedStage?: AdmissionApplicationStage;
  documentHeaderActions?: HTMLElement | null;
  paymentHeaderActions?: HTMLElement | null;
  showStageTitle?: boolean;
  showCompletionAction?: boolean;
  onReadinessChange?: ApplicationStageReadinessHandler;
  onOpenAssessments?: (url: string) => void;
  openAssessmentBooking?: boolean;
  onAssessmentBookingOpened?: () => void;
}) {
  const stageProps = {
    applicationId: application.id,
    stages: workflow?.stages ?? [],
    currentStage: workflow?.stages.find((stage) => stage.id === workflow.currentStageInstanceId),
    ...actions,
  };
  const stage = selectedStage ?? stageProps.currentStage;
  const historical = Boolean(stage && stage.status >= 2);
  const selectedIsCurrent = Boolean(
    stage && stage.id === stageProps.currentStage?.id && !historical
  );
  const canAdvance = actions.canAdvance && selectedIsCurrent;
  const seatStage = selectedStage
    ? selectedStage.seatStageEnabled
      ? selectedStage
      : undefined
    : stageProps.currentStage?.seatStageEnabled
      ? stageProps.currentStage
      : [...stageProps.stages]
          .reverse()
          .find((candidate) => candidate.seatStageEnabled && candidate.status === 2);
  if (
    !stageProps.stages.some(
      (candidate) =>
        candidate.assessmentEnabled ||
        candidate.formStageEnabled ||
        candidate.stageType === 4 ||
        candidate.seatStageEnabled ||
        candidate.documentVerificationEnabled
    )
  )
    return null;
  return (
    <Stack
      spacing={1}
      sx={
        stage?.stageType === 4 ||
        (compact && (stage?.documentVerificationEnabled || (stage?.assessmentEnabled && !historical)))
          ? { flex: 1, minWidth: 0, minHeight: 0 }
          : undefined
      }
    >
      {stage?.formStageEnabled && !historical && (
        <ApplicationFormStage
          applicationId={application.id}
          stage={stage}
          compact={compact}
          canAdvance={canAdvance}
          advancing={actions.advancing}
          onComplete={actions.onComplete}
          showCompletionAction={showCompletionAction}
          onReadinessChange={onReadinessChange}
        />
      )}
      {stage?.stageType === 4 && (
        <ApplicationPaymentStage
          applicationId={application.id}
          stage={stage}
          canAdvance={canAdvance}
          advancing={actions.advancing}
          onComplete={actions.onComplete}
          onFeeSelectionStateChange={onFeeSelectionStateChange}
          currentStageName={selectedIsCurrent ? undefined : stageProps.currentStage?.name}
          onDeferCollection={onDeferFeeCollection}
          compact={compact}
          showStageTitle={showStageTitle}
          headerActions={paymentHeaderActions}
          readOnly={historical}
          showCompletionAction={showCompletionAction}
          onReadinessChange={onReadinessChange}
        />
      )}
      {seatStage && (
        <ApplicationSeatStage
          applicationId={application.id}
          stage={seatStage}
          canAdvance={canAdvance}
          advancing={actions.advancing}
          onComplete={actions.onComplete}
          showCompletionAction={showCompletionAction}
          onReadinessChange={onReadinessChange}
        />
      )}
      <ApplicationAssessments
        {...stageProps}
        canAdvance={canAdvance}
        admissionOfferingId={application.admissionOfferingId}
        compact={compact}
        showStageTitle={showStageTitle}
        selectedStageId={selectedStage?.id}
        showCompletionAction={showCompletionAction}
        onReadinessChange={onReadinessChange}
        onOpenAssessments={onOpenAssessments}
        openAssessmentBooking={selectedIsCurrent && openAssessmentBooking}
        onAssessmentBookingOpened={onAssessmentBookingOpened}
      />
      <ApplicationDocuments
        {...stageProps}
        canAdvance={canAdvance}
        layout={compact ? 'table' : 'cards'}
        headerActions={documentHeaderActions}
        showStageTitle={showStageTitle}
        selectedStageId={selectedStage?.id}
        showCompletionAction={showCompletionAction}
        onReadinessChange={onReadinessChange}
      />
    </Stack>
  );
}
