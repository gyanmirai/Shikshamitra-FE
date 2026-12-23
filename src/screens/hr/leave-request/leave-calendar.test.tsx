import { it, vi, expect } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { defaultSettings } from 'src/components/settings/config-settings';
import { act, render, screen, waitFor, fireEvent } from '@testing-library/react';

import LeaveCalender from './leave-calender';

const currentYear = {
  id: 'school-year',
  startDate: '2025-04-01T00:00:00+05:30',
  endDate: '2026-03-31T00:00:00+05:30',
};
const trigger = vi.fn(() => ({
  unwrap: async () => ({
    totalCount: 1,
    items: [
      {
        id: 'leave',
        startDate: '2026-03-31',
        endDate: '2026-03-31',
        employeeName: 'Test Staff',
        paidType: 'Paid',
        status: 'APPROVED',
      },
    ],
  }),
}));

vi.mock('src/components/customDialog', () => ({ default: () => null }));
vi.mock('react-redux', () => ({
  useSelector: (select: (state: unknown) => unknown) =>
    select({ auth: {}, globalState: { currentYear } }),
}));
vi.mock('src/redux/hr/leaveApi', () => ({
  useLazyGetLeaveCalendarQuery: () => [trigger],
}));
const stageLookup = { isError: false, refetch: vi.fn() };
vi.mock('src/screens/hr/hooks/useAcademicOrganizationOptions', () => ({
  useAcademicOrganizationOptions: () => ({
    ...stageLookup,
    options: stageLookup.isError
      ? []
      : [
          { id: 'primary', name: 'Primary' },
          { id: 'secondary', name: 'Secondary' },
        ],
  }),
}));

it('requests and displays leave through the last school day of the academic year', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 2, 15));
  try {
    render(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <LeaveCalender />
      </ThemeProvider>
    );
    await waitFor(() => expect(trigger).toHaveBeenCalled());
    expect(trigger).toHaveBeenCalledWith(
      expect.objectContaining({ rangeEnd: expect.stringMatching(/^2026-03-31T23:59:59/) }),
      false
    );
    expect(await screen.findByText('Paid [Test Staff] APPROVED')).toBeInTheDocument();
  } finally {
    vi.useRealTimers();
  }
});

const calendar = () => (
  <ThemeProvider theme={createTheme(defaultSettings)}>
    <LeaveCalender />
  </ThemeProvider>
);

it('selects and clears a stage on the server and resets it on year changes', async () => {
  trigger.mockClear();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 2, 15));
  try {
    const view = render(calendar());
    const select = async (name: string, mediumStageId?: string) => {
      await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
      fireEvent.click(screen.getByRole('button', { name: /Filter by medium stage/ }));
      fireEvent.click(await screen.findByRole('menuitem', { name }));
      await waitFor(() =>
        expect(trigger).toHaveBeenLastCalledWith(
          expect.objectContaining({ academicYearId: currentYear.id, mediumStageId, page: 1 }),
          false
        )
      );
    };
    await select('Primary', 'primary');
    await select('All medium stages');
    await select('Secondary', 'secondary');
    currentYear.id = 'another-year';
    view.rerender(calendar());
    await waitFor(() =>
      expect(trigger).toHaveBeenLastCalledWith(
        expect.objectContaining({ academicYearId: 'another-year', mediumStageId: undefined }),
        false
      )
    );
  } finally {
    currentYear.id = 'school-year';
    vi.useRealTimers();
  }
});

it('aborts the active request and never starts another page after leaving the calendar', async () => {
  trigger.mockClear();
  const abort = vi.fn();
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  trigger.mockImplementationOnce(() => ({
    abort,
    unwrap: async () => {
      await gate;
      return {
        totalCount: 20001,
        items: Array.from({ length: 500 }, (_, i) => ({
          id: String(i),
          startDate: '2026-03-31',
          endDate: '2026-03-31',
          employeeName: 'Staff',
          paidType: 'Paid',
          status: 'APPROVED',
        })),
      };
    },
  }));
  const view = render(calendar());
  await waitFor(() => expect(trigger).toHaveBeenCalledTimes(1));
  view.unmount();
  await act(async () => release());
  expect(abort).toHaveBeenCalledTimes(1);
  expect(trigger).toHaveBeenCalledTimes(1);
});

it('retries an unavailable stage list without reloading the calendar', async () => {
  stageLookup.isError = true;
  trigger.mockClear();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 2, 15));
  try {
    render(calendar());
    expect(await screen.findByText('Paid [Test Staff] APPROVED')).toBeInTheDocument();
    const calls = trigger.mock.calls.length;
    fireEvent.click(screen.getByRole('button', { name: 'Retry stages' }));
    expect(stageLookup.refetch).toHaveBeenCalledOnce();
    expect(trigger).toHaveBeenCalledTimes(calls);
  } finally {
    stageLookup.isError = false;
    vi.useRealTimers();
  }
});
