import type { ReactNode } from 'react';
import type {
  AdmissionWorkflowStage,
  AdmissionWorkflowTransition,
  AdmissionWorkflowValidationIssue,
} from 'src/redux/student/admissions/admission-workflows-api';

import { Card } from '@mui/material';

import { WorkflowStageList } from './workflow-stage-list';

type Props = {
  dirty?: boolean;
  footerActions: ReactNode | ((journeyReady: boolean) => ReactNode);
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  stages: AdmissionWorkflowStage[];
  transitions: AdmissionWorkflowTransition[];
  readOnly: boolean;
  loadingStageTypes: boolean;
  issuesByStage?: Record<string, AdmissionWorkflowValidationIssue[]>;
  hasBlockingIssues?: boolean;
  pendingValidation?: boolean;
  validationFailed?: boolean;
  onRetryValidation?: () => void;
  workflowIssues?: AdmissionWorkflowValidationIssue[];
  onAddStage: () => void;
  onEditStage: (stage: AdmissionWorkflowStage) => void;
  onFixConnections: () => void;
  onDeleteStage: (stage: AdmissionWorkflowStage) => void;
  onAddTransition: (stage: AdmissionWorkflowStage) => void;
  onEditTransition: (transition: AdmissionWorkflowTransition) => void;
};

export function WorkflowBuilderCanvas({
  dirty,
  footerActions,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  stages,
  transitions,
  readOnly,
  loadingStageTypes,
  issuesByStage = {},
  hasBlockingIssues,
  pendingValidation,
  validationFailed,
  onRetryValidation,
  workflowIssues,
  onAddStage,
  onEditStage,
  onFixConnections,
  onDeleteStage,
  onAddTransition,
  onEditTransition,
}: Props) {
  return (
    <Card
      variant="outlined"
      sx={{
        flex: 1,
        minHeight: 0,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      <WorkflowStageList
        dirty={dirty}
        footerActions={footerActions}
        canUndo={canUndo}
        canRedo={canRedo}
        onUndo={onUndo}
        onRedo={onRedo}
        stages={stages}
        transitions={transitions}
        readOnly={readOnly}
        loadingStageTypes={loadingStageTypes}
        issuesByStage={issuesByStage}
        hasBlockingIssues={hasBlockingIssues}
        pendingValidation={pendingValidation}
        validationFailed={validationFailed}
        onRetryValidation={onRetryValidation}
        workflowIssues={workflowIssues}
        onAdd={onAddStage}
        onEdit={onEditStage}
        onFixConnections={onFixConnections}
        onDelete={onDeleteStage}
        onAddPath={onAddTransition}
        onEditPath={onEditTransition}
      />
    </Card>
  );
}
