'use client';

import type { RootState } from 'src/redux/store';

import { useSelector } from 'react-redux';
import { DatePicker } from '@mui/x-date-pickers';
import { Iconify } from 'src/components/iconify';
import { RouterLink } from 'src/routes/components';
import { HrNotice } from 'src/screens/hr/components/hr-notice';
import { PAYROLL_ISSUE_LABELS } from 'src/constants/payroll-issues';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { hasGrantedPermission, hasNavigationPermission } from 'src/utils/permissions';
import { hrPaths, hrPermissions, payslipViewPermission } from 'src/constants/hr-menus';
import {
  Box,
  Card,
  Grid,
  Stack,
  Alert,
  Button,
  Divider,
  Skeleton,
  Typography,
} from '@mui/material';

import { usePayrollMonth } from '../payroll-cycle/use-payroll-month';
import { usePayrollPreviewRun } from '../run-payroll/use-payroll-preview-run';

function payrollActions({
  forMonth,
  canViewReadiness,
  canViewPayslips,
  canViewTemplates,
  fullyLocked,
}: {
  forMonth: (path: string) => string;
  canViewReadiness: boolean;
  canViewPayslips: boolean;
  canViewTemplates: boolean;
  fullyLocked: boolean;
}) {
  const workbenchAction = {
    href: forMonth(hrPaths.payroll.runPayroll),
    label: 'Open payroll',
    icon: 'solar:play-circle-bold',
  };
  const payslipsAction = {
    href: forMonth(hrPaths.payroll.payslipGeneration),
    label: 'Open payslips',
    icon: 'solar:file-send-linear',
  };
  const nextAction =
    canViewPayslips && (fullyLocked || !canViewReadiness)
      ? payslipsAction
      : canViewReadiness
        ? workbenchAction
        : undefined;
  const quickActions = [
    ...(canViewReadiness ? [workbenchAction] : []),
    ...(canViewPayslips ? [payslipsAction] : []),
    ...(canViewTemplates
      ? [
          {
            href: hrPaths.payroll.settings.salaryTemplates,
            label: 'Review salary templates',
            icon: 'solar:wallet-money-linear',
          },
        ]
      : []),
  ].filter((action) => action !== nextAction);

  return { nextAction, quickActions };
}

const PayrollHome = () => {
  const [month, setMonth] = usePayrollMonth();
  const monthKey = month?.isValid() ? month.format('YYYY-MM') : '';
  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const { payroll, attendance, policies, policyActions } = hrPermissions;
  const canViewReadiness = hasGrantedPermission(permissions, `${payroll.runPayroll}.View`);
  const canViewPayslips = hasGrantedPermission(permissions, payslipViewPermission);
  const canViewTemplates =
    hasNavigationPermission(permissions, payroll.settings.root) &&
    hasGrantedPermission(permissions, payroll.settings.salaryTemplateActions.view);
  const academicYearId = canViewReadiness ? currentYear?.id || '' : '';
  const preview = usePayrollPreviewRun(monthKey, academicYearId);
  const data = canViewReadiness ? preview.data?.readiness : undefined;
  const canLoad = Boolean(monthKey && academicYearId);
  const forMonth = (path: string) => (monthKey ? `${path}?month=${monthKey}` : path);
  const isLoading =
    canLoad && !data && !preview.error && (preview.isLookingUp || preview.isPreparing);
  const isFetching = preview.busy || preview.fetching || preview.refreshingStatus;
  const hasCurrentReadiness = Boolean(data && preview.isCurrent);
  const issues = [
    {
      count: data?.missingAttendanceCount ?? 0,
      label: 'Missing attendance',
      description: 'Review attendance records for the selected month.',
      href: hrPaths.attendance.biometricAttendance,
      action: 'Review attendance',
      icon: 'solar:calendar-minimalistic-bold-duotone',
      canOpen:
        hasNavigationPermission(permissions, attendance.root) &&
        hasGrantedPermission(permissions, `${attendance.biometricAttendance}.View`),
    },
    {
      count: data?.missingSalaryStructureCount ?? 0,
      label: 'Missing salary structure',
      description: 'Complete salary setup for the affected staff.',
      href: forMonth(hrPaths.payroll.structure),
      action: 'Review salary setup',
      icon: 'solar:wallet-money-linear',
      canOpen:
        hasNavigationPermission(permissions, payroll.payrollStructure) &&
        hasGrantedPermission(permissions, [
          payroll.compensationRevisionActions.view,
          payroll.compensationRevisionActions.manage,
        ]),
    },
    {
      count: data?.policyConfigurationIssueCount ?? 0,
      label: 'Payroll policy issues',
      description: 'Review payroll policies and staff assignments.',
      href: hrPaths.policies.payroll,
      action: 'Review payroll policies',
      icon: 'solar:settings-linear',
      canOpen:
        hasNavigationPermission(permissions, policies.root) &&
        hasNavigationPermission(permissions, policies.payroll) &&
        hasGrantedPermission(permissions, policyActions.view),
    },
  ].filter((issue) => issue.count > 0);
  const hasBlockers = issues.length > 0 || Boolean(data?.blockingIssues.length);
  const fullyLocked =
    hasCurrentReadiness && data?.employeeCount && data.lockedCount === data.employeeCount;
  const { nextAction, quickActions } = payrollActions({
    forMonth,
    canViewReadiness,
    canViewPayslips,
    canViewTemplates,
    fullyLocked: Boolean(fullyLocked),
  });
  const blockerMessages = [
    ...new Set(
      (data?.blockingIssues ?? []).map((code) => {
        const issue = Object.hasOwn(PAYROLL_ISSUE_LABELS, code)
          ? PAYROLL_ISSUE_LABELS[code]
          : undefined;
        if (!issue)
          return 'A payroll setup issue needs attention. Open payroll to review the affected staff.';
        return `${issue.label.replace(/[.!?]$/, '')}. ${issue.guidance ?? 'Open payroll to review the affected staff.'}`;
      })
    ),
  ];
  const metrics = [
    { label: 'Staff', value: data?.employeeCount },
    {
      label: 'Pending lock',
      value: data ? Math.max(0, data.employeeCount - data.lockedCount) : undefined,
    },
    { label: 'Locked', value: data?.lockedCount },
    { label: 'Preview rows', value: data?.snapshotCount },
  ];

  return (
    <Box sx={{ minWidth: 0, pb: 2 }}>
      <CustomBreadcrumbs
        heading="Payroll Overview"
        hideRedundantLink
        links={[{ name: 'Payroll Overview' }]}
        description={
          canViewReadiness
            ? 'Check monthly payroll readiness, resolve setup issues, and open the next action.'
            : undefined
        }
        action={
          nextAction && (
            <Button
              component={RouterLink}
              href={nextAction.href}
              variant="contained"
              size="small"
              startIcon={<Iconify icon="solar:arrow-right-up-bold" />}
            >
              {nextAction.label}
            </Button>
          )
        }
      />

      {(canViewReadiness || canViewPayslips) && (
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={1}
          alignItems={{ xs: 'flex-start', sm: 'center' }}
          sx={{
            mb: 1,
            p: 1,
            border: 1,
            borderColor: 'divider',
            borderRadius: 1.5,
            bgcolor: 'background.paper',
          }}
        >
          <DatePicker
            label="Payroll month"
            views={['month', 'year']}
            format="MMMM YYYY"
            value={month}
            onChange={setMonth}
            slotProps={{ textField: { size: 'small', fullWidth: true } }}
            sx={{ width: { xs: '100%', sm: 260 } }}
          />
          {canViewReadiness && (
            <>
              <Button
                size="small"
                variant="outlined"
                sx={{ flexShrink: 0, whiteSpace: 'nowrap' }}
                loading={isFetching}
                disabled={
                  !canLoad || preview.isLookingUp || preview.busy || preview.refreshingStatus
                }
                onClick={() => preview.refreshStatus()}
                startIcon={<Iconify icon="solar:refresh-bold" />}
              >
                Refresh status
              </Button>
              <Typography variant="body2" color="text.secondary">
                Refresh checks saved results without recalculating payroll or clearing reviews.
              </Typography>
            </>
          )}
        </Stack>
      )}

      {!canViewReadiness && (
        <HrNotice severity="info" sx={{ mb: 1 }}>
          Viewing monthly payroll readiness requires Run Payroll access.
        </HrNotice>
      )}
      {canViewReadiness && !canLoad && (
        <HrNotice severity="info" sx={{ mb: 1 }}>
          Select an academic year and a valid payroll month to check readiness.
        </HrNotice>
      )}
      {canViewReadiness && preview.error && (
        <Alert severity="error" sx={{ mb: 1 }}>
          Could not load payroll readiness for this month. Use Refresh status to check saved
          payroll, or open Run Payroll for calculation and recovery actions.
        </Alert>
      )}
      {canLoad && !isLoading && !preview.error && !preview.requestedRunId && (
        <HrNotice severity="info" sx={{ mb: 1 }}>
          No payroll has been generated for this month. Open payroll to generate it.
        </HrNotice>
      )}
      {!preview.isCurrent && data && (
        <HrNotice severity="info" sx={{ mb: 1 }}>
          These are the last completed results. Calculate and review the current month before
          locking.
        </HrNotice>
      )}

      <Grid container spacing={2}>
        {canViewReadiness && (
          <>
            <Grid size={{ xs: 12, md: quickActions.length ? 4 : 6 }}>
              <Card variant="outlined" sx={{ height: '100%', p: 2, boxShadow: 'none' }}>
                <Typography variant="subtitle1">Current cycle</Typography>
                <Typography variant="h5" sx={{ mt: 0.5 }}>
                  {monthKey ? month!.format('MMMM YYYY') : 'Select a month'}
                </Typography>
                <Divider sx={{ my: 2 }} />
                <Stack spacing={1} sx={{ fontVariantNumeric: 'tabular-nums' }}>
                  {metrics.map((metric) => (
                    <Stack
                      key={metric.label}
                      direction="row"
                      spacing={1}
                      justifyContent="space-between"
                      alignItems="center"
                    >
                      <Typography variant="body2" color="text.secondary">
                        {metric.label}
                      </Typography>
                      {isLoading ? (
                        <Skeleton width={48} />
                      ) : (
                        <Typography variant="subtitle2">{metric.value ?? 'Unavailable'}</Typography>
                      )}
                    </Stack>
                  ))}
                </Stack>
              </Card>
            </Grid>
            <Grid size={{ xs: 12, md: quickActions.length ? 4 : 6 }}>
              <Card
                variant="outlined"
                sx={{
                  height: '100%',
                  p: 2,
                  boxShadow: 'none',
                  borderColor: hasBlockers ? 'warning.main' : 'divider',
                }}
              >
                <Typography variant="subtitle1">Needs attention</Typography>
                <Stack spacing={2} sx={{ mt: 1.5 }}>
                  {isLoading ? (
                    <Skeleton variant="rounded" height={100} />
                  ) : !data ? (
                    <Typography variant="body2" color="text.secondary">
                      Readiness is unavailable. Load this month before reviewing payroll.
                    </Typography>
                  ) : hasBlockers ? (
                    <>
                      {issues.map((issue) => (
                        <Box key={issue.label}>
                          <Stack direction="row" spacing={1} alignItems="center">
                            <Iconify icon={issue.icon} width={20} color="warning.main" />
                            <Typography variant="subtitle2">
                              {issue.label} ({issue.count})
                            </Typography>
                          </Stack>
                          <Typography
                            variant="body2"
                            color="text.secondary"
                            sx={{ mt: 0.5, mb: 1 }}
                          >
                            {issue.description}
                          </Typography>
                          {issue.canOpen && (
                            <Button
                              component={RouterLink}
                              href={issue.href}
                              size="small"
                              variant="outlined"
                              startIcon={<Iconify icon="solar:arrow-right-up-bold" />}
                            >
                              {issue.action}
                            </Button>
                          )}
                        </Box>
                      ))}
                      {blockerMessages.map((issue) => (
                        <Typography key={issue} variant="body2" color="text.secondary">
                          {issue}
                        </Typography>
                      ))}
                    </>
                  ) : (
                    <Typography variant="body2" color="text.secondary">
                      {hasCurrentReadiness
                        ? 'No readiness blockers detected. Review the payroll register before locking.'
                        : 'Open payroll to calculate and review the updated payroll.'}
                    </Typography>
                  )}
                </Stack>
              </Card>
            </Grid>
          </>
        )}
        {quickActions.length > 0 && (
          <Grid size={{ xs: 12, md: canViewReadiness ? 4 : 12 }}>
            <Card variant="outlined" sx={{ height: '100%', p: 2, boxShadow: 'none' }}>
              <Typography variant="subtitle1">Quick actions</Typography>
              <Stack spacing={1} alignItems="flex-start" sx={{ mt: 1.5 }}>
                {quickActions.map((action) => (
                  <Button
                    key={action.href}
                    component={RouterLink}
                    href={action.href}
                    size="small"
                    variant="outlined"
                    startIcon={<Iconify icon={action.icon} />}
                  >
                    {action.label}
                  </Button>
                ))}
              </Stack>
            </Card>
          </Grid>
        )}
      </Grid>
    </Box>
  );
};

export default PayrollHome;
