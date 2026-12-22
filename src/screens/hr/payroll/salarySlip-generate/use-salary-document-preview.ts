import type { HrReportPreview, HrReportRequest } from 'src/redux/hr/hrReportsApi';

import { useRef, useState, useEffect } from 'react';
import { usePreviewHrReportMutation } from 'src/redux/hr/hrReportsApi';
import { useHrTableQuery } from 'src/screens/hr/hooks/use-hr-table-query';

import { payslipActionError } from './payslip-action-error';
import { salaryDocumentFields } from './salary-document-fields';

export type SalaryDocumentRequest = HrReportRequest & { page: number; pageSize: number };
const columnTypes: Parameters<typeof useHrTableQuery>[0]['columnTypes'] = Object.fromEntries(
  salaryDocumentFields.map(([id]) => [
    id,
    id === 'dateOfJoining'
      ? 'date'
      : [
            'month',
            'employeeCode',
            'employeeName',
            'designation',
            'bankAccount',
            'pfNumber',
            'esicNumber',
            'status',
          ].includes(id)
        ? 'string'
        : ['casualLeaveDays', 'paidLeaveDays', 'unpaidLeaveDays', 'payableDays'].includes(id)
          ? 'number'
          : 'money',
  ])
);
export function useSalaryDocumentPreview({
  request,
  active,
  ready,
  closeNotes,
  resetPage,
}: {
  request: SalaryDocumentRequest;
  active: boolean;
  ready: boolean;
  closeNotes: () => void;
  resetPage: () => void;
}) {
  const signature = JSON.stringify(request);
  const [loadPreview] = usePreviewHrReportMutation();
  const [basePreview, setPreview] = useState<{ signature: string; data: HrReportPreview }>();
  const [baseLoading, setLoading] = useState(false);
  const [baseError, setError] = useState<string | null>(null);
  const [refresh, setRefresh] = useState(0);
  const sequence = useRef(0);
  const previewView = useHrTableQuery(
    {
      table: 'hr-salary-documents',
      query: request,
      page: request.page - 1,
      size: request.pageSize,
      resetPage,
      skip: !active || !ready,
      genericSearch: true,
      columnTypes,
    },
    {
      data: basePreview?.signature === signature && active && ready ? basePreview.data : undefined,
      isLoading: baseLoading,
      isFetching: baseLoading,
      error: baseError,
      refetch: () => setRefresh((value) => value + 1),
    }
  );
  const clearHiddenColumnCriteria = (selectedIds: string[]) => {
    const { filters, sorts, onServerFilter, onServerSort } = previewView.tableProps;
    const remainingFilters = (filters ?? []).filter((filter) =>
      selectedIds.includes(filter.column)
    );
    const remainingSorts = (sorts ?? []).filter((sort) => selectedIds.includes(sort.column));
    if (remainingFilters.length !== filters?.length && filters?.length)
      onServerFilter?.(remainingFilters);
    if (remainingSorts.length !== sorts?.length && sorts?.length)
      onServerSort?.('', remainingSorts);
  };
  const hasTableCriteria = Boolean(
    previewView.tableProps.searchTerm ||
    previewView.tableProps.filters?.length ||
    previewView.tableProps.sorts?.length
  );
  useEffect(() => {
    sequence.current += 1;
    const { current } = sequence;
    closeNotes();
    setPreview(undefined);
    setError(null);
    setLoading(active && ready && !hasTableCriteria);
    if (!active || !ready || hasTableCriteria) return undefined;
    const pendingRequest = loadPreview(JSON.parse(signature));
    pendingRequest
      .unwrap()
      .then((data) => {
        if (current === sequence.current) setPreview({ signature, data });
      })
      .catch((failure) => {
        if (current === sequence.current)
          setError(payslipActionError(failure, 'The document preview could not be loaded.'));
      })
      .finally(() => {
        if (current === sequence.current) setLoading(false);
      });
    return () => {
      sequence.current += 1;
      pendingRequest.abort();
    };
  }, [signature, ready, active, hasTableCriteria, refresh, loadPreview, closeNotes]);
  const error =
    typeof previewView.error === 'string'
      ? previewView.error
      : previewView.error
        ? payslipActionError(previewView.error, 'The document preview could not be loaded.')
        : null;
  return { previewView, hasTableCriteria, error, clearHiddenColumnCriteria };
}
