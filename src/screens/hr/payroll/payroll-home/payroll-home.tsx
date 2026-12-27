'use client';

import type { RootState } from 'src/redux/store';

import { useSelector } from 'react-redux';
import { DatePicker } from '@mui/x-date-pickers';
import { Iconify } from 'src/components/iconify';
import { RouterLink } from 'src/routes/components';
import { useHRAccessKey } from 'src/hooks/use-hr-access-key';
import { HrNotice } from 'src/screens/hr/components/hr-notice';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { Box, Stack, Alert, Button, Typography, LinearProgress } from '@mui/material';
import { useGetHRPayrollOverviewQuery } from 'src/redux/hr/hrOperationalDashboardApi';
import { hasGrantedPermission, hasNavigationPermission } from 'src/utils/permissions';
import {
  formatUpdatedAt,
  isDashboardAccessError,
} from 'src/screens/hr/hr-dashboard/operational-dashboard-state';
import {
  hrPaths,
  hrPermissions,
  payslipViewPermission,
  runPayrollEntryPermissions,
} from 'src/constants/hr-menus';
import {
  issuedPayslips,
  PayrollProgress,
  SectionSkeleton,
  DashboardSection,
} from 'src/screens/hr/components/dashboard';

import { usePayrollPeriod } from '../run-payroll/use-payroll-period';
import { PayrollTrendCard, PayrollAmountsCard } from './payroll-amount-cards';
import { PayrollIssuesCard, type PayrollFixLinks } from './payroll-issues-card';

const twoColumns = {
  gap: 2,
  display: 'grid',
  alignItems: 'start',
  '& > section': { height: 'auto' },
  gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 7fr) minmax(0, 5fr)' },
};

const PayrollHome = () => {
  const period = usePayrollPeriod();
  const { academicYearId, selectedMonthKey: monthKey, canInspectPayroll } = period;
  const accessKey = useHRAccessKey();
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const { payroll, attendance, policies, policyActions } = hrPermissions;
  const canOpenRegister = hasNavigationPermission(permissions, runPayrollEntryPermissions);
  const canViewRun = hasGrantedPermission(permissions, `${payroll.runPayroll}.View`);
  const canViewPayslips = hasGrantedPermission(permissions, payslipViewPermission);
  const canViewCycle = canViewRun || hasGrantedPermission(permissions, payroll.dashboardView);
  const canViewAmounts = canViewRun || canViewPayslips;
  const canViewOverview = canViewCycle || canViewAmounts;
  const canViewTemplates =
    hasNavigationPermission(permissions, payroll.settings.root) &&
    hasGrantedPermission(permissions, payroll.settings.salaryTemplateActions.view);
  const query = useGetHRPayrollOverviewQuery(
    { month: monthKey, academicYearId, accessKey },
    {
      skip: !canViewOverview || !canInspectPayroll,
      refetchOnFocus: true,
      refetchOnReconnect: true,
      refetchOnMountOrArgChange: true,
      pollingInterval: 60_000,
      skipPollingIfUnfocused: true,
    }
  );
  const denied = isDashboardAccessError(query.error);
  const canRead = canViewOverview && canInspectPayroll && !denied;
  const data = canRead ? query.currentData : undefined;
  const { cycle, amounts, trend } = data ?? {};
  const loading = period.waitingForYear || (canRead && !query.isError && !data);

  const forMonth = (path: string, extra: Record<string, string> = {}) =>
    `${path}?${new URLSearchParams({ month: monthKey, ...extra })}`;
  const openRegister = canOpenRegister && {
    href: forMonth(hrPaths.payroll.runPayroll),
    label: 'Open payroll',
  };
  const openPayslips = canViewPayslips && {
    href: forMonth(hrPaths.payroll.payslipGeneration),
    label: 'Open payslips',
  };
  const allIssued = Boolean(cycle?.staffCount && issuedPayslips(cycle) === cycle.staffCount);
  const [nextAction, otherAction] = (
    allIssued ? [openPayslips, openRegister] : [openRegister, openPayslips]
  ).filter((action) => action !== false);
  const fixLinks: PayrollFixLinks = {
    attendance:
      hasNavigationPermission(permissions, attendance.root) &&
      hasGrantedPermission(permissions, `${attendance.biometricAttendance}.View`)
        ? hrPaths.attendance.biometricAttendance
        : undefined,
    salaryStructure:
      hasNavigationPermission(permissions, payroll.payrollStructure) &&
      hasGrantedPermission(permissions, [
        payroll.compensationRevisionActions.view,
        payroll.compensationRevisionActions.manage,
      ])
        ? forMonth(hrPaths.payroll.structure)
        : undefined,
    policies:
      hasNavigationPermission(permissions, policies.root) &&
      hasNavigationPermission(permissions, policies.payroll) &&
      hasGrantedPermission(permissions, policyActions.view)
        ? hrPaths.policies.payroll
        : undefined,
    registerForIssue: canViewRun
      ? (code) => forMonth(hrPaths.payroll.runPayroll, { registerIssueCode: code })
      : undefined,
  };

  return (
    <Box sx={{ gap: 1, pb: 2, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
      <CustomBreadcrumbs
        layout="inline"
        heading="Payroll Overview"
        headingComponent="h1"
        hideRedundantLink
        links={[{ name: 'Payroll Overview' }]}
        description="See how far this month’s payroll is and what is holding it up."
        action={
          <Stack direction="row" gap={1} useFlexGap flexWrap="wrap">
            {canViewOverview && !denied && (
              <Button
                size="small"
                variant="outlined"
                disabled={query.isFetching || !canInspectPayroll}
                onClick={() => query.refetch()}
                startIcon={<Iconify icon="mdi:refresh" aria-hidden />}
              >
                Refresh
              </Button>
            )}
            {nextAction && (
              <Button
                component={RouterLink}
                href={nextAction.href}
                size="small"
                variant="contained"
              >
                {nextAction.label}
              </Button>
            )}
          </Stack>
        }
      />
      {!canViewOverview ? (
        <HrNotice severity="info">
          Viewing payroll figures requires Run Payroll or Payslip access.
        </HrNotice>
      ) : denied ? (
        <Alert severity="warning">
          Payroll access is unavailable. Ask your administrator to review your permissions and staff
          scope.
        </Alert>
      ) : (
        <>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            gap={1.5}
            alignItems={{ sm: 'center' }}
            justifyContent="space-between"
            sx={{ px: 1 }}
          >
            <Typography variant="caption" color="text.secondary" role="status">
              {data
                ? `${query.isError ? 'Stale · ' : ''}Updated ${formatUpdatedAt(data.generatedAt)} IST`
                : loading
                  ? 'Loading payroll…'
                  : canInspectPayroll
                    ? 'Update time unavailable'
                    : ''}
            </Typography>
            <DatePicker
              label="Payroll month"
              views={['year', 'month']}
              openTo="month"
              format="MMMM YYYY"
              closeOnSelect
              value={period.month}
              minDate={period.academicYearStart ?? undefined}
              maxDate={period.academicYearEnd ?? undefined}
              disabled={!academicYearId}
              onChange={(next, { validationError }) => {
                if (!validationError) period.setMonth(next);
              }}
              slotProps={{
                textField: { size: 'small', sx: { width: { xs: 1, sm: 220 } } },
              }}
            />
          </Stack>
          <Box sx={{ height: 2 }}>
            {query.isFetching && (
              <LinearProgress
                aria-label="Loading payroll overview"
                sx={{
                  height: 2,
                  '@media (prefers-reduced-motion: reduce)': {
                    '& .MuiLinearProgress-bar': { animation: 'none' },
                  },
                }}
              />
            )}
          </Box>
          {!period.waitingForYear && !canInspectPayroll && (
            <HrNotice severity="info">
              {academicYearId
                ? 'Select a payroll month in the current academic year.'
                : 'Select an academic year to see its payroll.'}
            </HrNotice>
          )}
          {canInspectPayroll && query.isError && (
            <Alert severity={data ? 'warning' : 'error'}>
              {data
                ? 'Payroll could not be updated. The figures below may be out of date.'
                : 'Payroll could not be loaded for this month. Select Refresh to retry.'}
            </Alert>
          )}
          {loading && (
            <Box aria-busy="true" sx={twoColumns}>
              {canViewCycle && (
                <DashboardSection icon="mdi:cash-multiple" title="Payroll Progress">
                  <SectionSkeleton rows={4} />
                </DashboardSection>
              )}
              {canViewAmounts && (
                <DashboardSection icon="mdi:wallet-outline" title="Net Pay">
                  <SectionSkeleton rows={4} />
                </DashboardSection>
              )}
            </Box>
          )}
          {data && (
            <Box sx={twoColumns}>
              {cycle && (
                <DashboardSection
                  icon="mdi:cash-multiple"
                  title="Payroll Progress"
                  description={
                    cycle.lastCalculatedAt
                      ? `Last calculated ${formatUpdatedAt(cycle.lastCalculatedAt)} IST`
                      : undefined
                  }
                  link={otherAction}
                >
                  <PayrollProgress cycle={cycle} />
                </DashboardSection>
              )}
              {amounts && <PayrollAmountsCard amounts={amounts} />}
              {cycle && <PayrollIssuesCard cycle={cycle} links={fixLinks} />}
              {trend && <PayrollTrendCard trend={trend} />}
            </Box>
          )}
          {!cycle && data && otherAction && (
            <Box>
              <Button component={RouterLink} href={otherAction.href} size="small" color="inherit">
                {otherAction.label}
              </Button>
            </Box>
          )}
        </>
      )}
      {canViewTemplates && (
        <Box>
          <Button
            component={RouterLink}
            href={hrPaths.payroll.settings.salaryTemplates}
            size="small"
            color="inherit"
            startIcon={<Iconify icon="mdi:file-tree-outline" aria-hidden />}
          >
            Review salary templates
          </Button>
        </Box>
      )}
    </Box>
  );
};

export default PayrollHome;
