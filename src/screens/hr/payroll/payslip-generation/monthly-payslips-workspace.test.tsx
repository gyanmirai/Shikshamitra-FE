import { it, vi, expect, afterEach } from 'vitest';
import userEvent from '@testing-library/user-event';
import { screen, cleanup } from '@testing-library/react';
import { renderWithProviders } from 'src/test/test-utils';

import MonthlyPayslipsWorkspace from './monthly-payslips-workspace';

const employeeId = '5b0b0c3e-7f0e-4d0a-9c3e-2a1b4c5d6e7f';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn() }),
  usePathname: () => '/hr/payroll/payslip-generation',
  useSearchParams: () => new URLSearchParams(window.location.search),
}));
vi.mock('src/redux/hr/payslip-api', () => ({
  useGetIssuedPayslipsQuery: () => ({ currentData: { items: [], totalCount: 0 } }),
}));
vi.mock('src/components/customizabaleTable', () => ({ default: () => <div>Issued payslips</div> }));
vi.mock('../salarySlip-generate/salarySlipGenerate', () => ({
  default: ({
    issuedSelection,
  }: {
    issuedSelection?: { employeeId: string; monthYear: string };
  }) => <div>{`Payslip ${issuedSelection?.employeeId} ${issuedSelection?.monthYear}`}</div>,
}));

afterEach(() => {
  cleanup();
  window.history.replaceState(null, '', '/');
});

it('opens the payslip a correction notice links to and returns to the same month', async () => {
  window.history.replaceState(
    null,
    '',
    `/hr/payroll/payslip-generation?month=2026-12&employee=${employeeId}`
  );
  renderWithProviders(<MonthlyPayslipsWorkspace />);
  expect(screen.getByText(`Payslip ${employeeId} 2026-12`)).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Back to payslips' }));
  expect(window.location.search).toBe('?month=2026-12');
});

it('ignores a link value that is not a record id', () => {
  window.history.replaceState(
    null,
    '',
    '/hr/payroll/payslip-generation?month=2026-12&employee=../settings'
  );
  renderWithProviders(<MonthlyPayslipsWorkspace />);
  expect(screen.getByText('Issued payslips')).toBeVisible();
});
