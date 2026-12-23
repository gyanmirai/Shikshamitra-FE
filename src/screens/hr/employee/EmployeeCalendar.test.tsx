import { Provider } from 'react-redux';
import { it, vi, expect } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { render, screen } from '@testing-library/react';
import { calendarPermissions } from 'src/constants/calendar-menu';

import EmployeeCalendar from './EmployeeCalendar';

vi.mock('src/screens/calendar/CalendarView', () => ({
  default: ({ embedded }: { embedded: boolean }) => (
    <div>{embedded ? 'School events' : 'Standalone calendar'}</div>
  ),
}));
vi.mock('src/sections/error', () => ({ View403: () => <div>Access denied</div> }));
vi.mock('src/components/loading-screen', () => ({ SplashScreen: () => <div>Loading</div> }));

function showCalendar(names: string[], permissionsInitialized = true) {
  const auth = {
    loading: false,
    permissionsInitialized,
    permissions: names.map((name) => ({ name, isGranted: true })),
  };
  const store = configureStore({ reducer: { auth: () => auth } });
  render(
    <Provider store={store}>
      <EmployeeCalendar />
    </Provider>
  );
}

const navigation = `${calendarPermissions.view}.View`;
const view = 'HR.Calendar.View';

it('mounts the embedded calendar for a viewer with navigation and read access', () => {
  showCalendar([navigation, view]);
  expect(screen.getByText('School events')).toBeVisible();
});

it.each([[], [navigation], [view]].map((grants) => ({ grants })))(
  'does not start calendar queries with only $grants',
  ({ grants }) => {
    showCalendar(grants);
    expect(screen.getByText('Access denied')).toBeVisible();
    expect(screen.queryByText('School events')).toBeNull();
  }
);

it('waits until the permission snapshot is initialized', () => {
  showCalendar([navigation, view], false);
  expect(screen.getByText('Loading')).toBeVisible();
  expect(screen.queryByText('School events')).toBeNull();
});
