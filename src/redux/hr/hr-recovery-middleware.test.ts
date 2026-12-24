import { it, vi, expect, describe, afterEach, beforeEach } from 'vitest';
import { HR_RECOVERY_EVENT } from 'src/screens/hr/recovery/hr-recovery-events';
import { claimInlineSalaryPreviewRecovery } from 'src/screens/hr/recovery/inline-salary-preview-recovery';

import { hrRecoveryMiddleware } from './hr-recovery-middleware';

describe('HR mutation recovery observer', () => {
  const auth = { user: { sub: 'synthetic-user', tenantid: 'synthetic-tenant' } };
  const state = { auth };
  let receive = vi.fn((_event: Event) => {});
  let dispatch: (action: any) => unknown;
  const action = (phase: string, requestId = 'one', extra = {}) => ({
    type: `api/executeMutation/${phase}`,
    meta: { requestId, arg: { endpointName: 'saveSynthetic', type: 'mutation' }, ...extra },
    payload:
      phase === 'rejected'
        ? { status: 400, data: { errors: { Amount: ['Enter an amount.'] } } }
        : undefined,
  });
  beforeEach(() => {
    window.history.replaceState(null, '', '/hr/employee');
    state.auth = auth;
    receive = vi.fn((_event: Event) => {});
    window.addEventListener(HR_RECOVERY_EVENT, receive);
    dispatch = hrRecoveryMiddleware({ getState: () => state } as any)((value) => value);
  });
  afterEach(() => window.removeEventListener(HR_RECOVERY_EVENT, receive));

  it.each([
    ['addEarningComponent', 400, false],
    ['updateEarningComponent', 400, false],
    ['addDeductionComponent', 400, true],
    ['updateEarningComponent', 403, true],
    ['addEarningComponent', 500, true],
    ['saveSynthetic', 400, true],
  ] as const)('routes %s earning name errors with status %i', (endpointName, status, global) => {
    const pending = action('pending');
    pending.meta.arg.endpointName = endpointName;
    dispatch(pending);
    dispatch({
      ...pending,
      type: 'api/executeMutation/rejected',
      payload: { status, data: { errorCode: 'ShikshaMitra:EarningComponentNameAlreadyExists' } },
    });
    expect(receive).toHaveBeenCalledTimes(global ? 1 : 0);
  });

  it.each(['saveInvitationIntroduction', 'changeAttendanceEmail', 'retryAttendanceDeviceEvent'].flatMap(
    (endpoint) => [409, 500, 401, 403].map((status) => ({ endpoint, status }))
  ))('keeps $endpoint errors inline except for access failures ($status)', ({ endpoint, status }) => {
    const pending = action('pending');
    pending.meta.arg.endpointName = endpoint;
    dispatch(pending);
    dispatch({ ...pending, type: 'api/executeMutation/rejected', payload: { status } });
    expect(receive).toHaveBeenCalledTimes([401, 403].includes(status) ? 1 : 0);
  });

  it('avoids a duplicate global message for the exact inline-owned salary preview request', () => {
    const pending = action('pending', 'owned');
    pending.meta.arg.endpointName = 'previewSalaryTemplate';
    dispatch(pending);
    const release = claimInlineSalaryPreviewRecovery('owned');
    try {
      dispatch({ ...pending, type: 'api/executeMutation/rejected', payload: {
        status: 400, data: { errorCode: 'HR:Payroll:SalaryTemplateAllocationMismatch' },
      } });
      expect(receive).not.toHaveBeenCalled();
    } finally { release(); }
  });
  it.each(['unowned', 'other-endpoint', 'fields', 'access', 'transport', 'unknown'])(
    'preserves global recovery for %s errors', (scenario) => {
      const pending = action('pending', `required-${scenario}`);
      pending.meta.arg.endpointName = scenario === 'other-endpoint' ? 'saveSynthetic' : 'previewSalaryTemplate';
      dispatch(pending);
      const release = scenario === 'unowned' ? () => {} : claimInlineSalaryPreviewRecovery(pending.meta.requestId);
      try {
        dispatch({ ...pending, type: 'api/executeMutation/rejected', payload: {
          status: scenario === 'access' ? 403 : scenario === 'transport' ? 'FETCH_ERROR' : 400,
          data: { errorCode: scenario === 'unknown' ? 'HR:Unknown' : 'HR:Payroll:SalaryTemplateAllocationMismatch',
            ...(scenario === 'fields' ? { errors: { rules: ['Choose an earning basis.'] } } : {}),
          },
        } });
        expect(receive).toHaveBeenCalledOnce();
        if (scenario === 'fields') expect((receive.mock.calls[0][0] as CustomEvent).detail.failure.fields)
          .toContainEqual({ name: 'Earning rules', message: 'Choose an earning basis.' });
      } finally { release(); }
    }
  );
  it('publishes a normalized failure, followed by success cleanup; never request arguments', () => {
    dispatch(action('pending'));
    dispatch(action('rejected'));
    expect(receive).toHaveBeenCalledTimes(1);
    expect((receive.mock.calls[0][0] as CustomEvent).detail.failure.fields[0]).toEqual({
      name: 'Amount',
      message: 'Enter an amount.',
    });
    expect((receive.mock.calls[0][0] as CustomEvent).detail).not.toHaveProperty('payload');
    dispatch(action('pending', 'two'));
    dispatch(action('fulfilled', 'two'));
    expect((receive.mock.calls[1][0] as CustomEvent).detail.failure).toBeUndefined();
  });
  it.each([
    { status: 400, code: 'HR:WorkShift:030001', global: false },
    { status: 400, code: 'HR:Employee:010038', global: false },
    { status: 400, code: 'HR:Employee:010004', global: true },
    { status: 500, code: undefined, global: true },
  ])('handles staff creation failure $status ($code) in the appropriate surface', ({ status, code, global }) => {
    const pending = action('pending');
    pending.meta.arg.endpointName = 'addBasicInformation';
    dispatch(pending);
    dispatch({
      ...pending,
      type: 'api/executeMutation/rejected',
      payload: { status, data: { errorCode: code } },
    });
    expect(receive).toHaveBeenCalledTimes(global ? 1 : 0);
  });
  it('ignores stale outcomes after route, tenant or user changes', () => {
    dispatch(action('pending'));
    window.history.replaceState(null, '', '/hr/payroll');
    dispatch(action('rejected'));
    dispatch(action('pending', 'two'));
    state.auth = { user: { sub: 'other-user', tenantid: 'other-tenant' } };
    dispatch(action('rejected', 'two'));
    expect(receive).not.toHaveBeenCalled();
  });
  it.each([
    { status: 409, code: 'HR:Leave:020218', global: false },
    { status: 403, code: 'HR:Leave:020206', global: false },
    { status: 503, global: false },
    { status: 401, global: true },
    { status: 403, global: true },
  ])('keeps attendance import response $status ($code) in the appropriate recovery surface', ({ status, code, global }) => {
    const pending = action('pending');
    pending.meta.arg.endpointName = 'confirmAttendance';
    dispatch(pending);
    dispatch({
      ...pending,
      type: 'api/executeMutation/rejected',
      payload: { status, data: { error: { code } } },
    });
    expect(receive).toHaveBeenCalledTimes(global ? 1 : 0);
  });
  it('ignores aborted requests and background query failures', () => {
    dispatch(action('pending'));
    dispatch(action('rejected', 'one', { aborted: true }));
    dispatch({ ...action('rejected'), type: 'api/executeQuery/rejected' });
    expect(receive).not.toHaveBeenCalled();
  });
  it('only presents the latest overlapping submission result', () => {
    dispatch(action('pending'));
    dispatch(action('pending', 'two'));
    dispatch(action('rejected'));
    dispatch(action('fulfilled', 'two'));
    expect(receive).toHaveBeenCalledTimes(1);
    expect((receive.mock.calls[0][0] as CustomEvent).detail.failure).toBeUndefined();
  });
  it('does not activate outside HR or without an isolated actor/tenant', () => {
    window.history.replaceState(null, '', '/students');
    dispatch(action('pending'));
    dispatch(action('rejected'));
    expect(receive).not.toHaveBeenCalled();
  });
});
