import { it, vi, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

import FinanceDashboardEntry from './FinanceDashboardEntry';

const { useSession } = vi.hoisted(() => ({ useSession: vi.fn() }));
vi.mock('next-auth/react', () => ({ useSession }));
vi.mock('../FinanceAdminDashboard', () => ({
  default: () => <div>Existing admin dashboard</div>,
}));
vi.mock('./FinanceRoleDashboard', () => ({
  default: ({ view }: { view: string }) => <div>Role dashboard for {view}</div>,
}));

beforeEach(() => useSession.mockReset());

it('keeps admins on the existing dashboard, including users with multiple roles', () => {
  useSession.mockReturnValue({
    status: 'authenticated',
    data: { profile: { role: ['Principal', 'admin'] } },
  });
  render(<FinanceDashboardEntry />);
  expect(screen.getByText('Existing admin dashboard')).toBeVisible();
  expect(screen.queryByText(/Role dashboard for/)).not.toBeInTheDocument();
});

it('opens the new experience for a class teacher', () => {
  useSession.mockReturnValue({
    status: 'authenticated',
    data: { profile: { role: 'Class Teacher' } },
  });
  render(<FinanceDashboardEntry />);
  expect(screen.getByText('Role dashboard for teacher')).toBeVisible();
  expect(screen.queryByText('Existing admin dashboard')).not.toBeInTheDocument();
});

it('keeps unsupported roles out of both role-specific dashboards', () => {
  useSession.mockReturnValue({
    status: 'authenticated',
    data: { profile: { role: 'Other school role' } },
  });
  render(<FinanceDashboardEntry />);
  expect(screen.getByRole('alert')).toHaveTextContent(/unavailable for your current role/);
  expect(screen.queryByText(/Role dashboard for|Existing admin dashboard/)).not.toBeInTheDocument();
});
