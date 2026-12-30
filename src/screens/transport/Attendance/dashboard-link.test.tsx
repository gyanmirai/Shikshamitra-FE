import type { Dayjs } from 'dayjs';
import type { ReactNode } from 'react';
import type { AttendanceRider } from 'src/redux/transport/attendance-api';

import dayjs from 'dayjs';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { it, vi, expect, describe, beforeEach } from 'vitest';
import { screen, render, fireEvent } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';
import { transportAttendancePermissions } from 'src/constants/transport-menu';

import TransportAttendanceScreen from './index';

const { yearsQuery, dayQuery, tripQuery, roster, command } = vi.hoisted(() => ({
  yearsQuery: vi.fn(),
  dayQuery: vi.fn(),
  tripQuery: vi.fn(),
  roster: vi.fn(),
  command: vi.fn(),
}));
let query = '';

vi.mock('src/screens/hr/staff-self-service/use-staff-session-owner', () => ({
  useStaffSessionOwner: () => 'school:staff',
}));
vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams(query) }));
vi.mock('src/redux/transport/attendance-api', () => ({
  attendanceApi: { util: { updateQueryData: () => ({ type: 'test/attendanceUpdated' }) } },
  useGetAttendanceYearsQuery: yearsQuery,
  useGetAttendanceDayQuery: dayQuery,
  useGetAttendanceTripQuery: tripQuery,
  useUpdateAttendanceTripMutation: () => [command, {}],
}));
vi.mock('src/components/custom-breadcrumbs', () => ({ CustomBreadcrumbs: () => null }));
vi.mock('src/components/form-section-card', () => ({
  FormSectionHeader: ({ title, action }: { title: ReactNode; action?: ReactNode }) => (
    <div>
      {title}
      {action}
    </div>
  ),
}));
vi.mock('src/components/custom-select', () => ({ default: () => null }));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('@mui/x-date-pickers/DatePicker', () => ({
  DatePicker: ({
    value,
    onChange,
  }: {
    value: Dayjs | null;
    onChange: (value: Dayjs, context: { validationError: null }) => void;
  }) => (
    <input
      type="date"
      aria-label="Date"
      value={value?.format('YYYY-MM-DD') ?? ''}
      onChange={(event) => onChange(dayjs(event.target.value), { validationError: null })}
    />
  ),
}));
vi.mock('./attendance-roster', () => ({
  default: (props: unknown) => {
    roster(props);
    return null;
  },
}));
vi.mock('./attendance-dialogs', () => ({
  AttendanceCompletionDialog: () => null,
  AttendanceExceptionDialog: () => null,
}));

const date = '2026-12-17';
const refreshAttendance = {
  refetchOnFocus: true,
  refetchOnReconnect: true,
  refetchOnMountOrArgChange: true,
};
const trip = (id: string, direction: 'Pickup' | 'Drop') => ({
  scheduledTripId: id,
  direction,
  routeName: id,
  status: 'Scheduled',
});
const rider: AttendanceRider = {
  memberId: 'student-1',
  name: 'Student One',
  className: null,
  divisionName: null,
  boardingStopId: 'stop-1',
  dropStopId: 'stop-2',
  boardedAt: null,
  droppedAt: null,
  didNotRideReason: null,
  lastMarkedAt: null,
};
const boardingStop = { id: 'stop-1', name: 'Stop 1', time: '07:00', isBoarding: true };
function renderLink(urlQuery: string, writable = false) {
  query = urlQuery;
  const store = configureStore({
    reducer: {
      globalState: () => ({ currentYear: { id: 'year-1' } }),
      auth: () => ({
        permissions: writable
          ? [{ name: transportAttendancePermissions.write, isGranted: true }]
          : [],
      }),
      confirmPopup: () => ({ isChanges: false }),
    },
  });
  return render(
    <Provider store={store}>
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <TransportAttendanceScreen />
      </ThemeProvider>
    </Provider>
  );
}

describe('Dashboard attendance links', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    yearsQuery.mockReturnValue({ currentData: [{ id: 'year-1' }] });
    const data = {
      date,
      today: date,
      trips: [trip('pickup', 'Pickup'), trip('drop-1', 'Drop'), trip('drop-2', 'Drop')],
    };
    dayQuery.mockReturnValue({ data, currentData: data, isFetching: false });
    tripQuery.mockReturnValue({});
  });

  it('allows recording the first student on a scheduled route without a start command', async () => {
    const scheduled = trip('pickup', 'Pickup');
    tripQuery.mockReturnValue({
      currentData: { trip: scheduled, version: null, stops: [boardingStop], riders: [rider] },
    });
    command.mockReturnValue({
      unwrap: async () => ({
        trip: { ...scheduled, status: 'InProgress' },
        version: 'new-version',
      }),
    });
    renderLink('direction=Pickup&tripId=pickup', true);
    expect(screen.queryByRole('button', { name: 'Start' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Complete' })).toBeDisabled();
    expect(roster).toHaveBeenCalledWith(
      expect.objectContaining({ canMark: true, showActions: true })
    );
    await roster.mock.lastCall?.[0].onMark(rider, 'Board');
    expect(command).toHaveBeenCalledOnce();
    expect(command).toHaveBeenCalledWith(
      expect.objectContaining({
        command: {
          kind: 'mark',
          body: {
            version: null,
            memberId: rider.memberId,
            stopId: boardingStop.id,
            action: 'Board',
          },
        },
      })
    );
  });

  it('opens the exact boarding stop selected by an unmarked attendance task', () => {
    const first = boardingStop;
    const second = { ...boardingStop, id: 'stop-3', name: 'Second stop' };
    const secondRider = {
      ...rider,
      memberId: 'student-2',
      name: 'Student Two',
      boardingStopId: second.id,
    };
    tripQuery.mockReturnValue({
      currentData: {
        trip: { ...trip('pickup', 'Pickup'), status: 'InProgress' },
        version: 'saved',
        stops: [first, second],
        riders: [rider, secondRider],
      },
    });
    renderLink(
      'direction=Pickup&tripId=pickup&date=2026-12-17&attention=unmarked&stopId=stop-3',
      true
    );
    expect(roster).toHaveBeenLastCalledWith(
      expect.objectContaining({ stop: expect.objectContaining({ id: 'stop-3' }) })
    );
  });

  it('keeps the actions column on completed attendance without allowing edits', () => {
    const completed = { ...trip('pickup', 'Pickup'), status: 'Completed' };
    tripQuery.mockReturnValue({
      currentData: {
        trip: completed,
        version: 'saved',
        stops: [boardingStop],
        riders: [{ ...rider, didNotRideReason: 'Absent' }],
      },
    });
    renderLink('direction=Pickup&tripId=pickup', true);
    expect(roster).toHaveBeenCalledWith(
      expect.objectContaining({
        canMark: false,
        showActions: true,
        readOnlyReason: 'Attendance is completed.',
      })
    );
    expect(screen.queryByRole('button', { name: 'Complete' })).not.toBeInTheDocument();
  });

  it('does not load a stored year or linked trip that attendance no longer permits', () => {
    yearsQuery.mockReturnValue({ currentData: [] });
    renderLink('tripId=pickup');
    expect(dayQuery).not.toHaveBeenCalled();
    expect(tripQuery).not.toHaveBeenCalled();
    expect(
      screen.getByText(
        'No attendance year is available. Check your assignment with the transport office.'
      )
    ).toBeVisible();
  });

  it('opens the assigned drop-off trip when there are no pickup trips', () => {
    const assigned = trip('afternoon', 'Drop');
    const data = { date, today: date, trips: [assigned] };
    dayQuery.mockReturnValue({ currentData: data });
    tripQuery.mockReturnValue({
      currentData: { trip: assigned, riders: [rider], stops: [boardingStop], version: 'version-1' },
    });
    renderLink('');
    expect(tripQuery).toHaveBeenLastCalledWith(expect.objectContaining({ tripId: 'afternoon' }), {
      ...refreshAttendance,
      skip: false,
    });
    expect(roster).toHaveBeenCalledWith(
      expect.objectContaining({ canMark: false, showActions: false })
    );
    expect(screen.queryByRole('button', { name: 'Complete' })).not.toBeInTheDocument();
  });

  it('shows the empty state without requesting a roster for an unassigned day', () => {
    dayQuery.mockReturnValue({ currentData: { date, today: date, trips: [] } });
    renderLink('');
    expect(
      screen.getByText('No trips are available to you for this direction today.')
    ).toBeVisible();
    expect(tripQuery).toHaveBeenLastCalledWith(expect.objectContaining({ tripId: '' }), {
      ...refreshAttendance,
      skip: true,
    });
  });

  it('loads the linked trip instead of the first trip in the direction', () => {
    renderLink(`direction=Drop&tripId=drop-2&date=${date}`);
    expect(tripQuery).toHaveBeenLastCalledWith(
      expect.objectContaining({ tripId: 'drop-2', date }),
      { ...refreshAttendance, skip: false }
    );
  });

  it('does not silently select another trip when the linked trip is unavailable', () => {
    renderLink(`direction=Drop&tripId=missing&date=${date}`);
    expect(tripQuery).toHaveBeenLastCalledWith(expect.objectContaining({ tripId: '' }), {
      ...refreshAttendance,
      skip: true,
    });
    expect(screen.getByText('The selected route is no longer available.')).toBeInTheDocument();
  });

  it('hides cached route and roster details after the server denies a refresh', () => {
    const denied = trip('private-route', 'Pickup');
    dayQuery.mockReturnValue({
      currentData: { date, today: date, trips: [denied] },
      isError: true,
      error: { status: 403 },
    });
    tripQuery.mockReturnValue({ currentData: { trip: denied, stops: [], riders: [] } });
    renderLink('tripId=private-route', true);
    expect(tripQuery).toHaveBeenLastCalledWith(expect.objectContaining({ tripId: '' }), {
      ...refreshAttendance,
      skip: true,
    });
    expect(roster).not.toHaveBeenCalledWith(expect.objectContaining({ riders: expect.anything() }));
    expect(screen.queryByText('private-route')).not.toBeInTheDocument();
  });

  it('does not open the current run if the requested date and response differ', () => {
    renderLink('direction=Pickup&tripId=pickup&date=2026-12-16');
    expect(dayQuery).toHaveBeenLastCalledWith(
      { owner: 'school:staff', academicYearId: 'year-1', date: '2026-12-16' },
      refreshAttendance
    );
    expect(tripQuery).toHaveBeenLastCalledWith(expect.objectContaining({ tripId: 'pickup' }), {
      ...refreshAttendance,
      skip: true,
    });
    expect(
      screen.getByText('Attendance for the selected date could not be loaded.')
    ).toBeInTheDocument();
  });

  it('loads historical routes read-only from the date picker without a history tab', () => {
    const historicalDate = '2026-12-16';
    const historicalTrip = { ...trip('drop-2', 'Drop'), status: 'InProgress' };
    const data = { date: historicalDate, today: date, trips: [historicalTrip] };
    dayQuery.mockReturnValue({ data, currentData: data, isFetching: false });
    tripQuery.mockReturnValue({
      currentData: {
        trip: historicalTrip,
        version: 'version-1',
        stops: [{ id: 'stop-1', name: 'Stop 1', time: '07:00', isBoarding: true }],
        riders: [],
      },
    });
    renderLink(`view=history&tripId=drop-2&date=${historicalDate}`, true);
    expect(tripQuery).toHaveBeenLastCalledWith(
      expect.objectContaining({ tripId: 'drop-2', date: historicalDate }),
      { ...refreshAttendance, skip: false }
    );
    expect(roster).toHaveBeenCalledWith(expect.objectContaining({ canMark: false }));
    expect(screen.getByLabelText('Date')).toHaveValue(historicalDate);
    expect(screen.queryByRole('tab', { name: 'Trip history' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Complete' })).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Date'), { target: { value: date } });
    expect(dayQuery).toHaveBeenLastCalledWith(
      { owner: 'school:staff', academicYearId: 'year-1', date: undefined },
      refreshAttendance
    );
  });
});
