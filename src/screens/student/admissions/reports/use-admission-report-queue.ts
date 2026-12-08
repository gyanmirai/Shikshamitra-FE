import type {
  AdmissionReportJob,
  AdmissionReportRequest,
} from 'src/redux/student/admissions/admission-reports-api';

import { useEffect, useRef, useState } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import {
  useLazyPreviewAdmissionReportQuery,
  useCreateAdmissionReportExportMutation,
} from 'src/redux/student/admissions/admission-reports-api';

import { canQueueReport, reportExportInput } from './admission-report-model';

export function useAdmissionReportQueue({
  owner,
  scope,
  onQueued,
}: {
  owner: string;
  scope: string | null;
  onQueued: (job: AdmissionReportJob) => void;
}) {
  const [checkPreview] = useLazyPreviewAdmissionReportQuery();
  const [createExport] = useCreateAdmissionReportExportMutation();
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
  }, [owner, scope]);

  const queueReport = async (request: AdmissionReportRequest, previewed = false) => {
    if (!scope || pending.current || request.academicYearId !== scope) return;
    const operation: { abort?: () => void } = {};
    pending.current = operation;
    setIsQueueing(true);

    const filters = reportExportInput({ ...request, format: request.format ?? 'pdf' });
    try {
      if (!previewed) {
        const check = checkPreview({
          owner,
          request: { ...filters, skipCount: 0, maxResultCount: 1 },
        });
        operation.abort = check.abort;
        const preview = await check.unwrap().finally(check.unsubscribe);
        if (pending.current !== operation) return;
        if (!canQueueReport(request.reportType, preview)) {
          shikshaMitraToast.error({ message: 'No records match this report’s filters.' });
          return;
        }
      }
      const signature = JSON.stringify(filters);
      if (attempt.current?.signature !== signature) {
        attempt.current = { signature, key: crypto.randomUUID() };
      }
      const job = createExport({
        owner,
        request: { ...filters, clientKey: attempt.current.key },
      });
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
