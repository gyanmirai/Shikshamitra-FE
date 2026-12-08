import type {
  AttendanceReportJob,
  AttendanceReportRequest,
} from 'src/redux/student/attendance-management/report-api';

import { useRef, useState, useEffect } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import { attendanceError } from 'src/redux/student/attendance-management/types';
import { useCreateAttendanceReportExportMutation } from 'src/redux/student/attendance-management/report-api';

export function useAttendanceReportQueue(
  owner: string,
  onQueued: (job: AttendanceReportJob) => void
) {
  const [createExport] = useCreateAttendanceReportExportMutation();
  const [busy, setBusy] = useState(false);
  const attempt = useRef<{ signature: string; key: string } | null>(null);
  const pending = useRef<{ abort?: () => void } | null>(null);

  useEffect(
    () => () => {
      pending.current?.abort?.();
      pending.current = null;
      attempt.current = null;
    },
    [owner]
  );

  const queue = async (request: AttendanceReportRequest) => {
    if (pending.current) return;
    const operation: { abort?: () => void } = {};
    pending.current = operation;
    setBusy(true);
    try {
      const signature = JSON.stringify(request);
      if (attempt.current?.signature !== signature) {
        attempt.current = { signature, key: crypto.randomUUID() };
      }
      const create = createExport({
        owner,
        request: { ...request, clientKey: attempt.current.key },
      });
      operation.abort = create.abort;
      const job = await create.unwrap();
      if (pending.current !== operation) return;
      attempt.current = null;
      shikshaMitraToast.success({
        message: 'Report queued. Download it from Generated Reports when it is ready.',
      });
      onQueued(job);
    } catch (error) {
      if (pending.current === operation) {
        shikshaMitraToast.error({
          message: attendanceError(
            error,
            'The attendance report could not be queued. Your filters are still available.'
          ),
        });
      }
    } finally {
      if (pending.current === operation) {
        pending.current = null;
        setBusy(false);
      }
    }
  };

  return { busy, queue };
}
