import type { HrFailure } from 'src/screens/hr/recovery/hr-failure';
import type {
  PayrollPreviewPage,
  PayrollPreviewStatus,
} from 'src/redux/runPayroll/payroll-preview-run-api';

import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { normalizeHrFailure } from 'src/screens/hr/recovery/hr-failure';

export type PreviewFailure = HrFailure & { errorCode?: string };

export function normalizePreviewFailure(error: unknown): PreviewFailure {
  return { ...normalizeHrFailure(error), errorCode: parseApiProblemDetail(error).errorCode };
}

function runFailure(status?: PayrollPreviewStatus) {
  if (status?.status !== 'FAILED') return null;
  return normalizePreviewFailure({
    // The status API uses this generic copy even for known business codes.
    // Let the recovery contract explain those codes instead of hiding their reason.
    message:
      status.errorMessage ===
      'Payroll calculation could not finish. Retry the calculation or contact support with the run reference.'
        ? undefined
        : status.errorMessage,
    errorCode: status.errorCode || undefined,
  });
}

type PreviewStateInput = {
  status?: PayrollPreviewStatus;
  requestedRunId: string;
  currentPage?: PayrollPreviewPage;
  previousPage?: PayrollPreviewPage;
  busy: boolean;
  fetching: boolean;
  activeRequestId?: string;
  startingRequest: boolean;
  failure?: PreviewFailure;
  queryError?: unknown;
};

// A retained page can be shown while a new generation loads, but cannot authorize commands.
export function getPayrollPreviewState({
  status,
  requestedRunId,
  currentPage,
  previousPage,
  busy,
  fetching,
  activeRequestId,
  startingRequest,
  failure,
  queryError,
}: PreviewStateInput) {
  const isStarting = activeRequestId === '';
  const hasRequestedPage = currentPage?.previewRunId === requestedRunId;
  const succeeded = status?.status === 'SUCCEEDED';
  const isStale =
    !isStarting &&
    (status?.status === 'SUPERSEDED' ||
      (succeeded &&
        (status.isCurrent === false || (hasRequestedPage && currentPage.isCurrent === false))));
  const error = isStarting
    ? null
    : failure || (queryError ? normalizePreviewFailure(queryError) : null) || runFailure(status);
  const hasPreparedRun = previousPage?.previewRunId === requestedRunId;
  const awaitingResults =
    succeeded &&
    ((!hasPreparedRun && (!hasRequestedPage || fetching)) ||
      (activeRequestId === requestedRunId && fetching));
  const isPreparing = !error && !isStale && (busy || awaitingResults);
  const isCalculating =
    isPreparing &&
    (isStarting || startingRequest || status?.status === 'QUEUED' || status?.status === 'RUNNING');
  const isCurrent = Boolean(
    !isPreparing &&
    !isStale &&
    !fetching &&
    !error &&
    status?.isCurrent &&
    hasRequestedPage &&
    currentPage.isCurrent
  );
  return { isStarting, isStale, error, isPreparing, isCalculating, isCurrent };
}
