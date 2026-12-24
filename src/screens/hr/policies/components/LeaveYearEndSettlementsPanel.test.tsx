import React from 'react';
import { it, vi, expect, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';

import { LeaveYearEndSettlementsPanel } from './LeaveYearEndSettlementsPanel';

const fixture = vi.hoisted(() => ({
  run: {
    id: 'draft',
    academicYearId: 'annual',
    status: 'Draft',
    totalItems: 1,
    blockedItems: 0,
    reviewToken: 'reviewed',
    awaitingYearEnd: false,
    includesOwnPayout: false,
    items: [],
  },
  finalize: vi.fn(),
}));

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/components/customizabaleTable', () => ({ default: () => null }));
vi.mock('src/components/customizabaleTable/table-export', () => ({ exportTable: vi.fn() }));
vi.mock('./HRPolicySharedUI', () => ({ DrawerHeader: () => null }));
vi.mock('src/redux/hr/leaveApi', () => ({
  useGetLeaveYearEndSettlementPageQuery: () => ({ currentData: fixture.run }),
  usePreviewLeaveYearEndSettlementMutation: () => [vi.fn(), {}],
  useFinalizeLeaveYearEndSettlementMutation: () => [fixture.finalize, {}],
  useLazyGetLeaveYearEndSettlementExportQuery: () => [vi.fn()],
}));

afterEach(cleanup);

function openPanel(awaitingYearEnd: boolean, includesOwnPayout = false) {
  fixture.run.awaitingYearEnd = awaitingYearEnd;
  fixture.run.includesOwnPayout = includesOwnPayout;
  render(<LeaveYearEndSettlementsPanel academicYearId="annual" canPost canPreview />);
  fireEvent.click(screen.getByRole('button', { name: 'Review year-end settlements' }));
  return screen.getByRole('button', { name: 'Finalize settlement' });
}

it('keeps previews available while the school year is open', () => {
  expect(openPanel(true)).toBeDisabled();
  expect(screen.getByText(/after the academic year ends/i)).toBeVisible();
  expect(screen.getByRole('button', { name: 'Refresh preview' })).toBeEnabled();
  expect(fixture.finalize).not.toHaveBeenCalled();
});

it('explains the paid leave freeze before finalizing a closed year', () => {
  fireEvent.click(openPanel(false));
  expect(screen.getByText(/locks paid leave/i)).toBeVisible();
  expect(fixture.finalize).not.toHaveBeenCalled();
});

it('blocks the entire settlement when another page contains the operator’s payout', () => {
  expect(openPanel(false, true)).toBeDisabled();
  expect(screen.getByText(/includes your own payout/i)).toBeVisible();
  expect(fixture.finalize).not.toHaveBeenCalled();
});
