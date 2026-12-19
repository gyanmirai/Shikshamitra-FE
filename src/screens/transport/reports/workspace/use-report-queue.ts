import type {
  TransportReportJob,
  TransportReportScope,
  TransportReportRequest,
} from 'src/redux/transport/report-workspace-api';

import { useRef, useState, useEffect } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import {
  useLazyPreviewTransportReportWorkspaceQuery,
  useCreateTransportReportWorkspaceExportMutation,
} from 'src/redux/transport/report-workspace-api';

import { exportInput, hasReportRows } from './report-model';

export function useReportQueue({
  owner,
  scope,
  enabled,
  onQueued,
}: {
  owner: string;
  scope: TransportReportScope;
  enabled: boolean;
  onQueued: (job: TransportReportJob) => void;
}) {
  const [checkPreview] = useLazyPreviewTransportReportWorkspaceQuery();
  const [createExport] = useCreateTransportReportWorkspaceExportMutation();
  const [isQueueing, setIsQueueing] = useState(false);
  const attempt = useRef<{ signature: string; key: string } | null>(null);
  const pending = useRef<{ abort?: () => void } | null>(null);

  useEffect(() => {
    setIsQueueing(false);
    return () => {
      pending.current?.abort?.();
      pending.current = null;
      attempt.current = null;
    };
  }, [owner, scope.academicYearId, enabled]);

  const queueReport = async (request: TransportReportRequest, previewed = false) => {
    if (!enabled || pending.current || request.academicYearId !== scope.academicYearId) return;
    const operation: { abort?: () => void } = {};
    pending.current = operation;
    setIsQueueing(true);

    const filters = exportInput(request);
    try {
      if (!previewed) {
        const check = checkPreview({
          owner,
          request: { ...filters, skipCount: 0, maxResultCount: 1 },
        });
        operation.abort = check.abort;
        const preview = await check.unwrap().finally(check.unsubscribe);
        if (pending.current !== operation) return;
        if (!hasReportRows(preview)) {
          shikshaMitraToast.error({ message: 'No records match this report’s filters.' });
          return;
        }
      }
      const signature = JSON.stringify(filters);
      if (attempt.current?.signature !== signature) {
        attempt.current = { signature, key: crypto.randomUUID() };
      }
      const job = createExport({ owner, request: { ...filters, clientKey: attempt.current.key } });
      operation.abort = job.abort;
      const acceptedJob = await job.unwrap();
      if (pending.current !== operation) return;
      attempt.current = null;
      shikshaMitraToast.success({
        message: 'Report queued. Download it from your report history when it is ready.',
      });
      onQueued(acceptedJob);
    } catch {
      if (pending.current === operation) {
        shikshaMitraToast.error({
          message: 'The report could not be queued. Your filters are still available.',
        });
      }
    } finally {
      if (pending.current === operation) {
        pending.current = null;
        setIsQueueing(false);
      }
    }
  };

  return { queueReport, isQueueing };
}
