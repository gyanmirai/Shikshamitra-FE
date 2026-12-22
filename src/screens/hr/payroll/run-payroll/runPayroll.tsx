'use client';

import type { RootState } from 'src/redux/store';

import { LoadingButton } from '@mui/lab';
import { useSelector } from 'react-redux';
import { DatePicker } from '@mui/x-date-pickers';
import { Iconify } from 'src/components/iconify';
import { RouterLink } from 'src/routes/components';
import { hasGrantedPermission } from 'src/utils/permissions';
import { hrPaths, hrPermissions } from 'src/constants/hr-menus';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { Box, Alert, Stack, Button, Typography } from '@mui/material';
import { HrSetupLink } from 'src/screens/hr/recovery/hr-setup-controls';

import { PayrollActivity } from './payroll-activity';
import { PayrollStaffDrawer } from './payroll-staff-drawer';
import { PayrollChecksDrawer } from './payroll-checks-drawer';
import { usePayrollWorkbench } from './use-payroll-workbench';
import { PayrollApprovalPanel } from './payroll-approval-panel';
import { PayrollRegisterTable } from './payroll-register-table';
import { PayrollRegisterHeader } from './payroll-register-header';
import { PayrollLockNotice, PayrollLockDialog } from './payroll-lock-controls';

const RunPayroll = () => {
  const scope = useSelector(({ auth }: RootState) => {
    const profile = auth.user?.profile ?? auth.user;
    return JSON.stringify([
      profile?.sub || profile?.id,
      profile?.tenantid,
      auth.sessionContext?.tenantId,
    ]);
  });
  return <PayrollWorkbench key={scope} />;
};

function PayrollWorkbench() {
  const {
    permissions,
    month,
    setMonth,
    academicYearId,
    currentYear,
    academicYearStart,
    academicYearEnd,
    selectedMonthKey,
    isMonthInAcademicYear,
    canInspectPayroll,
    canReviewPayroll,
    canLockPayroll,
    canSubmitPayroll,
    canExportReviewSheet,
    canManagePayrollWorkflow,
    canAdjustPayroll,
    canViewPayrollAudit,
    selectedEmployeeIds,
    setSelectedEmployeeIds,
    activeRow,
    setActiveRow,
    setReadinessDrawerContext,
    preview,
    approval,
    approvalSettings,
    usesApproval,
    sectionReview,
    directLockAvailable,
    checks,
    previewError,
    previewBusy,
    previewContextKey,
    readinessOpen,
    refreshStatus,
    selectedRows,
    selectedPendingIds,
    schoolDetailsReady,
    reviewRemovalRows,
    unmarkBlocked,
    sendableRows,
    activeRowIsCurrent,
    commands,
    reviewRefreshFailed,
    payrollActionBusy,
    lock,
    adjustments,
    requestPreview,
    previewButtonLabel,
    retryGeneration,
    retryPreviewLabel,
    registerGuidance,
    reloadReviewRows,
    isDataForSelectedMonth,
    registerBusy,
    table,
  } = usePayrollWorkbench();
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        minHeight: 0,
        overflowX: 'hidden',
        overflowY: { xs: 'auto', md: 'hidden' },
        '& > *': { flexShrink: 0 },
      }}
    >
      <CustomBreadcrumbs
        heading="Run Payroll"
        links={[
          { name: 'Payroll Management', href: `${hrPaths.payroll.root}?month=${selectedMonthKey}` },
          { name: 'Run Payroll' },
        ]}
        description={
          sectionReview
            ? 'Generate payroll, send ready rows for section review, and lock payroll.'
            : usesApproval
              ? 'Generate payroll, review staff, then send ready rows for finalization.'
              : 'Generate, review, and lock monthly payroll from one workbench.'
        }
        sx={{ flexWrap: 'wrap', mb: 1 }}
      />

      <Stack
        direction="row"
        flexWrap="wrap"
        useFlexGap
        alignItems="center"
        spacing={1}
        sx={{
          borderBottom: 1,
          borderColor: 'divider',
          mb: 1,
          px: 1,
          py: 1,
        }}
      >
        <DatePicker
          label="Payroll month"
          views={['year', 'month']}
          openTo="month"
          closeOnSelect
          format="MMMM YYYY"
          value={month}
          onChange={(newValue) => setMonth(newValue)}
          minDate={academicYearStart ?? undefined}
          maxDate={academicYearEnd ?? undefined}
          shouldDisableMonth={(value) => !isMonthInAcademicYear(value)}
          disabled={!academicYearId}
          slotProps={{
            textField: {
              size: 'small',
            },
          }}
          sx={{ width: { xs: '100%', sm: 220, md: 260 }, minWidth: { sm: 220 } }}
        />
        <Stack
          direction="row"
          spacing={1}
          flexWrap="wrap"
          useFlexGap
          alignItems="center"
          justifyContent="flex-end"
          role="group"
          aria-label="Payroll actions"
          sx={{ ml: 'auto' }}
        >
          {!canInspectPayroll ? (
            <Typography variant="caption" color="text.secondary" id="payroll-inspection-guidance">
              {academicYearId ? 'Select a payroll month.' : 'Select an academic year.'}
            </Typography>
          ) : null}
          <Button
            size="small"
            variant="outlined"
            disabled={!canInspectPayroll}
            aria-describedby={!canInspectPayroll ? 'payroll-inspection-guidance' : undefined}
            aria-haspopup="dialog"
            aria-expanded={readinessOpen}
            aria-controls="payroll-readiness-drawer"
            startIcon={<Iconify icon="mdi:clipboard-check-outline" />}
            onClick={() => setReadinessDrawerContext(previewContextKey)}
          >
            Payroll checks
          </Button>
          <PayrollActivity
            key={previewContextKey}
            academicYearId={academicYearId}
            month={selectedMonthKey}
            monthLabel={month.format('MMMM YYYY')}
            canViewPayrollAudit={canViewPayrollAudit}
            canInspectPayroll={canInspectPayroll}
            inspectionGuidanceId={!canInspectPayroll ? 'payroll-inspection-guidance' : undefined}
          />
          <Box role="group" aria-label="Payroll preview">
            <LoadingButton
              variant={preview.isCurrent ? 'outlined' : 'contained'}
              loading={preview.isCalculating}
              size="small"
              disabled={
                preview.isLookingUp ||
                previewBusy ||
                !preview.canRequestPreview ||
                Boolean(previewError) ||
                payrollActionBusy ||
                !month.isValid() ||
                !academicYearId
              }
              startIcon={
                <Iconify icon={isDataForSelectedMonth ? 'mdi:refresh' : 'mdi:calculator'} />
              }
              onClick={requestPreview}
            >
              {previewButtonLabel}
            </LoadingButton>
          </Box>
        </Stack>
      </Stack>

      <Box
        sx={{
          flex: { xs: '0 0 auto', md: 1 },
          minHeight: 0,
          overflow: { xs: 'visible', md: 'hidden' },
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <Stack
          spacing={1}
          sx={{ flex: 1, minHeight: 0, overflow: { xs: 'visible', md: 'hidden' } }}
        >
          {approval.isError && (
            <Alert severity="error">
              Payroll approval settings could not be loaded.{' '}
              <Button onClick={() => approval.refetch()}>Retry</Button>
            </Alert>
          )}
          {reviewRefreshFailed ? (
            <Alert
              severity="info"
              action={
                <LoadingButton
                  size="small"
                  loading={preview.refreshingStatus}
                  onClick={reloadReviewRows}
                >
                  Reload rows
                </LoadingButton>
              }
            >
              Review changes were saved. Reload the payroll rows to see the new status.
            </Alert>
          ) : null}
          {previewError && !reviewRefreshFailed ? (
            <Alert
              severity="error"
              action={
                <LoadingButton
                  size="small"
                  color="inherit"
                  loading={previewBusy}
                  onClick={retryGeneration ? requestPreview : refreshStatus}
                  startIcon={<Iconify icon="mdi:refresh" />}
                >
                  {retryPreviewLabel}
                </LoadingButton>
              }
            >
              <Stack spacing={1}>
                <Typography variant="body2">{previewError.message}</Typography>
                <Typography variant="body2">{previewError.guidance}</Typography>
                {previewError.setup && <HrSetupLink setup={previewError.setup} />}
              </Stack>
            </Alert>
          ) : null}
          <Box
            component="section"
            aria-labelledby="payroll-register-title"
            aria-busy={registerBusy}
            sx={{
              display: 'flex',
              flexDirection: 'column',
              flex: 1,
              minHeight: { xs: 480, md: 0 },
              overflow: 'hidden',
            }}
          >
            <PayrollRegisterHeader
              checks={checks}
              commands={commands}
              usesApproval={usesApproval}
              isStale={preview.isStale}
              isCurrent={preview.isCurrent}
              selectedCount={selectedEmployeeIds.length}
              hasSelection={selectedRows.length > 0}
              canReviewPayroll={canReviewPayroll}
              selectedPendingIds={selectedPendingIds}
              unmarkableIds={unmarkBlocked ? [] : reviewRemovalRows.map((row) => row.id)}
              unmarkBlocked={unmarkBlocked}
              directLockAvailable={directLockAvailable}
              registerGuidance={registerGuidance}
            />
            {approvalSettings && selectedMonthKey && academicYearId && (
              <Box sx={{ px: 1, pb: 0.5 }}>
                <PayrollApprovalPanel
                  key={`${previewContextKey}:${approvalSettings.mode}`}
                  period={{ month: selectedMonthKey, academicYearId }}
                  settings={approvalSettings}
                  canSubmit={canSubmitPayroll}
                  canSelfFinalize={canSubmitPayroll && canReviewPayroll && canLockPayroll}
                  canExport={canExportReviewSheet}
                  approvalSettingsHref={
                    canManagePayrollWorkflow
                      ? `${hrPaths.payroll.settings.approvalWorkflow}?returnMonth=${selectedMonthKey}`
                      : undefined
                  }
                  selection={
                    preview.isCurrent && !payrollActionBusy && preview.runId && sendableRows.length
                      ? {
                          previewRunId: preview.runId,
                          employeeIds: sendableRows.map((row) => row.id),
                          netPay: sendableRows.reduce((total, row) => total + row.netSalary, 0),
                        }
                      : null
                  }
                  onSubmitted={() => setSelectedEmployeeIds([])}
                />
              </Box>
            )}

            {!schoolDetailsReady && (
              <Stack direction="row" alignItems="center" flexWrap="wrap" sx={{ px: 1, mb: 0.75 }}>
                <Typography variant="body2" color="error.main">
                  Complete school identity and payslip settings before finalizing payroll.
                </Typography>
                {hasGrantedPermission(
                  permissions,
                  hrPermissions.payroll.settings.payrollDocuments
                ) && (
                  <Button
                    component={RouterLink}
                    href={hrPaths.payroll.settings.payrollDocuments}
                    size="small"
                  >
                    Open payslip settings
                  </Button>
                )}
              </Stack>
            )}
            {schoolDetailsReady && registerGuidance && (
              <Typography
                id="payroll-lock-explanation"
                variant="body2"
                color="text.secondary"
                aria-live="polite"
                sx={{ px: 1, mb: 0.75, overflowWrap: 'anywhere' }}
              >
                {registerGuidance}
              </Typography>
            )}
            {!usesApproval && canLockPayroll && !canReviewPayroll && (
              <Typography variant="body2" color="text.secondary" sx={{ px: 1, mb: 0.75 }}>
                You do not have permission to review payroll. Contact an HR administrator to review
                your access.
              </Typography>
            )}
            <PayrollLockNotice lock={lock} />
            <PayrollRegisterTable {...table} />
          </Box>

          <PayrollChecksDrawer
            key={previewContextKey}
            open={readinessOpen}
            onClose={() => setReadinessDrawerContext(null)}
            month={month}
            yearName={currentYear?.name}
            registrationMonth={academicYearId && month.isValid() ? selectedMonthKey : null}
            checks={checks}
            isPreparing={preview.isPreparing}
            previousPreview={preview.isPreparing || preview.isStale || Boolean(previewError)}
          />
          <PayrollStaffDrawer
            activeRow={activeRow}
            activeRowIsCurrent={activeRowIsCurrent}
            onClose={() => setActiveRow(null)}
            month={month}
            canAdjustPayroll={canAdjustPayroll}
            adjustments={adjustments}
          />

          <PayrollLockDialog lock={lock} monthLabel={month.format('MMMM YYYY')} />
        </Stack>
      </Box>
    </Box>
  );
}

export default RunPayroll;
