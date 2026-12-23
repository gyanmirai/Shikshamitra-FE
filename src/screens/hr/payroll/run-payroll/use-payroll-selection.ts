import type { SetStateAction } from 'react';
import type { RootState } from 'src/redux/store';

import { useSelector } from 'react-redux';
import { shikshaMitraToast } from 'src/components/toast';
import { useMemo, useState, useEffect, useCallback } from 'react';

import type { PayrollRow } from './payroll-register-row';
import type { usePayrollPreviewRun } from './use-payroll-preview-run';

export const reviewLimit = 500;

type Selection = { scope: string; page: number; pageIds: string[]; pending: string[] };
const emptyIds: string[] = [];

// Only explicitly checked pending IDs can follow the reviewer to another page.
// Lock, approval and unmark always use freshly loaded rows from the visible page.
export function usePayrollSelection(
  preview: ReturnType<typeof usePayrollPreviewRun>,
  period: string,
  canReview: boolean,
  rows: PayrollRow[],
  selectableRows: PayrollRow[]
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
      setSelection((current) => (current?.pending.length ? { ...current, pending: [] } : current));
    }
  }, [canReview, preview.isStale]);
  useEffect(() => {
    if (preview.fetching || !preview.isCurrent || !active?.pending.length) return;
    const visible = new Set(rows.map((row) => row.id));
    const eligible = new Set(
      selectableRows.filter((row) => row.status === 'PENDING').map((row) => row.id)
    );
    setSelection((current) => {
      if (current?.scope !== scope) return current;
      const pending = current.pending.filter((id) => !visible.has(id) || eligible.has(id));
      return pending.length === current.pending.length ? current : { ...current, pending };
    });
  }, [preview.fetching, preview.isCurrent, active?.pending.length, rows, selectableRows, scope]);
  const pageIds = active?.page === page ? active.pageIds : (active?.pending ?? emptyIds);
  const selectedRows = useMemo(() => {
    const ids = new Set(pageIds);
    return selectableRows.filter(
      (row) => ids.has(row.id) && (active?.page === page || row.status === 'PENDING')
    );
  }, [pageIds, selectableRows, active?.page, page]);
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
      setSelection({ scope, page, pageIds: ids, pending });
    },
    [canReview, scope, page, selectedIds, otherPending, selectableRows]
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
    setSelectedEmployeeIds,
    clearSelection,
    finishReview,
  };
}
