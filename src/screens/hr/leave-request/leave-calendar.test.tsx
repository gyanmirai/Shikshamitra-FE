import { it, vi, expect } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { render, screen, waitFor } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';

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
vi.mock('src/screens/hr/hooks/useAcademicOrganizationOptions', () => ({
  useAcademicOrganizationOptions: () => ({ options: [] }),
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
