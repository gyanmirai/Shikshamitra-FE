import type { RootState } from 'src/redux/store';
import type { RecordChange } from 'src/redux/student/records/student-record-changes-api';

import { useState } from 'react';
import { useSelector } from 'react-redux';
import { GlobalIcons } from 'src/utils/icons';
import { Stack, Button, TextField } from '@mui/material';
import { shikshaMitraToast } from 'src/components/toast';
import { hasGrantedPermission } from 'src/utils/permissions';
import ShakingTextField from 'src/components/shaking-text-field';
import { StudentFeedback } from 'src/components/student-feedback';
import { FormSectionCard } from 'src/components/form-section-card';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { useDecideStudentRecordChangeMutation } from 'src/redux/student/records/student-record-changes-api';

const grApplyConflicts: Record<string, string> = {
  'Students:Records:GrAutoPreviewChanged':
    'The proposed GR number is no longer available. Return to the profile to request a fresh number.',
  'Students:Records:GrAlreadyAssigned':
    'This student already has a GR number. Return to the profile to see the assignment.',
  'Students:Records:GrAssignmentIneligible':
    'This student is no longer eligible for GR number assignment. Review the current student record.',
  'Students.Onboarding.IdentifierAlreadyAllocated':
    'The proposed GR number is already assigned. Verify the school register or review a new automatic number.',
  'Students:Records:StaleSnapshot':
    'The student record changed before the number could be applied. Review the current student profile.',
  'Students:Records:AuthorityChanged':
    'The authorization for this GR number request changed. Contact an administrator to review access.',
  'Students:Records:ConcurrencyConflict':
    'The request changed while you were reviewing it. Refresh the request before making a decision.',
};

export function StudentRecordDecisionActions({
  change,
  refresh,
  disabled = false,
  reviewReady = true,
  onBusyChange,
}: {
  change: RecordChange;
  refresh: () => unknown;
  disabled?: boolean;
  reviewReady?: boolean;
  onBusyChange?: (busy: boolean) => void;
}) {
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const [decide, decision] = useDecideStudentRecordChangeMutation();
  const [reason, setReason] = useState('');
  const [reasonTouched, setReasonTouched] = useState(false);
  const [failure, setFailure] = useState('');
  const [decidedStamp, setDecidedStamp] = useState('');
  const canAct = hasGrantedPermission(permissions, 'Students.Records.Changes.Add');
  const canReview = canAct && change.canApprove && !change.payloadMasked && reviewReady;
  const canCancel = canAct && change.canCancel;
  const submitting = disabled || decision.isLoading || change.concurrencyStamp === decidedStamp;
  const reasonError = reasonTouched && !reason.trim();
  if (!canReview && !canCancel && !failure) return null;

  const conflictMessage = (code?: string | null) =>
    change.section === 'gr-number' && code ? grApplyConflicts[code] : undefined;

  const submit = async (command: 'approve' | 'reject' | 'cancel') => {
    const note = reason.trim();
    if (!note || submitting || (command === 'cancel' ? !canCancel : !canReview)) return;

    setFailure('');
    onBusyChange?.(true);
    try {
      const result = await decide({
        id: change.id,
        command,
        reason: note,
        concurrencyStamp: change.concurrencyStamp,
      }).unwrap();
      setReason('');
      setReasonTouched(false);
      setDecidedStamp(change.concurrencyStamp);
      if (result.status === 'Conflict') {
        setFailure(
          conflictMessage(result.exceptionCode) ||
            'The decision was recorded, but the change could not be applied. Review the latest request details.'
        );
      } else {
        shikshaMitraToast.success({ message: 'Review decision recorded.' });
      }
    } catch (error) {
      const { detail, errorCode } = parseApiProblemDetail(error);
      setFailure(
        conflictMessage(errorCode) ||
          detail ||
          'The decision could not be recorded. Refresh the request and try again.'
      );
    } finally {
      onBusyChange?.(false);
    }
  };

  return (
    <FormSectionCard
      title="Review Decision"
      icon={GlobalIcons.prerequisites}
      descriptionTooltip="Record the reason for your decision. The request keeps its approval history."
    >
      <Stack spacing={1.5}>
        {failure && (
          <StudentFeedback
            notificationKey="STU-0881"
            presentation="persistent"
            severity="error"
            action={
              <Button size="small" onClick={refresh} disabled={disabled || decision.isLoading}>
                Refresh request
              </Button>
            }
          >
            {failure}
          </StudentFeedback>
        )}
        {(canReview || canCancel) && (
          <>
            <ShakingTextField error={reasonError}>
              <TextField
                label="Decision reason"
                value={reason}
                onBlur={() => setReasonTouched(true)}
                onChange={(event) => setReason(event.target.value)}
                disabled={submitting}
                error={reasonError}
                helperText={reasonError ? 'Enter a decision reason.' : undefined}
                slotProps={{ htmlInput: { maxLength: 2000 } }}
                multiline
                minRows={2}
                size="small"
                fullWidth
                required
              />
            </ShakingTextField>
            <Stack direction="row" gap={1} justifyContent="flex-end" flexWrap="wrap">
              {canCancel && (
                <Button
                  size="small"
                  variant="outlined"
                  color="inherit"
                  onClick={() => submit('cancel')}
                  disabled={!reason.trim() || submitting}
                >
                  Cancel request
                </Button>
              )}
              {canReview && (
                <>
                  <Button
                    size="small"
                    variant="outlined"
                    color="error"
                    onClick={() => submit('reject')}
                    disabled={!reason.trim() || submitting}
                  >
                    Reject
                  </Button>
                  <Button
                    size="small"
                    variant="contained"
                    onClick={() => submit('approve')}
                    disabled={!reason.trim() || submitting}
                    loading={decision.isLoading}
                  >
                    Approve
                  </Button>
                </>
              )}
            </Stack>
          </>
        )}
      </Stack>
    </FormSectionCard>
  );
}
