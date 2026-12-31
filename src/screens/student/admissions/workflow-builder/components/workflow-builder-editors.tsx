import type { AdmissionForm } from 'src/redux/student/admissions/admission-forms-api';
import type {
  AdmissionWorkflowStage,
  AdmissionWorkflowTransition,
  AdmissionWorkflowStageTypeMetadata,
} from 'src/redux/student/admissions/admission-workflows-api';

import { Button } from '@mui/material';
import { Iconify } from 'src/components/iconify';
import { ConfirmDialog } from 'src/components/confirm-dialog';

import { removeWorkflowStage } from '../workflow-stage-graph';
import { WorkflowStagePosition } from './workflow-stage-position';
import { getWorkflowFinalStageError } from '../workflow-final-stage';
import { AdmissionWorkflowStageDrawer } from '../../admission-workflow-stage-drawer';
import { AdmissionWorkflowTransitionDrawer } from '../../admission-workflow-transition-drawer';

type Props = {
  stageOpen: boolean;
  transitionOpen: boolean;
  editingStage: AdmissionWorkflowStage | null;
  editingTransition: AdmissionWorkflowTransition | null;
  stageToDelete: AdmissionWorkflowStage | null;
  stages: AdmissionWorkflowStage[];
  transitions: AdmissionWorkflowTransition[];
  stageTypes: AdmissionWorkflowStageTypeMetadata[];
  forms: AdmissionForm[];
  readOnly: boolean;
  insertionSourceId?: string | null;
  insertionSourceLocked?: boolean;
  onChangeInsertionSource?: (id: string) => void;
  onCloseStage: () => void;
  onCloseTransition: () => void;
  onCloseDelete: () => void;
  onSaveStage: (stage: AdmissionWorkflowStage) => void | boolean;
  onSaveTransition: (transition: AdmissionWorkflowTransition) => void;
  onDeleteStage: (stageId: string) => void | boolean;
};

export function WorkflowBuilderEditors({
  stageOpen,
  transitionOpen,
  editingStage,
  editingTransition,
  stageToDelete,
  stages,
  transitions,
  stageTypes,
  forms,
  readOnly,
  insertionSourceId = null,
  insertionSourceLocked = false,
  onChangeInsertionSource,
  onCloseStage,
  onCloseTransition,
  onCloseDelete,
  onSaveStage,
  onSaveTransition,
  onDeleteStage,
}: Props) {
  const removal = stageToDelete
    ? removeWorkflowStage({ stages, transitions }, stageToDelete.id)
    : undefined;
  const removalError = removal?.error;
  const needsFinalDecision =
    stageToDelete?.isTerminalStage &&
    removal &&
    getWorkflowFinalStageError(removal.stages, removal.transitions);

  return (
    <>
      <AdmissionWorkflowStageDrawer
        open={stageOpen}
        stage={editingStage}
        stageTypes={stageTypes}
        forms={forms}
        stages={stages}
        insertionSourceId={insertionSourceId}
        readOnly={readOnly}
        onClose={onCloseStage}
        onSave={onSaveStage}
        placementField={
          !readOnly &&
          editingStage &&
          stages.length > 0 &&
          !stages.some((stage) => stage.id === editingStage.id) &&
          onChangeInsertionSource ? (
            <WorkflowStagePosition
              stages={stages}
              transitions={transitions}
              sourceId={insertionSourceId}
              locked={insertionSourceLocked}
              onChange={onChangeInsertionSource}
            />
          ) : undefined
        }
      />
      <AdmissionWorkflowTransitionDrawer
        open={transitionOpen}
        transition={editingTransition}
        stages={stages}
        transitions={transitions}
        simpleNextStep
        readOnly={readOnly}
        onClose={onCloseTransition}
        onSave={onSaveTransition}
      />
      <ConfirmDialog
        open={Boolean(stageToDelete)}
        onClose={onCloseDelete}
        icon="warning"
        title="Remove Workflow Stage?"
        content={
          removalError ??
          (stageToDelete
            ? `Remove ${stageToDelete.name} from the journey? ${needsFinalDecision ? 'Add a final Admission decision before saving or publishing.' : 'The surrounding stages will be connected automatically.'} You can undo this change before saving.`
            : '')
        }
        action={
          <Button
            size="small"
            variant="contained"
            color="error"
            disabled={Boolean(removalError)}
            startIcon={<Iconify icon="mdi:delete-outline" />}
            onClick={() => {
              if (!stageToDelete) return;
              if (onDeleteStage(stageToDelete.id) !== false) onCloseDelete();
            }}
          >
            Remove Stage
          </Button>
        }
      />
    </>
  );
}
