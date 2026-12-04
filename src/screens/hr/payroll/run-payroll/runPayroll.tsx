'use client';

import type { Dayjs } from 'dayjs';
import type { RootState } from 'src/redux/store';
import type { IColumn } from 'src/components/customizabaleTable/types';

import dayjs from 'dayjs';
import { LoadingButton } from '@mui/lab';
import { useSelector } from 'react-redux';
import { Label } from 'src/components/label';
import { DatePicker } from '@mui/x-date-pickers';
import { Iconify } from 'src/components/iconify';
import { RouterLink } from 'src/routes/components';
import isSameOrAfter from 'dayjs/plugin/isSameOrAfter';
import { useResponsive } from 'src/hooks/use-responsive';
import isSameOrBefore from 'dayjs/plugin/isSameOrBefore';
import { shikshaMitraToast } from 'src/components/toast';
import { hasGrantedPermission } from 'src/utils/permissions';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { hrPaths, hrPermissions } from 'src/constants/hr-menus';
import ThreeDotsActions from 'src/components/three-dots-actions';
import CustomizableTable from 'src/components/customizabaleTable';
import { formatPayrollCurrency } from 'src/utils/payroll-currency';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { useGetHrAuditEventsQuery } from 'src/redux/hr/hr-policy-api';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { HrSetupLink } from 'src/screens/hr/recovery/hr-setup-controls';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { useHrTableExport } from 'src/screens/hr/hooks/use-hr-table-export';
import { HrAuditValueView } from 'src/screens/hr/components/HrAuditValueView';
import { HrNotice, HrLoadingNotice } from 'src/screens/hr/components/hr-notice';
import React, { useRef, useMemo, useState, useEffect, useCallback } from 'react';
import { DetailGrid, DetailField, DetailSection } from 'src/components/detail-view';
import { PAYROLL_ISSUE_LABELS as ISSUE_LABELS } from 'src/constants/payroll-issues';
import { usePayrollApprovalSettingsQuery } from 'src/redux/runPayroll/payroll-approval-api';
import {
  toHrAuditLabel,
  formatHrAuditText,
  formatHrAuditActor,
  parseHrAuditContext,
  formatHrAuditDateTime,
} from 'src/utils/hr-audit-format';
import {
  Box,
  Card,
  Chip,
  Grid,
  Alert,
  Stack,
  Drawer,
  Avatar,
  Button,
  Tooltip,
  Divider,
  Checkbox,
  Skeleton,
  MenuItem,
  TextField,
  Typography,
  IconButton,
  LinearProgress,
} from '@mui/material';
import {
  useMarkPayrollReviewedMutation,
  useUnmarkPayrollReviewedMutation,
  useGenerateAndLockPayrollMutation,
  useCreatePayrollAdjustmentMutation,
  useUpdatePayrollAdjustmentMutation,
  useDeletePayrollAdjustmentMutation,
} from 'src/redux/runPayroll/runPayrollApi';

import { PayrollApprovalPanel } from './payroll-approval-panel';
import { usePayrollPreviewRun } from './use-payroll-preview-run';
import { SalaryDetailsTableCard } from './salary-details-table-card';
import { DrawerHeader } from '../../policies/components/HRPolicySharedUI';
import { getPayrollMutationErrorMessage } from './run-payroll-error-utils';
import { PayrollRegistrationReadiness } from './payroll-registration-readiness';
import {
  getPayrollAdjustmentSourceLabel,
  isSystemGeneratedPayrollAdjustment,
} from './run-payroll-adjustment-utils';
import {
  payrollIssueOptions,
  payrollStatusOptions,
  getPayrollRegisterQuery,
  getPayrollRegisterFilters,
  payrollRegisterSortFields,
} from './register-table-criteria';

dayjs.extend(isSameOrAfter);
dayjs.extend(isSameOrBefore);

type PayrollStatutoryTrace = {
  CalculationSettings?: {
    EligibilityBasis?: string;
    CalculationBasis?: string;
    WageBasis?: string;
    OverrideReason?: string;
    EvidenceReference?: string;
  };
  EligibilityWages?: number;
  EmployeePercentage?: number;
  EmployerPercentage?: number;
};
const parseStatutoryTrace = (value: unknown): PayrollStatutoryTrace | null => {
  if (typeof value !== 'string') return null;
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
};
type PayrollRow = {
  statutoryTrace: PayrollStatutoryTrace | null;
  id: string;
  employeeName: string;
  employeeIdentifier: string;
  employeeGroup: string;
  totalWorkingDays: number;
  payableDays: number;
  presentDays: number;
  absentDays: number;
  fullGrossSalary: number;
  grossSalary: number;
  additionalEarnings: number;
  totalEarnings: number;
  totalDeduction: number;
  netSalary: number;
  previousMonthNetPay: number | null;
  netPayDelta: number | null;
  netPayDeltaPercent: number | null;
  status: 'PENDING' | 'REVIEWED' | 'SUBMITTED' | 'LOCKED';
  hasPendingSectionReview: boolean;
  issuedWithoutRegisterDetails: boolean;
  reviewedAt?: string | null;
  issueCodes: string[];
  issueSeverity: 'CLEAN' | 'INFO' | 'WARNING' | 'CRITICAL';
  issueFilter: 'CLEAN' | 'HAS_ISSUES' | 'CRITICAL';
  earningComponents: any[];
  deductionComponents: any[];
  employerContributions: any[];
  employerContributionTotal: number;
  employerCost: number;
  compensationRevisionId?: string | null;
  compensationRevisionNumber?: number | null;
  compensationSalaryBasis?: string | null;
  compensationProtectionPolicy?: string | null;
  compensationQuotedAmount?: number | null;
  compensationProtectedAmount?: number | null;
  compensationNormalizedProtectedAmount?: number | null;
  compensationTargetDifference?: number | null;
  payrollAdjustments: any[];
  prorationFactor: number;
  dayCalculationMode: string;
  employeeStateInsuranceRuleId?: string | null;
  employeeStateInsuranceRuleVersion?: number | null;
  employeeStateInsuranceWages: number;
  employeeStateInsuranceCoverageDecision?: string | null;
  employeeStateInsuranceNumber?: string | null;
  employeeStateInsuranceContributionPeriodStart?: string | null;
  employeeStateInsuranceContributionPeriodEnd?: string | null;
  employeeStateInsuranceGovernmentContribution: number;
};

type PayrollReadiness = {
  month: string;
  canPreview: boolean;
  canLock: boolean;
  employeeCount: number;
  snapshotCount: number;
  reviewedCount: number;
  lockedCount: number;
  attendanceFoundCount: number;
  missingAttendanceCount: number;
  missingSalaryStructureCount: number;
  policyConfigurationIssueCount: number;
  blockingIssues: string[];
  recommendedActions: string[];
};

type PayrollPreviewError = {
  message: string;
  errorCode?: string;
  month?: string;
};

const statusColor = {
  PENDING: 'warning',
  REVIEWED: 'info',
  SUBMITTED: 'primary',
  LOCKED: 'success',
} as const;

const PAYROLL_ACTIVITY_PAGE_SIZE = 20;
const EMPTY_PREVIEW_ITEMS: Record<string, unknown>[] = [];

function isAttendanceReviewBlocked(row: Pick<PayrollRow, 'status' | 'issueCodes'>) {
  return row.status === 'PENDING' && row.issueCodes.includes('NO_ATTENDANCE');
}

const formatDelta = (value: number | null, percent: number | null) => {
  if (value === null || value === undefined) return '-';
  const sign = value > 0 ? '+' : '';
  const pct = percent === null || percent === undefined ? '' : ` (${sign}${percent.toFixed(1)}%)`;
  return `${sign}${formatPayrollCurrency(value)}${pct}`;
};

const getPayrollPreviewError = (error: any, fallbackMonth: string): PayrollPreviewError => ({
  message: error?.data?.detail || error?.data?.message || 'Payroll preview could not be prepared.',
  errorCode: error?.data?.errorCode,
  month: error?.data?.data?.month || fallbackMonth,
});

const resolveIssueSeverity = (codes: string[]): PayrollRow['issueSeverity'] => {
  if (!codes.length) return 'CLEAN';
  if (codes.some((code) => (ISSUE_LABELS[code]?.severity ?? 'INFO') === 'CRITICAL'))
    return 'CRITICAL';
  if (codes.some((code) => (ISSUE_LABELS[code]?.severity ?? 'INFO') === 'WARNING'))
    return 'WARNING';
  return 'INFO';
};

const RunPayroll = () => {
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
  const [lockConfirmOpen, setLockConfirmOpen] = useState(false);
  const [sectionOverrideReason, setSectionOverrideReason] = useState('');
  const [sectionOverrideRequired, setSectionOverrideRequired] = useState(false);
  const mutationPending = useRef(false);
  const [lockFeedback, setLockFeedback] = useState<{
    context: string;
    message: string;
    failed: boolean;
  } | null>(null);
  const [readinessDrawerContext, setReadinessDrawerContext] = useState<string | null>(null);
  const [auditContext, setAuditContext] = useState<string | null>(null);
  const auditResultsRef = useRef<HTMLDivElement>(null);
  const [auditPage, setAuditPage] = useState(0);
  const [reviewProgress, setReviewProgress] = useState<{
    context: { key: string };
    action: string;
  } | null>(null);
  const [reviewRefreshFailed, setReviewRefreshFailed] = useState(false);
  const [adjustmentDraft, setAdjustmentDraft] = useState({
    name: '',
    amount: '',
    isEarning: 'true',
    reason: '',
  });
  const [editingAdjustmentId, setEditingAdjustmentId] = useState<string | null>(null);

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
  useEffect(() => {
    setLockConfirmOpen(false);
  }, [approvalSettings?.mode]);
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
  const previewReadiness =
    preview.data?.readiness?.month === selectedMonthKey ? preview.data.readiness : undefined;
  const previewError = preview.error;
  const previewIsGenerated = preview.data?.isGenerated || false;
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
  const auditOpen = auditContext === previewContextKey;
  const previewContext = useRef({ key: previewContextKey });
  if (previewContext.current.key !== previewContextKey) {
    previewContext.current = { key: previewContextKey };
  }
  const renderedPreviewContext = previewContext.current;
  const reviewAction =
    reviewProgress?.context === renderedPreviewContext ? reviewProgress.action : null;
  const { refreshStatus } = preview;
  const reviewPreviewRunId = useRef(preview.requestedRunId);
  reviewPreviewRunId.current = preview.requestedRunId;
  const actionAccess = useRef({ canReviewPayroll, canLockPayroll, canAdjustPayroll, directLockAvailable });
  actionAccess.current = { canReviewPayroll, canLockPayroll, canAdjustPayroll, directLockAvailable };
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
    setAuditContext(null);
    setAuditPage(0);
    setReviewRefreshFailed(false);
    setLockFeedback(null);
  }, [previewContextKey]);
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
  }, [loadPreview, previewBusy, preview.requestedRunId]);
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

  const [markReviewed, { isLoading: markLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useMarkPayrollReviewedMutation,
    popupConfig: { error: false },
  });

  const [unmarkReviewed, { isLoading: unmarkLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUnmarkPayrollReviewedMutation,
    popupConfig: { error: false },
  });

  const [generateAndLockPayroll, { isLoading: lockLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useGenerateAndLockPayrollMutation,
    popupConfig: { error: false },
  });

  const [createAdjustment, { isLoading: createAdjustmentLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useCreatePayrollAdjustmentMutation,
    popupConfig: { error: false },
  });

  const [updateAdjustment, { isLoading: updateAdjustmentLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdatePayrollAdjustmentMutation,
    popupConfig: { error: false },
  });

  const [deleteAdjustment, { isLoading: deleteAdjustmentLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useDeletePayrollAdjustmentMutation,
    popupConfig: { error: false },
  });

  const audit = useGetHrAuditEventsQuery(
    {
      entityType: 'payroll_run',
      payrollMonth: selectedMonthKey,
      academicYearId,
      skipCount: auditPage * PAYROLL_ACTIVITY_PAGE_SIZE,
      maxResultCount: PAYROLL_ACTIVITY_PAGE_SIZE,
    },
    {
      skip: !auditOpen || !selectedMonthKey || !academicYearId || !canViewPayrollAudit,
      refetchOnMountOrArgChange: true,
    }
  );
  const payrollAuditEvents = audit.isError ? undefined : audit.currentData;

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

  const sourceRows = useMemo(
    () => (isDataForSelectedMonth ? previewItems : []),
    [isDataForSelectedMonth, previewItems]
  );

  const tableData: PayrollRow[] = useMemo(
    () =>
      sourceRows.map((item: any) => {
        const totalWorkingDays = Number(item.totalWorkingDays || 0);
        const payableDays = Number(item.payableDays || 0);
        const reviewStatus = item.isLocked ? 'LOCKED' : item.isSubmitted ? 'SUBMITTED' : item.reviewStatus || 'PENDING';

        const issueCodes = item.issueCodes || [];
        const issueSeverity = resolveIssueSeverity(issueCodes);
        return {
          statutoryTrace: parseStatutoryTrace(item.esiCalculationDetailsJson),
          id: item.employeeId,
          employeeName: item.employeeName,
          employeeIdentifier: item.employeeIdentifier,
          employeeGroup: item.isTeaching ? 'Teaching' : 'Non-Teaching',
          totalWorkingDays,
          payableDays,
          presentDays: Number(item.presentDays || 0),
          absentDays: Math.max(0, totalWorkingDays - payableDays),
          fullGrossSalary: Number(item.fullGrossSalary || 0),
          grossSalary: Number(item.grossSalary || 0),
          additionalEarnings: Number(item.additionalEarnings || 0),
          totalEarnings: Number(item.totalEarnings || 0),
          totalDeduction: Number(item.totalDeduction || 0),
          netSalary: Number(item.netPay || 0),
          previousMonthNetPay:
            item.previousMonthNetPay === null || item.previousMonthNetPay === undefined
              ? null
              : Number(item.previousMonthNetPay),
          netPayDelta:
            item.netPayDelta === null || item.netPayDelta === undefined
              ? null
              : Number(item.netPayDelta),
          netPayDeltaPercent:
            item.netPayDeltaPercent === null || item.netPayDeltaPercent === undefined
              ? null
              : Number(item.netPayDeltaPercent),
          status: reviewStatus,
          hasPendingSectionReview: Boolean(item.hasPendingSectionReview),
          issuedWithoutRegisterDetails: Boolean(item.isIssuedWithoutRegisterDetails),
          reviewedAt: item.reviewedAt,
          issueCodes,
          issueSeverity,
          issueFilter:
            issueCodes.length === 0
              ? 'CLEAN'
              : issueSeverity === 'CRITICAL'
                ? 'CRITICAL'
                : 'HAS_ISSUES',
          earningComponents: item.earningComponents || [],
          deductionComponents: item.deductionComponents || [],
          employerContributions: item.employerContributions || [],
          employerContributionTotal: Number(item.employerContributionTotal || 0),
          employerCost: Number(item.employerCost || 0),
          compensationRevisionId: item.compensationRevisionId,
          compensationRevisionNumber: item.compensationRevisionNumber,
          compensationSalaryBasis: item.compensationSalaryBasis,
          compensationProtectionPolicy: item.compensationProtectionPolicy,
          compensationQuotedAmount:
            item.compensationQuotedAmount == null ? null : Number(item.compensationQuotedAmount),
          compensationProtectedAmount:
            item.compensationProtectedAmount == null
              ? null
              : Number(item.compensationProtectedAmount),
          compensationNormalizedProtectedAmount:
            item.compensationNormalizedProtectedAmount == null
              ? null
              : Number(item.compensationNormalizedProtectedAmount),
          compensationTargetDifference:
            item.compensationTargetDifference == null
              ? null
              : Number(item.compensationTargetDifference),
          payrollAdjustments: item.payrollAdjustments || [],
          prorationFactor: Number(item.prorationFactor || 0),
          dayCalculationMode: item.dayCalculationMode || '-',
          employeeStateInsuranceRuleId: item.employeeStateInsuranceRuleId,
          employeeStateInsuranceRuleVersion: item.employeeStateInsuranceRuleVersion,
          employeeStateInsuranceWages: Number(item.employeeStateInsuranceWages || 0),
          employeeStateInsuranceCoverageDecision: item.employeeStateInsuranceCoverageDecision,
          employeeStateInsuranceNumber: item.employeeStateInsuranceNumber,
          employeeStateInsuranceContributionPeriodStart:
            item.employeeStateInsuranceContributionPeriodStart,
          employeeStateInsuranceContributionPeriodEnd:
            item.employeeStateInsuranceContributionPeriodEnd,
          employeeStateInsuranceGovernmentContribution: Number(
            item.employeeStateInsuranceGovernmentContribution || 0
          ),
        };
      }),
    [sourceRows]
  );

  const selectableRows = useMemo(
    () =>
      tableData.filter(
        (row) =>
          row.status !== 'LOCKED' && row.status !== 'SUBMITTED' && !isAttendanceReviewBlocked(row)
      ),
    [tableData]
  );
  const selectedRows = useMemo(
    () => tableData.filter((row) => selectedEmployeeIds.includes(row.id)),
    [selectedEmployeeIds, tableData]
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
  const requiresSectionOverride =
    sectionReview &&
    (sectionOverrideRequired || lockableRows.some((row) => row.hasPendingSectionReview));
  const payrollActionBusy =
    Boolean(reviewAction) ||
    markLoading ||
    unmarkLoading ||
    lockLoading ||
    createAdjustmentLoading ||
    updateAdjustmentLoading ||
    deleteAdjustmentLoading;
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
  const activeRowIsCurrent = Boolean(
    activeRow && tableData.includes(activeRow) && preview.isCurrent
  );
  const activeRowCanAdjust = Boolean(
    activeRowIsCurrent && activeRow?.status === 'REVIEWED' && canAdjustPayroll
  );
  useEffect(() => {
    setSelectedEmployeeIds([]);
    setActiveRow(null);
    setLockConfirmOpen(false);
  }, [selectedMonthKey, academicYearId]);
  useEffect(() => {
    setSelectedEmployeeIds((prev) => {
      const next = prev.filter((id) => selectableRows.some((row) => row.id === id));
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

  useEffect(() => {
    setAdjustmentDraft({ name: '', amount: '', isEarning: 'true', reason: '' });
    setEditingAdjustmentId(null);
  }, [activeRow?.id]);

  // Retain an operation's exact drawer/draft identity, including an away-and-back selection.
  // A completion may only reset the draft that was submitted, never later user input.
  const adjustmentSession = useRef({
    employeeId: activeRow?.id,
    draft: adjustmentDraft,
    editingId: editingAdjustmentId,
  });
  if (
    adjustmentSession.current.employeeId !== activeRow?.id ||
    adjustmentSession.current.draft !== adjustmentDraft ||
    adjustmentSession.current.editingId !== editingAdjustmentId
  ) {
    adjustmentSession.current = {
      employeeId: activeRow?.id,
      draft: adjustmentDraft,
      editingId: editingAdjustmentId,
    };
  }
  const renderedAdjustmentSession = adjustmentSession.current;

  const runReviewMutation = useCallback(
    async (action: 'mark' | 'unmark', employeeIds: string[]) => {
      if (
        !previewMounted.current ||
        previewContext.current !== renderedPreviewContext ||
        !actionAccess.current.canReviewPayroll ||
        !canReviewPayroll ||
        payrollActionBusy ||
        mutationPending.current ||
        !selectedMonthKey ||
        !academicYearId ||
        employeeIds.length === 0 ||
        !preview.isCurrent
      )
        return;
      mutationPending.current = true;
      const requestedContext = previewContext.current;
      const requestedRun = reviewPreviewRunId.current;
      const isCurrentRequest = () =>
        previewMounted.current &&
        previewContext.current === requestedContext &&
        reviewPreviewRunId.current === requestedRun;
      setReviewRefreshFailed(false);
      setReviewProgress({
        context: requestedContext,
        action: action === 'mark' ? 'Marking staff reviewed' : 'Removing staff reviews',
      });
      try {
        const mutation = action === 'mark' ? markReviewed : unmarkReviewed;
        const res = await mutation({
          month: selectedMonthKey,
          academicYearId,
          employeeIds,
          previewRunId: preview.runId,
          operationId: crypto.randomUUID(),
        }).unwrap();
        if (!isCurrentRequest()) return;
        setReviewProgress({ context: requestedContext, action: 'Loading updated payroll rows' });
        const refreshed = await refreshStatus();
        if (!isCurrentRequest()) return;
        setReviewRefreshFailed(!refreshed);
        if (refreshed)
          shikshaMitraToast.success({
            message:
              res?.message ||
              (action === 'mark' ? 'Marked selected rows reviewed.' : 'Removed selected reviews.'),
          });
      } catch (error: unknown) {
        if (!isCurrentRequest()) return;
        shikshaMitraToast.error({ message: getPayrollMutationErrorMessage(error) });
      } finally {
        mutationPending.current = false;
        if (previewMounted.current)
          setReviewProgress((current) => (current?.context === requestedContext ? null : current));
      }
    },
    [
      academicYearId,
      canReviewPayroll,
      payrollActionBusy,
      markReviewed,
      unmarkReviewed,
      refreshStatus,
      preview.isCurrent,
      preview.runId,
      renderedPreviewContext,
      selectedMonthKey,
    ]
  );

  const addPayrollAdjustment = useCallback(async () => {
    if (
      !previewMounted.current ||
      previewContext.current !== renderedPreviewContext ||
      adjustmentSession.current !== renderedAdjustmentSession ||
      !actionAccess.current.canAdjustPayroll
    )
      return;
    if (payrollActionBusy || mutationPending.current) return;
    if (!activeRow || !selectedMonthKey || !academicYearId) return;
    if (!activeRowIsCurrent) return;
    if (!canAdjustPayroll || activeRow.status !== 'REVIEWED') {
      shikshaMitraToast.error({
        message: 'Payroll adjustments are available only for reviewed, unlocked rows.',
      });
      return;
    }
    const amount = Number(adjustmentDraft.amount);
    if (
      !adjustmentDraft.name.trim() ||
      !adjustmentDraft.reason.trim() ||
      !Number.isFinite(amount) ||
      amount <= 0
    ) {
      shikshaMitraToast.error({ message: 'Enter adjustment name, amount, and reason.' });
      return;
    }

    const requestedContext = previewContext.current;
    const requestedSession = adjustmentSession.current;
    const stillCurrent = () =>
      previewMounted.current &&
      previewContext.current === requestedContext &&
      adjustmentSession.current === requestedSession;
    mutationPending.current = true;
    try {
      const payload = {
        month: selectedMonthKey,
        academicYearId,
        employeeId: activeRow.id,
        name: adjustmentDraft.name.trim(),
        amount,
        isEarning: adjustmentDraft.isEarning === 'true',
        reason: adjustmentDraft.reason.trim(),
      };
      if (editingAdjustmentId) {
        await updateAdjustment({ id: editingAdjustmentId, ...payload }).unwrap();
      } else {
        await createAdjustment(payload).unwrap();
      }
      if (!stillCurrent()) return;
      shikshaMitraToast.success({
        message: editingAdjustmentId ? 'Payroll adjustment updated.' : 'Payroll adjustment added.',
      });
      setAdjustmentDraft({ name: '', amount: '', isEarning: 'true', reason: '' });
      setEditingAdjustmentId(null);
      await loadPreview(true);
    } catch (error: any) {
      if (!stillCurrent()) return;
      shikshaMitraToast.error({
        message:
          error?.data?.message ||
          (editingAdjustmentId ? 'Failed to update adjustment.' : 'Failed to add adjustment.'),
      });
    } finally {
      mutationPending.current = false;
    }
  }, [
    activeRow,
    activeRowIsCurrent,
    adjustmentDraft,
    academicYearId,
    canAdjustPayroll,
    createAdjustment,
    editingAdjustmentId,
    loadPreview,
    payrollActionBusy,
    renderedAdjustmentSession,
    renderedPreviewContext,
    selectedMonthKey,
    updateAdjustment,
  ]);

  const removePayrollAdjustment = useCallback(
    async (id: string) => {
      if (
        !previewMounted.current ||
        previewContext.current !== renderedPreviewContext ||
        adjustmentSession.current !== renderedAdjustmentSession ||
        !actionAccess.current.canAdjustPayroll
      )
        return;
      if (payrollActionBusy || mutationPending.current) return;
      if (!activeRowCanAdjust) {
        shikshaMitraToast.error({
          message: 'Payroll adjustments are available only for reviewed, unlocked rows.',
        });
        return;
      }
      const requestedContext = previewContext.current;
      const requestedSession = adjustmentSession.current;
      const stillCurrent = () =>
        previewMounted.current &&
        previewContext.current === requestedContext &&
        adjustmentSession.current === requestedSession;
      mutationPending.current = true;
      try {
        await deleteAdjustment(id).unwrap();
        if (!stillCurrent()) return;
        shikshaMitraToast.success({ message: 'Payroll adjustment removed.' });
        if (editingAdjustmentId === id) {
          setAdjustmentDraft({ name: '', amount: '', isEarning: 'true', reason: '' });
          setEditingAdjustmentId(null);
        }
        await loadPreview(true);
      } catch (error: any) {
        if (!stillCurrent()) return;
        shikshaMitraToast.error({
          message: error?.data?.message || 'Failed to remove adjustment.',
        });
      } finally {
        mutationPending.current = false;
      }
    },
    [
      activeRowCanAdjust,
      deleteAdjustment,
      editingAdjustmentId,
      loadPreview,
      payrollActionBusy,
      renderedAdjustmentSession,
      renderedPreviewContext,
    ]
  );

  const startEditingAdjustment = useCallback(
    (adjustment: any) => {
      if (!activeRowCanAdjust) return;
      if (isSystemGeneratedPayrollAdjustment(adjustment)) {
        shikshaMitraToast.error({
          message: 'System-generated payroll adjustments cannot be edited.',
        });
        return;
      }

      setEditingAdjustmentId(adjustment.id);
      setAdjustmentDraft({
        name: adjustment.name || '',
        amount: String(adjustment.amount ?? ''),
        isEarning: adjustment.isEarning ? 'true' : 'false',
        reason: adjustment.reason || '',
      });
    },
    [activeRowCanAdjust]
  );

  const cancelEditingAdjustment = useCallback(() => {
    setEditingAdjustmentId(null);
    setAdjustmentDraft({ name: '', amount: '', isEarning: 'true', reason: '' });
  }, []);
  const columns: IColumn[] = useMemo(
    () => [
      {
        id: 'checkBox',
        label: '',
        minWidth: 56,
        align: 'center',
        sticky: true,
        isFilter: false,
        isSort: false,
        renderColumn() {
          const isAllSelected =
            selectableRows.length > 0 &&
            selectableRows.every((row) => selectedEmployeeIds.includes(row.id));
          return (
            <Checkbox
              inputProps={{ 'aria-label': 'Select all eligible payroll rows on this page' }}
              disabled={!selectableRows.length}
              checked={isAllSelected}
              indeterminate={
                selectedEmployeeIds.length > 0 &&
                selectableRows.some((row) => selectedEmployeeIds.includes(row.id)) &&
                !isAllSelected
              }
              onChange={(event) =>
                setSelectedEmployeeIds(event.target.checked ? selectableRows.map((row) => row.id) : [])
              }
            />
          );
        },
        render(_value, row) {
          const attendanceBlocked = isAttendanceReviewBlocked(row as PayrollRow);
          const disabled =
            attendanceBlocked || row.status === 'LOCKED' || row.status === 'SUBMITTED';
          return (
            <Checkbox
              inputProps={{ 'aria-label': `Select payroll for ${row.employeeName}` }}
              disabled={disabled}
              checked={selectedEmployeeIds.includes(row.id)}
              onChange={(event) =>
                setSelectedEmployeeIds((prev) =>
                  event.target.checked ? [...prev, row.id] : prev.filter((id) => id !== row.id)
                )
              }
            />
          );
        },
      },
      {
        id: 'employeeName',
        label: 'Staff',
        minWidth: 200,
        align: 'left',
        sticky: true,
        render(value, row) {
          return (
            <Stack direction="row" spacing={1} alignItems="center">
              <Avatar sx={{ width: 32, height: 32 }}>{String(value || '?').slice(0, 1)}</Avatar>
              <Box>
                <Typography
                  component={RouterLink}
                  href={`${hrPaths.employee.list}?employee=${row.id}&tab=leaveBalance`}
                  variant="subtitle2"
                  sx={{
                    color: 'inherit',
                    textDecoration: 'none',
                    '&:hover': {
                      color: 'primary.main',
                      textDecoration: 'underline',
                    },
                  }}
                >
                  {value}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {[row.employeeIdentifier, row.employeeGroup].filter(Boolean).join(' • ')}
                </Typography>
              </Box>
            </Stack>
          );
        },
      },
      {
        id: 'payableDays',
        label: 'Payable days',
        minWidth: 120,
        align: 'center',
        filterType: 'number',
        render(_value, row) {
          if (row.issuedWithoutRegisterDetails) return 'Unavailable';
          const absentDays = Number(row.absentDays || 0);

          return (
            <Stack spacing={0.25} alignItems="center">
              <Typography variant="body2" fontWeight={600} sx={{ whiteSpace: 'nowrap' }}>
                {row.payableDays} / {row.totalWorkingDays}
              </Typography>
              <Typography
                variant="caption"
                color={absentDays > 0 ? 'error.main' : 'success.main'}
                sx={{ lineHeight: 1.2 }}
              >
                {absentDays > 0 ? `${absentDays} absent` : 'Full payable'}
              </Typography>
            </Stack>
          );
        },
      },
      {
        id: 'fullGrossSalary',
        label: 'Full-month gross',
        minWidth: 140,
        defaultHidden: true,
        align: 'right',
        filterType: 'number',
        render: (v, row) =>
          row.issuedWithoutRegisterDetails ? 'Unavailable' : formatPayrollCurrency(v),
      },
      {
        id: 'grossSalary',
        label: 'Gross salary',
        minWidth: 130,
        defaultHidden: true,
        align: 'right',
        filterType: 'number',
        render: (v, row) =>
          row.issuedWithoutRegisterDetails ? 'Unavailable' : formatPayrollCurrency(v),
      },
      {
        id: 'additionalEarnings',
        label: 'Additional earnings',
        minWidth: 140,
        defaultHidden: true,
        align: 'right',
        filterType: 'number',
        render: (v, row) =>
          row.issuedWithoutRegisterDetails ? 'Unavailable' : formatPayrollCurrency(v),
      },
      {
        id: 'totalEarnings',
        label: 'Total earnings',
        minWidth: 125,
        align: 'right',
        filterType: 'number',
        render: (v) => formatPayrollCurrency(v),
      },
      {
        id: 'totalDeduction',
        label: 'Deductions',
        minWidth: 110,
        align: 'right',
        filterType: 'number',
        render: (v) => formatPayrollCurrency(v),
      },
      {
        id: 'netSalary',
        label: 'Net pay',
        minWidth: 115,
        align: 'right',
        filterType: 'number',
        render: (v) => (
          <Typography variant="body2" fontWeight={600}>
            {formatPayrollCurrency(v)}
          </Typography>
        ),
      },
      {
        id: 'previousMonthNetPay',
        label: 'Last month',
        minWidth: 130,
        defaultHidden: true,
        align: 'right',
        filterType: 'number',
        render: (v) => (typeof v === 'number' ? formatPayrollCurrency(v) : '-'),
      },
      {
        id: 'netPayDelta',
        label: 'Variance',
        minWidth: 120,
        align: 'right',
        render(_value, row) {
          const isHighVariance = row.issueCodes?.includes('LARGE_SALARY_VARIANCE');
          return (
            <Typography variant="body2" color={isHighVariance ? 'warning.main' : 'text.primary'}>
              {formatDelta(row.netPayDelta, row.netPayDeltaPercent)}
            </Typography>
          );
        },
      },
      {
        id: 'issueFilter',
        label: 'Issues',
        minWidth: 130,
        align: 'left',
        filterType: 'enum',
        enumOptions: payrollIssueOptions,
        render(_value, row) {
          const issues = row.issueCodes || [];
          if (!issues.length) {
            return <Chip size="small" label="Clear" color="success" variant="outlined" />;
          }

          const state = row.issueSeverity;
          const attendanceMissing = issues.includes('NO_ATTENDANCE');
          const chipColor =
            state === 'CRITICAL' ? 'error' : state === 'WARNING' ? 'warning' : 'info';
          const issueLabels = issues
            .filter((code: string | number) => code !== 'NO_ATTENDANCE')
            .slice(0, 5)
            .map((code: string | number) => ISSUE_LABELS[code]?.label || 'Additional payroll issue')
            .join(', ');

          const chip = (
            <Chip
              size="small"
              color={chipColor}
              variant="outlined"
              tabIndex={attendanceMissing && issueLabels ? 0 : undefined}
              label={
                attendanceMissing
                  ? ISSUE_LABELS.NO_ATTENDANCE.label
                  : `${state === 'CRITICAL' ? 'Critical' : state === 'WARNING' ? 'Warning' : 'Info'} • ${issues.length}`
              }
            />
          );
          return issueLabels ? (
            <Tooltip title={issueLabels} arrow describeChild>
              {chip}
            </Tooltip>
          ) : chip;
        },
      },
      {
        id: 'status',
        label: 'Status',
        minWidth: 145,
        align: 'left',
        filterType: 'enum',
        sticky: true,
        stickyPosition: 'right' as const,
        enumOptions: payrollStatusOptions,
        render(value, row) {
          if (row.hasPendingSectionReview)
            return <Label color="info">Awaiting section review</Label>;
          return (
            <Label variant="soft" color={statusColor[value as keyof typeof statusColor] as any}>
              {payrollStatusOptions.find((option) => option.value === value)?.label ?? value}
            </Label>
          );
        },
      },
      {
        id: 'actions',
        label: 'Action',
        minWidth: 72,
        align: 'center',
        isFilter: false,
        isSort: false,
        sticky: true,
        stickyPosition: 'right',
        render(_value, row) {
          if (row.issuedWithoutRegisterDetails) return 'Unavailable';
          return (
            <ThreeDotsActions
              showViewIcon
              showThreeDots={false}
              handleViewClick={() => setActiveRow(row as PayrollRow)}
            />
          );
        },
      },
    ],
    [selectableRows, selectedEmployeeIds]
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
  const blockingIssues = Array.isArray(previewReadiness?.blockingIssues)
    ? [...new Set(previewReadiness.blockingIssues)]
    : [];
  const readinessChecks = [
    {
      label: 'Attendance',
      count: previewReadiness?.missingAttendanceCount,
      issueCodes: ['NO_ATTENDANCE'],
      readyText: 'No attendance gaps reported.',
      issueText: 'Attendance missing',
    },
    {
      label: 'Salary setup',
      count: previewReadiness?.missingSalaryStructureCount,
      issueCodes: ['MISSING_SALARY_STRUCTURE'],
      readyText: 'No missing salary structures.',
      issueText: 'Salary setup missing',
    },
    {
      label: 'Payroll policies',
      count: previewReadiness?.policyConfigurationIssueCount,
      issueCodes: ['PAYROLL_POLICY_CONFIGURATION', 'ATTENDANCE_SALARY_DEDUCTION_CONFIGURATION'],
      readyText: 'No configuration issues reported.',
      issueText: 'Policy issues',
    },
  ].map((check) => ({
    ...check,
    isAvailable:
      typeof check.count === 'number' && Number.isFinite(check.count) && check.count >= 0,
    needsAttention:
      (check.count ?? 0) > 0 || check.issueCodes.some((code) => blockingIssues.includes(code)),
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
  const summaryCount = (count: number | undefined) =>
    typeof count === 'number' && Number.isFinite(count) && count >= 0
      ? String(count)
      : 'Unavailable';
  const summaryProgress = (count: number | undefined) =>
    summaryCount(count) !== 'Unavailable' &&
    summaryCount(previewReadiness?.employeeCount) !== 'Unavailable'
      ? `${count} / ${previewReadiness?.employeeCount}`
      : 'Unavailable';
  const readinessMetrics = [
    { label: 'Staff', value: summaryCount(previewReadiness?.employeeCount) },
    { label: 'Preview rows', value: summaryCount(previewReadiness?.snapshotCount) },
    { label: 'Reviewed', value: summaryProgress(previewReadiness?.reviewedCount) },
    { label: 'Locked', value: summaryProgress(previewReadiness?.lockedCount) },
    {
      label: 'Net preview',
      value:
        typeof previewReadiness?.netPayTotal === 'number' &&
        Number.isFinite(previewReadiness.netPayTotal)
          ? formatPayrollCurrency(previewReadiness.netPayTotal)
          : 'Unavailable',
    },
  ];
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
          {canViewPayrollAudit ? (
            <LoadingButton
              size="small"
              variant="text"
              disabled={!canInspectPayroll}
              aria-describedby={!canInspectPayroll ? 'payroll-inspection-guidance' : undefined}
              aria-haspopup="dialog"
              aria-expanded={auditOpen}
              startIcon={<Iconify icon="solar:history-linear" />}
              onClick={() => {
                setAuditPage(0);
                setAuditContext(previewContextKey);
              }}
            >
              Payroll activity
            </LoadingButton>
          ) : null}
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
                      disabled={
                        payrollActionBusy ||
                        !preview.isCurrent ||
                        !canLockPayroll ||
                        !lockableIds.length
                      }
                      aria-describedby={registerGuidance ? 'payroll-lock-explanation' : undefined}
                      startIcon={<Iconify icon="solar:lock-bold" />}
                      onClick={() => {
                        if (!preview.isCurrent) return;
                        setSectionOverrideRequired(false);
                        setSectionOverrideReason('');
                        setLockFeedback(null);
                        setLockConfirmOpen(true);
                      }}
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
            {!lockConfirmOpen && lockFeedback?.context === previewContextKey && (
              <HrNotice severity={lockFeedback.failed ? 'warning' : 'error'}>
                {lockFeedback.message}
              </HrNotice>
            )}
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

          <Drawer
            anchor="right"
            open={readinessOpen}
            onClose={() => setReadinessDrawerContext(null)}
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
                subtitle={`${month.format('MMMM YYYY')} • ${currentYear?.name || 'Select year'}`}
                onClose={() => setReadinessDrawerContext(null)}
              />
              <Divider />
              <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', p: 2 }}>
                <Stack spacing={2}>
                  <Box>
                    <Label
                      color={monthStatus.color}
                      role="status"
                      aria-live="polite"
                      aria-atomic="true"
                    >
                      {monthStatus.label}
                    </Label>
                    {previewReadiness &&
                    (preview.isPreparing || preview.isStale || previewError) ? (
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{ display: 'block', mt: 1 }}
                      >
                        {preview.isPreparing
                          ? 'Showing the last completed preview while preparing results.'
                          : 'These checks are from the last completed preview.'}
                      </Typography>
                    ) : null}
                  </Box>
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
                            {preview.isPreparing && !previewReadiness ? (
                              <Skeleton width={180} />
                            ) : (
                              <Typography variant="body2" color="text.secondary">
                                {!check.isAvailable
                                  ? 'Unavailable'
                                  : check.needsAttention
                                    ? check.count
                                      ? `${check.count} staff need attention.`
                                      : 'This check needs attention.'
                                    : check.readyText}
                              </Typography>
                            )}
                            {check.label === 'Attendance' ? (
                              <HrSetupLink setup="attendance" />
                            ) : null}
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
                          <Typography component="li" variant="body2" key={code}>
                            {ISSUE_LABELS[code]?.label ||
                              (code === 'NO_WORKING_DAYS'
                                ? 'No working days configured'
                                : 'Another payroll check needs attention')}
                          </Typography>
                        ))}
                        {previewReadiness?.canPreview === false ? (
                          <Typography component="li" variant="body2">
                            Payroll preview is unavailable for this month.
                          </Typography>
                        ) : null}
                      </Stack>
                    </Box>
                  ) : null}
                  <PayrollRegistrationReadiness
                    key={previewContextKey}
                    month={academicYearId && month.isValid() ? selectedMonthKey : null}
                  />
                  <Box component="section" aria-label="Preview summary">
                    <Typography variant="subtitle2" sx={{ mb: 1 }}>
                      Preview summary
                    </Typography>
                    <Box component="dl" sx={{ m: 0 }}>
                      {readinessMetrics.map(({ label, value }) => (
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
                            {preview.isPreparing && !previewReadiness ? (
                              <Skeleton width={56} />
                            ) : (
                              value
                            )}
                          </Typography>
                        </Stack>
                      ))}
                    </Box>
                  </Box>
                </Stack>
              </Box>
            </Stack>
          </Drawer>

          <Drawer
            anchor="right"
            open={Boolean(activeRow)}
            onClose={() => setActiveRow(null)}
            PaperProps={{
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
                  onClose={() => setActiveRow(null)}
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
                        <DetailField
                          label="Net pay"
                          value={formatPayrollCurrency(activeRow.netSalary)}
                        />
                        {activeRow.reviewedAt && (
                          <DetailField
                            label="Reviewed at"
                            value={formatHrAuditDateTime(activeRow.reviewedAt)}
                          />
                        )}
                      </DetailGrid>
                    </DetailSection>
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
                                      <Box component="span">
                                        {ISSUE_LABELS[code]?.label || code}
                                      </Box>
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
                        </Stack>
                      )}
                    </DetailSection>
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
                        <DetailField
                          label="Day calculation rule"
                          value={activeRow.dayCalculationMode}
                        />
                      </DetailGrid>
                    </DetailSection>
                    {activeRow.compensationRevisionId ? (
                      <Card variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
                        <Stack
                          direction="row"
                          justifyContent="space-between"
                          alignItems="flex-start"
                          gap={1}
                        >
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
                              activeRow.compensationProtectionPolicy
                                ?.replaceAll('_', ' ')
                                .toLowerCase() || 'Protected'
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
                              {activeRow.compensationSalaryBasis
                                ?.replaceAll('_', ' ')
                                .toLowerCase() || '-'}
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
                              {formatPayrollCurrency(
                                activeRow.compensationNormalizedProtectedAmount || 0
                              )}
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
                    ) : null}
                    {activeRow.employeeStateInsuranceRuleId ? (
                      <Card variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
                        <Stack
                          direction="row"
                          justifyContent="space-between"
                          alignItems="flex-start"
                          gap={1}
                        >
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
                              activeRow.employeeStateInsuranceCoverageDecision ===
                              'ABOVE_WAGE_CEILING'
                                ? 'default'
                                : 'info'
                            }
                            label={
                              activeRow.employeeStateInsuranceCoverageDecision
                                ?.replaceAll('_', ' ')
                                .toLowerCase() || 'Evaluated'
                            }
                            sx={{ textTransform: 'capitalize' }}
                          />
                        </Stack>
                        <Grid container spacing={1.25} sx={{ mt: 0.75 }}>
                          <Grid size={{ xs: 6 }}>
                            <Typography variant="caption" color="text.secondary">
                              Statutory Wages
                            </Typography>
                            <Typography
                              variant="body2"
                              fontWeight={700}
                              sx={{ fontVariantNumeric: 'tabular-nums' }}
                            >
                              {formatPayrollCurrency(activeRow.employeeStateInsuranceWages)}
                            </Typography>
                          </Grid>
                          {activeRow.employeeStateInsuranceGovernmentContribution > 0 ? (
                            <Grid size={{ xs: 6 }}>
                              <Typography variant="caption" color="text.secondary">
                                Government Contribution
                              </Typography>
                              <Typography variant="body2" fontWeight={700}>
                                {formatPayrollCurrency(
                                  activeRow.employeeStateInsuranceGovernmentContribution
                                )}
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
                            <Typography
                              variant="body2"
                              fontWeight={700}
                              sx={{ overflowWrap: 'anywhere' }}
                            >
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
                    ) : null}
                    <Card variant="outlined" sx={{ p: { xs: 1, sm: 1.25 } }}>
                      <Stack spacing={{ xs: 1, sm: 1.25 }}>
                        <Stack direction="row" alignItems="center" justifyContent="space-between">
                          <Typography variant="subtitle2">Payroll-only adjustments</Typography>
                          <Chip
                            size="small"
                            label={`${activeRow.payrollAdjustments.length}`}
                            variant="outlined"
                          />
                        </Stack>
                        {activeRow.payrollAdjustments.length ? (
                          <Stack spacing={0.75}>
                            {activeRow.payrollAdjustments.map((adjustment) => {
                              const isSystemGenerated =
                                isSystemGeneratedPayrollAdjustment(adjustment);
                              const sourceLabel = getPayrollAdjustmentSourceLabel(adjustment);

                              return (
                                <Stack
                                  key={adjustment.id}
                                  direction="row"
                                  alignItems="center"
                                  justifyContent="space-between"
                                  spacing={1}
                                  sx={{ minWidth: 0 }}
                                >
                                  <Box sx={{ minWidth: 0, flex: 1 }}>
                                    <Stack
                                      direction="row"
                                      spacing={0.75}
                                      alignItems="center"
                                      sx={{ minWidth: 0 }}
                                    >
                                      <Typography variant="body2" fontWeight={600} noWrap>
                                        {adjustment.name}
                                      </Typography>
                                      {isSystemGenerated ? (
                                        <Chip
                                          size="small"
                                          label={sourceLabel}
                                          color="warning"
                                          variant="outlined"
                                        />
                                      ) : null}
                                    </Stack>
                                    <Typography variant="caption" color="text.secondary" noWrap>
                                      {adjustment.reason}
                                    </Typography>
                                  </Box>
                                  <Stack
                                    direction="row"
                                    alignItems="center"
                                    spacing={0.5}
                                    sx={{ flexShrink: 0, minWidth: 0 }}
                                  >
                                    <Chip
                                      size="small"
                                      color={adjustment.isEarning ? 'success' : 'error'}
                                      variant="outlined"
                                      label={`${adjustment.isEarning ? '+' : '-'}${formatPayrollCurrency(adjustment.amount)}`}
                                      sx={{
                                        maxWidth: { xs: 140, sm: 180 },
                                        '& .MuiChip-label': {
                                          overflow: 'hidden',
                                          textOverflow: 'ellipsis',
                                        },
                                      }}
                                    />
                                    {activeRowCanAdjust ? (
                                      <>
                                        <Tooltip
                                          title={
                                            isSystemGenerated
                                              ? 'System-generated adjustment'
                                              : 'Edit adjustment'
                                          }
                                        >
                                          <span>
                                            <IconButton
                                              size="small"
                                              aria-label="Edit adjustment"
                                              disabled={
                                                isSystemGenerated ||
                                                updateAdjustmentLoading ||
                                                deleteAdjustmentLoading
                                              }
                                              onClick={() => startEditingAdjustment(adjustment)}
                                            >
                                              <Iconify icon="solar:pen-linear" width={16} />
                                            </IconButton>
                                          </span>
                                        </Tooltip>
                                        <Tooltip
                                          title={
                                            isSystemGenerated
                                              ? 'System-generated adjustment'
                                              : 'Remove adjustment'
                                          }
                                        >
                                          <span>
                                            <IconButton
                                              size="small"
                                              aria-label="Remove adjustment"
                                              disabled={
                                                isSystemGenerated || deleteAdjustmentLoading
                                              }
                                              onClick={() => removePayrollAdjustment(adjustment.id)}
                                            >
                                              <Iconify
                                                icon="solar:trash-bin-trash-linear"
                                                width={16}
                                              />
                                            </IconButton>
                                          </span>
                                        </Tooltip>
                                      </>
                                    ) : null}
                                  </Stack>
                                </Stack>
                              );
                            })}
                          </Stack>
                        ) : (
                          <Typography variant="caption" color="text.secondary">
                            No payroll-only adjustments.
                          </Typography>
                        )}
                        {!activeRowIsCurrent ? (
                          <Typography variant="caption" color="text.secondary">
                            Adjustments require this employee&apos;s current preview row to be
                            loaded.
                          </Typography>
                        ) : null}
                        {activeRow.status === 'LOCKED' ? (
                          <Typography variant="caption" color="text.secondary">
                            Locked payroll rows cannot be adjusted.
                          </Typography>
                        ) : activeRow.status !== 'REVIEWED' ? (
                          <Typography variant="caption" color="text.secondary">
                            Mark this payroll row reviewed before adding payroll-only adjustments.
                          </Typography>
                        ) : !canAdjustPayroll ? (
                          <Typography variant="caption" color="text.secondary">
                            You do not have permission to change payroll-only adjustments.
                          </Typography>
                        ) : (
                          <Grid container spacing={1}>
                            <Grid size={{ xs: 12, sm: 5 }}>
                              <TextField
                                fullWidth
                                size="small"
                                label="Name"
                                value={adjustmentDraft.name}
                                onChange={(event) =>
                                  setAdjustmentDraft((prev) => ({
                                    ...prev,
                                    name: event.target.value,
                                  }))
                                }
                              />
                            </Grid>
                            <Grid size={{ xs: 6, sm: 3 }}>
                              <TextField
                                select
                                fullWidth
                                size="small"
                                label="Type"
                                value={adjustmentDraft.isEarning}
                                onChange={(event) =>
                                  setAdjustmentDraft((prev) => ({
                                    ...prev,
                                    isEarning: event.target.value,
                                  }))
                                }
                              >
                                <MenuItem value="true">Earning</MenuItem>
                                <MenuItem value="false">Deduction</MenuItem>
                              </TextField>
                            </Grid>
                            <Grid size={{ xs: 6, sm: 4 }}>
                              <TextField
                                fullWidth
                                size="small"
                                type="number"
                                label="Amount"
                                value={adjustmentDraft.amount}
                                onChange={(event) =>
                                  setAdjustmentDraft((prev) => ({
                                    ...prev,
                                    amount: event.target.value,
                                  }))
                                }
                              />
                            </Grid>
                            <Grid size={12}>
                              <TextField
                                fullWidth
                                size="small"
                                label="Reason"
                                value={adjustmentDraft.reason}
                                onChange={(event) =>
                                  setAdjustmentDraft((prev) => ({
                                    ...prev,
                                    reason: event.target.value,
                                  }))
                                }
                              />
                            </Grid>
                            <Grid size={12}>
                              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
                                <LoadingButton
                                  size="small"
                                  variant="contained"
                                  loading={createAdjustmentLoading || updateAdjustmentLoading}
                                  disabled={!activeRowCanAdjust}
                                  startIcon={
                                    <Iconify
                                      icon={
                                        editingAdjustmentId
                                          ? 'solar:diskette-bold'
                                          : 'solar:add-circle-bold'
                                      }
                                    />
                                  }
                                  onClick={addPayrollAdjustment}
                                  sx={{ width: { xs: '100%', sm: 'auto' } }}
                                >
                                  {editingAdjustmentId ? 'Save adjustment' : 'Add adjustment'}
                                </LoadingButton>
                                {editingAdjustmentId ? (
                                  <LoadingButton
                                    size="small"
                                    variant="outlined"
                                    onClick={cancelEditingAdjustment}
                                    sx={{ width: { xs: '100%', sm: 'auto' } }}
                                  >
                                    Cancel
                                  </LoadingButton>
                                ) : null}
                              </Stack>
                            </Grid>
                          </Grid>
                        )}
                      </Stack>
                    </Card>
                    <SalaryDetailsTableCard
                      title="Earnings"
                      subheader="Payroll preview earnings"
                      icon="solar:hand-money-linear"
                      data={activeRow.earningComponents}
                      tableId="payroll-workbench-earnings"
                      nameColumnLabel="Earning"
                      noDataText="No earnings found"
                    />
                    <SalaryDetailsTableCard
                      title="Deductions"
                      subheader="Payroll preview deductions"
                      icon="solar:minus-circle-linear"
                      data={activeRow.deductionComponents}
                      tableId="payroll-workbench-deductions"
                      nameColumnLabel="Deduction"
                      noDataText="No deductions found"
                    />
                    {activeRow.employerContributions.length ? (
                      <SalaryDetailsTableCard
                        title="Employer Contributions"
                        subheader={`Additional employer cost: ${formatPayrollCurrency(activeRow.employerContributionTotal)}`}
                        icon="solar:buildings-2-linear"
                        data={activeRow.employerContributions}
                        tableId="payroll-workbench-employer-contributions"
                        nameColumnLabel="Contribution"
                        noDataText="No employer contributions found"
                      />
                    ) : null}
                  </Stack>
                </Box>
              </Stack>
            ) : null}
          </Drawer>

          <Drawer
            anchor="right"
            open={auditOpen}
            onClose={() => setAuditContext(null)}
            slotProps={{
              paper: {
                'aria-label': 'Payroll Activity',
                sx: { width: { xs: '100%', sm: 'min(760px, 92vw)' } },
              },
            }}
          >
            <Stack sx={{ height: '100%', minHeight: 0 }}>
              <DrawerHeader
                title="Payroll Activity"
                subtitle={month.format('MMMM YYYY')}
                helpText="See who reviewed, removed reviews, or locked payroll this month."
                onClose={() => setAuditContext(null)}
              />

              <Divider />
              <Stack
                spacing={1}
                sx={{ p: 2, flex: 1, minHeight: 0, overflow: 'auto' }}
                ref={auditResultsRef}
                tabIndex={-1}
                aria-busy={audit.isFetching}
              >
                {!canViewPayrollAudit ? (
                  <Alert severity="warning">
                    You do not have permission to view payroll audit events.
                  </Alert>
                ) : audit.isError ? (
                  <Alert
                    severity="error"
                    action={
                      <Button size="small" onClick={() => audit.refetch()}>
                        Retry
                      </Button>
                    }
                  >
                    {audit.error && 'status' in audit.error && audit.error.status === 403
                      ? 'Payroll activity requires school-wide HR access.'
                      : 'Payroll activity could not be loaded.'}
                  </Alert>
                ) : audit.isFetching && !payrollAuditEvents ? (
                  <HrLoadingNotice>Loading payroll activity...</HrLoadingNotice>
                ) : payrollAuditEvents?.items?.length ? (
                  payrollAuditEvents.items.map((event) => {
                    const context = parseHrAuditContext(event.contextJson);
                    return (
                      <Card key={event.id} variant="outlined" sx={{ p: 1.25 }}>
                        <Stack spacing={0.75}>
                          <Stack
                            direction="row"
                            spacing={1}
                            alignItems="center"
                            flexWrap="wrap"
                            useFlexGap
                          >
                            <Chip
                              size="small"
                              label={event.actionLabel || toHrAuditLabel(event.action)}
                              variant="outlined"
                            />
                            <Typography variant="caption" color="text.secondary">
                              {formatHrAuditDateTime(event.occurredAt, event.occurredAtDisplay)}
                            </Typography>
                          </Stack>
                          <Typography variant="body2" fontWeight={600}>
                            {formatHrAuditText(event.summary)}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            Actor:{' '}
                            {formatHrAuditActor(
                              event.actorDisplayName ||
                                event.actorNameSnapshot ||
                                event.actorUserId,
                              'System'
                            )}
                          </Typography>
                          {context ? (
                            <Stack spacing={0.75}>
                              {Object.entries(context)
                                .slice(0, 8)
                                .map(([key, value]) => (
                                  <Box
                                    key={key}
                                    sx={{
                                      p: 0.75,
                                      border: '1px solid',
                                      borderColor: 'divider',
                                      borderRadius: 1,
                                    }}
                                  >
                                    <HrAuditValueView
                                      value={value}
                                      label={toHrAuditLabel(key)}
                                      dense
                                    />
                                  </Box>
                                ))}
                            </Stack>
                          ) : null}
                        </Stack>
                      </Card>
                    );
                  })
                ) : (
                  <HrNotice severity="info">
                    No payroll activity has been recorded for this month.
                  </HrNotice>
                )}
              </Stack>
              {Boolean(
                payrollAuditEvents?.totalCount &&
                (payrollAuditEvents.totalCount > PAYROLL_ACTIVITY_PAGE_SIZE || auditPage > 0)
              ) && (
                <Stack
                  direction="row"
                  spacing={1}
                  justifyContent="flex-end"
                  alignItems="center"
                  sx={{ p: 2 }}
                >
                  <Button
                    size="small"
                    disabled={auditPage === 0 || audit.isFetching}
                    onClick={() => {
                      auditResultsRef.current?.focus();
                      setAuditPage(auditPage - 1);
                    }}
                  >
                    Previous
                  </Button>
                  <Typography variant="caption">Page {auditPage + 1}</Typography>
                  <Button
                    size="small"
                    disabled={
                      audit.isFetching ||
                      (auditPage + 1) * PAYROLL_ACTIVITY_PAGE_SIZE >=
                        (payrollAuditEvents?.totalCount ?? 0)
                    }
                    onClick={() => {
                      auditResultsRef.current?.focus();
                      setAuditPage(auditPage + 1);
                    }}
                  >
                    Next
                  </Button>
                </Stack>
              )}
            </Stack>
          </Drawer>

          <ConfirmDialog
            open={lockConfirmOpen}
            onClose={() => {
              if (!lockLoading) setLockConfirmOpen(false);
            }}
            disableCancel={lockLoading}
            disableBackdropClick={lockLoading}
            disableEscapeKeyDown={lockLoading}
            title="Lock Reviewed Payroll Rows"
            icon="warning"
            content={
              <Stack spacing={2}>
                <Typography variant="body2">
                  This will finalize salary slips for <strong>{lockableIds.length}</strong> reviewed
                  row(s) in <strong>{month?.format('MMMM YYYY')}</strong>. Unreviewed rows will remain
                  pending.
                </Typography>
                {sectionReview && (
                  <TextField
                    label="Section review override reason"
                    value={sectionOverrideReason}
                    onChange={(event) => setSectionOverrideReason(event.target.value)}
                    fullWidth
                    multiline
                    minRows={2}
                    required={requiresSectionOverride}
                    error={requiresSectionOverride && !sectionOverrideReason.trim()}
                    helperText={requiresSectionOverride
                      ? 'Enter a reason to lock payroll with an outstanding or returned section review.'
                      : 'Required when overriding an outstanding or returned section review.'}
                    slotProps={{ htmlInput: { maxLength: 500 } }}
                  />
                )}
                {lockFeedback?.context === previewContextKey && (
                  <HrNotice severity="error">{lockFeedback.message}</HrNotice>
                )}
              </Stack>
            }
            action={
              <LoadingButton
                size="small"
                variant="contained"
                color="error"
                loading={lockLoading}
                disabled={
                  payrollActionBusy ||
                  !directLockAvailable ||
                  !lockableIds.length ||
                  !canLockPayroll ||
                  (requiresSectionOverride && !sectionOverrideReason.trim()) ||
                  !preview.isCurrent
                }
                onClick={async () => {
                  if (
                    !previewMounted.current ||
                    previewContext.current !== renderedPreviewContext ||
                    !actionAccess.current.canLockPayroll ||
                    !actionAccess.current.directLockAvailable ||
                    !selectedMonthKey ||
                    payrollActionBusy ||
                    mutationPending.current ||
                    !academicYearId ||
                    !lockableIds.length ||
                    !canLockPayroll ||
                    (requiresSectionOverride && !sectionOverrideReason.trim()) ||
                    !preview.isCurrent
                  )
                    return;
                  mutationPending.current = true;
                  setLockFeedback(null);
                  const requestedContext = previewContext.current;
                  try {
                    const res = await generateAndLockPayroll({
                      month: selectedMonthKey,
                      academicYearId,
                      employeeIds: lockableIds,
                      previewRunId: preview.runId,
                      sectionReviewOverrideReason: sectionReview ? sectionOverrideReason.trim() || undefined : undefined,
                    }).unwrap();
                    if (!previewMounted.current || previewContext.current !== requestedContext)
                      return;
                    const hasFailures = Number(res?.employeesFailed) > 0;
                    if (hasFailures) {
                      setLockFeedback({
                        context: previewContextKey,
                        failed: true,
                        message: `${Number(res?.employeesProcessed) || 0} staff payrolls locked; ${Number(res.employeesFailed)} could not be locked. Review the remaining rows and retry. Issued payslips are available for successfully locked staff.`,
                      });
                    } else {
                      setLockFeedback(null);
                      shikshaMitraToast.success({
                        message:
                          res?.message ||
                          'Payroll locked successfully. Issued payslips are now available.',
                      });
                    }
                    setLockConfirmOpen(false);
                    if (!hasFailures) setSelectedEmployeeIds([]);
                    await loadPreview();
                  } catch (error: unknown) {
                    if (!previewMounted.current || previewContext.current !== requestedContext)
                      return;
                    if (sectionReview && parseApiProblemDetail(error).errorCode === 'PAYROLL_SECTION_REVIEW_OVERRIDE_REQUIRED') {
                      setSectionOverrideRequired(true);
                      return;
                    }
                    setLockFeedback({
                      context: previewContextKey,
                      failed: false,
                      message: getPayrollMutationErrorMessage(error),
                    });
                  } finally {
                    mutationPending.current = false;
                  }
                }}
              >
                {sectionReview ? 'Lock reviewed payroll' : 'Yes, lock reviewed'}
              </LoadingButton>
            }
          />
        </Stack>
      </Box>
    </Box>
  );
};

export default RunPayroll;
