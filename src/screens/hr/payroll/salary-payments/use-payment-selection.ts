import type {
  SalaryPayment,
  SalaryPaymentSelectionRequest,
} from 'src/redux/hr/salary-payments-api';

import { useRef, useMemo, useState, useEffect } from 'react';
import { useSelectSalaryPaymentsMutation } from 'src/redux/hr/salary-payments-api';

import { salaryPaymentLimit } from './salary-payment-labels';
import { samePayment, paymentStatus } from './payment-validation';

import type { usePaymentPage } from './use-payment-page';

type BatchAction = 'sheet' | 'record';
const empty = new Map<string, SalaryPayment>();
const limitNotice = `Select up to ${salaryPaymentLimit} staff at a time. Narrow the search or filters first.`;
const staleNotice =
  'The selected payslips or bank details changed. Check the latest list and select staff again.';

export function usePaymentSelection({
  criteria,
  rows,
  table,
  tab,
  waiting,
}: ReturnType<typeof usePaymentPage>) {
  const [selected, setSelected] = useState(empty);
  const [matched, setMatched] = useState<{ key: string; ids: Set<string> }>();
  const [notice, setNotice] = useState('');
  const [dialog, setDialog] = useState<BatchAction | null>(null);
  const [select, { isLoading, reset }] = useSelectSalaryPaymentsMutation();
  const pending = useRef<ReturnType<typeof select> | null>(null);
  const visible = useMemo(() => new Map(rows.map((row) => [row.documentId, row])), [rows]);
  const key = JSON.stringify(criteria);
  const { totalCount } = table;
  const chosen = Array.from(selected.values());
  const stale =
    tab === 'unpaid' &&
    chosen.some(
      (row) => visible.has(row.documentId) && !samePayment(row, visible.get(row.documentId))
    );
  const blocked = waiting || isLoading;
  useEffect(
    () => () => {
      pending.current?.abort();
      pending.current = null;
    },
    [criteria, tab, rows, waiting]
  );
  const clear = () => {
    setSelected(empty);
    setMatched(undefined);
    setNotice('');
  };
  const refresh = () => {
    setDialog(null);
    clear();
    table.onRetry();
  };
  const changed = () => {
    refresh();
    setNotice(staleNotice);
  };

  const change = (items: SalaryPayment[], checked: boolean, all = false) => {
    const next = new Map(selected);
    items.forEach((row) => (checked ? next.set(row.documentId, row) : next.delete(row.documentId)));
    if (next.size > salaryPaymentLimit) {
      setNotice(limitNotice);
      return;
    }
    setSelected(next);
    if (all)
      setMatched(checked ? { key, ids: new Set(items.map((row) => row.documentId)) } : undefined);
    setNotice('');
  };

  // A selection can span filters and pages. Never issue an action on a partial or changed set.
  const check = async (
    body: SalaryPaymentSelectionRequest,
    expected: number,
    accept: (items: SalaryPayment[]) => void
  ) => {
    if (pending.current || blocked) return;
    if (expected > salaryPaymentLimit) {
      setNotice(limitNotice);
      return;
    }
    const request = select(body);
    pending.current = request;
    try {
      const response = await request.unwrap();
      if (pending.current !== request) return;
      const items = response?.items;
      if (
        response?.monthYear !== criteria.monthYear ||
        response.totalCount !== expected ||
        !Array.isArray(items) ||
        items.length !== expected ||
        items.some((row) => paymentStatus(row) !== 'unpaid') ||
        new Set(items.map((row) => row.documentId)).size !== expected
      ) {
        changed();
        return;
      }
      accept(items);
    } catch (error) {
      if (pending.current !== request) return;
      if (
        error &&
        typeof error === 'object' &&
        'status' in error &&
        [401, 403].includes(Number(error.status))
      )
        refresh();
      setNotice('Could not verify all selected payslips. Check your access and try again.');
    } finally {
      if (pending.current === request) {
        pending.current = null;
        reset();
      }
    }
  };
  const toggleAll = (checked: boolean) => {
    if (!checked) {
      // Undo the exact set we selected. The same query can now match different people.
      const ids = matched?.key === key ? matched.ids : visible;
      change(chosen.filter((row) => ids.has(row.documentId)), false, true);
      return;
    }
    if (totalCount === rows.length) change(rows, true, true);
    else
      check(criteria, totalCount, (items) => {
        const byId = new Map(items.map((row) => [row.documentId, row]));
        if (rows.some((row) => !samePayment(row, byId.get(row.documentId)))) changed();
        else change(items, true, true);
      });
  };
  const open = (action: BatchAction) => {
    if (blocked || !chosen.length) return;
    if (stale) {
      changed();
      return;
    }
    if (chosen.every((row) => visible.has(row.documentId))) {
      setDialog(action);
      return;
    }
    check(
      { monthYear: criteria.monthYear, documentIds: Array.from(selected.keys()) },
      selected.size,
      (items) => {
        if (items.some((row) => !samePayment(row, selected.get(row.documentId)))) changed();
        else setDialog(action);
      }
    );
  };
  const current = stale ? [] : chosen;
  const allSelected =
    totalCount > 0 &&
    rows.every((row) => selected.has(row.documentId)) &&
    (totalCount === rows.length ||
      (matched?.key === key &&
        matched.ids.size === totalCount &&
        Array.from(matched.ids).every((id) => selected.has(id))));
  return {
    column: { rows, totalCount, selected, allSelected, blocked, onChange: change, toggleAll },
    blocked,
    dialog,
    open,
    close: () => setDialog(null),
    clear,
    refresh,
    notice: stale ? staleNotice : notice,
    sheetRows: current.filter((row) => !row.sheetIssue && row.bankRevision),
    recordRows: current.filter((row) => !row.correctionPending && !row.isOwnPayslip),
    count: chosen.length,
  };
}
