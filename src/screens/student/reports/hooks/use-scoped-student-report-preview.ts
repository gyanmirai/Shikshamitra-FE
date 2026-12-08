import type { RootState } from 'src/redux/store';
import type { RecordsReportInput } from 'src/redux/student/records/student-record-reports-api';

import { useState } from 'react';
import { useSelector } from 'react-redux';
import { reportPreviewPageSizes } from 'src/components/report-preview-drawer';
import { useGetRecordsReportPreviewQuery } from 'src/redux/student/records/student-record-reports-api';

export function useScopedStudentReportPreview({
  clientKey: _clientKey,
  format: _format,
  ...request
}: RecordsReportInput) {
  const expectedSessionOwner = useSelector((state: RootState) => {
    const tenantId = state.auth.sessionContext?.tenantId;
    const userId = state.auth.user?.sub;
    return tenantId && userId ? `${tenantId}:${userId}` : undefined;
  });
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(reportPreviewPageSizes[0]);
  const preview = useGetRecordsReportPreviewQuery(
    { ...request, expectedSessionOwner, skipCount: page * size, maxResultCount: size },
    { refetchOnMountOrArgChange: true, skip: !expectedSessionOwner }
  );
  return { preview, page, setPage, size, setSize };
}
