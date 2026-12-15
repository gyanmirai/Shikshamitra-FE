import type { RootState } from 'src/redux/store';
import type {
  RecordsReportJob,
  RecordsReportInput,
} from 'src/redux/student/records/student-record-reports-api';

import { useRef, useState, useEffect } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import { hasGrantedPermission } from 'src/utils/permissions';
import { isAuthSessionOwnerCurrent, getAuthSessionCacheRevision } from 'src/redux/session-cache';
import {
  useCreateRecordsReportMutation,
  useLazyGetRecordsReportPreviewQuery,
} from 'src/redux/student/records/student-record-reports-api';

import {
  getStudentReportError,
  reportRegenerationInput,
  studentReportSourceGrants,
} from '../utils/compliance-report-model';

export function useStudentReportQueue({
  owner,
  yearId,
  savedRequest,
  permissions,
  onQueued,
}: {
  owner: string;
  yearId: string | undefined;
  savedRequest?: RecordsReportInput;
  permissions: RootState['auth']['permissions'];
  onQueued: (job: RecordsReportJob) => void;
}) {
  const [checkPreview] = useLazyGetRecordsReportPreviewQuery();
  const [create] = useCreateRecordsReportMutation();
  const [isQueueing, setIsQueueing] = useState(false);
  const pending = useRef<{ abort?: () => void } | null>(null);
  const attempt = useRef<{ signature: string; key: string } | null>(null);
  const savedReportType = savedRequest?.reportType;
  const savedYearId = savedRequest?.academicYearId;

  useEffect(() => {
    setIsQueueing(false);
    return () => {
      pending.current?.abort?.();
      pending.current = null;
      attempt.current = null;
    };
  }, [owner, yearId, savedReportType, savedYearId]);

  const queueReport = async (request: RecordsReportInput, previewed = false) => {
    const sourceGrants = studentReportSourceGrants(request.reportType);
    const requiredGrants = [
      'Students.Records.Reports.View',
      'Students.Records.Reports.Add',
      ...sourceGrants,
    ];
    const expectedYearId =
      request.reportType === savedReportType ? (savedYearId ?? yearId) : yearId;
    if (
      pending.current ||
      !expectedYearId ||
      request.academicYearId !== expectedYearId ||
      !sourceGrants.length ||
      !requiredGrants.every((grant) => hasGrantedPermission(permissions, grant))
    ) {
      return;
    }

    const revision = getAuthSessionCacheRevision();
    const operation: { abort?: () => void } = {};
    pending.current = operation;
    setIsQueueing(true);
    const input = reportRegenerationInput(request);
    const isCurrent = () =>
      pending.current === operation && isAuthSessionOwnerCurrent(revision, owner);

    try {
      if (!previewed) {
        const { format: _format, ...previewInput } = input;
        const check = checkPreview({
          ...previewInput,
          maxResultCount: 1,
          expectedSessionOwner: owner,
        });
        operation.abort = check.abort;
        const preview = await check.unwrap().finally(check.unsubscribe);
        if (!isCurrent()) return;
        if (!preview.totalCount) {
          shikshaMitraToast.error({ message: 'No records match this report’s filters.' });
          return;
        }
      }

      const signature = JSON.stringify(input);
      if (attempt.current?.signature !== signature) {
        attempt.current = { signature, key: crypto.randomUUID() };
      }
      const exportRequest = create({
        ...input,
        clientKey: attempt.current.key,
        expectedSessionOwner: owner,
      });
      operation.abort = exportRequest.abort;
      const job = await exportRequest.unwrap();
      if (!isCurrent()) return;
      attempt.current = null;
      shikshaMitraToast.success({
        message: 'Report queued. Download it from Generated Reports when ready.',
      });
      onQueued(job);
    } catch (error) {
      if (isCurrent()) {
        shikshaMitraToast.error({
          message: getStudentReportError(
            error,
            'The report could not be queued. Your filters are still available.'
          ),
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
