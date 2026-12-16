'use client';

import type { Dayjs } from 'dayjs';
import type { RootState } from 'src/redux/store';
import type { IColumn } from 'src/components/customizabaleTable/types';

import dayjs from 'dayjs';
import { LoadingButton } from '@mui/lab';
import { useSelector } from 'react-redux';
import { DatePicker } from '@mui/x-date-pickers';
import { Iconify } from 'src/components/iconify';
import isSameOrAfter from 'dayjs/plugin/isSameOrAfter';
import { useResponsive } from 'src/hooks/use-responsive';
import isSameOrBefore from 'dayjs/plugin/isSameOrBefore';
import { shikshaMitraToast } from 'src/components/toast';
import { hasGrantedPermission } from 'src/utils/permissions';
import { hrPaths, hrPermissions } from 'src/constants/hr-menus';
import CustomizableTable from 'src/components/customizabaleTable';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { HrSetupLink } from 'src/screens/hr/recovery/hr-setup-controls';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { useHrTableExport } from 'src/screens/hr/hooks/use-hr-table-export';
import React, { useRef, useMemo, useState, useEffect, useCallback } from 'react';
import { PAYROLL_ISSUE_LABELS as ISSUE_LABELS } from 'src/constants/payroll-issues';
import { usePayrollApprovalSettingsQuery } from 'src/redux/runPayroll/payroll-approval-api';
import {
  Box,
  Chip,
  Alert,
  Stack,
  Button,
  Typography,
  LinearProgress,
} from '@mui/material';

import { PayrollActivity } from './payroll-activity';
import { toPayrollRow } from './payroll-register-mapping';
import { usePayrollCommands } from './use-payroll-commands';
import { PayrollStaffDrawer } from './payroll-staff-drawer';
import { PayrollApprovalPanel } from './payroll-approval-panel';
import { usePayrollPreviewRun } from './use-payroll-preview-run';
import { isAttendanceReviewBlocked } from './payroll-register-row';
import { buildPayrollRegisterColumns } from './payroll-register-columns';
import { PayrollLockNotice, PayrollLockDialog } from './payroll-lock-controls';
import { getPayrollChecks, PayrollChecksDrawer } from './payroll-checks-drawer';
import {
  getPayrollRegisterQuery,
  getPayrollRegisterFilters,
  payrollRegisterSortFields,
} from './register-table-criteria';

import type { PayrollRow } from './payroll-register-row';

dayjs.extend(isSameOrAfter);
dayjs.extend(isSameOrBefore);

const EMPTY_PREVIEW_ITEMS: Record<string, unknown>[] = [];

const RunPayroll = () => {
  const scope = useSelector(({ auth }: RootState) => {
    const profile = auth.user?.profile ?? auth.user;
    return JSON.stringify([
      profile?.sub || profile?.id,
      profile?.tenantid,
      auth.sessionContext?.tenantId,
    ]);
  });
  // Confirmations, unresolved requests and staff details belong to one operator.
  return <PayrollWorkbench key={scope} />;
};

function PayrollWorkbench() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const canReviewPayroll = hasGrantedPermission(
    permissions,
    `${hrPermissions.payroll.runPayroll}.Add`
  );
  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const canLockPayroll = hasGrantedPermission(permissions, hrPermissions.payroll.runPayrollLock);
  const canSubmitPayroll = hasGrantedPermission(permissions, hrPermissions.payroll.runPayrollSubmit);
  const canExportReviewSheet = hasGrantedPermission(permissions, hrPermissions.payroll.runPayrollExportReview);
  const canManagePayrollWorkflow = hasGrantedPermission(permissions, hrPermissions.payroll.runPayrollManageWorkflow);
  const canAdjustPayroll = hasGrantedPermission(
    permissions,
    hrPermissions.payroll.runPayrollAdjustments
  );
  const canViewPayrollAudit = hasGrantedPermission(
    permissions,
    hrPermissions.payroll.runPayrollViewAudit
  );
  const month = dayjs(searchParams.get('month') || undefined);
  const setMonth = useCallback(
    (value: Dayjs | null) => {
      if (!value?.isValid()) return;
      const next = new URLSearchParams(searchParams.toString());
      next.set('month', value.format('YYYY-MM'));
      next.delete('previewRunId');
      next.delete('page');
      router.replace(`${pathname}?${next}`, { scroll: false });
    },
    [pathname, router, searchParams]
  );
  const [selectedEmployeeIds, setSelectedEmployeeIds] = useState<string[]>([]);
  const [activeRow, setActiveRow] = useState<PayrollRow | null>(null);
  const mutationPending = useRef(false);
  const [readinessDrawerContext, setReadinessDrawerContext] = useState<string | null>(null);

  const selectedMonthKey = month?.format('YYYY-MM') ?? '';
  const academicYearId = currentYear?.id || '';
  const preview = usePayrollPreviewRun(selectedMonthKey, academicYearId, true);
  const approval = usePayrollApprovalSettingsQuery(undefined, {
    skip: !academicYearId || preview.waitingForOpeningRows,
    refetchOnFocus: true,
    refetchOnMountOrArgChange: true,
  });
  const approvalSettings = approval.isError ? undefined : approval.currentData;
  const usesApproval = approvalSettings?.mode === 'Active' || approvalSettings?.mode === 'Paused';
  const sectionReview = approvalSettings?.mode === 'SectionReview';
  const directLockAvailable = approvalSettings?.mode === 'Legacy' || sectionReview;
  const isDesktop = useResponsive('up', 'md');
  const academicYearStart = currentYear?.startDate ? dayjs(currentYear.startDate) : null;
  const academicYearEnd = currentYear?.endDate ? dayjs(currentYear.endDate) : null;
  const openingTableRows = useMemo(
    () => preview.openingRows?.map((row) => ({
      id: row.employeeId,
      employeeName: row.employeeName,
      employeeIdentifier: row.employeeIdentifier,
    })) ?? [],
    [preview.openingRows]
  );
  const showingOpeningRows = openingTableRows.length > 0;
  const exportTable = useHrTableExport('payroll-monthly-workbench-table', {
    month: selectedMonthKey,
    academicYearId,
    search: preview.searchInput,
    ...preview.registerCriteria,
  });
  const previewItems = preview.data?.items || EMPTY_PREVIEW_ITEMS;
  const checks = getPayrollChecks(preview, selectedMonthKey);
  const { previewReadiness, monthStatus } = checks;
  const previewError = preview.error;
  const previewBusy = preview.isPreparing;
  const isDataForSelectedMonth = Boolean(
    preview.data?.previewRunId || preview.data?.totalCount || previewReadiness?.lockedCount
  );
  const { loadPreview } = preview;
  const previewContextKey = `${academicYearId}:${selectedMonthKey}`;
  const showRecalculationWarning = preview.isStale && !previewError && isDataForSelectedMonth;
  useEffect(() => {
    if (!showRecalculationWarning) return undefined;

    const toastId = shikshaMitraToast.warning({
      message: 'Payroll inputs changed. Recalculate payroll before continuing.',
    });
    return () => {
      shikshaMitraToast.dismiss(toastId);
    };
  }, [previewContextKey, showRecalculationWarning]);
  const readinessOpen = readinessDrawerContext === previewContextKey;
  const previewContext = useRef({ key: previewContextKey });
  if (previewContext.current.key !== previewContextKey) {
    previewContext.current = { key: previewContextKey };
  }
  const { refreshStatus } = preview;
  const previewMounted = useRef(true);
  const explicitRequest = useRef(false);
  const notifiedRuns = useRef(new Set<string>());
  const [pendingPreview, setPendingPreview] = useState<{ key: string; id: string | null } | null>(
    null
  );
  useEffect(() => {
    previewMounted.current = true;
    return () => {
      previewMounted.current = false;
    };
  }, []);
  useEffect(() => {
    setPendingPreview(null);
    explicitRequest.current = false;
    setReadinessDrawerContext(null);
  }, [previewContextKey]);
  const isMonthInAcademicYear = useCallback(
    (value: Dayjs | null) => {
      if (!value || !academicYearStart?.isValid() || !academicYearEnd?.isValid()) return true;
      const monthStart = value.startOf('month');
      const monthEnd = value.endOf('month');
      return (
        monthStart.isSameOrBefore(academicYearEnd.endOf('day')) &&
        monthEnd.isSameOrAfter(academicYearStart.startOf('day'))
      );
    },
    [academicYearEnd, academicYearStart]
  );
  const canInspectPayroll = Boolean(academicYearId && month.isValid() && isMonthInAcademicYear(month));

  useEffect(() => {
    if (!academicYearId || !academicYearStart?.isValid() || !academicYearEnd?.isValid()) return;
    if (isMonthInAcademicYear(month)) return;

    const today = dayjs();
    setMonth(isMonthInAcademicYear(today) ? today : academicYearStart.startOf('month'));
  }, [academicYearEnd, academicYearId, academicYearStart, isMonthInAcademicYear, month, setMonth]);

  const tableData = useMemo(
    () => (isDataForSelectedMonth ? previewItems.map(toPayrollRow) : []),
    [isDataForSelectedMonth, previewItems]
  );

  const selectableRows = useMemo(
    () =>
      tableData.filter(
        (row) =>
          row.status !== 'LOCKED' && row.status !== 'SUBMITTED' && !isAttendanceReviewBlocked(row)
      ),
    [tableData]
  );
  const selectedIds = useMemo(() => new Set(selectedEmployeeIds), [selectedEmployeeIds]);
  const selectedRows = useMemo(
    () => tableData.filter((row) => selectedIds.has(row.id)),
    [selectedIds, tableData]
  );
  const selectedPendingIds = useMemo(
    () =>
      selectedRows
        .filter((row) => row.status === 'PENDING' && !isAttendanceReviewBlocked(row))
        .map((row) => row.id),
    [selectedRows]
  );
  const selectedReviewedIds = useMemo(
    () => selectedRows.filter((row) => row.status === 'REVIEWED').map((row) => row.id),
    [selectedRows]
  );
  const lockableRows = selectedRows.filter(
    (row) => row.status === 'REVIEWED' && row.issueSeverity !== 'CRITICAL'
  );
  const lockableIds = lockableRows.map((row) => row.id);
  const unmarkableIds = selectedRows
    .filter((row) => row.status === 'REVIEWED' && !row.hasPendingSectionReview)
    .map((row) => row.id);
  const sendableRows = lockableRows.filter((row) => !row.hasPendingSectionReview);
  const activeRowIsCurrent = Boolean(
    activeRow && tableData.includes(activeRow) && preview.isCurrent
  );
  const {
    reviewAction, markLoading, unmarkLoading, runReviewMutation, reviewRefreshFailed, setReviewRefreshFailed,
    payrollActionBusy, lock, adjustments,
  } = usePayrollCommands({
    activeRow, activeRowIsCurrent, academicYearId, selectedMonthKey, previewContextKey, preview, previewContext,
    previewMounted, mutationPending, canReviewPayroll, canLockPayroll, canAdjustPayroll, directLockAvailable,
    approvalMode: approvalSettings?.mode, sectionReview, lockableIds,
    hasPendingSectionReview: lockableRows.some((row) => row.hasPendingSectionReview),
    clearSelection: () => setSelectedEmployeeIds([]),
  });
  const requestPreview = useCallback(async () => {
    if (explicitRequest.current || previewBusy || mutationPending.current) return;
    const requestedContext = previewContext.current;
    explicitRequest.current = true;
    setReviewRefreshFailed(false);
    setPendingPreview({ key: requestedContext.key, id: null });
    const accepted = await loadPreview(Boolean(preview.requestedRunId));
    if (!previewMounted.current || previewContext.current !== requestedContext) return;
    if (!accepted) explicitRequest.current = false;
    setPendingPreview(
      accepted
        ? { key: requestedContext.key, id: accepted.id }
        : { key: requestedContext.key, id: '' }
    );
  }, [loadPreview, previewBusy, preview.requestedRunId, setReviewRefreshFailed]);
  useEffect(() => {
    if (!pendingPreview || pendingPreview.key !== previewContextKey || pendingPreview.id === null)
      return;
    const matchingRun = pendingPreview.id === preview.requestedRunId;
    const completed = matchingRun && preview.isCurrent;
    const failed = Boolean(previewError) && (!pendingPreview.id || matchingRun);
    if (!completed && !failed && !(matchingRun && preview.isStale)) return;
    const notificationKey = `${pendingPreview.key}:${pendingPreview.id}`;
    if (failed || !notifiedRuns.current.has(notificationKey)) {
      if (completed) {
        shikshaMitraToast.success({ message: 'Payroll preview updated.' });
        notifiedRuns.current.add(notificationKey);
      } else if (failed && previewError) {
        shikshaMitraToast.error({
          message: previewError.message,
        });
      }
      // Retrying a transport failure may finish the same run, so only deduplicate completion.
    }
    setPendingPreview(null);
    explicitRequest.current = false;
  }, [
    pendingPreview,
    previewContextKey,
    preview.requestedRunId,
    preview.isCurrent,
    preview.isStale,
    previewError,
  ]);

  const lockExplanation = (() => {
    if (!canLockPayroll && !canReviewPayroll)
      return 'You do not have permission to lock payroll. Contact an HR administrator to review your access.';
    if (payrollActionBusy)
      return 'A payroll action is in progress. Wait for it to finish before locking.';
    if (!preview.isCurrent) {
      if (preview.isPreparing)
        return 'Payroll preview is being prepared. Wait for the current rows before locking.';
      if (preview.fetching)
        return 'Payroll rows are loading. Wait for the current page before locking.';
      if (preview.error)
        return 'Payroll preview is unavailable. Retry the preview before reviewing or locking.';
      return 'Load a current payroll preview before reviewing or locking.';
    }
    if (!selectableRows.length)
      return tableData.length
        ? 'These payroll rows are already locked.'
        : 'No staff rows are available on this page. Check the month and filters.';
    if (!selectedRows.length)
      return 'Check staff salaries and issues, then select the rows to review or finalize.';
    if (!selectedReviewedIds.length)
      return canReviewPayroll
        ? 'Mark the selected pending rows reviewed after checking their amounts and issues.'
        : 'The selected rows need review. Ask an authorized payroll reviewer to review them first.';
    if (!canLockPayroll)
      return 'A user with payroll lock access can finalize reviewed rows.';
    if (!lockableIds.length) {
      const labels = [
        ...new Set(
          selectedRows
            .filter((row) => row.status === 'REVIEWED')
            .flatMap((row) =>
              row.issueCodes
                .filter((code) => ISSUE_LABELS[code]?.severity === 'CRITICAL')
                .map((code) => ISSUE_LABELS[code].label)
            )
        ),
      ];
      return `Locking is blocked: ${labels.join(' ')} Marking reviewed does not resolve these issues. Open staff details to review the blockers.`;
    }
    return `Ready to lock: ${lockableIds.length} row(s) from your selection of ${selectedRows.length}. Pending rows and rows with critical issues will remain unlocked.`;
  })();
  useEffect(() => {
    setSelectedEmployeeIds([]);
    setActiveRow(null);
  }, [selectedMonthKey, academicYearId]);
  useEffect(() => {
    const selectableIds = new Set(selectableRows.map((row) => row.id));
    setSelectedEmployeeIds((prev) => {
      const next = prev.filter((id) => selectableIds.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [selectableRows]);

  useEffect(() => {
    if (!activeRow) return;
    const refreshedRow = tableData.find((row) => row.id === activeRow.id);
    if (refreshedRow) {
      setActiveRow(refreshedRow);
    }
  }, [activeRow, tableData]);

  const columns = useMemo(
    () => buildPayrollRegisterColumns(selectableRows, selectedIds, setSelectedEmployeeIds, setActiveRow),
    [selectableRows, selectedIds]
  );

  // Enable the criteria that the register endpoint can apply before pagination.
  const pagedColumns = useMemo(
    () =>
      columns.map((column) => ({
        ...column,
        isSort: Object.hasOwn(payrollRegisterSortFields, column.id),
        isFilter: column.id === 'status' || column.id === 'issueFilter',
        sticky: isDesktop && column.sticky,
      })),
    [columns, isDesktop]
  );
  const openingColumns = useMemo(
    () => pagedColumns.map((column): IColumn => {
      if (column.id === 'employeeName') return column;
      return { ...column, render: () => null };
    }),
    [pagedColumns]
  );
  const registerSort = preview.registerCriteria?.sort;
  const sortedColumn = Object.keys(payrollRegisterSortFields).find(
    (column) => payrollRegisterSortFields[column] === registerSort
  );
  const previewButtonLabel = preview.isCalculating
    ? 'Generating payroll…'
    : preview.requestedRunId
      ? 'Recalculate payroll'
      : 'Generate payroll';
  const retryGeneration = preview.canRequestPreview && !preview.readFailed;
  const retryPreviewLabel = retryGeneration
    ? 'Try generating again'
    : preview.lookupFailed
      ? 'Retry lookup'
      : 'Reconnect';
  const registerBusy =
    showingOpeningRows ||
    preview.isLookingUp ||
    previewBusy ||
    preview.fetching ||
    preview.refreshingStatus ||
    Boolean(reviewAction);
  const registerBodyLoading = registerBusy && !previewError && !preview.data && !showingOpeningRows;
  const registerProgressLabel = showingOpeningRows
    ? 'Loading payroll details'
    : previewBusy
      ? 'Preparing payroll preview'
      : 'Loading payroll rows';
  const registerGuidance = (() => {
    if (registerBusy || previewError || preview.isStale || !isDataForSelectedMonth) return null;
    if (!selectableRows.length && tableData.some(isAttendanceReviewBlocked)) return null;
    if (sectionReview && canSubmitPayroll && sendableRows.length && preview.isCurrent && !payrollActionBusy) {
      return 'Send reviewed staff for section review. Check the section batches before locking payroll.';
    }
    if (!usesApproval) return lockExplanation;
    if (!canReviewPayroll && !canSubmitPayroll)
      return canLockPayroll
        ? 'Open Approval batches to review staff and salary amounts before finalizing.'
        : 'Open Approval batches to view submitted payroll.';
    if (!selectedRows.length) return 'Check salary amounts and issues, then select staff to review.';
    if (!preview.isCurrent || payrollActionBusy) return 'Wait for the current payroll rows.';
    if (lockableIds.length && canSubmitPayroll && approvalSettings?.mode === 'Active') {
      const remaining = selectedRows.length - lockableIds.length;
      return `${lockableIds.length} of ${selectedRows.length} selected staff ready for approval.${
        remaining ? ' The other staff will stay pending.' : ''
      }`;
    }
    if (selectedPendingIds.length) return 'Mark the selected staff reviewed after checking their amounts.';
    if (!lockableIds.length) return 'Resolve the blocking issues before sending these staff for approval.';
    return 'The selected staff are reviewed and ready for approval.';
  })();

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
              startIcon={<Iconify icon={isDataForSelectedMonth ? 'mdi:refresh' : 'mdi:calculator'} />}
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
                  onClick={async () => {
                    const requestedContext = previewContext.current;
                    const refreshed = await refreshStatus();
                    if (
                      refreshed &&
                      previewMounted.current &&
                      previewContext.current === requestedContext
                    )
                      setReviewRefreshFailed(false);
                  }}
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
                  {usesApproval && previewReadiness && !preview.isStale && (
                    <Chip
                      size="small"
                      variant="outlined"
                      label={monthStatus.label}
                      color={monthStatus.color}
                    />
                  )}
                </Stack>
                {(previewReadiness || selectedEmployeeIds.length > 0) && (
                  <Typography variant="caption" color="text.secondary">
                    {[
                      previewReadiness &&
                        (usesApproval
                          ? `${previewReadiness.lockedCount} of ${previewReadiness.employeeCount} staff finalized`
                          : `${previewReadiness.employeeCount} staff`),
                      selectedEmployeeIds.length > 0 &&
                        `${selectedEmployeeIds.length} selected on this page`,
                    ].filter(Boolean).join(' • ')}
                  </Typography>
                )}
              </Box>
              {selectedRows.length > 0 && (!usesApproval || canReviewPayroll) && (
                <Stack
                  direction="row"
                  spacing={1}
                  flexWrap="wrap"
                  useFlexGap
                  justifyContent="flex-end"
                  sx={{ ml: 'auto' }}
                  role="group"
                  aria-label={
                    usesApproval
                      ? 'Review selected payroll rows'
                      : 'Review and lock selected payroll rows'
                  }
                >
                  <LoadingButton
                    size="small"
                    variant="outlined"
                    loading={markLoading}
                    disabled={
                      payrollActionBusy ||
                      !canReviewPayroll ||
                      !preview.isCurrent ||
                      !selectedPendingIds.length
                    }
                    startIcon={<Iconify icon="solar:check-circle-bold" />}
                    title="Acknowledges the displayed payroll warnings for these rows."
                    onClick={() => runReviewMutation('mark', selectedPendingIds)}
                  >
                    Mark Reviewed
                  </LoadingButton>
                  <LoadingButton
                    size="small"
                    variant="outlined"
                    startIcon={<Iconify icon="mdi:undo" />}
                    loading={unmarkLoading}
                    disabled={
                      payrollActionBusy ||
                      !canReviewPayroll ||
                      !preview.isCurrent ||
                      !unmarkableIds.length
                    }
                    onClick={() => runReviewMutation('unmark', unmarkableIds)}
                  >
                    Unmark
                  </LoadingButton>
                  {directLockAvailable && (
                    <LoadingButton
                      size="small"
                      variant="contained"
                      color="success"
                      disabled={!lock.canOpen}
                      aria-describedby={registerGuidance ? 'payroll-lock-explanation' : undefined}
                      startIcon={<Iconify icon="solar:lock-bold" />}
                      onClick={lock.openLockConfirmation}
                    >
                      Lock Reviewed
                    </LoadingButton>
                  )}
                </Stack>
              )}
            </Stack>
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

            {registerGuidance && (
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
            <Box sx={{ display: 'grid', alignItems: 'center', height: 16, flexShrink: 0, mx: 1 }}>
              {registerBusy && !registerBodyLoading ? (
                <LinearProgress
                  aria-label={reviewAction || registerProgressLabel}
                />
              ) : null}
            </Box>
            <CustomizableTable
              showColumns
              showExport={Boolean(preview.data)}
              showFullScreen
              exportScope="all"
              noDataText={
                previewError ? (
                  'Payroll results are unavailable.'
                ) : !isDataForSelectedMonth && selectedMonthKey && academicYearId ? (
                  <>
                    No payroll has been generated for this month. Use{' '}
                    <strong>Generate payroll</strong> above.
                  </>
                ) : (
                  <>
                    {preview.searchInput
                      ? 'No employees match your search.'
                      : 'No payroll preview rows found for this month.'}
                  </>
                )
              }
              tableId="payroll-monthly-workbench-table"
              tableTitle="Monthly payroll workbench"
              onExport={exportTable}
              isLoading={registerBodyLoading}
              isPagination={!showingOpeningRows}
              serverSidePagination
              serverSideSearch
              totalCount={preview.data?.totalCount || 0}
              page={preview.page}
              rowsPerPage={preview.pageSize}
              rowsPerPageOptions={[10, 25, 50]}
              maxServerRowsPerPage={50}
              searchTerm={preview.searchInput}
              onSearchInputChange={preview.setSearchInput}
              onServerPagination={(page, pageSize) => {
                setSelectedEmployeeIds([]);
                preview.updateQuery({ page: page - 1, pageSize });
              }}
              columns={showingOpeningRows ? openingColumns : pagedColumns}
              data={showingOpeningRows ? openingTableRows : tableData}
              wrapperProps={{
                sx: {
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  minHeight: 0,
                },
              }}
              tableContainerProps={{
                sx: {
                  flex: 1,
                  minHeight: 0,
                  height: '100%',
                  '& .MuiTableHead-root .MuiTableCell-root': {
                    py: 1,
                    px: 1.5,
                  },
                  '& .MuiTableBody-root .MuiTableCell-root': {
                    py: 0.75,
                    px: 1.5,
                  },
                  '& .MuiTableBody-root .MuiAvatar-root': {
                    width: 24,
                    height: 24,
                    fontSize: 14,
                  },
                  '& .MuiTableBody-root .MuiTypography-subtitle2': {
                    fontSize: '0.85rem',
                    lineHeight: 1.2,
                  },
                  '& .MuiTableBody-root .MuiTypography-caption': {
                    display: 'none',
                  },
                },
              }}
              {...preview.tableProps}
              isFilter
              serverSideFilter
              serverSideSort
              serverSideSortMode="single"
              filters={getPayrollRegisterFilters(preview.registerCriteria)}
              sorts={
                sortedColumn
                  ? [
                      {
                        column: sortedColumn,
                        direction: preview.registerCriteria.descending ? 'desc' : 'asc',
                      },
                    ]
                  : []
              }
              onServerFilter={(filters) => {
                setSelectedEmployeeIds([]);
                preview.updateQuery(getPayrollRegisterQuery(filters));
              }}
              onServerSort={(_, [sort]) => {
                setSelectedEmployeeIds([]);
                preview.updateQuery({
                  registerSort: sort ? payrollRegisterSortFields[sort.column] : null,
                  registerDirection: sort?.direction ?? null,
                  page: 0,
                });
              }}
            />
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
