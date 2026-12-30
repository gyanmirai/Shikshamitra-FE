import { it, vi, expect, afterEach } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { renderWithProviders } from 'src/test/test-utils';
import { act, screen, cleanup, fireEvent } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';

import MonthlyPayslipsWorkspace from './monthly-payslips-workspace';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn() }),
  usePathname: () => '/hr/payroll/payslip-generation',
  useSearchParams: () => new URLSearchParams('month=2026-10'),
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('@mui/x-date-pickers', () => ({ DatePicker: () => null }));
vi.mock('../salary-payments', () => ({ default: () => null }));
vi.mock('../salarySlip-generate/salarySlipGenerate', () => ({ default: () => null }));

const list = vi.hoisted(() => vi.fn());
vi.mock('src/redux/hr/payslip-api', () => ({ useGetIssuedPayslipsQuery: list }));

function openSearch() {
  vi.useFakeTimers();
  list.mockImplementation(({ search }) => ({
    currentData: {
      items: [
        {
          id: search ?? 'first',
          employeeName: search ?? 'First',
          monthYear: '2026-10',
          issuedAt: '2026-11-01T00:00:00Z',
        },
      ],
      totalCount: 1,
    },
  }));
  renderWithProviders(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <MonthlyPayslipsWorkspace />
    </ThemeProvider>
  );
  return screen.getByRole('textbox', { name: 'Search table' });
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  list.mockReset();
});

it('commits a complete staff code immediately and guards the previous row while typing', () => {
  const box = openSearch();
  const view = () => screen.getByRole('button', { name: /View payslip for/ });
  expect(view()).toBeEnabled();
  fireEvent.change(box, { target: { value: ' PAY-001 ' } });
  expect(view()).toBeDisabled();
  fireEvent.keyDown(box, { key: 'Enter' });
  expect(list.mock.lastCall?.[0]).toEqual({
    search: 'PAY-001',
    monthYear: '2026-10',
    skipCount: 0,
    maxResultCount: 25,
  });
  expect(view()).toBeEnabled();
  fireEvent.change(box, { target: { value: 'Second' } });
  act(() => vi.advanceTimersByTime(499));
  expect(list.mock.lastCall?.[0].search).toBe('PAY-001');
  expect(view()).toBeDisabled();
  act(() => vi.advanceTimersByTime(1));
  expect(list.mock.lastCall?.[0].search).toBe('Second');
  expect(view()).toBeEnabled();
  fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
  fireEvent.keyDown(box, { key: 'Enter' });
  expect(list.mock.lastCall?.[0].search).toBeUndefined();
  expect(view()).toBeEnabled();
});

it('returns to the unfiltered list after clearing and immediately opening staff lookup', () => {
  const box = openSearch();
  fireEvent.change(box, { target: { value: 'Second' } });
  fireEvent.keyDown(box, { key: 'Enter' });
  expect(list.mock.lastCall?.[0].search).toBe('Second');

  fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
  fireEvent.click(screen.getByRole('button', { name: 'Find by employee' }));
  fireEvent.click(screen.getByRole('button', { name: 'Back to payslips' }));
  act(() => vi.advanceTimersByTime(500));

  expect(screen.getByRole('textbox', { name: 'Search table' })).toHaveValue('');
  expect(list.mock.lastCall?.[0].search).toBeUndefined();
  expect(screen.getByRole('button', { name: /View payslip for First/ })).toBeEnabled();
});

it('leaves composition, shortcuts and repeats to the ordinary typing delay', () => {
  const box = openSearch();
  fireEvent.change(box, { target: { value: 'Second' } });
  [
    { isComposing: true },
    { keyCode: 229 },
    { repeat: true },
    { ctrlKey: true },
    { shiftKey: true },
    { altKey: true },
    { metaKey: true },
  ].forEach((options) => {
    fireEvent.keyDown(box, { key: 'Enter', ...options });
    expect(list.mock.lastCall?.[0].search).toBeUndefined();
  });
  act(() => vi.advanceTimersByTime(500));
  expect(list.mock.lastCall?.[0].search).toBe('Second');
});
