import type {
  AdmissionDocumentRequirement,
  ApplicationDocumentVerification,
} from 'src/redux/student/admissions/admission-document-types';

import { useId, useState } from 'react';
import { Iconify } from 'src/components/iconify';
import { EmptyContent } from 'src/components/empty-content';
import { StudentFeedback } from 'src/components/student-feedback';
import { Box, Button, Typography, DialogActions } from '@mui/material';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';

import { getDocumentTableFile } from './document-table-model';
import { DocumentActionDialog } from './document-action-dialog';
import { useDocumentActionForm } from './use-document-action-form';
import { DocumentPreviewContent } from './document-preview-content';
import { getDocumentReviewActions, documentReviewActionIcons } from './document-review-model';

import type { DocumentAction } from './document-action-model';
import type { DocumentActionExecutor } from './use-document-actions';
import type { useDocumentPermissions } from './use-document-permissions';

export function DocumentReviewDialog({
  summary,
  requirement,
  permissions,
  disabled,
  readOnly,
  onClose,
  executeAction,
}: {
  summary: ApplicationDocumentVerification;
  requirement: AdmissionDocumentRequirement;
  permissions: ReturnType<typeof useDocumentPermissions>;
  disabled: boolean;
  readOnly: boolean;
  onClose: () => void;
  executeAction?: DocumentActionExecutor;
}) {
  const approvalHintId = useId();
  const [action, setAction] = useState<Exclude<DocumentAction, 'accept'> | null>(null);
  const [snapshot] = useState({ summary, requirement });
  const current = snapshot.requirement;
  const actions = getDocumentReviewActions(
    current,
    permissions,
    readOnly,
    snapshot.summary.policy?.allowWaivers === true
  );
  const showApprove = actions.includes('accept');
  const showReject = actions.includes('reject');
  const canApprove = showApprove && !disabled && !action && permissions.view;
  const { formik, error } = useDocumentActionForm({
    ...snapshot,
    action: 'accept',
    onSuccess: onClose,
    canSubmit: canApprove,
    executeAction,
  });
  const file = getDocumentTableFile(current);
  const latest = current.evidence.at(-1);
  const latestReview = latest?.reviews.at(-1);
  const rejectionReason =
    current.status === 'rejected' && latestReview?.decision === 'rejected'
      ? latestReview.reason
      : undefined;
  const independentReviewRequired =
    !readOnly &&
    permissions.view &&
    permissions.review &&
    snapshot.summary.policy?.requireIndependentReview === true &&
    current.status === 'pendingReview' &&
    current.conditionStatus !== 'undetermined' &&
    current.conditionStatus !== 'notMatched' &&
    Boolean(latest) &&
    !current.canReview &&
    !showApprove;
  const canPreview = Boolean(file?.canDownload && permissions.view && permissions.download);
  const showUpload = !file && actions.includes('upload');
  const showOriginal = !file && actions.includes('original');
  const locked = disabled || formik.isSubmitting || Boolean(action);
  const chooseAction = (next: Exclude<DocumentAction, 'accept'>) => {
    if (!locked && actions.includes(next)) setAction(next);
  };

  return (
    <>
      <CustomDialog
        open
        title={`${current.name} · Document Review`}
        titleInfo="Review the Latest Evidence Before Approving It. Reject Requests a Replacement and Requires a Reason."
        handleClose={onClose}
        hasUnsavedChanges={false}
        disableClose={formik.isSubmitting || Boolean(action)}
        maxWidth="lg"
        hasForm={false}
        // A viewport bound avoids the shared wrapper inheriting and subtracting
        // the Dialog's percentage-based max-height a second time.
        paperProps={{ sx: { height: '85dvh', maxHeight: 'calc(100dvh - 64px)' } }}
      >
        <Box
          component="fieldset"
          disabled={formik.isSubmitting || Boolean(action)}
          sx={{ m: 0, p: 0, border: 0, minWidth: 0, minHeight: 0, flex: 1, display: 'flex' }}
        >
          <DialogScrollContent
            scrollBarProps={{
              fillContent: true,
              sx: { flex: 1, minHeight: 0 },
              slotProps: { content: { height: 1, minHeight: 0 } },
            }}
            sx={{
              flex: 1,
              minWidth: 0,
              minHeight: 0,
              display: 'flex',
              flexDirection: 'column',
              gap: 1.5,
            }}
          >
            {file?.fileName && (
              <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
                {file.fileName}
              </Typography>
            )}
            {rejectionReason && (
              <Box>
                <Typography variant="subtitle2">Rejection reason</Typography>
                <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                  {rejectionReason}
                </Typography>
              </Box>
            )}
            {error && (
              <StudentFeedback
                notificationKey="STU-0320"
                presentation="toast"
                severity="error"
              >
                {error}
              </StudentFeedback>
            )}
            <Box
              sx={{
                flex: 1,
                minWidth: 0,
                minHeight: { xs: 180, sm: 240 },
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              {canPreview && file ? (
                <DocumentPreviewContent
                  key={file.id}
                  evidence={file}
                  name={current.name}
                  showFileName={false}
                  showTools
                />
              ) : (
                <EmptyContent
                  title={file ? 'Preview Unavailable' : 'No Document Uploaded'}
                  description={
                    file
                      ? 'File access is unavailable for this evidence.'
                      : latest?.kind === 'original'
                        ? 'The physical original is recorded in the evidence history.'
                        : latest?.kind === 'waiver'
                          ? 'This requirement has a recorded waiver.'
                          : current.status === 'notRequired'
                            ? 'This document is not required for this student.'
                            : current.collectionMode === 'original'
                              ? 'Record the physical original to complete this requirement.'
                              : current.collectionMode === 'both'
                                ? 'Upload a copy and record the physical original.'
                                : current.collectionMode === 'upload'
                                  ? 'Upload a copy of this document to submit it for review.'
                                  : 'Upload a document or record the required original.'
                  }
                />
              )}
            </Box>
          </DialogScrollContent>
        </Box>
        {(showReject || showApprove || independentReviewRequired || showUpload || showOriginal) && (
          <DialogActions disableSpacing sx={{ px: 2, py: 1, gap: 1, flexWrap: 'wrap' }}>
            {showUpload && (
              <Button
                size="small"
                variant="outlined"
                color="inherit"
                disabled={locked}
                startIcon={<Iconify icon={documentReviewActionIcons.upload} />}
                onClick={() => chooseAction('upload')}
              >
                Upload Document
              </Button>
            )}
            {showOriginal && (
              <Button
                size="small"
                variant="outlined"
                color="inherit"
                disabled={locked}
                startIcon={<Iconify icon={documentReviewActionIcons.original} />}
                onClick={() => chooseAction('original')}
              >
                Record Physical Original
              </Button>
            )}
            {independentReviewRequired && (
              <Typography id={approvalHintId} variant="body2" color="text.secondary">
                A different authorized reviewer must approve this document.
              </Typography>
            )}
            {showReject && (
              <Button
                size="small"
                variant="outlined"
                color="error"
                disabled={locked}
                startIcon={<Iconify icon="mdi:close" />}
                onClick={() => chooseAction('reject')}
              >
                Reject
              </Button>
            )}
            {(showApprove || independentReviewRequired) && (
              <Button
                size="small"
                variant="contained"
                disabled={!canApprove || formik.isSubmitting}
                aria-describedby={independentReviewRequired ? approvalHintId : undefined}
                loading={formik.isSubmitting}
                startIcon={<Iconify icon={documentReviewActionIcons.accept} />}
                onClick={() => formik.handleSubmit()}
              >
                Approve
              </Button>
            )}
          </DialogActions>
        )}
      </CustomDialog>
      {action && (
        <DocumentActionDialog
          {...snapshot}
          action={action}
          title={action === 'reject' ? 'Reject Document' : undefined}
          submitLabel={action === 'reject' ? 'Reject' : undefined}
          canSubmit={actions.includes(action) && !disabled && permissions.view}
          onClose={() => setAction(null)}
          onSuccess={onClose}
          executeAction={executeAction}
        />
      )}
    </>
  );
}
