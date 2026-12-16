import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { normalizeHrFailure } from 'src/screens/hr/recovery/hr-failure';

export function salarySaveFailure(error: unknown) {
  const parsed = parseApiProblemDetail(error);
  const failure = normalizeHrFailure(error);
  const previewStale = parsed.errorCode === 'HR:Payroll:CompensationPreviewStale';
  const pfManagementChanged = parsed.errorCode === 'HR:Payroll:PfManagementChanged';
  const conflict =
    typeof error === 'object' && error !== null && 'status' in error && error.status === 409;
  const message = pfManagementChanged
    ? failure.message
    : previewStale
      ? 'ESIC policy changed. Refresh preview and review the updated salary before saving.'
      : conflict
        ? 'Salary changed in another session. Reload the history and review before saving again.'
        : failure.message;
  return {
    message,
    failure: previewStale || conflict ? null : failure,
    section: /Pf|Statutory|Esi/i.test(parsed.errorCode ?? '')
      ? ('statutory' as const)
      : ('salary' as const),
    refresh: pfManagementChanged ? 'pf' : previewStale ? 'esi' : null,
    conflict: conflict && !pfManagementChanged && !previewStale,
  };
}
