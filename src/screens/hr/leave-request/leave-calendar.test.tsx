import userEvent from '@testing-library/user-event';
import { createTheme } from 'src/theme/create-theme';
import { it, vi, expect, afterEach, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { ThemeProvider, getContrastRatio } from '@mui/material/styles';
import { defaultSettings } from 'src/components/settings/config-settings';

import LeaveCalender from './leave-calender';

const initialYear = {
  id: 'school-year',
  startDate: '2025-04-01T00:00:00+05:30',
  endDate: '2026-03-31T00:00:00+05:30',
};
let currentYear = initialYear;
const stages = {
  items: [
    { id: 'primary', label: 'English - Primary' },
    { id: 'secondary', label: 'English - Secondary' },
  ],
};
const retryStages = vi.fn();
let stagesFailed = false;
const leave = {
  id: 'leave',
  startDate: '2026-03-31',
  endDate: '2026-03-31',
  employeeName: 'Test Staff',
  paidType: 'Paid',
  status: 'APPROVED',
  mediumStageId: 'primary',
};
const trigger = vi.fn(() => ({
  unwrap: async () => ({ totalCount: 1, items: [leave] }),
}));

vi.mock('src/components/customDialog', () => ({ default: () => null }));
vi.mock('react-redux', () => ({
  useSelector: (select: (state: unknown) => unknown) =>
    select({ auth: {}, globalState: { currentYear } }),
}));
vi.mock('src/redux/hr/leaveApi', () => ({
  useLazyGetLeaveCalendarQuery: () => [trigger],
}));
vi.mock('src/redux/academicOrganizationOptions/academicOrganizationOptionsApi', () => ({
  useGetAcademicOrganizationOptionsQuery: () => ({
    currentData: stagesFailed ? undefined : stages,
    isLoading: false,
    isFetching: false,
    isError: stagesFailed,
    refetch: retryStages,
  }),
}));

function Calendar() {
  return (
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <LeaveCalender />
    </ThemeProvider>
  );
}

beforeEach(() => {
  currentYear = initialYear;
  stagesFailed = false;
  retryStages.mockClear();
  trigger.mockClear();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 2, 15));
});

afterEach(() => {
  vi.useRealTimers();
});

it('requests and displays leave through the last school day of the academic year', async () => {
  render(<Calendar />);
  await waitFor(() => expect(trigger).toHaveBeenCalled());
  expect(trigger).toHaveBeenCalledWith(
    expect.objectContaining({ rangeEnd: expect.stringMatching(/^2026-03-31T23:59:59/) }),
    false
  );
  const title = await screen.findByText('Paid [Test Staff] APPROVED');
  expect(title).toBeVisible();
  const foreground = title.closest<HTMLElement>('.fc-event-main')!.style.color;
  const background = title.closest<HTMLElement>('.fc-event')!.style.backgroundColor;
  expect(getContrastRatio(foreground, background)).toBeGreaterThanOrEqual(4.5);
});

it('retries unavailable medium stages without discarding or refetching loaded leave', async () => {
  const user = userEvent.setup();
  stagesFailed = true;
  const { rerender } = render(<Calendar />);
  const title = await screen.findByText('Paid [Test Staff] APPROVED');
  expect(screen.getByRole('alert')).toHaveTextContent('Medium stages could not be loaded.');
  await user.click(screen.getByRole('button', { name: 'Retry stages' }));
  expect(retryStages).toHaveBeenCalledTimes(1);
  expect(title).toBeVisible();
  stagesFailed = false;
  rerender(<Calendar />);
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.getByRole('combobox', { name: 'Medium stage' })).toBeVisible();
  expect(screen.getByText('Paid [Test Staff] APPROVED')).toBeVisible();
  expect(trigger).toHaveBeenCalledTimes(1);
});

it('searches, filters and clears the stage across pages without reloading the calendar', async () => {
  const user = userEvent.setup();
  const other = {
    ...leave,
    id: 'second',
    employeeName: 'Other Staff',
    mediumStageId: 'secondary',
    startDate: '2026-03-30',
    endDate: '2026-03-30',
  };
  trigger
    .mockReturnValueOnce({
      unwrap: async () => ({ totalCount: 501, items: Array(500).fill(leave) }),
    })
    .mockReturnValueOnce({ unwrap: async () => ({ totalCount: 501, items: [other] }) });
  render(<Calendar />);
  expect(await screen.findByText('Paid [Other Staff] APPROVED')).toBeVisible();
  expect(trigger).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 }), false);
  const selector = screen.getByRole('combobox', { name: 'Medium stage' });
  selector.focus();
  await user.keyboard('{Enter}');
  await user.type(screen.getByRole('textbox', { name: 'Search Medium stage' }), 'secondary');
  expect(screen.queryByRole('option', { name: 'English - Primary' })).toBeNull();
  await user.click(screen.getByRole('option', { name: 'English - Secondary' }));
  await waitFor(() => expect(screen.queryByText('Paid [Test Staff] APPROVED')).toBeNull());
  expect(screen.getByText('Paid [Other Staff] APPROVED')).toBeVisible();
  expect(screen.getByRole('alert')).toHaveTextContent('Loaded 2 of 501 leave events');
  await user.click(selector);
  await user.click(screen.getByRole('option', { name: 'All medium stages' }));
  expect(await screen.findByText('Paid [Test Staff] APPROVED')).toBeVisible();
  expect(trigger).toHaveBeenCalledTimes(2);
});

it('distinguishes a filtered empty result and resets the filter and dates on year change', async () => {
  const user = userEvent.setup();
  const { rerender } = render(<Calendar />);
  await screen.findByText('Paid [Test Staff] APPROVED');
  await user.click(screen.getByRole('combobox', { name: 'Medium stage' }));
  await user.click(screen.getByRole('option', { name: 'English - Secondary' }));
  expect(await screen.findByText(/No leave events for this stage/)).toBeVisible();
  currentYear = { id: 'next', startDate: '2026-04-01', endDate: '2027-03-31' };
  trigger.mockReturnValueOnce({ unwrap: async () => ({ totalCount: 0, items: [] }) });
  rerender(<Calendar />);
  expect(await screen.findByText('No leave events in the selected dates.')).toBeVisible();
  expect(screen.getByRole('combobox', { name: 'Medium stage' })).toHaveTextContent(
    'All medium stages'
  );
  expect(trigger).toHaveBeenLastCalledWith(
    expect.objectContaining({
      academicYearId: 'next',
      rangeStart: expect.stringMatching(/^2026-04-01T/),
    }),
    false
  );
});
