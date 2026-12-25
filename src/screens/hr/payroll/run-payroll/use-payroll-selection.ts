import type { SetStateAction } from 'react';
import type { RootState } from 'src/redux/store';

import { useSelector } from 'react-redux';
import { shikshaMitraToast } from 'src/components/toast';
import { useMemo, useState, useEffect, useCallback } from 'react';

import type { PayrollRow } from './payroll-register-row';
import type { usePayrollPreviewRun } from './use-payroll-preview-run';

export const reviewLimit = 500;

type SelectedStaff = Pick<PayrollRow, 'id' | 'netSalary' | 'employeeName' | 'employeeIdentifier'>;
type Selection = {
  scope: string;
  page: number;
  pageIds: string[];
  pending: string[];
  reviewed: SelectedStaff[];
};
const emptyIds: string[] = [];
const emptyStaff: SelectedStaff[] = [];

export const isReadyForSubmission = (row: PayrollRow) =>
  row.status === 'REVIEWED' && !row.hasPendingSectionReview && row.issueSeverity !== 'CRITICAL';

// Combined submission carries explicitly selected reviewed staff across pages of one preview.
// Lock and unmark always use freshly loaded rows from the visible page.
export function usePayrollSelection(
  preview: ReturnType<typeof usePayrollPreviewRun>,
  period: string,
  canReview: boolean,
  rows: PayrollRow[],
  selectableRows: PayrollRow[],
  combinedVersion?: number
) {
  const user = useSelector((state: RootState) => state.auth.user);
  const scope = JSON.stringify([
    user?.tenantid,
    user?.sub,
    period,
    preview.requestedRunId,
    preview.pageSize,
    preview.searchInput,
    preview.registerCriteria,
    combinedVersion,
  ]);
  const [selection, setSelection] = useState<Selection | null>(null);
  const active = selection?.scope === scope ? selection : null;
  useEffect(() => {
    setSelection((current) => (current?.scope === scope ? current : null));
  }, [scope]);
  const { page } = preview;
  // Keep current-page controls available under independent lock permission.
  useEffect(() => {
    if (!canReview || preview.isStale) {
      setSelection((current) =>
        current && (current.pending.length || (preview.isStale && current.reviewed.length))
          ? { ...current, pending: [], reviewed: preview.isStale ? [] : current.reviewed }
          : current
      );
    }
  }, [canReview, preview.isStale]);
  useEffect(() => {
    if (
      preview.fetching ||
      !preview.isCurrent ||
      (!active?.pending.length && !active?.reviewed.length)
    )
      return;
    const visible = new Set(rows.map((row) => row.id));
    const eligible = new Set(
      selectableRows.filter((row) => row.status === 'PENDING').map((row) => row.id)
    );
    setSelection((current) => {
      if (current?.scope !== scope) return current;
      const pending = current.pending.filter((id) => !visible.has(id) || eligible.has(id));
      const reviewed = current.reviewed.filter(
        ({ id }) =>
          !visible.has(id) ||
          selectableRows.some((row) => row.id === id && isReadyForSubmission(row))
      );
      return pending.length === current.pending.length &&
        reviewed.length === current.reviewed.length
        ? current
        : { ...current, pending, reviewed };
    });
  }, [
    preview.fetching,
    preview.isCurrent,
    active?.pending.length,
    active?.reviewed.length,
    rows,
    selectableRows,
    scope,
  ]);
  const pageIds = active?.page === page ? active.pageIds : (active?.pending ?? emptyIds);
  const selectedRows = useMemo(() => {
    const ids = new Set(pageIds);
    const reviewed = new Set(active?.reviewed.map(({ id }) => id));
    return selectableRows.filter(
      (row) =>
        (ids.has(row.id) && (active?.page === page || row.status === 'PENDING')) ||
        (reviewed.has(row.id) && isReadyForSubmission(row))
    );
  }, [pageIds, selectableRows, active, page]);
  const selectedIds = useMemo(() => new Set(selectedRows.map((row) => row.id)), [selectedRows]);
  const otherPending = useMemo(() => {
    const visible = new Set(rows.map((row) => row.id));
    if (!canReview || preview.isStale) return emptyIds;
    return active?.pending.filter((id) => !visible.has(id)) ?? emptyIds;
  }, [rows, active, canReview, preview.isStale]);
  const selectedPendingIds = [
    ...otherPending,
    ...selectedRows.filter((row) => row.status === 'PENDING').map((row) => row.id),
  ];
  const otherReviewed = useMemo(() => {
    if (combinedVersion === undefined || preview.isStale) return emptyStaff;
    const visible = new Set(rows.map((row) => row.id));
    return active?.reviewed.filter(({ id }) => !visible.has(id)) ?? emptyStaff;
  }, [combinedVersion, preview.isStale, rows, active]);
  const setSelectedEmployeeIds = useCallback(
    (action: SetStateAction<string[]>) => {
      const ids = typeof action === 'function' ? action([...selectedIds]) : action;
      const current = new Set(ids);
      const pending = canReview
        ? [
            ...otherPending,
            ...selectableRows
              .filter((row) => current.has(row.id) && row.status === 'PENDING')
              .map((row) => row.id),
          ]
        : [];
      if (pending.length > reviewLimit) {
        shikshaMitraToast.warning({
          message:
            'Select up to 500 pending staff per review. Mark or clear the current selection first.',
        });
        return;
      }
      const reviewed =
        combinedVersion === undefined
          ? []
          : [
              ...otherReviewed,
              ...selectableRows
                .filter((row) => current.has(row.id) && isReadyForSubmission(row))
                .map(({ id, netSalary, employeeName, employeeIdentifier }) => ({
                  id,
                  netSalary,
                  employeeName,
                  employeeIdentifier,
                })),
            ];
      if (reviewed.length > 1000) {
        shikshaMitraToast.warning({
          message: 'Select up to 1,000 reviewed staff for one approval.',
        });
        return;
      }
      setSelection({ scope, page, pageIds: ids, pending, reviewed });
    },
    [
      canReview,
      scope,
      page,
      selectedIds,
      otherPending,
      selectableRows,
      combinedVersion,
      otherReviewed,
    ]
  );
  const clearSelection = useCallback(() => setSelection(null), []);
  const finishReview = useCallback(
    (ids: string[]) => {
      const marked = new Set(ids);
      setSelection((current) =>
        current?.scope === scope
          ? { ...current, pending: current.pending.filter((id) => !marked.has(id)) }
          : current
      );
    },
    [scope]
  );
  return {
    selectedRows,
    selectedIds,
    selectedPendingIds,
    otherPendingCount: otherPending.length,
    otherReviewed,
    setSelectedEmployeeIds,
    clearSelection,
    finishReview,
  };
}
