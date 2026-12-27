'use client';

import type { RootState } from 'src/redux/store';

import { useSelector } from 'react-redux';
import { DatePicker } from '@mui/x-date-pickers';
import { Iconify } from 'src/components/iconify';
import { RouterLink } from 'src/routes/components';
import { hrPaths, hrPermissions } from 'src/constants/hr-menus';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { Box, Alert, Stack, Button, Typography } from '@mui/material';
import { HrSetupLink } from 'src/screens/hr/recovery/hr-setup-controls';
import { hasGrantedPermission, hasNavigationPermission } from 'src/utils/permissions';

import { supportsSalaryTds } from './salary-tds';
import { PayrollActivity } from './payroll-activity';
import { usePayrollPeriod } from './use-payroll-period';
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
  const reviewOnly = useSelector(
    ({ auth }: RootState) =>
      hasGrantedPermission(auth.permissions, hrPermissions.payroll.runPayrollReviewSection) &&
      !hasGrantedPermission(auth.permissions, `${hrPermissions.payroll.runPayroll}.View`)
  );
  return reviewOnly ? <SectionReviewInbox key={scope} /> : <PayrollWorkbench key={scope} />;
};

function RunPayrollBreadcrumbs({
  selectedMonthKey,
  description,
}: {
  selectedMonthKey: string;
  description: string;
}) {
  const canOpenOverview = useSelector(({ auth }: RootState) =>
    hasNavigationPermission(auth.permissions, hrPermissions.payroll.overview)
  );
  return (
    <CustomBreadcrumbs
      heading="Run Payroll"
      hideRedundantLink
      links={[
        ...(canOpenOverview
          ? [{ name: 'Payroll Management', href: `${hrPaths.payroll.root}?month=${selectedMonthKey}` }]
          : []),
        { name: 'Run Payroll' },
      ]}
      description={description}
    />
  );
}

// Reviewers without salary access must never mount register, export or preview queries.
function SectionReviewInbox() {
  const period = usePayrollPeriod();
  return (
    <Stack spacing={2} sx={{ minWidth: 0 }}>
      <RunPayrollBreadcrumbs
        selectedMonthKey={period.selectedMonthKey}
        description="Review attendance, leave and payable days for your assigned sections."
      />
      <DatePicker
        label="Payroll month"
        views={['year', 'month']}
        openTo="month"
        format="MMMM YYYY"
        closeOnSelect
        value={period.month}
        onChange={period.setMonth}
        minDate={period.academicYearStart ?? undefined}
        maxDate={period.academicYearEnd ?? undefined}
        disabled={!period.academicYearId}
        slotProps={{ textField: { size: 'small' } }}
        sx={{ width: { xs: '100%', sm: 260 } }}
      />
      {period.canInspectPayroll ? (
        <PayrollApprovalPanel
          key={`${period.academicYearId}:${period.selectedMonthKey}`}
          period={{ month: period.selectedMonthKey, academicYearId: period.academicYearId }}
          canSubmit={false}
          canSelfFinalize={false}
          canExport={false}
          selection={null}
        />
      ) : (
        <Typography>
          {period.waitingForYear
            ? 'Loading academic year…'
            : 'Select an academic year and payroll month to review your sections.'}
        </Typography>
      )}
    </Stack>
  );
}

function PayrollWorkbench() {
  const workbench = usePayrollWorkbench();
  const {
    month,
    academicYearId,
    selectedMonthKey,
    canInspectPayroll,
    canReviewPayroll,
    canLockPayroll,
    canSubmitPayroll,
    setReadinessDrawerContext,
    preview,
    approval,
    approvalSettings,
    usesApproval,
    checks,
    previewError,
    previewBusy,
    previewContextKey,
    readinessOpen,
    schoolDetailsReady,
    unmarkBlocked,
    sendableRows,
    reviewRefreshFailed,
    payrollActionBusy,
    lock,
    requestPreview,
    registerGuidance,
  } = workbench;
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
      <RunPayrollBreadcrumbs
        selectedMonthKey={selectedMonthKey}
        description={
          approvalSettings?.mode === 'Combined'
            ? 'Send reviewed staff for section review. Once all required reviews are complete, the principal receives payroll for final approval.'
            : workbench.sectionReview
              ? 'Generate payroll, send ready rows for section review, and lock payroll.'
              : usesApproval
                ? 'Generate payroll, review staff, then send ready rows for finalization.'
                : 'Generate, review, and lock monthly payroll from one workbench.'
        }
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
          onChange={(newValue) => workbench.setMonth(newValue)}
          minDate={workbench.academicYearStart ?? undefined}
          maxDate={workbench.academicYearEnd ?? undefined}
          shouldDisableMonth={(value) => !workbench.isMonthInAcademicYear(value)}
          disabled={!academicYearId}
          slotProps={{
            textField: {
              size: 'small',
            },
          }}
          sx={{ width: { xs: '100%', sm: 220, md: 260 }, minWidth: { sm: 220 } }}
        />
        <Typography
          variant="body2"
          color="text.secondary"
          aria-live="polite"
          aria-atomic="true"
          sx={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {workbench.table.calculationProgress?.label ??
            (supportsSalaryTds(selectedMonthKey)
              ? 'Use Salary TDS on reviewed rows for resident salary-only cases. Check exceptions manually.'
              : 'Review TDS manually for this tax year. If due, add a Deduction named TDS to the reviewed row.')}
        </Typography>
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
              {workbench.waitingForYear
                ? 'Loading academic year…'
                : academicYearId
                  ? 'Select a payroll month.'
                  : 'Select an academic year.'}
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
            canViewPayrollAudit={workbench.canViewPayrollAudit}
            canInspectPayroll={canInspectPayroll}
            inspectionGuidanceId={!canInspectPayroll ? 'payroll-inspection-guidance' : undefined}
          />
          <Box role="group" aria-label="Payroll preview">
            <Button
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
                <Iconify
                  icon={workbench.isDataForSelectedMonth ? 'mdi:refresh' : 'mdi:calculator'}
                />
              }
              onClick={requestPreview}
            >
              {workbench.previewButtonLabel}
            </Button>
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
                <Button
                  size="small"
                  loading={preview.refreshingStatus}
                  onClick={workbench.reloadReviewRows}
                >
                  Reload rows
                </Button>
              }
            >
              Review changes were saved. Reload the payroll rows to see the new status.
            </Alert>
          ) : null}
          {previewError && !reviewRefreshFailed ? (
            <Alert
              severity="error"
              action={
                <Button
                  size="small"
                  color="inherit"
                  loading={previewBusy}
                  onClick={workbench.retryGeneration ? requestPreview : workbench.refreshStatus}
                  startIcon={<Iconify icon="mdi:refresh" />}
                >
                  {workbench.retryPreviewLabel}
                </Button>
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
            aria-busy={workbench.registerBusy}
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
              commands={workbench.commands}
              usesApproval={usesApproval}
              isStale={preview.isStale}
              isCurrent={preview.isCurrent}
              selectedCount={workbench.selectedRows.length}
              otherPendingCount={workbench.otherPendingCount}
              otherReviewedCount={workbench.otherReviewedCount}
              clearSelection={workbench.clearSelection}
              hasSelection={workbench.hasSelection}
              onShowStaff={workbench.onShowStaff}
              registerView={workbench.registerView}
              filteredCount={preview.data?.totalCount}
              canReviewPayroll={canReviewPayroll}
              selectedPendingIds={workbench.selectedPendingIds}
              unmarkableIds={unmarkBlocked ? [] : workbench.reviewRemovalRows.map((row) => row.id)}
              unmarkBlocked={unmarkBlocked}
              directLockAvailable={workbench.directLockAvailable}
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
                  canExport={workbench.canExportReviewSheet}
                  approvalSettingsHref={
                    workbench.canManagePayrollWorkflow && approvalSettings.canManage !== false
                      ? `${hrPaths.payroll.settings.approvalWorkflow}?returnMonth=${selectedMonthKey}`
                      : undefined
                  }
                  selection={
                    preview.isCurrent &&
                    !workbench.registerBusy &&
                    !payrollActionBusy &&
                    preview.runId &&
                    sendableRows.length
                      ? {
                          previewRunId: preview.runId,
                          employeeIds: sendableRows.map((row) => row.id),
                          staffNames: Object.fromEntries(
                            sendableRows.map((row) => [
                              row.id,
                              `${row.employeeName} (${row.employeeIdentifier})`,
                            ])
                          ),
                          netPay: sendableRows.reduce((total, row) => total + row.netSalary, 0),
                        }
                      : null
                  }
                  onSubmitted={workbench.clearSelection}
                />
              </Box>
            )}

            {!schoolDetailsReady && (
              <Stack direction="row" alignItems="center" flexWrap="wrap" sx={{ px: 1, mb: 0.75 }}>
                <Typography variant="body2" color="error.main">
                  Complete school identity and payslip settings before finalizing payroll.
                </Typography>
                {hasGrantedPermission(
                  workbench.permissions,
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
            <PayrollRegisterTable {...workbench.table} />
          </Box>

          <PayrollChecksDrawer
            key={previewContextKey}
            open={readinessOpen}
            onClose={() => setReadinessDrawerContext(null)}
            month={month}
            yearName={workbench.currentYear?.name}
            registrationMonth={academicYearId && month.isValid() ? selectedMonthKey : null}
            checks={checks}
            isPreparing={preview.isPreparing}
            previousPreview={preview.isPreparing || preview.isStale || Boolean(previewError)}
            hasSelection={workbench.hasSelection}
            onShowStaff={workbench.onShowStaff}
          />
          <PayrollStaffDrawer
            details={workbench.staffDetails}
            onClose={() => workbench.staffDetails.setActiveRow(null)}
            month={month}
            canAdjustPayroll={workbench.canAdjustPayroll}
            adjustments={workbench.adjustments}
            tdsDecision={workbench.tdsDecision}
          />

          <PayrollLockDialog lock={lock} monthLabel={month.format('MMMM YYYY')} />
        </Stack>
      </Box>
    </Box>
  );
}

export default RunPayroll;
