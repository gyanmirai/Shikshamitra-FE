import type {
  AdmissionWorkflowStage,
  AdmissionWorkflowTransition,
} from 'src/redux/student/admissions/admission-workflows-api';

import { Box } from '@mui/material';
import CustomSelect from 'src/components/custom-select';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormSectionCard } from 'src/components/form-section-card';

import { isApplicationStageType } from '../workflow-stage-configuration';
import { WORKFLOW_START_POSITION, getWorkflowEntryForInsertion } from '../workflow-stage-graph';

function insertionStages(stages: AdmissionWorkflowStage[]) {
  return stages
    .filter((stage) => isApplicationStageType(stage.stageType))
    .sort((left, right) => left.displayOrder - right.displayOrder);
}

export function getDefaultStageInsertionSource(
  stages: AdmissionWorkflowStage[],
  transitions: AdmissionWorkflowTransition[]
) {
  const options = insertionStages(stages);
  return (
    options.find(
      (stage) =>
        !stage.isTerminalStage &&
        !transitions.some(
          (transition) => transition.fromStageId === stage.id && transition.isDefault
        )
    )?.id ??
    options.findLast((stage) => !stage.isTerminalStage)?.id ??
    options.at(-1)?.id ??
    null
  );
}

export function WorkflowStagePosition({
  stages,
  transitions,
  sourceId,
  locked,
  onChange,
}: {
  stages: AdmissionWorkflowStage[];
  transitions: AdmissionWorkflowTransition[];
  sourceId: string | null;
  locked: boolean;
  onChange: (id: string) => void;
}) {
  const entry = getWorkflowEntryForInsertion({ stages, transitions });
  const options = [
    ...(entry ? [{ value: WORKFLOW_START_POSITION, label: `Before ${entry.name}` }] : []),
    ...insertionStages(stages).map((stage) => ({
      value: stage.id,
      label: `${stage.isTerminalStage ? 'Before' : 'After'} ${stage.name}`,
    })),
  ];
  return (
    <Box sx={{ px: 2, pt: 2 }}>
      <FormSectionCard
        title="Journey Position"
        icon="mdi:source-branch"
        descriptionTooltip="Choose where to place the stage. The surrounding stages connect automatically. Existing special paths are preserved."
      >
        <ShakingTextField>
          <CustomSelect
            fullWidth
            size="small"
            label="Position *"
            value={sourceId ?? ''}
            disabled={locked}
            options={options}
            noOptionsMessage="Review the journey before inserting a stage."
            onChange={(value) => onChange(String(value))}
          />
        </ShakingTextField>
      </FormSectionCard>
    </Box>
  );
}
