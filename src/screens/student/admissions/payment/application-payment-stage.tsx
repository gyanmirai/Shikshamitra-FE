import type { AdmissionApplicationStage } from 'src/redux/student/admissions/admission-applications-api';

import { useRef, useState, useCallback } from 'react';

import { CollectLaterDialog } from './collect-later-dialog';
import AdmissionFeeSelectionPanel, {
  useFeeSelectionEditorState,
} from '../fee-selection/admission-fee-selection-panel';

import type { AdmissionFeeSelectionEditorState } from '../fee-selection/admission-fee-selection-editor';
import type { ApplicationStageReadinessHandler } from '../application-detail/application-stage-readiness';

type Props = {
  applicationId: string;
  stage: AdmissionApplicationStage;
  currentStageName?: string;
  canAdvance: boolean;
  advancing: boolean;
  onComplete: () => void;
  onDeferCollection?: (reason: string) => Promise<boolean>;
  onFeeSelectionStateChange?: (state: AdmissionFeeSelectionEditorState) => void;
  compact?: boolean;
  showStageTitle?: boolean;
  headerActions?: HTMLElement | null;
  stageHeadingActions?: HTMLElement | null;
  readOnly?: boolean;
  showCompletionAction?: boolean;
  onReadinessChange?: ApplicationStageReadinessHandler;
};

export function ApplicationPaymentStage({
  applicationId,
  stage,
  currentStageName,
  canAdvance,
  advancing,
  onComplete,
  onDeferCollection,
  onFeeSelectionStateChange,
  compact = false,
  showStageTitle = true,
  headerActions,
  stageHeadingActions,
  readOnly = false,
  showCompletionAction = true,
  onReadinessChange,
}: Props) {
  const [collectionOpen, setCollectionOpen] = useState(false);
  const [deferring, setDeferring] = useState(false);
  const saveJoiningDateBeforeDeferralRef = useRef<(() => Promise<void>) | null>(null);
  const feeEditorChanged = useCallback(
    (state: AdmissionFeeSelectionEditorState) => {
      onFeeSelectionStateChange?.({ ...state, busy: state.busy || collectionOpen });
    },
    [collectionOpen, onFeeSelectionStateChange]
  );
  const feeEditor = useFeeSelectionEditorState(feeEditorChanged);
  const collectionChanged = useCallback(
    (open: boolean) => {
      setCollectionOpen(open);
      onFeeSelectionStateChange?.({ ...feeEditor.state, busy: feeEditor.state.busy || open });
    },
    [feeEditor.state, onFeeSelectionStateChange]
  );
  return (
    <>
      <AdmissionFeeSelectionPanel
        key={stage.id}
        applicationId={applicationId}
        outlined
        compact={compact}
        showStageTitle={showStageTitle}
        headerActions={headerActions}
        stageHeadingActions={stageHeadingActions}
        readOnly={readOnly}
        canContinue={canAdvance && !feeEditor.blocked}
        completionStageId={stage.id}
        completionReason={stage.status === 2 ? stage.completionReason : undefined}
        currentStageName={currentStageName}
        continuing={advancing}
        onContinue={showCompletionAction ? onComplete : undefined}
        onCollectLater={
          canAdvance && !readOnly && onDeferCollection ? () => setDeferring(true) : undefined
        }
        onCollectionOpenChange={collectionChanged}
        saveJoiningDateBeforeDeferralRef={saveJoiningDateBeforeDeferralRef}
        editorBlocked={feeEditor.blocked}
        onEditorStateChange={feeEditor.update}
        onReadinessChange={onReadinessChange}
      />
      {deferring && onDeferCollection && !readOnly && (
        <CollectLaterDialog
          busy={advancing}
          onClose={() => setDeferring(false)}
          beforeSubmit={async () => saveJoiningDateBeforeDeferralRef.current?.()}
          onSubmit={onDeferCollection}
        />
      )}
    </>
  );
}
