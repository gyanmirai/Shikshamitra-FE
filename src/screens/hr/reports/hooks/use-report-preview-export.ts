import type { TableExportRequest } from 'src/components/customizabaleTable/types';
import type { ReportDesign, ReportParameters } from 'src/redux/hr/hrReportingWorkspaceApi';

import { useRef, useCallback } from 'react';
import { chooseWorkbook } from 'src/screens/hr/hooks/hr-export-destination';
import { useExportJob, useHrTableExport } from 'src/screens/hr/hooks/use-hr-table-export';
import {
  useLazyGetReportingRunQuery,
  useCancelReportingRunMutation,
  useCaptureReportingPreviewMutation,
} from 'src/redux/hr/hrReportingWorkspaceApi';

export function useReportPreviewExport(definition: ReportDesign, parameters: ReportParameters) {
  const [capture] = useCaptureReportingPreviewMutation();
  const [read] = useLazyGetReportingRunQuery();
  const [cancel] = useCancelReportingRunMutation();
  const exportCaptured = useHrTableExport('hr-generated-report', {});
  const current = useRef({ definition, parameters });
  current.current = { definition, parameters };
  const { active, waitForJob } = useExportJob();
  return useCallback(
    async (request: TableExportRequest) => {
      const snapshot = structuredClone(current.current);
      const destination = request.format === 'excel' ? await chooseWorkbook('hr-report') : undefined;
      if (destination === null || !active(request.signal)) return;
      const run = await capture(snapshot).unwrap();
      const result = await waitForJob(run, {
        signal: request.signal,
        read: (id) => read(id, false).unwrap(),
        cancel,
        timeout: 'Preview generation is taking too long. Narrow the selection and try again.',
        failure: (failed) => failed.errorMessage || 'Preview generation failed. Try again.',
      });
      if (result) await exportCaptured(request, { runId: result.id }, destination);
    },
    [active, capture, read, exportCaptured, cancel, waitForJob]
  );
}
