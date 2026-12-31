import { ConfirmDialog } from 'src/components/confirm-dialog';
import { HrNotice } from 'src/screens/hr/components/hr-notice';
import { Box, Stack, Button, TextField, Typography } from '@mui/material';

import { PayrollFundingFields } from './payroll-funding';
import { useUndecidedLeave } from './use-undecided-leave';

import type { usePayrollLock } from './use-payroll-lock';

type Props = { lock: ReturnType<typeof usePayrollLock> };

export function PayrollLockNotice({ lock }: Props) {
  const {
    pending,
    canRetry,
    canDismiss,
    dismissReminder,
    checkLockResult,
    retryPendingLock,
    busy,
    lockConfirmOpen,
    lockFeedback,
  } = lock;
  return (
    <>
      {pending && (
        <HrNotice severity="warning">
          {canDismiss
            ? 'No receipt was found. Verify the refreshed register and issued payslips before clearing this reminder. Clearing it does not cancel a lock.'
            : 'The lock result could not be confirmed. Check for a saved result.'}
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mt: 1 }}>
            <Button size="small" disabled={busy} onClick={checkLockResult}>
              Check lock result
            </Button>
            {canRetry && (
              <Button size="small" disabled={busy} onClick={retryPendingLock}>
                Retry same lock
              </Button>
            )}
            {canDismiss && (
              <Button size="small" disabled={busy} onClick={dismissReminder}>
                Clear local reminder
              </Button>
            )}
          </Box>
        </HrNotice>
      )}
      {!lockConfirmOpen && lockFeedback && (
        <HrNotice severity={lockFeedback.failed ? 'warning' : 'error'}>
          {lockFeedback.message}
        </HrNotice>
      )}
    </>
  );
}

export function PayrollLockDialog({ lock, monthLabel }: Props & { monthLabel: string }) {
  const {
    lockConfirmOpen,
    lockLoading,
    setLockConfirmOpen,
    count,
    sectionReview,
    sectionOverrideReason,
    setSectionOverrideReason,
    requiresSectionOverride,
    lockFeedback,
    canConfirm,
    lockPayroll,
    lockableIds,
    previewRunId,
  } = lock;
  const undecidedLeave = useUndecidedLeave(
    lockConfirmOpen && previewRunId
      ? { source: 'previews', id: previewRunId, employeeIds: lockableIds }
      : undefined
  );
  return (
    <ConfirmDialog
      open={lockConfirmOpen}
      onClose={() => {
        if (!lockLoading) setLockConfirmOpen(false);
      }}
      disableCancel={lockLoading}
      disableBackdropClick={lockLoading}
      disableEscapeKeyDown={lockLoading}
      title="Lock Reviewed Payroll Rows"
      icon="warning"
      content={
        <Stack spacing={2}>
          <Typography variant="body2">
            This will finalize salary slips for <strong>{count}</strong> reviewed row(s) in{' '}
            <strong>{monthLabel}</strong>. Unreviewed rows will remain pending.
          </Typography>
          <HrNotice severity="warning">
            Verify TDS for this month. Review exceptions and any manual deductions before locking payroll.
          </HrNotice>
          {undecidedLeave.notice}
          <PayrollFundingFields funding={lock.funding} disabled={lockLoading} />
          {sectionReview && (
            <TextField
              label="Section review override reason"
              value={sectionOverrideReason}
              onChange={(event) => setSectionOverrideReason(event.target.value)}
              fullWidth
              multiline
              minRows={2}
              required={requiresSectionOverride}
              error={requiresSectionOverride && !sectionOverrideReason.trim()}
              helperText={
                requiresSectionOverride
                  ? 'Enter a reason to lock payroll with an outstanding or returned section review.'
                  : 'Required when overriding an outstanding or returned section review.'
              }
              slotProps={{ htmlInput: { maxLength: 500 } }}
            />
          )}
          {lockFeedback && <HrNotice severity="error">{lockFeedback.message}</HrNotice>}
        </Stack>
      }
      action={
        <Button
          size="small"
          variant="contained"
          color="error"
          loading={lockLoading}
          disabled={!canConfirm || undecidedLeave.checking}
          onClick={lockPayroll}
        >
          {sectionReview ? 'Lock reviewed payroll' : 'Yes, lock reviewed'}
        </Button>
      }
    />
  );
}
