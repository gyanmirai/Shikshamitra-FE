import { Iconify } from 'src/components/iconify';
import { Box, Chip, Stack, Button, Typography } from '@mui/material';

import type { getPayrollChecks } from './payroll-checks-drawer';
import type { usePayrollCommands } from './use-payroll-commands';

type Props = {
  checks: ReturnType<typeof getPayrollChecks>;
  commands: Pick<
    ReturnType<typeof usePayrollCommands>,
    'markLoading' | 'unmarkLoading' | 'runReviewMutation' | 'payrollActionBusy' | 'lock'
  >;
  usesApproval: boolean;
  isStale: boolean;
  isCurrent: boolean;
  selectedCount: number;
  otherPendingCount: number;
  otherReviewedCount: number;
  clearSelection: () => void;
  hasSelection: boolean;
  canReviewPayroll: boolean;
  selectedPendingIds: string[];
  unmarkableIds: string[];
  unmarkBlocked: boolean;
  directLockAvailable: boolean;
  registerGuidance: string | null;
};

export function PayrollRegisterHeader({
  checks,
  commands,
  usesApproval,
  isStale,
  isCurrent,
  selectedCount,
  otherPendingCount,
  otherReviewedCount,
  clearSelection,
  hasSelection,
  canReviewPayroll,
  selectedPendingIds,
  unmarkableIds,
  unmarkBlocked,
  directLockAvailable,
  registerGuidance,
}: Props) {
  const { previewReadiness, monthStatus } = checks;
  const { markLoading, unmarkLoading, runReviewMutation, payrollActionBusy, lock } = commands;
  const reviewDisabled = payrollActionBusy || !canReviewPayroll || !isCurrent;
  return (
    <Stack
      direction="row"
      alignItems="center"
      spacing={1}
      flexWrap="wrap"
      useFlexGap
      sx={{ px: 1, py: 0.75 }}
    >
      <Box>
        <Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap" useFlexGap>
          <Typography id="payroll-register-title" variant="subtitle1" fontWeight={700}>
            Payroll Register
          </Typography>
          {usesApproval && previewReadiness && !isStale && (
            <Chip
              size="small"
              variant="outlined"
              label={monthStatus.label}
              color={monthStatus.color}
            />
          )}
        </Stack>
        {(previewReadiness || hasSelection) && (
          <Typography variant="caption" color="text.secondary">
            {[
              previewReadiness &&
                (usesApproval
                  ? `${previewReadiness.lockedCount} of ${previewReadiness.employeeCount} staff finalized`
                  : `${previewReadiness.employeeCount} staff`),
              otherPendingCount > 0 &&
                `${selectedPendingIds.length} pending selected across pages (${otherPendingCount} on other pages)`,
              selectedCount > 0 && `${selectedCount} selected on this page`,
            ]
              .filter(Boolean)
              .join(' • ')}
          </Typography>
        )}
      </Box>
      {hasSelection && (!usesApproval || canReviewPayroll || otherReviewedCount > 0) && (
        <Stack
          direction="row"
          spacing={1}
          flexWrap="wrap"
          useFlexGap
          justifyContent="flex-end"
          sx={{ ml: 'auto' }}
          role="group"
          aria-label={
            usesApproval ? 'Review selected payroll rows' : 'Review and lock selected payroll rows'
          }
        >
          {(selectedPendingIds.length > 0 || otherReviewedCount > 0) && (
            <Button size="small" onClick={clearSelection} disabled={payrollActionBusy}>
              Clear selection
            </Button>
          )}
          {unmarkBlocked && canReviewPayroll && (
            <Typography id="payroll-unmark-explanation" variant="caption" color="text.secondary">
              Deselect rows with payroll adjustments to unmark other reviews.
            </Typography>
          )}
          <Button
            size="small"
            variant="outlined"
            loading={markLoading}
            disabled={reviewDisabled || !selectedPendingIds.length}
            startIcon={<Iconify icon="solar:check-circle-bold" />}
            title="Acknowledges the displayed payroll warnings for these rows."
            onClick={() => runReviewMutation('mark', selectedPendingIds)}
          >
            Mark Reviewed
          </Button>
          <Button
            size="small"
            variant="outlined"
            startIcon={<Iconify icon="mdi:undo" />}
            aria-describedby={
              unmarkBlocked && canReviewPayroll ? 'payroll-unmark-explanation' : undefined
            }
            loading={unmarkLoading}
            disabled={reviewDisabled || !unmarkableIds.length}
            onClick={() => runReviewMutation('unmark', unmarkableIds)}
          >
            Unmark
          </Button>
          {directLockAvailable && (
            <Button
              size="small"
              variant="contained"
              color="success"
              disabled={!lock.canOpen}
              aria-describedby={registerGuidance ? 'payroll-lock-explanation' : undefined}
              startIcon={<Iconify icon="solar:lock-bold" />}
              onClick={lock.openLockConfirmation}
            >
              Lock Reviewed
            </Button>
          )}
        </Stack>
      )}
    </Stack>
  );
}
