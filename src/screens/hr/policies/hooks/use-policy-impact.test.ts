import { it, vi, expect } from 'vitest';
import { act, renderHook } from '@testing-library/react';

import { usePolicyImpact } from './use-policy-impact';

vi.mock('src/redux/hr/hr-policy-api', () => ({
  usePreviewPolicyImpactMutation: () => [vi.fn(), {}],
}));

const preview = {
  policyType: 'attendance',
  academicYearId: 'year',
  action: 'update',
  affectedEmployeeCount: 0,
  affectedAssignmentCount: 0,
  affectedEmployees: [],
  affectedPayrollMonths: [],
  lockedPayrollMonths: [],
  affectedAttendanceEvaluationMonths: [],
  hasStalePayrollRisk: false,
  warnings: [],
  requiresConfirmation: true,
  confirmationToken: 'reviewed',
};

it('applies only a confirmed policy change and clears the pending action', async () => {
  const { result } = renderHook(usePolicyImpact);
  const save = vi.fn(async () => {});
  await act(() => result.current.runWithImpactConfirmation(preview, 'Save', save));
  expect(save).not.toHaveBeenCalled();
  await act(() => result.current.confirmPendingImpactAction());
  expect(save).toHaveBeenCalledWith('reviewed');
  expect(result.current.pendingImpactAction).toBeNull();
  expect(result.current.impactDrawerOpen).toBe(false);
});

it('never applies a blocked change and discards its confirmation on close', async () => {
  const { result } = renderHook(usePolicyImpact);
  const save = vi.fn(async () => {});
  await act(() =>
    result.current.runWithImpactConfirmation(
      {
        ...preview,
        blockingWarnings: [{ severity: 'blocking', code: 'LOCKED', message: 'Locked' }],
      },
      'Save',
      save
    )
  );
  await act(() => result.current.confirmPendingImpactAction());
  expect(save).not.toHaveBeenCalled();
  expect(result.current.impactDrawerOpen).toBe(true);
  act(() => result.current.closeImpactDrawer());
  expect(result.current.pendingImpactAction).toBeNull();
  expect(result.current.impactPreview).toBeNull();
});

it('runs only one confirmation when two events arrive in the same render', async () => {
  const { result } = renderHook(usePolicyImpact);
  const save = vi.fn(async () => {});
  await act(() => result.current.runWithImpactConfirmation(preview, 'Save', save));
  await act(async () => {
    await Promise.all([
      result.current.confirmPendingImpactAction(),
      result.current.confirmPendingImpactAction(),
    ]);
  });
  expect(save).toHaveBeenCalledTimes(1);
});
