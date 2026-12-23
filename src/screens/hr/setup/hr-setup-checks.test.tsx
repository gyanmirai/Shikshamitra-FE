import type { HrSetupReadiness } from 'src/redux/hr/hr-setup-readiness-api';

import { it, vi, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

import { HrSetupChecks, SetupCompletion } from './hr-setup-checks';

const warning =
  'A leave rule has zero days. Confirm this is intentional before accepting leave requests.';
const readiness: HrSetupReadiness = {
  academicYearId: 'year',
  availableYears: [],
  isReady: true,
  checks: [
    {
      code: 'leave-policy',
      step: 'policies',
      state: 'ready',
      reason: 'Usable configuration is available.',
      canConfigure: true,
      warning,
    },
  ],
};

it('keeps nonblocking leave advice visible outside the completed section', () => {
  const onOpen = vi.fn();
  render(
    <HrSetupChecks
      checks={readiness.checks}
      readiness={readiness}
      disabled={false}
      onOpen={onOpen}
    />
  );
  expect(screen.getByRole('status')).toHaveTextContent(warning);
  expect(screen.queryByText(/View completed setup/)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Review Default Leave Policy' }));
  expect(onOpen).toHaveBeenCalledWith('leave-policy');
});

it.each([true, false])('shows saved advice at completion when isReady is %s', (isReady) => {
  const { rerender } = render(<SetupCompletion readiness={{ ...readiness, isReady }} />);
  expect(screen.getByRole('status')).toHaveTextContent(warning);
  expect(screen.getByRole('alert')).toHaveTextContent(
    isReady ? 'HR setup is ready' : 'Some setup still needs attention'
  );
  rerender(
    <SetupCompletion
      readiness={{ ...readiness, checks: [{ ...readiness.checks[0], warning: null }] }}
    />
  );
  expect(screen.queryByText(warning)).toBeNull();
});
