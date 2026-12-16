'use client';

import type { RootState } from 'src/redux/store';

import dayjs from 'dayjs';
import { useSelector } from 'react-redux';
import { Iconify } from 'src/components/iconify';
import React, { useMemo, useEffect } from 'react';
import { hrPaths, hrPermissions } from 'src/constants/hr-menus';
import { PAYROLL_ISSUE_LABELS } from 'src/constants/payroll-issues';
import { hasGrantedPermission, hasNavigationPermission } from 'src/utils/permissions';
import { HrDashboardPreviewShell } from 'src/screens/hr/hr-dashboard/components/HrDashboardPreviewShell';
import { shouldShowDashboardSnapshotSkeleton } from 'src/screens/hr/hr-dashboard/hr-dashboard-preview-state';
import { HrDashboardSnapshotEmptyState } from 'src/screens/hr/hr-dashboard/components/HrDashboardSnapshotEmptyState';
import {
  Box,
  Card,
  Grid,
  Alert,
  Stack,
  Button,
  Divider,
  Skeleton,
  Typography,
  LinearProgress,
} from '@mui/material';
import {
  parseHRDashboardPayload,
  useGetHRDashboardPreviewQuery,
  type HRDashboardPayrollPreview,
  useRefreshHRDashboardPreviewMutation,
} from 'src/redux/hr/hrDashboardApi';

import { getPayrollReadiness, validatedPayrollPreview } from './readiness';

const PayrollMetric = ({
  label,
  value,
  helper,
}: {
  label: string;
  value: string | number;
  helper?: string;
}) => (
  <Card
    sx={{
      p: 2,
      height: '100%',
      minHeight: 112,
      boxShadow: 'none',
      border: (theme) => `1px solid ${theme.palette.divider}`,
      fontVariantNumeric: 'tabular-nums',
    }}
  >
    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
      {label}
    </Typography>
    <Typography variant="h4" sx={{ mt: 0.5 }}>
      {value}
    </Typography>
    {helper ? (
      <Typography variant="caption" color="text.secondary">
        {helper}
      </Typography>
    ) : null}
  </Card>
);

const PayrollDashboard = () => {
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const { payroll } = hrPermissions;
  const canOpenOverview = hasNavigationPermission(permissions, payroll.overview);
  const canRun = hasGrantedPermission(permissions, `${payroll.runPayroll}.View`);
  const canManageSalaries =
    hasNavigationPermission(permissions, payroll.payrollStructure) &&
    hasGrantedPermission(permissions, [
      payroll.compensationRevisionActions.view,
      payroll.compensationRevisionActions.manage,
    ]);
  const canReadAttendance = hasGrantedPermission(
    permissions,
    `${hrPermissions.attendance.dashboard}.View`
  );
  const {
    data: savedPreview,
    isLoading,
    isFetching,
    refetch,
    isError,
  } = useGetHRDashboardPreviewQuery('Payroll', { refetchOnMountOrArgChange: true });
  const preview = isError ? undefined : savedPreview;
  const [refreshPreview, { isLoading: isRefreshStarting, isError: refreshFailed }] =
    useRefreshHRDashboardPreviewMutation();
  const data = useMemo(
    () => validatedPayrollPreview(parseHRDashboardPayload<HRDashboardPayrollPreview>(preview)),
    [preview]
  );

  useEffect(() => {
    if (preview?.status !== 'Refreshing') return undefined;
    const id = window.setInterval(() => refetch(), 5000);
    return () => window.clearInterval(id);
  }, [preview?.status, refetch]);

  const invalidPayload = preview?.status === 'Ready' && !data;
  const requestError =
    isError || invalidPayload
      ? 'Payroll dashboard preview could not be loaded. Try Refresh again.'
      : refreshFailed
        ? 'Could not start the refresh. Try Refresh again.'
        : undefined;
  const current =
    preview?.status === 'Ready' &&
    !preview.isStale &&
    !requestError &&
    !isRefreshStarting &&
    !isFetching;
  const readiness = data && getPayrollReadiness(data, current);
  const issue = current && data?.blockingIssues[0];
  const reviewedPercent = data?.employeeCount
    ? Math.round(((data.reviewedCount + data.lockedCount) / data.employeeCount) * 100)
    : 0;

  return (
    <Box>
      <HrDashboardPreviewShell
        title="Payroll Dashboard"
        ancestors={[
          { name: 'Payroll Management', href: canOpenOverview ? hrPaths.payroll.root : undefined },
        ]}
        subtitle={
          data
            ? `Stored payroll preview for ${dayjs(`${data.month}-01`).format('MMMM YYYY')}`
            : 'Review saved payroll readiness and the staff rows that need attention.'
        }
        preview={invalidPayload ? undefined : preview}
        requestError={requestError}
        isFetching={isFetching}
        isRefreshing={isRefreshStarting}
        onRefresh={() => (isError ? refetch() : refreshPreview('Payroll'))}
        actions={
          canRun && (
            <Button
              href={hrPaths.payroll.runPayroll}
              variant="contained"
              size="small"
              startIcon={<Iconify icon="solar:calculator-linear" />}
            >
              Run payroll
            </Button>
          )
        }
      >
        {requestError && !data ? null : !data || !readiness ? (
          isLoading ||
          shouldShowDashboardSnapshotSkeleton({
            status: preview?.status,
            isFetching,
            hasPreview: Boolean(preview),
          }) ? (
            <Skeleton variant="rounded" height={360} />
          ) : (
            <HrDashboardSnapshotEmptyState
              status={preview?.status}
              isRefreshing={isRefreshStarting}
              quickLinks={[
                ...(canManageSalaries
                  ? [
                      {
                        label: 'Salary setup',
                        href: hrPaths.payroll.structure,
                        icon: 'solar:wallet-money-linear',
                      },
                    ]
                  : []),
                ...(canReadAttendance
                  ? [
                      {
                        label: 'Attendance',
                        href: hrPaths.attendance.dashboard,
                        icon: 'solar:calendar-mark-linear',
                      },
                    ]
                  : []),
              ]}
            />
          )
        ) : (
          <>
            <Grid container spacing={1.5}>
              <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                <PayrollMetric
                  label="Staff"
                  value={data.employeeCount}
                  helper="Included in payroll"
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                <PayrollMetric
                  label="Reviewed"
                  value={data.reviewedCount}
                  helper={`${reviewedPercent}% complete`}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                <PayrollMetric label="Locked" value={data.lockedCount} helper={readiness.label} />
              </Grid>
              <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                <PayrollMetric
                  label="Pending"
                  value={data.pendingCount}
                  helper="Rows requiring action"
                />
              </Grid>
            </Grid>

            <Card
              sx={{
                p: 2,
                boxShadow: 'none',
                border: (theme) => `1px solid ${theme.palette.divider}`,
              }}
            >
              <Stack
                direction={{ xs: 'column', md: 'row' }}
                justifyContent="space-between"
                spacing={1.5}
              >
                <Box sx={{ flex: 1 }}>
                  <Typography variant="h6">Payroll Readiness</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {readiness.description}
                  </Typography>
                  <LinearProgress
                    variant="determinate"
                    aria-label="Payroll review progress"
                    value={reviewedPercent}
                    sx={{ mt: 2, height: 8, borderRadius: 1 }}
                  />
                </Box>
                <Stack divider={<Divider flexItem />} sx={{ minWidth: { md: 320 } }}>
                  <Stack direction="row" justifyContent="space-between" sx={{ py: 0.75 }}>
                    <Typography variant="body2">Missing attendance</Typography>
                    <Typography variant="subtitle2">{data.missingAttendanceCount}</Typography>
                  </Stack>
                  <Stack direction="row" justifyContent="space-between" sx={{ py: 0.75 }}>
                    <Typography variant="body2">Missing salary structure</Typography>
                    <Typography variant="subtitle2">{data.missingSalaryStructureCount}</Typography>
                  </Stack>
                  <Stack direction="row" justifyContent="space-between" sx={{ py: 0.75 }}>
                    <Typography variant="body2">Policy issues</Typography>
                    <Typography variant="subtitle2">
                      {data.policyConfigurationIssueCount}
                    </Typography>
                  </Stack>
                </Stack>
              </Stack>
            </Card>

            {issue ? (
              <Alert severity="error">
                {PAYROLL_ISSUE_LABELS[issue]?.label || 'Review the payroll issues before locking.'}
                {PAYROLL_ISSUE_LABELS[issue]?.guidance && (
                  <div>{PAYROLL_ISSUE_LABELS[issue].guidance}</div>
                )}
              </Alert>
            ) : null}
          </>
        )}
      </HrDashboardPreviewShell>
    </Box>
  );
};

export default PayrollDashboard;
