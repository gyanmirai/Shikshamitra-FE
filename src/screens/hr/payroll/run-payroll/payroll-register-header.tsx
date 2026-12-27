import { useRef } from 'react';
import { Iconify } from 'src/components/iconify';
import { Box, Chip, Stack, Button, Typography } from '@mui/material';

import type { getPayrollChecks } from './payroll-checks-drawer';
import type { usePayrollCommands } from './use-payroll-commands';
import type { PayrollRegisterView, PayrollRegisterFilters } from './register-table-criteria';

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
  onShowStaff?: (filters: PayrollRegisterFilters) => void;
  registerView: PayrollRegisterView;
  filteredCount?: number;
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
  onShowStaff,
  registerView,
  filteredCount,
}: Props) {
  const { previewReadiness, monthStatus, hasBlockers, reviewResetCount } = checks;
  const { markLoading, unmarkLoading, runReviewMutation, payrollActionBusy, lock } = commands;
  const reviewDisabled = payrollActionBusy || !canReviewPayroll || !isCurrent;
  const isFiltered = registerView !== 'all';
  const registerTitle = useRef<HTMLHeadingElement>(null);
  const showStaff = (filters: PayrollRegisterFilters) => {
    // The chosen shortcut disappears when its filter is applied.
    registerTitle.current?.focus({ preventScroll: true });
    onShowStaff?.(filters);
  };
  const clearButton = (
    <Button size="small" onClick={clearSelection} disabled={payrollActionBusy}>
      Clear selection
    </Button>
  );
  const showReviewActions = !usesApproval || canReviewPayroll || otherReviewedCount > 0;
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
          <Typography
            ref={registerTitle}
            id="payroll-register-title"
            component="h2"
            tabIndex={-1}
            variant="subtitle1"
            fontWeight={700}
          >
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
          <Typography
            id="payroll-register-scope"
            variant="caption"
            color="text.secondary"
            aria-live="polite"
            aria-atomic="true"
          >
            {[
              previewReadiness &&
                (usesApproval || previewReadiness.lockedCount > 0
                  ? `${previewReadiness.lockedCount} of ${previewReadiness.employeeCount} staff finalized`
                  : `${previewReadiness.employeeCount} staff`),
              isCurrent && isFiltered && filteredCount !== undefined && `${filteredCount} matching`,
              otherPendingCount > 0 &&
                `${selectedPendingIds.length} pending selected across pages (${otherPendingCount} on other pages)`,
              otherReviewedCount > 0 && `${otherReviewedCount} reviewed staff selected on other pages`,
              selectedCount > 0 && `${selectedCount} selected on this page`,
            ]
              .filter(Boolean)
              .join(' • ')}
          </Typography>
        )}
      </Box>
      {onShowStaff && (isFiltered || hasBlockers || reviewResetCount > 0) && (
        <Stack
          direction="row"
          spacing={1}
          flexWrap="wrap"
          useFlexGap
          sx={{ ml: 'auto' }}
          role="group"
          aria-label="Payroll staff filters"
        >
          {hasBlockers && registerView !== 'blockers' && (
            <Button
              size="small"
              variant="outlined"
              color="warning"
              startIcon={<Iconify icon="mdi:alert-circle-outline" />}
              onClick={() =>
                showStaff(checks.monthlyGroups.length ? { reviewState: 'BLOCKED' } : { issueClass: 'CRITICAL' })
              }
            >
              Show blockers
            </Button>
          )}
          {reviewResetCount > 0 && registerView !== 'repeat' && (
            <Button
              size="small"
              variant="outlined"
              onClick={() => showStaff({ reviewState: 'RECHECK' })}
            >
              Reviews to repeat ({reviewResetCount})
            </Button>
          )}
          {isFiltered && (
            <Button size="small" onClick={() => showStaff({})}>
              Show all staff
            </Button>
          )}
        </Stack>
      )}
      {hasSelection && !showReviewActions && <Box sx={{ ml: 'auto' }}>{clearButton}</Box>}
      {hasSelection && showReviewActions && (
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
          {clearButton}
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
            aria-describedby="payroll-register-scope"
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
              unmarkBlocked && canReviewPayroll
                ? 'payroll-unmark-explanation'
                : 'payroll-register-scope'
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
