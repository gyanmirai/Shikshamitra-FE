import type { Dayjs } from 'dayjs';
import type { PayrollReadiness } from 'src/redux/runPayroll/payroll-preview-run-api';

import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { formatPayrollCurrency } from 'src/utils/payroll-currency';
import { HrSetupLink } from 'src/screens/hr/recovery/hr-setup-controls';
import { PAYROLL_ISSUE_LABELS as ISSUE_LABELS } from 'src/constants/payroll-issues';
import { Box, Stack, Button, Drawer, Divider, Skeleton, Typography } from '@mui/material';

import { payrollReviewFilterOptions } from './register-table-criteria';
import { DrawerHeader } from '../../policies/components/HRPolicySharedUI';
import { PayrollRegistrationReadiness } from './payroll-registration-readiness';

import type { usePayrollPreviewRun } from './use-payroll-preview-run';
import type { PayrollRegisterFilters } from './register-table-criteria';

type CheckPreview = Pick<
  ReturnType<typeof usePayrollPreviewRun>,
  'data' | 'isPreparing' | 'isStale' | 'error'
>;

const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;

function getMonthlyGroups(readiness?: PayrollReadiness) {
  if (!readiness) return [];
  const { blockedCount, readyForReviewCount, submittedCount, lockedCount } = readiness;
  if (!isCount(blockedCount) || !isCount(readyForReviewCount) || !isCount(submittedCount) || !isCount(lockedCount))
    return [];
  return [
    { reviewState: 'BLOCKED', count: blockedCount },
    { reviewState: 'READY', count: readyForReviewCount },
    { reviewState: 'SUBMITTED', count: submittedCount },
    { reviewState: 'LOCKED', count: lockedCount },
  ];
}

export function getPayrollChecks(preview: CheckPreview, selectedMonthKey: string) {
  const previewReadiness =
    preview.data?.readiness?.month === selectedMonthKey ? preview.data.readiness : undefined;
  const previewError = preview.error;
  const previewIsGenerated = preview.data?.isGenerated || false;
  const hasCalculatedPreview = Boolean(preview.data?.previewRunId);
  const monthlyGroups = getMonthlyGroups(previewReadiness);
  const resets = previewReadiness?.reviewResetCount;
  const reviewResetCount = hasCalculatedPreview && isCount(resets) ? resets : 0;
  const blockingIssues = Array.isArray(previewReadiness?.blockingIssues)
    ? [...new Set(previewReadiness.blockingIssues)]
    : [];
  const readinessChecks = [
    {
      label: 'Attendance',
      count: previewReadiness?.missingAttendanceCount,
      countDescription: 'staff with attendance gaps',
      issueCodes: ['NO_ATTENDANCE', 'PAYROLL_DAY_COVERAGE_REQUIRED'],
      readyText: 'No attendance gaps reported.',
      issueText: 'Attendance missing',
    },
    {
      label: 'Salary setup',
      count: previewReadiness?.missingSalaryStructureCount,
      countDescription: 'staff without a salary structure',
      issueCodes: ['MISSING_SALARY_STRUCTURE'],
      readyText: 'No missing salary structures.',
      issueText: 'Salary setup missing',
    },
    {
      label: 'Payroll policies',
      count: previewReadiness?.policyConfigurationIssueCount,
      countDescription: 'staff with policy issues',
      issueCodes: ['PAYROLL_POLICY_CONFIGURATION', 'ATTENDANCE_SALARY_DEDUCTION_CONFIGURATION', 'ESI_POLICY_REQUIRED'],
      readyText: 'No configuration issues reported.',
      issueText: 'Policy issues',
    },
  ].map((check) => ({
    ...check,
    reportedCodes: check.issueCodes.filter((code) => blockingIssues.includes(code)),
    isAvailable:
      hasCalculatedPreview && typeof check.count === 'number' && Number.isFinite(check.count) && check.count >= 0,
    needsAttention:
      hasCalculatedPreview && ((check.count ?? 0) > 0 || check.issueCodes.some((code) => blockingIssues.includes(code))),
  }));
  const additionalBlockingIssues = blockingIssues.filter(
    (code) => !readinessChecks.some((check) => check.issueCodes.includes(code))
  );
  const checksNeedingAttention = readinessChecks.filter((check) => check.needsAttention);
  const readinessAvailable =
    readinessChecks.every((check) => check.isAvailable) &&
    Array.isArray(previewReadiness?.blockingIssues) &&
    Number.isFinite(previewReadiness?.employeeCount) &&
    typeof previewReadiness?.canPreview === 'boolean';
  const monthStatus = (() => {
    if (previewError) return { label: 'Cannot load preview', color: 'error' as const };
    if (preview.isPreparing) return { label: 'Preparing preview', color: 'default' as const };
    if (preview.isStale) return { label: 'Recalculation required', color: 'warning' as const };
    if (
      previewIsGenerated ||
      (previewReadiness &&
        previewReadiness.employeeCount > 0 &&
        previewReadiness.lockedCount === previewReadiness.employeeCount)
    )
      return { label: 'Finalized', color: 'success' as const };
    if (previewReadiness && previewReadiness.lockedCount > 0)
      return { label: 'Partially finalized', color: 'info' as const };
    if (!preview.data?.previewRunId)
      return { label: 'Preview not generated', color: 'default' as const };
    if (
      checksNeedingAttention.length ||
      additionalBlockingIssues.length ||
      previewReadiness?.canPreview === false
    ) {
      const check = checksNeedingAttention[0];
      return {
        label:
          readinessAvailable &&
          checksNeedingAttention.length === 1 &&
          !additionalBlockingIssues.length &&
          check.count
            ? `${check.issueText} · ${check.count}`
            : 'Needs attention',
        color: 'warning' as const,
      };
    }
    if (!previewReadiness)
      return {
        label: preview.data ? 'Readiness unavailable' : 'Preview not generated',
        color: 'default' as const,
      };
    if (!readinessAvailable) return { label: 'Readiness unavailable', color: 'default' as const };
    if (!previewReadiness.employeeCount) return { label: 'No staff', color: 'default' as const };
    return { label: 'Ready to review', color: 'success' as const };
  })();
  return {
    previewReadiness,
    monthStatus,
    readinessChecks,
    additionalBlockingIssues,
    hasCalculatedPreview,
    monthlyGroups,
    hasBlockers: isCount(previewReadiness?.blockedCount)
      ? previewReadiness.blockedCount > 0
      : blockingIssues.length > 0,
    reviewResetCount,
  };
}

function summaryMetrics({ previewReadiness, hasCalculatedPreview, monthlyGroups }: ReturnType<typeof getPayrollChecks>) {
  const summaryCount = (count: number | undefined) =>
    typeof count === 'number' && Number.isFinite(count) && count >= 0
      ? String(count)
      : 'Unavailable';
  const summaryProgress = (count: number | undefined) =>
    summaryCount(count) !== 'Unavailable' &&
    summaryCount(previewReadiness?.employeeCount) !== 'Unavailable'
      ? `${count} / ${previewReadiness?.employeeCount}`
      : 'Unavailable';
  return [
    { label: 'Staff', value: summaryCount(previewReadiness?.employeeCount) },
    { label: 'Preview rows', value: summaryCount(previewReadiness?.snapshotCount) },
    { label: 'Reviewed', value: summaryProgress(previewReadiness?.reviewedCount) },
    ...(monthlyGroups.length ? [] : [{ label: 'Locked', value: summaryProgress(previewReadiness?.lockedCount) }]),
    {
      label: 'Net preview',
      value:
        hasCalculatedPreview &&
        typeof previewReadiness?.netPayTotal === 'number' &&
        Number.isFinite(previewReadiness.netPayTotal)
          ? formatPayrollCurrency(previewReadiness.netPayTotal)
          : 'Unavailable',
    },
  ];
}

type Props = {
  open: boolean;
  onClose: () => void;
  month: Dayjs;
  yearName?: string;
  registrationMonth: string | null;
  checks: ReturnType<typeof getPayrollChecks>;
  isPreparing: boolean;
  previousPreview: boolean;
  hasSelection: boolean;
  onShowStaff?: (filters: PayrollRegisterFilters) => void;
};

function PayrollCheckIssue({ code, onShowStaff }: Pick<Props, 'onShowStaff'> & { code: string }) {
  const issue = Object.hasOwn(ISSUE_LABELS, code) ? ISSUE_LABELS[code] : null;
  return (
    <Stack direction="row" alignItems="center" useFlexGap flexWrap="wrap" columnGap={1}>
      <Typography variant="body2">
        {issue?.label || 'Another payroll check needs attention'}
      </Typography>
      {issue && onShowStaff && (
        <Button
          size="small"
          aria-label={`Show staff with ${issue.label}`}
          onClick={() => onShowStaff({ issueCode: code })}
        >
          Show staff
        </Button>
      )}
    </Stack>
  );
}

export function PayrollChecksDrawer({
  open,
  onClose,
  month,
  yearName,
  registrationMonth,
  checks,
  isPreparing,
  previousPreview,
  hasSelection,
  onShowStaff,
}: Props) {
  const { previewReadiness, monthStatus, readinessChecks, additionalBlockingIssues, monthlyGroups } = checks;
  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      PaperProps={{
        id: 'payroll-readiness-drawer',
        role: 'dialog',
        'aria-label': 'Payroll Checks',
        sx: { width: { xs: '100%', sm: 420 }, maxWidth: '100vw', overflow: 'hidden' },
      }}
    >
      <Stack sx={{ height: '100%', minHeight: 0 }}>
        <DrawerHeader
          title="Payroll Checks"
          subtitle={`${month.format('MMMM YYYY')} • ${yearName || 'Select year'}`}
          onClose={onClose}
        />
        <Divider />
        <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', p: 2 }}>
          <Stack spacing={2}>
            <Box>
              <Label color={monthStatus.color} role="status" aria-live="polite" aria-atomic="true">
                {monthStatus.label}
              </Label>
              {previewReadiness && previousPreview ? (
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ display: 'block', mt: 1 }}
                >
                  {isPreparing
                    ? 'Showing the last completed preview while preparing results.'
                    : 'These checks are from the last completed preview.'}
                </Typography>
              ) : null}
            </Box>
            {monthlyGroups.length > 0 && (
              <Box component="section" aria-label="All staff this month">
                <Typography variant="subtitle2" sx={{ mb: 0.75 }}>
                  All staff this month
                </Typography>
                <Stack spacing={0.5}>
                  {monthlyGroups.map(({ reviewState, count }) => (
                    <Button
                      key={reviewState}
                      size="small"
                      disabled={!onShowStaff || !count}
                      onClick={() => onShowStaff?.({ reviewState })}
                      sx={{ justifyContent: 'space-between', px: 1, '&.Mui-disabled': { color: 'text.secondary' } }}
                    >
                      {payrollReviewFilterOptions.find((option) => option.value === reviewState)?.label}
                      <Stack component="span" direction="row" alignItems="center" spacing={1}>
                        <Box component="span" sx={{ fontVariantNumeric: 'tabular-nums' }}>{count}</Box>
                        <Iconify icon="mdi:chevron-right" width={16} sx={{ visibility: onShowStaff && count ? 'visible' : 'hidden' }} />
                      </Stack>
                    </Button>
                  ))}
                </Stack>
              </Box>
            )}
            {!previousPreview && (checks.hasBlockers || monthlyGroups.length > 0) && hasSelection && (
              <Typography variant="body2" color="text.secondary">
                Clear your register selection to filter staff by check.
              </Typography>
            )}
            <Box component="section" aria-label="Readiness checks">
              <Typography variant="subtitle2">Checks</Typography>
              <Stack divider={<Divider />}>
                {readinessChecks.map((check) => (
                  <Stack key={check.label} direction="row" spacing={1.25} sx={{ py: 1.5 }}>
                    <Iconify
                      icon={
                        check.needsAttention
                          ? 'mdi:alert-circle-outline'
                          : check.isAvailable
                            ? 'mdi:check-circle-outline'
                            : 'mdi:minus-circle-outline'
                      }
                      width={20}
                      sx={{
                        mt: 0.25,
                        flexShrink: 0,
                        color: check.needsAttention
                          ? 'warning.main'
                          : check.isAvailable
                            ? 'success.main'
                            : 'text.secondary',
                      }}
                    />
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="subtitle2">{check.label}</Typography>
                      {isPreparing && !previewReadiness ? (
                        <Skeleton width={180} />
                      ) : (
                        <Typography variant="body2" color="text.secondary">
                          {!check.isAvailable
                            ? 'Unavailable'
                            : check.needsAttention
                              ? check.count
                                ? `${check.count} ${check.countDescription}.`
                                : 'This check needs attention.'
                              : check.readyText}
                        </Typography>
                      )}
                      {check.reportedCodes.map((code) => (
                        <PayrollCheckIssue key={code} code={code} onShowStaff={onShowStaff} />
                      ))}
                      {check.label === 'Attendance' && (
                        <HrSetupLink setup="attendance" showAccessHint={check.needsAttention} />
                      )}
                    </Box>
                  </Stack>
                ))}
              </Stack>
            </Box>
            {additionalBlockingIssues.length || previewReadiness?.canPreview === false ? (
              <Box component="section" aria-label="Additional readiness checks">
                <Typography variant="subtitle2">Additional checks</Typography>
                <Stack component="ul" spacing={1} sx={{ pl: 2.5, mb: 0 }}>
                  {additionalBlockingIssues.map((code) => (
                    <li key={code}>
                      <PayrollCheckIssue code={code} onShowStaff={onShowStaff} />
                    </li>
                  ))}
                  {previewReadiness?.canPreview === false ? (
                    <Typography component="li" variant="body2">
                      Payroll preview is unavailable for this month.
                    </Typography>
                  ) : null}
                </Stack>
              </Box>
            ) : null}
            <PayrollRegistrationReadiness month={registrationMonth} />
            <Box component="section" aria-label="Preview summary">
              <Typography variant="subtitle2" sx={{ mb: 1 }}>
                Preview summary
              </Typography>
              <Box component="dl" sx={{ m: 0 }}>
                {summaryMetrics(checks).map(({ label, value }) => (
                  <Stack
                    key={label}
                    direction="row"
                    justifyContent="space-between"
                    spacing={2}
                    sx={{ py: 0.75 }}
                  >
                    <Typography component="dt" variant="body2" color="text.secondary">
                      {label}
                    </Typography>
                    <Typography
                      component="dd"
                      variant="body2"
                      fontWeight={600}
                      sx={{
                        m: 0,
                        textAlign: 'right',
                        fontVariantNumeric: 'tabular-nums',
                        overflowWrap: 'anywhere',
                      }}
                    >
                      {isPreparing && !previewReadiness ? <Skeleton width={56} /> : value}
                    </Typography>
                  </Stack>
                ))}
              </Box>
            </Box>
          </Stack>
        </Box>
      </Stack>
    </Drawer>
  );
}
