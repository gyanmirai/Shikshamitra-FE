import type { RootState } from 'src/redux/store';

import { useSelector } from 'react-redux';
import { hrPermissions } from 'src/constants/hr-menus';
import { shikshaMitraToast } from 'src/components/toast';
import { hasGrantedPermission } from 'src/utils/permissions';
import { useRef, useMemo, useState, useEffect, useCallback } from 'react';
import { usePayrollApprovalSettingsQuery } from 'src/redux/runPayroll/payroll-approval-api';

import { usePayrollPeriod } from './use-payroll-period';
import { toPayrollRow } from './payroll-register-mapping';
import { getPayrollChecks } from './payroll-checks-drawer';
import { usePayrollCommands } from './use-payroll-commands';
import { isPayrollReviewBlocked } from './payroll-register-row';
import { usePayrollPreviewRun } from './use-payroll-preview-run';
import { getRegisterGuidance } from './payroll-register-guidance';
import { getPayrollRegisterView } from './register-table-criteria';
import { usePayrollStaffDetails } from './use-payroll-staff-details';
import { usePayrollSelection, isReadyForSubmission } from './use-payroll-selection';

import type { PayrollRow } from './payroll-register-row';
import type { PayrollRegisterView, PayrollRegisterFilters } from './register-table-criteria';

function getCalculationProgress(
  preview: ReturnType<typeof usePayrollPreviewRun>,
  month: string,
  academicYearId: string | null | undefined
) {
  const { status } = preview;
  if (
    !preview.isCalculating ||
    !status ||
    status.id !== preview.requestedRunId ||
    status.month !== month ||
    status.academicYearId !== academicYearId
  )
    return null;

  if (status.status === 'QUEUED') return { label: 'Payroll queued', percent: undefined };
  if (status.status !== 'RUNNING') return null;
  const { employeeCount: total, completedEmployees: completed } = status;
  if (
    !Number.isSafeInteger(total) ||
    !Number.isSafeInteger(completed) ||
    total <= 0 ||
    completed < 0 ||
    completed > total
  )
    return { label: 'Calculating payroll', percent: undefined };

  const saving = completed === total;
  return {
    label: `${saving ? 'Saving payroll results' : 'Calculating payroll'} · ${completed} of ${total} staff`,
    percent: saving ? undefined : (completed / total) * 100,
  };
}

const EMPTY_PREVIEW_ITEMS: Record<string, unknown>[] = [];
export function usePayrollWorkbench() {
  const {
    month,
    setMonth,
    academicYearId,
    waitingForYear,
    currentYear,
    academicYearStart,
    academicYearEnd,
    selectedMonthKey,
    isMonthInAcademicYear,
    canInspectPayroll,
  } = usePayrollPeriod();
  const operatorEmployeeId = useSelector((state: RootState) => state.auth.employee?.id);
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const canReviewPayroll = hasGrantedPermission(
    permissions,
    `${hrPermissions.payroll.runPayroll}.Add`
  );
  const canLockPayroll = hasGrantedPermission(permissions, hrPermissions.payroll.runPayrollLock);
  const canSubmitPayroll = hasGrantedPermission(
    permissions,
    hrPermissions.payroll.runPayrollSubmit
  );
  const canExportReviewSheet = hasGrantedPermission(
    permissions,
    hrPermissions.payroll.runPayrollExportReview
  );
  const canManagePayrollWorkflow = hasGrantedPermission(
    permissions,
    hrPermissions.payroll.runPayrollManageWorkflow
  );
  const canAdjustPayroll = hasGrantedPermission(
    permissions,
    hrPermissions.payroll.runPayrollAdjustments
  );
  const canViewPayrollAudit = hasGrantedPermission(
    permissions,
    hrPermissions.payroll.runPayrollViewAudit
  );
  const mutationPending = useRef(false);
  const [readinessDrawerContext, setReadinessDrawerContext] = useState<string | null>(null);

  const preview = usePayrollPreviewRun(selectedMonthKey, academicYearId, true);
  // Approval settings are school-wide and independent of the month and staff rows.
  const approval = usePayrollApprovalSettingsQuery(undefined, {
    refetchOnFocus: true,
    refetchOnMountOrArgChange: true,
  });
  const approvalSettings = approval.isError ? undefined : approval.currentData;
  const usesApproval =
    approvalSettings?.mode === 'Active' ||
    approvalSettings?.mode === 'Paused' ||
    approvalSettings?.mode === 'Combined';
  const sectionReview = approvalSettings?.mode === 'SectionReview';
  const directLockAvailable =
    !approvalSettings?.paused && (approvalSettings?.mode === 'Legacy' || sectionReview);
  const openingTableRows = useMemo(
    () =>
      preview.openingRows?.map((row) => ({
        id: row.employeeId,
        employeeName: row.employeeName,
        employeeIdentifier: row.employeeIdentifier,
      })) ?? [],
    [preview.openingRows]
  );
  const showingOpeningRows = openingTableRows.length > 0;
  const compact = Array.isArray(preview.data?.registerItems);
  const previewItems = preview.data?.registerItems ?? preview.data?.items ?? EMPTY_PREVIEW_ITEMS;
  const checks = getPayrollChecks(preview, selectedMonthKey);
  const { previewReadiness } = checks;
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

  const tableData = useMemo<PayrollRow[]>(
    () =>
      isDataForSelectedMonth
        ? previewItems.map((item) => ({
            ...toPayrollRow(item, compact),
            isOwnPayroll: Boolean(operatorEmployeeId && item.employeeId === operatorEmployeeId),
          }))
        : [],
    [isDataForSelectedMonth, previewItems, operatorEmployeeId, compact]
  );

  const selectableRows = useMemo(
    () =>
      tableData.filter(
        (row) =>
          !row.isOwnPayroll &&
          row.status !== 'LOCKED' &&
          row.status !== 'SUBMITTED' &&
          !isPayrollReviewBlocked(row)
      ),
    [tableData]
  );
  const {
    selectedRows,
    selectedIds,
    selectedPendingIds,
    otherPendingCount,
    otherReviewed,
    setSelectedEmployeeIds,
    clearSelection,
    finishReview,
  } = usePayrollSelection(
    preview,
    previewContextKey,
    canReviewPayroll,
    tableData,
    selectableRows,
    approvalSettings?.mode === 'Combined' && canSubmitPayroll && !approvalSettings.paused
      ? approvalSettings.version
      : undefined
  );
  const selectedReviewedIds = useMemo(
    () => selectedRows.filter((row) => row.status === 'REVIEWED').map((row) => row.id),
    [selectedRows]
  );
  const schoolDetailsReady = previewReadiness?.payslipSchoolDetailsReady !== false;
  const lockableRows = selectedRows.filter(
    (row) => schoolDetailsReady && row.status === 'REVIEWED' && row.issueSeverity !== 'CRITICAL'
  );
  const lockableIds = lockableRows.map((row) => row.id);
  const reviewRemovalRows = selectedRows.filter(
    (row) => row.status === 'REVIEWED' && !row.hasPendingSectionReview
  );
  const unmarkBlocked = reviewRemovalRows.some((row) => row.hasPayrollAdjustments);
  const sendableRows = schoolDetailsReady
    ? [...otherReviewed, ...selectedRows.filter(isReadyForSubmission)]
    : [];
  const staffDetails = usePayrollStaffDetails(tableData, preview, selectedMonthKey, academicYearId);
  const { selected: activeRow, setActiveRow, isCurrent: activeRowIsCurrent } = staffDetails;
  const commands = usePayrollCommands({
    activeRow,
    activeRowIsCurrent,
    academicYearId,
    selectedMonthKey,
    previewContextKey,
    preview,
    previewContext,
    previewMounted,
    mutationPending,
    canReviewPayroll,
    canLockPayroll,
    canAdjustPayroll: canAdjustPayroll && !activeRow?.isOwnPayroll,
    directLockAvailable,
    approvalMode: approvalSettings?.mode,
    sectionReview,
    lockableIds,
    netPay: lockableRows.reduce((total, row) => total + row.netSalary, 0),
    hasPendingSectionReview: lockableRows.some((row) => row.hasPendingSectionReview),
    clearSelection,
    finishReview,
  });
  const {
    reviewAction,
    reviewRefreshFailed,
    setReviewRefreshFailed,
    payrollActionBusy,
    lock,
    adjustments,
    tdsDecision,
  } = commands;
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
    waitingForYear ||
    showingOpeningRows ||
    preview.isLookingUp ||
    previewBusy ||
    preview.fetching ||
    preview.refreshingStatus ||
    Boolean(reviewAction);
  const registerBodyLoading = registerBusy && !previewError && !preview.data && !showingOpeningRows;
  const calculationProgress = getCalculationProgress(preview, selectedMonthKey, academicYearId);
  const hasSelection = Boolean(selectedRows.length || otherPendingCount || otherReviewed.length);
  const criteria = preview.registerCriteria;
  const registerView: PayrollRegisterView = getPayrollRegisterView(criteria, preview.searchInput);
  const issuedOnly = !preview.requestedRunId && !preview.data?.previewRunId && Boolean(previewReadiness?.lockedCount);
  const canShowStaff =
    (preview.isCurrent || issuedOnly) && !registerBusy && !payrollActionBusy && !hasSelection && !previewError;
  const showStaff = (filters: PayrollRegisterFilters) => {
    if (!canShowStaff) return;
    setReadinessDrawerContext(null);
    preview.setSearchInput('');
    preview.updateQuery({
      search: null,
      registerState: filters.reviewState ?? null,
      registerIssue: filters.issueClass ?? null,
      registerIssueCode: filters.issueCode ?? null,
      page: 0,
    });
  };
  const registerProgressLabel = showingOpeningRows
    ? 'Loading payroll details'
    : previewBusy
      ? 'Preparing payroll preview'
      : 'Loading payroll rows';
  const registerGuidance =
    otherReviewed.length && preview.isCurrent
      ? `${sendableRows.length} reviewed staff selected across pages. Section review includes all selected reviewed staff. Unmark applies only to this page.`
      : otherPendingCount && preview.isCurrent
        ? approvalSettings?.mode === 'Combined'
          ? 'Selections carry across pages. Mark pending staff reviewed before submitting. Unmark applies only to this page.'
          : 'Pending selections carry across pages for review. Lock, approval and unmark apply only to this page.'
        : getRegisterGuidance({
            preview,
            registerBusy,
            isDataForSelectedMonth,
            selectableRows,
            tableData,
            approvalMode: approvalSettings?.paused ? 'Paused' : approvalSettings?.mode,
            canSubmitPayroll,
            sendableRows,
            payrollActionBusy,
            canReviewPayroll,
            canLockPayroll,
            selectedRows,
            lockableIds,
            selectedPendingIds,
            selectedReviewedIds,
          });

  const reloadReviewRows = async () => {
    const requestedContext = previewContext.current;
    const refreshed = await refreshStatus();
    if (refreshed && previewMounted.current && previewContext.current === requestedContext)
      setReviewRefreshFailed(false);
  };
  return {
    permissions,
    month,
    setMonth,
    academicYearId,
    waitingForYear,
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
    canAdjustPayroll: canAdjustPayroll && !activeRow?.isOwnPayroll,
    canViewPayrollAudit,
    otherPendingCount,
    otherReviewedCount: otherReviewed.length,
    clearSelection,
    staffDetails,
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
    commands,
    reviewRefreshFailed,
    payrollActionBusy,
    lock,
    adjustments,
    tdsDecision,
    requestPreview,
    previewButtonLabel,
    retryGeneration,
    retryPreviewLabel,
    registerGuidance,
    reloadReviewRows,
    isDataForSelectedMonth,
    registerBusy,
    hasSelection,
    registerView,
    onShowStaff: canShowStaff ? showStaff : undefined,
    table: {
      preview,
      selectedMonthKey,
      academicYearId,
      selectableRows,
      selectedIds,
      setSelectedEmployeeIds,
      setActiveRow,
      openingTableRows,
      showingOpeningRows,
      previewError,
      registerBodyLoading,
      isDataForSelectedMonth,
      tableData,
      registerBusy,
      registerProgressLabel,
      calculationProgress,
      showReviewsToRepeat: checks.reviewResetCount > 0 || criteria?.reviewState === 'RECHECK',
      showMonthlyGroups: checks.monthlyGroups.length > 0,
      isFiltered: registerView !== 'all',
      reviewAction,
    },
  };
}
export type PayrollTableState = ReturnType<typeof usePayrollWorkbench>['table'];
