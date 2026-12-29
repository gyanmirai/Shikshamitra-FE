import type { Dayjs } from 'dayjs';
import type { ReactNode, ComponentProps } from 'react';

import dayjs from 'dayjs';
import { useRef } from 'react';
import { Label } from 'src/components/label';
import { formatHrAuditDateTime } from 'src/utils/hr-audit-format';
import { formatPayrollCurrency } from 'src/utils/payroll-currency';
import { HrSetupLink } from 'src/screens/hr/recovery/hr-setup-controls';
import { DetailGrid, DetailField, DetailSection } from 'src/components/detail-view';
import { PAYROLL_ISSUE_LABELS as ISSUE_LABELS } from 'src/constants/payroll-issues';
import {
  Box,
  Grid,
  Chip,
  Card,
  Stack,
  Alert,
  Button,
  Drawer,
  Divider,
  Skeleton,
  Typography,
} from '@mui/material';

import { statusColor } from './payroll-register-row';
import { TdsDecisionForm } from './tds-decision-form';
import { PayrollAdjustmentsCard } from './payroll-adjustments-card';
import { SalaryDetailsTableCard } from './salary-details-table-card';
import { DrawerHeader } from '../../policies/components/HRPolicySharedUI';

import type { PayrollRow } from './payroll-register-row';
import type { usePayrollCommands } from './use-payroll-commands';
import type { usePayrollStaffDetails } from './use-payroll-staff-details';

type RowProps = { activeRow: PayrollRow };

function PayrollIssues({ activeRow, children }: RowProps & { children?: ReactNode }) {
  return (
    <DetailSection
      title="Payroll Issues"
      icon="solar:shield-warning-linear"
      helpText="Review acknowledges these issues. Any blocking issues must be resolved before locking."
    >
      {activeRow.issueCodes.length === 0 ? (
        <Typography variant="body2">No issues detected.</Typography>
      ) : (
        <Stack spacing={1.5} divider={<Divider />}>
          {(
            [
              { severity: 'CRITICAL', label: 'Blocks locking', color: 'error' },
              { severity: 'WARNING', label: 'Needs attention', color: 'warning' },
              { severity: 'INFO', label: 'For information', color: 'default' },
            ] as const
          ).map(({ severity, label, color }) => {
            const codes = activeRow.issueCodes.filter(
              (code) => (ISSUE_LABELS[code]?.severity ?? 'INFO') === severity
            );
            if (!codes.length) return null;
            return (
              <Stack key={severity} spacing={0.75} alignItems="flex-start">
                <Label variant="soft" color={color}>
                  {label}
                </Label>
                <Box component="ul" sx={{ pl: 2.5, my: 0, minWidth: 0 }}>
                  {codes.map((code) => (
                    <Typography
                      key={code}
                      component="li"
                      variant="body2"
                      sx={{ overflowWrap: 'anywhere' }}
                    >
                      <Box component="span">{ISSUE_LABELS[code]?.label || code}</Box>
                      {ISSUE_LABELS[code]?.guidance && (
                        <Typography
                          component="span"
                          variant="body2"
                          color="text.secondary"
                          sx={{ display: 'block' }}
                        >
                          {ISSUE_LABELS[code].guidance}
                        </Typography>
                      )}
                    </Typography>
                  ))}
                </Box>
              </Stack>
            );
          })}
          {activeRow.issueCodes.some((code) =>
            [
              'PF_APPLY_DISABLED',
              'PF_NUMBER_MISSING',
              'ESI_APPLY_DISABLED',
              'ESI_NUMBER_MISSING',
            ].includes(code)
          ) && <HrSetupLink setup="staffPayroll" employeeId={activeRow.id} />}
          {children}
        </Stack>
      )}
    </DetailSection>
  );
}

function CompensationRevision({ activeRow }: RowProps) {
  if (!activeRow.compensationRevisionId) return null;
  return (
    <Card variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={1}>
        <Box>
          <Typography variant="subtitle2" fontWeight={700}>
            Compensation Revision {activeRow.compensationRevisionNumber}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Effective recurring salary source
          </Typography>
        </Box>
        <Chip
          size="small"
          variant="outlined"
          label={
            activeRow.compensationProtectionPolicy?.replaceAll('_', ' ').toLowerCase() ||
            'Protected'
          }
          sx={{ textTransform: 'capitalize' }}
        />
      </Stack>
      <Grid container spacing={1.25} sx={{ mt: 0.75 }}>
        <Grid size={{ xs: 6, sm: 3 }}>
          <Typography variant="caption" color="text.secondary">
            Quote Basis
          </Typography>
          <Typography variant="body2" fontWeight={700}>
            {activeRow.compensationSalaryBasis?.replaceAll('_', ' ').toLowerCase() || '-'}
          </Typography>
        </Grid>
        <Grid size={{ xs: 6, sm: 3 }}>
          <Typography variant="caption" color="text.secondary">
            Quoted
          </Typography>
          <Typography variant="body2" fontWeight={700}>
            {formatPayrollCurrency(activeRow.compensationQuotedAmount || 0)}
          </Typography>
        </Grid>
        <Grid size={{ xs: 6, sm: 3 }}>
          <Typography variant="caption" color="text.secondary">
            Normalized Result
          </Typography>
          <Typography variant="body2" fontWeight={700}>
            {formatPayrollCurrency(activeRow.compensationNormalizedProtectedAmount || 0)}
          </Typography>
        </Grid>
        <Grid size={{ xs: 6, sm: 3 }}>
          <Typography variant="caption" color="text.secondary">
            Difference
          </Typography>
          <Typography variant="body2" fontWeight={700}>
            {formatPayrollCurrency(activeRow.compensationTargetDifference || 0)}
          </Typography>
        </Grid>
      </Grid>
    </Card>
  );
}

function EmployeeInsurance({ activeRow }: RowProps) {
  if (!activeRow.employeeStateInsuranceRuleId) return null;
  return (
    <Card variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={1}>
        <Box>
          <Typography variant="subtitle2" fontWeight={700}>
            Employee State Insurance
          </Typography>
          <Typography variant="caption" color="text.secondary">
            System-calculated statutory component
          </Typography>
        </Box>
        <Chip
          size="small"
          color={
            activeRow.employeeStateInsuranceCoverageDecision === 'ABOVE_WAGE_CEILING'
              ? 'default'
              : 'info'
          }
          label={
            activeRow.employeeStateInsuranceCoverageDecision?.replaceAll('_', ' ').toLowerCase() ||
            'Evaluated'
          }
          sx={{ textTransform: 'capitalize' }}
        />
      </Stack>
      <Grid container spacing={1.25} sx={{ mt: 0.75 }}>
        <Grid size={{ xs: 6 }}>
          <Typography variant="caption" color="text.secondary">
            Statutory Wages
          </Typography>
          <Typography variant="body2" fontWeight={700} sx={{ fontVariantNumeric: 'tabular-nums' }}>
            {formatPayrollCurrency(activeRow.employeeStateInsuranceWages)}
          </Typography>
        </Grid>
        {activeRow.employeeStateInsuranceGovernmentContribution > 0 ? (
          <Grid size={{ xs: 6 }}>
            <Typography variant="caption" color="text.secondary">
              Government Contribution
            </Typography>
            <Typography variant="body2" fontWeight={700}>
              {formatPayrollCurrency(activeRow.employeeStateInsuranceGovernmentContribution)}
            </Typography>
          </Grid>
        ) : null}
        <Grid size={{ xs: 6 }}>
          <Typography variant="caption" color="text.secondary">
            Rule Version
          </Typography>
          <Typography variant="body2" fontWeight={700}>
            v{activeRow.employeeStateInsuranceRuleVersion}
          </Typography>
        </Grid>
        <Grid size={{ xs: 6 }}>
          <Typography variant="caption" color="text.secondary">
            Insurance Number
          </Typography>
          <Typography variant="body2" fontWeight={700} sx={{ overflowWrap: 'anywhere' }}>
            {activeRow.employeeStateInsuranceNumber || 'Registration pending'}
          </Typography>
        </Grid>
        <Grid size={{ xs: 6 }}>
          <Typography variant="caption" color="text.secondary">
            Contribution Period
          </Typography>
          <Typography variant="body2" fontWeight={700}>
            {activeRow.employeeStateInsuranceContributionPeriodStart &&
            activeRow.employeeStateInsuranceContributionPeriodEnd
              ? `${dayjs(activeRow.employeeStateInsuranceContributionPeriodStart).format('MMM YYYY')} - ${dayjs(activeRow.employeeStateInsuranceContributionPeriodEnd).format('MMM YYYY')}`
              : 'Not applicable'}
          </Typography>
        </Grid>
      </Grid>
    </Card>
  );
}

type Props = {
  details: ReturnType<typeof usePayrollStaffDetails>;
  month: Dayjs;
  canAdjustPayroll: boolean;
  adjustments: ComponentProps<typeof PayrollAdjustmentsCard>['adjustments'];
  tdsDecision: ReturnType<typeof usePayrollCommands>['tdsDecision'];
  onClose: () => void;
};

export function PayrollStaffDrawer({
  details,
  month,
  canAdjustPayroll,
  adjustments,
  tdsDecision,
  onClose,
}: Props) {
  const { row: activeRow, selected, isCurrent: activeRowIsCurrent } = details;
  const panel = useRef<HTMLDivElement>(null);
  const taxYear = month.subtract(3, 'month').year();
  const manualReview = activeRow?.issueCodes.includes('TDS_RULES_UNAVAILABLE') ?? false;
  return (
    <Drawer
      anchor="right"
      open={Boolean(selected)}
      onClose={onClose}
      PaperProps={{
        ref: panel,
        tabIndex: -1,
        role: 'dialog',
        'aria-label': 'Staff Payroll Details',
        sx: {
          width: { xs: '100%', sm: 'min(760px, 92vw)' },
          maxWidth: '100vw',
          height: '100dvh',
          maxHeight: '100dvh',
          overflow: 'hidden',
        },
      }}
    >
      {selected && !activeRow && (
        <Stack>
          <DrawerHeader
            title={selected.employeeName || 'Staff payroll details'}
            subtitle={`${selected.employeeIdentifier} • ${month.format('MMMM YYYY')}`}
            onClose={onClose}
          />
          <Divider />
          <Stack spacing={1.5} sx={{ p: 2 }}>
            {details.loading ? (
              <>
                <Typography variant="body2" role="status">
                  Loading payroll details…
                </Typography>
                <Skeleton variant="rounded" height={128} />
                <Skeleton variant="rounded" height={88} />
              </>
            ) : (
              <Alert
                severity={details.failed ? 'error' : 'warning'}
                action={
                  <Button
                    size="small"
                    color="inherit"
                    onClick={() => {
                      if (!details.failed) return details.reloadRegister();
                      // Retry removes its button. Keep keyboard focus inside the open dialog.
                      panel.current?.focus({ preventScroll: true });
                      return details.retry();
                    }}
                  >
                    {details.failed ? 'Retry' : 'Reload register'}
                  </Button>
                }
              >
                {details.failed
                  ? 'Payroll details could not be loaded.'
                  : 'These payroll details no longer match the register.'}
              </Alert>
            )}
          </Stack>
        </Stack>
      )}
      {activeRow?.statutoryTrace?.CalculationSettings?.OverrideReason && (
        <Alert severity="warning" sx={{ m: 2 }}>
          ESIC administrator override: employee {activeRow.statutoryTrace.EmployeePercentage}
          %, employer {activeRow.statutoryTrace.EmployerPercentage}%.{' '}
          {activeRow.statutoryTrace.CalculationSettings.OverrideReason} Evidence:{' '}
          {activeRow.statutoryTrace.CalculationSettings.EvidenceReference}.
        </Alert>
      )}
      {activeRow ? (
        <Stack sx={{ height: '100%', minHeight: 0 }}>
          <DrawerHeader
            title={activeRow.employeeName || 'Staff payroll details'}
            subtitle={`${activeRow.employeeIdentifier} • ${activeRow.employeeGroup} • ${month.format('MMMM YYYY')}`}
            helpText="Review salary, attendance, deductions, and payroll adjustments."
            onClose={onClose}
          />

          <Divider />
          <Box
            sx={{
              flex: 1,
              minHeight: 0,
              overflowY: 'auto',
              px: { xs: 1.5, sm: 2 },
              py: { xs: 1.25, sm: 2 },
            }}
          >
            <Stack spacing={{ xs: 1.25, sm: 2 }}>
              <DetailSection
                title="Pay Summary"
                icon="solar:hand-money-linear"
                helpText="Compare the full-month salary with this month's calculated earnings and net pay."
                action={
                  <Label variant="soft" color={statusColor[activeRow.status]}>
                    {activeRow.status}
                  </Label>
                }
              >
                <DetailGrid>
                  <DetailField
                    label="Full-month gross"
                    value={formatPayrollCurrency(activeRow.fullGrossSalary)}
                  />
                  <DetailField
                    label="Gross salary"
                    value={formatPayrollCurrency(activeRow.grossSalary)}
                  />
                  <DetailField
                    label="Additional earnings"
                    value={formatPayrollCurrency(activeRow.additionalEarnings)}
                  />
                  <DetailField
                    label="Total earnings"
                    value={formatPayrollCurrency(activeRow.totalEarnings)}
                  />
                  <DetailField
                    label="Deductions"
                    value={formatPayrollCurrency(activeRow.totalDeduction)}
                  />
                  <DetailField label="Net pay" value={formatPayrollCurrency(activeRow.netSalary)} />
                  {activeRow.reviewedAt && (
                    <DetailField
                      label="Reviewed at"
                      value={formatHrAuditDateTime(activeRow.reviewedAt)}
                    />
                  )}
                </DetailGrid>
              </DetailSection>
              <PayrollIssues activeRow={activeRow}>
                {manualReview && (
                  <Typography variant="body2">
                    Check April {taxYear} to March {taxYear + 1} manually. A recurring TDS line alone
                    does not complete this review. Avoid deducting the same amount twice.
                  </Typography>
                )}
                {(manualReview || activeRow.issueCodes.includes('TDS_REVIEW_REQUIRED')) && tdsDecision.allowed && (
                  <TdsDecisionForm
                    key={`${activeRow.id}:${month.format('YYYY-MM')}`}
                    manualReview={manualReview}
                    loading={tdsDecision.loading}
                    onRecord={tdsDecision.record}
                  />
                )}
              </PayrollIssues>
              <DetailSection
                title="Attendance and Calculation"
                icon="solar:calendar-date-linear"
                helpText="See the attendance and day-count inputs used to prorate this month's salary."
              >
                <DetailGrid>
                  <DetailField
                    label="Payable days"
                    value={`${activeRow.payableDays} / ${activeRow.totalWorkingDays} days`}
                  />
                  <DetailField
                    label="Proration factor"
                    value={activeRow.prorationFactor.toFixed(4)}
                  />
                  <DetailField label="Day calculation rule" value={activeRow.dayCalculationMode} />
                </DetailGrid>
              </DetailSection>
              <CompensationRevision activeRow={activeRow} />
              <EmployeeInsurance activeRow={activeRow} />
              <PayrollAdjustmentsCard
                key={activeRow.id}
                activeRow={activeRow}
                activeRowIsCurrent={activeRowIsCurrent}
                canAdjustPayroll={canAdjustPayroll}
                adjustments={adjustments}
              />
              <SalaryDetailsTableCard
                title="Earnings"
                subheader="Payroll preview earnings"
                icon="solar:hand-money-linear"
                data={activeRow.earningComponents}
                tableId="payroll-workbench-earnings"
                nameColumnLabel="Earning"
                noDataText="No earnings found."
              />
              <SalaryDetailsTableCard
                title="Deductions"
                subheader="Payroll preview deductions"
                icon="solar:minus-circle-linear"
                data={activeRow.deductionComponents}
                tableId="payroll-workbench-deductions"
                nameColumnLabel="Deduction"
                noDataText="No deductions found."
              />
              {activeRow.employerContributions.length ? (
                <SalaryDetailsTableCard
                  title="Employer Contributions"
                  subheader={`Additional employer cost: ${formatPayrollCurrency(activeRow.employerContributionTotal)}`}
                  icon="solar:buildings-2-linear"
                  data={activeRow.employerContributions}
                  tableId="payroll-workbench-employer-contributions"
                  nameColumnLabel="Contribution"
                  noDataText="No employer contributions found."
                />
              ) : null}
            </Stack>
          </Box>
        </Stack>
      ) : null}
    </Drawer>
  );
}
