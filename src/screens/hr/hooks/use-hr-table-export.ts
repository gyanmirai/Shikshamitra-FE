/* eslint-disable no-await-in-loop */
import type { OpenExportFile } from 'src/redux/hr/hr-export-download';
import type { TableExportRequest } from 'src/components/customizabaleTable/types';

import { useRef, useEffect, useCallback } from 'react';
import { reportTableCriteria } from 'src/screens/hr/reports/report-table-query';
import { extractTextFromReactNode } from 'src/components/customizabaleTable/utils';
import {
  useCreateHrTableExportMutation,
  useCancelHrTableExportMutation,
  useLazyHrTableExportStatusQuery,
  useDownloadHrTableExportMutation,
} from 'src/redux/hr/hrTableExportApi';

import { chooseWorkbook } from './hr-export-destination';

export function downloadTableBlob(blob: Blob, name: string) {
  const href = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(href), 0);
}

const searchInCriteria = new Set([
  'hr-shifts',
  'hr-professional-tax',
  'hr-attendance-import-rows',
  'hr-salary-documents',
  'hr-salary-payments',
]);

export const isReportPending = ({ status }: { status: string }) =>
  status === 'Queued' || status === 'Running';

export const reportPollInterval = 2000;

type ExportJob = { id: string; status: string };
type ExportOptions<T extends ExportJob> = {
  signal?: AbortSignal;
  read: (id: string) => Promise<T>;
  cancel: (id: string) => { unwrap: () => Promise<void> };
  timeout: string;
  failure: (job: T) => string;
};

export function useExportJob() {
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const active = useCallback((signal?: AbortSignal) => mounted.current && !signal?.aborted, []);
  const waitForJob = useCallback(
    async <T extends ExportJob>(
      initial: T,
      { signal, read, cancel, timeout, failure }: ExportOptions<T>
    ) => {
      if (signal?.aborted) {
        await cancel(initial.id).unwrap();
        return undefined;
      }
      const abort = () => {
        cancel(initial.id);
      };
      signal?.addEventListener('abort', abort, { once: true });
      try {
        let job = initial;
        let delay = 350;
        const deadline = Date.now() + 10 * 60_000;
        while (isReportPending(job)) {
          if (!active(signal)) return undefined;
          if (Date.now() > deadline) throw new Error(timeout);
          const interval = delay;
          await new Promise((resolve) => setTimeout(resolve, interval));
          delay = Math.min(delay * 2, reportPollInterval);
          if (!active(signal)) return undefined;
          job = await read(job.id);
        }
        if (job.status !== 'Completed') throw new Error(failure(job));
        return active(signal) ? job : undefined;
      } finally {
        signal?.removeEventListener('abort', abort);
      }
    },
    [active]
  );
  return { active, waitForJob };
}

export function useHrTableExport(table: string, query: Record<string, unknown>) {
  const currentQuery = useRef(query);
  currentQuery.current = query;
  const { active, waitForJob } = useExportJob();
  const [create] = useCreateHrTableExportMutation();
  const [status] = useLazyHrTableExportStatusQuery();
  const [download] = useDownloadHrTableExportMutation();
  const [cancel] = useCancelHrTableExportMutation();
  return useCallback(
    async (
      { format, columns, searchTerm, filters, sorts, signal }: TableExportRequest,
      queryOverride?: Record<string, unknown>,
      destination?: OpenExportFile
    ) => {
      if (format === 'csv') throw new Error('HR table exports support Excel and PDF.');
      const captured = structuredClone({ ...currentQuery.current, ...queryOverride });
      if (table === 'hr-generated-report' || table === 'hr-generated-report-history')
        captured.criteria = reportTableCriteria(searchTerm, filters, sorts);
      else {
        const criteria = reportTableCriteria(
          searchInCriteria.has(table) ? searchTerm : '',
          filters,
          sorts
        );
        if (criteria.search || criteria.filters.length || criteria.sorts.length)
          captured.criteria = criteria;
        if (searchTerm || Object.hasOwn(captured, 'search')) captured.search = searchTerm;
      }
      const openFile = format === 'excel' && !queryOverride ? await chooseWorkbook(table) : destination;
      if (openFile === null || !active(signal)) return;
      const job = await create({
        table,
        query: captured,
        format,
        columns: columns.map((column) => ({
          id: column.id,
          label: extractTextFromReactNode(column.label) || column.id,
        })),
      }).unwrap();
      const result = await waitForJob(job, {
        signal,
        read: (id) => status(id, false).unwrap(),
        cancel,
        timeout: 'Export is taking longer than expected. Narrow the filters and try again.',
        failure: (failed) =>
          failed.error || 'The table export was cancelled. Export again when ready.',
      });
      if (!result || !active(signal)) return;
      const name = (result.name || table).replace(/[<>:"/\\|?*]+/g, '-');
      const transfer = download({
        id: result.id,
        ...(openFile && { openFile }),
        format,
        receive: (blob) => {
          if (active(signal)) downloadTableBlob(blob, `${name}.${format === 'excel' ? 'xlsx' : 'pdf'}`);
        },
      });
      const abort = () => transfer.abort();
      signal?.addEventListener('abort', abort, { once: true });
      try {
        await transfer.unwrap();
      } finally {
        signal?.removeEventListener('abort', abort);
      }
    },
    [table, create, status, download, cancel, active, waitForJob]
  );
}
