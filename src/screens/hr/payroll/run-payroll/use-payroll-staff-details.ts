import type { PayrollPreviewPage } from 'src/redux/runPayroll/payroll-preview-run-api';

import { useMemo, useState, useEffect, useCallback } from 'react';
import { usePayrollRegisterDetailQuery } from 'src/redux/runPayroll/payroll-preview-run-api';

import { toPayrollRow } from './payroll-register-mapping';

import type { PayrollRow } from './payroll-register-row';
import type { usePayrollPreviewRun } from './use-payroll-preview-run';

type Selection = { row: PayrollRow; period: string; drawerId: string };

function matchingDetail(
  page: PayrollPreviewPage | undefined,
  selected: PayrollRow,
  previewRunId: string | null,
  month: string,
  academicYearId: string
) {
  const run = page?.previewLookup?.currentRun;
  if (
    !page ||
    page.previewRunId !== previewRunId ||
    page.readiness?.month !== month ||
    (run && (run.month !== month || run.academicYearId !== academicYearId)) ||
    page.totalCount !== 1 ||
    page.items?.length !== 1 ||
    page.items[0]?.employeeId !== selected.id
  )
    return null;

  // Check the wire values before mapping. Missing amounts must not turn into displayed zeroes.
  const [item] = page.items;
  if (
    item.employeeIdentifier !== selected.employeeIdentifier ||
    item.fullGrossSalary !== selected.fullGrossSalary ||
    item.grossSalary !== selected.grossSalary ||
    item.additionalEarnings !== selected.additionalEarnings ||
    item.totalEarnings !== selected.totalEarnings ||
    item.totalDeduction !== selected.totalDeduction ||
    item.netPay !== selected.netSalary ||
    item.payableDays !== selected.payableDays ||
    item.totalWorkingDays !== selected.totalWorkingDays ||
    !Array.isArray(item.payrollAdjustments)
  )
    return null;

  // Reviews, claims and issued slips can change without changing the preview ID.
  const row = toPayrollRow(item);
  if (
    row.status !== selected.status ||
    row.hasPendingSectionReview !== selected.hasPendingSectionReview ||
    row.hasPayrollAdjustments !== selected.hasPayrollAdjustments ||
    row.issuedWithoutRegisterDetails ||
    row.issueCodes.join() !== selected.issueCodes.join()
  )
    return null;
  return row;
}

export function usePayrollStaffDetails(
  rows: PayrollRow[],
  preview: ReturnType<typeof usePayrollPreviewRun>,
  month: string,
  academicYearId: string
) {
  const period = `${academicYearId}:${month}`;
  const [selection, setSelection] = useState<Selection | null>(null);
  useEffect(() => setSelection(null), [period]);
  const setActiveRow = useCallback(
    (row: PayrollRow | null) => {
      setSelection(row ? { row, period, drawerId: crypto.randomUUID() } : null);
    },
    [period]
  );
  const active = selection?.period === period ? selection : null;
  const visible = active && rows.find((row) => row.id === active.row.id);
  const selected = visible ?? active?.row ?? null;
  const previewRunId = preview.data?.previewRunId ?? null;
  const requestDetails = Boolean(visible?.requiresDetails && month && academicYearId);
  const detail = usePayrollRegisterDetailQuery(
    {
      month,
      academicYearId,
      employeeId: selected?.id ?? '',
      previewRunId,
      drawerId: active?.drawerId ?? '',
    },
    { skip: !requestDetails, refetchOnFocus: true }
  );
  const loading = requestDetails && (detail.isFetching || detail.isUninitialized);
  const failed = requestDetails && detail.isError;
  const page = requestDetails && !loading && !failed ? detail.currentData : undefined;
  const row = useMemo(
    () =>
      selected?.requiresDetails
        ? matchingDetail(page, selected, previewRunId, month, academicYearId)
        : selected,
    [selected, page, previewRunId, month, academicYearId]
  );

  return {
    selected,
    setActiveRow,
    row,
    loading,
    failed,
    retry: detail.refetch,
    reloadRegister: () => {
      setActiveRow(null);
      return preview.refreshStatus();
    },
    isCurrent: Boolean(visible && row && preview.isCurrent && (!visible.requiresDetails || page?.isCurrent)),
  };
}
