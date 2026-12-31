'use client';

import type { RootState } from 'src/redux/store';
import type {
  AdmissionApplication,
  AdmissionFinalizationResult,
  AdmissionApplicationWorkflow,
} from 'src/redux/student/admissions/admission-applications-api';

import { createPortal } from 'react-dom';
import { useSelector } from 'react-redux';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useRef, useState, useEffect } from 'react';
import { DetailField } from 'src/components/detail-view';
import { hasGrantedPermission } from 'src/utils/permissions';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { LoadingButton } from 'src/components/loading-button';
import { StudentFeedback } from 'src/components/student-feedback';
import {
  Box,
  Stack,
  Button,
  Checkbox,
  Typography,
  FormControlLabel,
  CircularProgress,
} from '@mui/material';

import { useAdmissionApproval } from './use-admission-approval';
import { ApplicationDecisionDialog } from './application-decision-dialog';
import { ApplicationDecisionStatus } from './application-decision-status';
import { ApplicationDecisionHistory } from './application-decision-history';
import { ApplicationAdmissionOverview } from './application-admission-summary';
import { canPerformAdmissionDecision } from './use-admission-application-decisions';
import { ApplicationFormCorrectionDrawer } from './application-form-correction-drawer';
import { ApplicationFinalizationReadiness } from './application-finalization-readiness';
import { ApplicationStageHeader, ApplicationStageStatus } from './application-stage-header';
import { ApplicationApplicantIdentityDialog } from './application-applicant-identity-dialog';
import {
  ApplicationFinalizedActions,
  ApplicationFinalizedSummary,
} from './application-finalized-summary';

export type ApplicationAdmissionReviewProps = {
  application: AdmissionApplication;
  workflow?: AdmissionApplicationWorkflow;
  stageStatus?: number;
  disabled?: boolean;
  navigationDisabled?: boolean;
  footerElement?: HTMLElement | null;
  onBusyChange?: (busy: boolean) => void;
  onDirtyChange?: (dirty: boolean) => void;
  onFinalizationOpenChange?: (open: boolean) => void;
  onFinalized?: (result: AdmissionFinalizationResult) => boolean | void;
};

export function ApplicationAdmissionReview({
  application,
  workflow,
  stageStatus,
  disabled = false,
  navigationDisabled = disabled,
  footerElement,
  onBusyChange,
  onDirtyChange,
  onFinalizationOpenChange,
  onFinalized,
}: ApplicationAdmissionReviewProps) {
  const [submitting, setSubmitting] = useState(false);
  const [opening, setOpening] = useState<AdmissionFinalizationResult | null>(null);
  const submittingRef = useRef(false);
  const decisions = useAdmissionApproval(application, !submitting && !opening);
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const [identity, setIdentity] = useState('');
  const [reviewed, setReviewed] = useState<string | null>(null);
  const [correctionOpen, setCorrectionOpen] = useState(false);
  const [repairOpen, setRepairOpen] = useState(false);
  const [approvalOpen, setApprovalOpen] = useState(false);
  const [action, setAction] = useState<'waitlist' | 'reject' | 'reconsider' | null>(null);
  const preview = decisions.previewQuery.data;
  const reviewable = [1, 4, 5, 6].includes(application.status);
  const principalDecision = workflow?.principalFinalizationRequired === true;
  const canDecide =
    decisions.canManage && (!principalDecision || workflow?.canFinalizeAsPrincipal === true);
  const loading = decisions.previewQuery.isLoading || decisions.previewQuery.isFetching;
  const hasError = decisions.previewQuery.isError;
  const busy = submitting || decisions.busy || Boolean(opening);
  const selectedIdentity =
    identity ||
    preview?.linkedStudentId ||
    (preview && !preview.possibleMatches.length ? 'new' : '');
  const match = preview?.possibleMatches.find((item) => item.studentId === selectedIdentity);
  const existing = Boolean(selectedIdentity && selectedIdentity !== 'new');
  const direct =
    preview?.linkedStudentId === selectedIdentity
      ? preview?.canApplyProfileFieldsDirectly
      : match?.canApplyProfileFieldsDirectly;
  const canReview =
    (preview?.linkedStudentId === selectedIdentity
      ? preview?.canReviewProfileFields
      : match?.canReviewProfileFields) !== false;
  const blocked =
    !preview?.items.length ||
    preview.items.some((item) => !item.passed && item.key !== 'duplicate_resolution');
  const canSubmit =
    canDecide &&
    [1, 4, 5, 6].includes(application.status) &&
    Boolean(application.concurrencyStamp) &&
    !blocked &&
    Boolean(selectedIdentity) &&
    !loading &&
    !hasError &&
    !disabled &&
    !busy;
  const modalOpen = correctionOpen || repairOpen || approvalOpen || Boolean(action);
  useEffect(() => {
    onBusyChange?.(busy);
  }, [busy, onBusyChange]);
  useEffect(() => () => onBusyChange?.(false), [onBusyChange]);
  useEffect(() => {
    onFinalizationOpenChange?.(modalOpen);
  }, [modalOpen, onFinalizationOpenChange]);
  useEffect(() => () => onFinalizationOpenChange?.(false), [onFinalizationOpenChange]);
  useEffect(() => {
    onDirtyChange?.(application.status !== 11 && Boolean(identity || reviewed));
  }, [identity, reviewed, application.status, onDirtyChange]);
  useEffect(() => () => onDirtyChange?.(false), [onDirtyChange]);

  const resetReview = () => {
    setIdentity('');
    setReviewed(null);
    decisions.resetRequest();
    decisions.previewQuery.refetch();
  };
  const submit = async () => {
    if (submittingRef.current || !canSubmit) return;
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const result = await decisions.runApproval({
        existingStudentId: existing ? selectedIdentity : undefined,
        confirmCreateNew: selectedIdentity === 'new',
        applyStudentProfileFields: existing && canReview && reviewed === selectedIdentity,
      });
      if (result) {
        setApprovalOpen(false);
        // Keep progress mounted before cache invalidation can render a historical summary.
        setOpening(result);
        try {
          if (!onFinalized?.(result)) setOpening(null);
        } catch {
          // The command succeeded. Keep navigation recovery available without resubmitting.
        }
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const finalized = application.status === 11 && !submitting && !opening;
  const actions = opening ? (
    <Button size="small" variant="contained" color="inherit" onClick={() => onFinalized?.(opening)}>
      Open Student Enrollment
    </Button>
  ) : finalized ? (
    <ApplicationFinalizedActions application={application} disabled={navigationDisabled} />
  ) : (
    <>
      {canDecide && application.status === 3 && (
        <Button
          size="small"
          variant="contained"
          color="inherit"
          disabled={busy || disabled || !application.concurrencyStamp}
          startIcon={<Iconify icon="mdi:restart" />}
          onClick={() => setAction('reconsider')}
        >
          Reconsider Admission
        </Button>
      )}
      {canDecide && application.status !== 3 && (
        <>
          <Button
            size="small"
            variant="outlined"
            color="warning"
            disabled={
              busy || disabled || !canPerformAdmissionDecision(application.status, 'waitlist')
            }
            startIcon={<Iconify icon="mdi:clock-outline" />}
            onClick={() => setAction('waitlist')}
          >
            Waitlist
          </Button>
          <Button
            size="small"
            variant="outlined"
            color="error"
            disabled={
              busy || disabled || !canPerformAdmissionDecision(application.status, 'reject')
            }
            startIcon={<Iconify icon="mdi:close-circle-outline" />}
            onClick={() => setAction('reject')}
          >
            Reject
          </Button>
          <Button
            size="small"
            variant="contained"
            color="inherit"
            disabled={!canSubmit}
            startIcon={<Iconify icon="mdi:check-decagram-outline" />}
            onClick={() => (principalDecision ? submit() : setApprovalOpen(true))}
          >
            {principalDecision ? 'Finalize Admission' : 'Approve'}
          </Button>
        </>
      )}
    </>
  );
  const footer = (
    <Stack
      direction="row"
      justifyContent="flex-end"
      alignItems="center"
      useFlexGap
      flexWrap="wrap"
      gap={1}
      sx={{ minWidth: 0, width: 1 }}
    >
      {actions}
    </Stack>
  );
  const renderFooter = footerElement ? (
    createPortal(footer, footerElement)
  ) : footerElement === undefined ? (
    <Box
      component="footer"
      sx={{
        position: 'sticky',
        bottom: 0,
        p: 1.5,
        bgcolor: 'background.paper',
        borderTop: 1,
        borderColor: 'divider',
      }}
    >
      {footer}
    </Box>
  ) : null;

  const approvalConfirmation = (
    <ConfirmDialog
      open={approvalOpen}
      title="Approve Admission"
      icon={<Iconify icon="mdi:check-circle-outline" sx={{ color: 'success.main' }} />}
      showCloseButton
      onClose={() => setApprovalOpen(false)}
      content={
        <Stack spacing={1.5}>
          <Typography variant="subtitle1" sx={{ overflowWrap: 'anywhere' }}>
            Ready to welcome {application.applicantName}?
          </Typography>
          <Stack spacing={1}>
            <DetailField label="Student" value={application.applicantName} layout="inline" />
            <DetailField label="Class" value={application.standardName} layout="inline" />
          </Stack>
          <Typography variant="body2" color="text.secondary">
            The student will move to onboarding after approval.
          </Typography>
        </Stack>
      }
      action={
        <LoadingButton
          type="button"
          variant="contained"
          color="inherit"
          startIcon={<Iconify icon="mdi:check-circle-outline" />}
          loading={submitting}
          disabled={!canSubmit}
          onClick={submit}
        >
          Approve Admission
        </LoadingButton>
      }
    />
  );

  if (submitting || opening)
    return (
      <>
        <>
          <Stack
            role="status"
            aria-live="polite"
            alignItems="center"
            justifyContent="center"
            spacing={2}
            sx={{ flex: 1, minHeight: 0, py: 2, textAlign: 'center' }}
          >
            <CircularProgress size={28} />
            <Typography variant="subtitle1">
              {opening ? 'Opening Student Enrollment…' : 'Finalizing admission…'}
            </Typography>
          </Stack>
          {renderFooter}
        </>
        {approvalConfirmation}
      </>
    );
  if (finalized)
    return (
      <>
        <ApplicationFinalizedSummary
          application={application}
          workflow={workflow}
          history={decisions.historyQuery.currentData}
          historyLoading={decisions.historyQuery.isLoading}
          historyError={decisions.historyQuery.isError}
          onRetryHistory={() => decisions.historyQuery.refetch()}
          hideActions
        />
        {renderFooter}
      </>
    );

  const review = (
    <Stack spacing={2} sx={{ minWidth: 0, flex: 1 }}>
      <ApplicationStageHeader
        title="Admission Decision"
        status={
          !loading && !hasError && !decisions.error && !blocked && selectedIdentity ? (
            <Label role="status">Status: Ready for Review</Label>
          ) : stageStatus !== undefined ? (
            <ApplicationStageStatus status={stageStatus} />
          ) : undefined
        }
      />
      {decisions.error && (
        <StudentFeedback
          notificationKey="STU-0195"
          presentation="persistent"
          severity="error"
          action={
            <Button
              size="small"
              color="inherit"
              disabled={busy}
              onClick={async () => {
                try {
                  await decisions.reloadLatest();
                  setIdentity('');
                  setReviewed(null);
                } catch {
                  /* Keep the saved review and failure visible until a reload succeeds. */
                }
              }}
            >
              Reload latest application
            </Button>
          }
        >
          {decisions.error}
        </StudentFeedback>
      )}
      {!decisions.canManage && (
        <StudentFeedback notificationKey="STU-0185" presentation="inline" severity="info">
          Decision actions are not available for your role.
        </StudentFeedback>
      )}
      {principalDecision && reviewable && !canDecide && (
        <Typography role="status" variant="body2" color="text.secondary">
          Finalization is available to the Principal.
        </Typography>
      )}
      {decisions.canManage && reviewable && (
        <ApplicationFinalizationReadiness
          compact
          preview={preview}
          loading={loading}
          hasError={Boolean(hasError)}
          disabled={busy || disabled || Boolean(decisions.error)}
          identityChoice={selectedIdentity}
          onIdentityChoice={(value) => {
            setIdentity(value);
            setReviewed(null);
          }}
          onRetry={() => decisions.previewQuery.refetch()}
          onRepairIdentity={
            hasGrantedPermission(permissions, 'Students.Admissions.Applicants.Add') &&
            hasGrantedPermission(permissions, 'Students.Admissions.Applicants.View')
              ? () => setRepairOpen(true)
              : undefined
          }
        />
      )}
      {!reviewable && <ApplicationDecisionStatus application={application} compact />}
      <ApplicationAdmissionOverview
        application={application}
        joiningDate={preview?.joiningDate}
        contact={preview?.primaryContact}
        action={
          decisions.canManage && [1, 4, 5, 6].includes(application.status) ? (
            <Button
              size="small"
              variant="outlined"
              color="inherit"
              disabled={busy || loading || hasError || Boolean(decisions.error)}
              startIcon={<Iconify icon={GlobalIcons.edit} />}
              onClick={() => setCorrectionOpen(true)}
            >
              Edit details
            </Button>
          ) : undefined
        }
      >
        {existing && Boolean(preview?.capturedStudentFields?.length) && (
          <>
            <FormControlLabel
              control={
                <Checkbox
                  size="small"
                  disabled={busy || loading || !canReview || Boolean(decisions.error)}
                  checked={canReview && reviewed === selectedIdentity}
                  onChange={(_, checked) => setReviewed(checked ? selectedIdentity : null)}
                />
              }
              label={
                direct
                  ? 'Apply reviewed admission details to the student profile'
                  : 'Submit admission details for Student Records review'
              }
            />
            {reviewed === selectedIdentity && (
              <Box component="dl" sx={{ m: 0 }}>
                {preview?.capturedStudentFields?.map((field) => (
                  <Box key={field.key} sx={{ mb: 1 }}>
                    <Typography component="dt" variant="caption" color="text.secondary">
                      {field.label}
                    </Typography>
                    <Typography
                      component="dd"
                      variant="body2"
                      sx={{ m: 0, overflowWrap: 'anywhere' }}
                    >
                      {field.key === 'Applicant.ProfilePhoto' ? 'Photo provided' : field.value}
                    </Typography>
                  </Box>
                ))}
              </Box>
            )}
          </>
        )}
      </ApplicationAdmissionOverview>
      {(![0, 1].includes(application.status) || application.decisionReason) && (
        <ApplicationDecisionHistory
          data={decisions.historyQuery.currentData}
          isLoading={decisions.historyQuery.isLoading}
          isError={decisions.historyQuery.isError}
          onRetry={() => decisions.historyQuery.refetch()}
          latestNote={application.decisionReason}
        />
      )}
      {renderFooter}
      <ApplicationDecisionDialog
        key={action ?? 'closed'}
        open={Boolean(action)}
        action={action}
        application={application}
        busy={busy || disabled}
        onClose={() => setAction(null)}
        onReload={decisions.reloadApplication}
        onSubmit={(input) =>
          action ? decisions.runDecision(action, input) : Promise.resolve(false)
        }
      />
      <ApplicationApplicantIdentityDialog
        open={repairOpen}
        applicantId={application.applicantId}
        onClose={() => setRepairOpen(false)}
        onUpdated={resetReview}
      />
      <ApplicationFormCorrectionDrawer
        open={correctionOpen}
        applicationId={application.id}
        onClose={() => setCorrectionOpen(false)}
        onSaved={resetReview}
        onRefresh={resetReview}
      />
    </Stack>
  );
  return (
    <>
      {review}
      {approvalConfirmation}
    </>
  );
}
