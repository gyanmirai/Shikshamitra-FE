import { it, vi, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { calendarPermissions } from 'src/constants/calendar-menu';
import CalendarLayout from 'src/app/(auth-route)/calendar/layout';
import CalendarViewLayout from 'src/app/(auth-route)/calendar/view/layout';
import HolidayLayout from 'src/app/(auth-route)/hr/(Policies)/holiday/layout';
import RetiredHolidayPage from 'src/app/(auth-route)/hr/(Policies)/holiday/page';

import RetiredRequests from './request/page';
import RetiredEventsAndHolidaysPage from './page';
import RetiredTraining from '../../training/page';
import RetiredPerformance from '../../performance/page';

const { redirect, auth } = vi.hoisted(() => ({
  redirect: vi.fn(),
  auth: {
    permissions: [] as { name: string; isGranted: boolean }[],
    loading: false,
    permissionsInitialized: true,
  },
}));

vi.mock('next/navigation', () => ({ redirect }));
vi.mock('react-redux', () => ({
  useSelector: (select: (state: { auth: typeof auth }) => unknown) => select({ auth }),
}));
vi.mock('src/sections/error', () => ({ View403: () => <div>Access denied</div> }));
vi.mock('src/components/loading-screen', () => ({ SplashScreen: () => <div>Loading</div> }));

it('routes the HR bookmark to Calendar View without mounting the retired client', () => {
  RetiredEventsAndHolidaysPage();
  expect(redirect).toHaveBeenCalledWith('/calendar/view');
});

it.each([
  [RetiredRequests, '/calendar/view'],
  [RetiredTraining, '/hr/professional-management/school-cpd'],
  [RetiredPerformance, '/hr/professional-management'],
] as const)('sends the retired bookmark to its guarded destination %s', (page, path) => {
  redirect.mockClear();
  page();
  expect(redirect).toHaveBeenCalledWith(path);
});

it('routes the staff holiday bookmark to Work Calendars', () => {
  RetiredHolidayPage();
  expect(redirect).toHaveBeenCalledWith('/hr/calendars');
});

it.each([
  ['HR.Policies.Holiday', false],
  ['HR.Policies.Calendars.View', true],
] as const)('checks the Work Calendars guard for %s', (name, allowed) => {
  auth.permissions = [{ name, isGranted: true }];
  render(<HolidayLayout>Work Calendars</HolidayLayout>);
  expect(screen.getByText(allowed ? 'Work Calendars' : 'Access denied')).toBeVisible();
});

it.each([
  ['HR only', ['ShikshaMitra.Module.HR'], false],
  ['Calendar only', [calendarPermissions.root], false],
  ['Calendar View only', [calendarPermissions.view], false],
  ['both Calendar grants', [calendarPermissions.root, calendarPermissions.view], true],
] as const)('checks Calendar visibility at the destination with %s', (_, names, allowed) => {
  auth.permissions = names.map((name) => ({ name, isGranted: true }));
  render(
    <CalendarLayout>
      <CalendarViewLayout>
        <div>Calendar content</div>
      </CalendarViewLayout>
    </CalendarLayout>
  );
  expect(screen.getByText(allowed ? 'Calendar content' : 'Access denied')).toBeVisible();
  if (!allowed) expect(screen.queryByText('Calendar content')).not.toBeInTheDocument();
});
