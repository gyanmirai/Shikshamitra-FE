'use client';

import type { AdmissionApplicationStage } from 'src/redux/student/admissions/admission-applications-api';

import { Typography } from '@mui/material';
import CustomStepper from 'src/components/custom-stepper';

type Props = {
  stages: AdmissionApplicationStage[];
  currentStageId?: string | null;
  selectedStageId?: string;
  busy?: boolean;
  collapsed?: boolean;
  onChange?: (stageId: string) => void;
};

function stagePresentation(stage: AdmissionApplicationStage, currentStageId?: string | null) {
  switch (stage.status) {
    case 2:
      return { state: 'completed', label: 'Completed' } as const;
    case 3:
      return { state: 'skipped', label: 'Skipped' } as const;
    case 4:
      return { state: 'error', label: 'Failed' } as const;
    case 5:
      return { state: 'cancelled', label: 'Cancelled' } as const;
    default:
      return stage.id === currentStageId || stage.status === 1
        ? ({ state: 'active', label: 'In progress' } as const)
        : ({ state: 'pending', label: 'Not started' } as const);
  }
}

export function ApplicationStageJourney({
  stages,
  currentStageId,
  selectedStageId,
  busy,
  collapsed = false,
  onChange,
}: Props) {
  const orderedStages = [...stages].sort((left, right) => left.displayOrder - right.displayOrder);
  const presentation = orderedStages.map((stage) => stagePresentation(stage, currentStageId));

  if (!orderedStages.length) {
    return (
      <Typography variant="body2" color="text.secondary">
        No admission stages are available for this application.
      </Typography>
    );
  }

  return (
    <CustomStepper
      ariaLabel="Admission journey"
      orientation="vertical"
      continuousVerticalTrack
      iconOnly={collapsed}
      steps={orderedStages.map((stage) => stage.name)}
      activeStep={orderedStages.findIndex((stage) =>
        selectedStageId
          ? stage.id === selectedStageId
          : stage.id === currentStageId || stage.status === 1
      )}
      stepStates={presentation.map(({ state }) => state)}
      stepStatusLabels={presentation.map(({ label }) => label)}
      disabled={busy}
      onStepClick={onChange ? (index) => onChange(orderedStages[index].id) : undefined}
    />
  );
}
