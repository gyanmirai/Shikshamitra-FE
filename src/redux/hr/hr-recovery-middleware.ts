import type { Middleware } from '@reduxjs/toolkit';

import { emitHrRecovery, hrRecoveryScope } from 'src/screens/hr/recovery/hr-recovery-events';
import { parseApiProblemDetail, payrollComponentNameCodes } from 'src/utils/api-problem-details';
import { takeInlineSalaryPreviewRecovery } from 'src/screens/hr/recovery/inline-salary-preview-recovery';
import {
  normalizeHrFailure,
  staffCreationSetupMessage,
  attendanceImportNeedsNewPreview,
} from 'src/screens/hr/recovery/hr-failure';

const componentNameErrors = new Map([
  ['addEarningComponent', payrollComponentNameCodes.earning],
  ['updateEarningComponent', payrollComponentNameCodes.earning],
  ['addDeductionComponent', payrollComponentNameCodes.deduction],
  ['updateDeductionComponent', payrollComponentNameCodes.deduction],
]);

type MutationEvent = {
  type: string;
  meta?: {
    requestId?: string;
    arg?: { endpointName?: string };
    condition?: boolean;
    aborted?: boolean;
  };
  payload?: { status?: unknown };
};

// Editors with local validation keep focus and own their retry action.
function handledInline(
  endpoint: string,
  payload: MutationEvent['payload'],
  failure: ReturnType<typeof normalizeHrFailure>,
  inlineOwned: boolean
) {
  const status = Number(payload?.status);
  if (
    ['saveInvitationIntroduction', 'changeAttendanceEmail', 'retryAttendanceDeviceEvent'].includes(
      endpoint
    )
  ) {
    return status !== 401 && status !== 403;
  }
  if (endpoint === 'previewSalaryTemplate') {
    return (
      inlineOwned &&
      failure.kind === 'salaryPreview' &&
      failure.fields.length === 0 &&
      [400, 422].includes(status)
    );
  }
  const nameError = componentNameErrors.get(endpoint);
  if (nameError) return status === 400 && parseApiProblemDetail(payload).errorCode === nameError;
  if (endpoint === 'confirmAttendance') {
    return (
      status !== 401 &&
      (status !== 403 || attendanceImportNeedsNewPreview(parseApiProblemDetail(payload).errorCode))
    );
  }
  return (
    endpoint === 'addBasicInformation' &&
    [400, 404, 422].includes(status) &&
    Boolean(staffCreationSetupMessage(parseApiProblemDetail(payload).errorCode))
  );
}

/** Observe mutation outcomes only. Never retry commands or retain their arguments. */
export const hrRecoveryMiddleware: Middleware = (store) => {
  const requests = new Map<string, { route: string; scope: string; endpoint: string }>();
  const latest = new Map<string, string>();
  return (next) => (action) => {
    const result = next(action);
    if (
      !action ||
      typeof action !== 'object' ||
      !('type' in action) ||
      typeof action.type !== 'string'
    )
      return result;
    const event = action as MutationEvent;
    if (typeof window === 'undefined' || !event.type?.startsWith('api/executeMutation/'))
      return result;
    const id = event.meta?.requestId;
    const endpoint = event.meta?.arg?.endpointName;
    if (!id || !endpoint) return result;
    const route = window.location.pathname + window.location.search;
    const scope = hrRecoveryScope(store.getState().auth);
    const key = JSON.stringify([scope, route, endpoint]);
    if (event.type.endsWith('/pending')) {
      if (window.location.pathname.startsWith('/hr/') && scope) {
        if (requests.size >= 100) {
          requests.clear();
          latest.clear();
        }
        requests.set(id, { route, scope, endpoint });
        latest.set(key, id);
      }
      return result;
    }
    const started = requests.get(id);
    requests.delete(id);
    const startedKey = started
      ? JSON.stringify([started.scope, started.route, started.endpoint])
      : '';
    const isLatest = latest.get(startedKey) === id;
    if (isLatest) latest.delete(startedKey);
    if (!started || started.route !== route || started.scope !== scope || !isLatest) return result;
    if (event.meta?.aborted || event.meta?.condition) return result;
    const inlineOwned = takeInlineSalaryPreviewRecovery(id, route);
    const failure = event.type.endsWith('/rejected')
      ? normalizeHrFailure(event.payload)
      : undefined;
    if (failure && handledInline(endpoint, event.payload, failure, inlineOwned)) return result;
    emitHrRecovery({
      ...started,
      requestId: id,
      ...(failure ? { failure } : {}),
    });
    return result;
  };
};
