import { LoadingButton } from '@mui/lab';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { GradeEntryWorkflowStatus } from 'src/enums/grade-entry-status';

type Props = {
  canManageMarks: boolean;
  canVerifyMarks: boolean;
  canPublishMarks: boolean;
  canUnlockMarks: boolean;
  canSaveDraft: boolean;
  workflowStatus: GradeEntryWorkflowStatus;
  allMarksAssigned: boolean;
  isSaveDraftLoading: boolean;
  isBulkSaveLoading: boolean;
  isReviewLoading: boolean;
  isRequestChangesLoading: boolean;
  isVerifyLoading: boolean;
  isPublishLoading: boolean;
  isUnlockLoading: boolean;
  onSaveDraft: () => void;
  onReview: () => void;
  onRequestChanges: () => void;
  onVerify: () => void;
  onPublish: () => void;
  onUnlock: () => void;
};

export function GradeEntryToolbarActions({
  canManageMarks,
  canVerifyMarks,
  canPublishMarks,
  canUnlockMarks,
  canSaveDraft,
  workflowStatus,
  allMarksAssigned,
  isSaveDraftLoading,
  isBulkSaveLoading,
  isReviewLoading,
  isRequestChangesLoading,
  isVerifyLoading,
  isPublishLoading,
  isUnlockLoading,
  onSaveDraft,
  onReview,
  onRequestChanges,
  onVerify,
  onPublish,
  onUnlock,
}: Props) {
  const busy = isSaveDraftLoading || isBulkSaveLoading || isReviewLoading ||
    isRequestChangesLoading || isVerifyLoading || isPublishLoading || isUnlockLoading;

  return (
    <>
      {canManageMarks && workflowStatus === GradeEntryWorkflowStatus.Draft && (
        <LoadingButton
          variant="outlined"
          size="small"
          color="inherit"
          loading={isSaveDraftLoading}
          disabled={!canSaveDraft || busy}
          startIcon={<Iconify icon="solar:diskette-bold" />}
          onClick={onSaveDraft}
        >
          Save draft
        </LoadingButton>
      )}
      {canManageMarks && (workflowStatus === GradeEntryWorkflowStatus.Draft ||
        workflowStatus === GradeEntryWorkflowStatus.ChangesRequested) && (
        <LoadingButton
          variant="contained"
          size="small"
          color="inherit"
          loading={isReviewLoading}
          disabled={!allMarksAssigned || busy}
          startIcon={<Iconify icon="solar:plain-bold" />}
          onClick={onReview}
          sx={{
            bgcolor: 'text.primary',
            color: 'background.paper',
            '&:hover': { bgcolor: 'text.secondary' },
          }}
        >
          Review &amp; submit
        </LoadingButton>
      )}
      {canVerifyMarks && workflowStatus === GradeEntryWorkflowStatus.Submitted && (
        <>
          <LoadingButton
            variant="outlined"
            size="small"
            color="error"
            loading={isRequestChangesLoading}
            disabled={busy}
            startIcon={<Iconify icon="solar:close-circle-bold" />}
            onClick={onRequestChanges}
          >
            Request corrections
          </LoadingButton>
          <LoadingButton
            variant="outlined"
            size="small"
            color="warning"
            loading={isVerifyLoading}
            disabled={busy}
            startIcon={<Iconify icon="solar:check-circle-bold" />}
            onClick={onVerify}
          >
            Verify marks
          </LoadingButton>
        </>
      )}
      {canPublishMarks && workflowStatus === GradeEntryWorkflowStatus.Verified && (
        <LoadingButton
          variant="contained"
          size="small"
          color="inherit"
          loading={isPublishLoading}
          disabled={!allMarksAssigned || busy}
          startIcon={<Iconify icon={GlobalIcons.publish} />}
          onClick={onPublish}
          sx={{
            bgcolor: 'text.primary',
            color: 'background.paper',
            '&:hover': { bgcolor: 'text.secondary' },
          }}
        >
          Publish marks
        </LoadingButton>
      )}
      {canUnlockMarks && workflowStatus === GradeEntryWorkflowStatus.Published && (
        <LoadingButton
          variant="outlined"
          size="small"
          color="error"
          loading={isUnlockLoading}
          disabled={busy}
          startIcon={<Iconify icon="solar:lock-open-bold" />}
          onClick={onUnlock}
        >
          Unlock marks
        </LoadingButton>
      )}
    </>
  );
}
