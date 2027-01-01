import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { it, vi, expect, afterEach } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { calendarPermissions } from 'src/constants/calendar-menu';
import { calendarModuleApi } from 'src/redux/calendar/calendarApi';
import EmployeeCalendar from 'src/screens/hr/employee/EmployeeCalendar';
import { defaultSettings } from 'src/components/settings/config-settings';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { act, render, screen, waitFor, cleanup, fireEvent } from '@testing-library/react';

import AddEvent from '../Events/addeventForm';
import HolidayForm from '../Holiday/Components/HolidayForm';

import type { IEventAnnouncement } from '../Events/type';

vi.mock('src/components/editor', () => ({ Editor: () => null }));
vi.mock('src/components/custom-upload', () => ({ default: () => null }));
vi.mock('src/components/back-popup-check/BackPopUpCheck', () => ({
  BackPopUpChecked: ({ children }: { children: React.ReactNode }) => children,
}));
const transport = vi.hoisted(() => ({ request: vi.fn(), owner: 'school:staff' }));
vi.mock('src/redux/service', async () => {
  const { createApi } = await import('@reduxjs/toolkit/query/react');
  const { tagTypes } = await import('src/redux/tagTypes');
  return {
    api: createApi({ tagTypes, baseQuery: transport.request, endpoints: () => ({}) }),
    baseQueryWithAuth: transport.request,
  };
});
vi.mock('src/redux/session-cache', () => ({
  getAuthSessionCacheRevision: () => 1,
  isAuthSessionOwnerCurrent: (_: number, owner: string) => owner === transport.owner,
}));

const school = { currentYear: { id: 'year', startDate: '2026-04-01', endDate: '2027-03-31' } };
const store = configureStore({
  reducer: {
    api: calendarModuleApi.reducer,
    globalState: () => school,
    auth: () => ({
      user: { sub: 'staff', tenantid: transport.owner.split(':')[0] },
      permissionsInitialized: true,
      permissions: [`${calendarPermissions.view}.View`, 'HR.Calendar.View'].map((name) => ({
        name,
        isGranted: true,
      })),
    }),
  },
  middleware: (defaults) => defaults().concat(calendarModuleApi.middleware),
});
afterEach(() => {
  cleanup();
  transport.owner = 'school:staff';
  store.dispatch(calendarModuleApi.util.resetApiState());
  transport.request.mockReset();
});

function renderSchool(content: React.ReactNode) {
  render(
    <Provider store={store}>
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <LocalizationProvider dateAdapter={AdapterDayjs}>{content}</LocalizationProvider>
      </ThemeProvider>
    </Provider>
  );
}

async function openFilter(label: string) {
  renderSchool(<EmployeeCalendar />);
  await screen.findByText('No events or holidays are scheduled for these dates.');
  const initialRequests = transport.request.mock.calls.length;
  fireEvent.mouseDown(screen.getByRole('combobox', { name: label }));
  return initialRequests;
}

const view = { data: { items: [], totalCount: 0 } };
const types = Array.from({ length: 101 }, (_, i) => ({
  id: String(i + 1),
  name: `Type ${i + 1}`,
  isDefault: i === 0,
  isMeeting: i === 100,
  isActive: true,
}));
const archived = { id: 'previous', name: 'Retired type', isActive: false };

function catalogResponse(request: { url: string; params: Record<string, number> }) {
  const event = request.url === '/calendar/event-types';
  const p = request.params;
  const take = event ? (p.maxResultCount ?? 20) : (p.pageSize ?? 10);
  const start = event ? (p.skipCount ?? 0) : ((p.pageNumber ?? 1) - 1) * take;
  return { data: { totalCount: types.length, items: types.slice(start, start + take) } };
}

function renderForm(kind: string, edit: boolean, audienceIds: string[] = []) {
  const event: IEventAnnouncement = {
    id: 'record',
    title: 'School day',
    eventTypeId: archived.id,
    eventType: archived,
    description: '',
    audience: [],
    audienceIds,
    organizations: [],
    classes: [],
    divisions: [],
    startDate: '2026-06-01',
    endDate: '2026-06-01',
    createdBy: 'staff',
    duration: 0,
    createdOn: null,
    status: 1,
    type: archived.id,
    attachment: null,
    link: '',
    eventMode: 'offline',
    recurrenceSummary: '',
    isRecurring: false,
    meetingDate: null,
    startTime: null,
    endTime: null,
  };
  const holiday = {
    id: 'record',
    holidayName: 'School day',
    holidayTypeId: archived.id,
    holidayType: archived,
    audienceIds,
    startDate: '2026-06-01',
    endDate: '2026-06-01',
    createdOn: '2026-05-30',
    createdBy: 'staff',
    audience: [],
    description: '',
    status: 1,
  };
  const url = `/calendar/${kind}-types`;
  transport.request.mockImplementation((request) => {
    if (request.url === '/calendar/events/record') return { data: event };
    if (request.url === '/groups') {
      const { skipCount = 0, maxResultCount = 10 } = request.params;
      const groups = types.map((item) => ({
        id: item.id,
        name: `Group ${item.id}`,
        academicYearId: 'year',
      }));
      return {
        data: {
          totalCount: groups.length,
          items: groups.slice(skipCount, skipCount + maxResultCount),
        },
      };
    }
    return request.url === url ? catalogResponse(request) : view;
  });
  renderSchool(
    kind === 'event' ? (
      <AddEvent initialValues={edit ? event : null} isEdit={edit} onClose={vi.fn()} />
    ) : (
      <HolidayForm initialValues={edit ? holiday : null} isEdit={edit} onClose={vi.fn()} />
    )
  );
}

it.each(['event', 'holiday'])(
  'keeps the later-page %s audience when a new group is added',
  async (kind) => {
    renderForm(kind, true, ['101']);
    const select = await screen.findByTestId(`calendar-${kind}-audience-select`);
    await waitFor(() => expect(select).toHaveTextContent('Group 101'));
    fireEvent.mouseDown(screen.getByRole('combobox', { name: /Audience/ }));
    fireEvent.click(await screen.findByText('Group 1'));
    await waitFor(() => expect(select).toHaveTextContent('Group 101Group 1'));
    const requests = transport.request.mock.calls.filter(([request]) => request.url === '/groups');
    expect(requests).toHaveLength(2);
    expect(requests.every(([request]) => request.params.includeDetails === false)).toBe(true);
    expect(requests.every(([request]) => request.params.academicYearId === 'year')).toBe(true);
    expect(requests.every(([request]) => request.expectedSessionOwner === transport.owner)).toBe(
      true
    );
    act(() => {
      transport.owner = 'other:staff';
      store.dispatch({ type: 'test/switchSchool' });
    });
    expect(await screen.findByText(/school context changed/)).toBeVisible();
    expect(screen.queryByText('Group 101')).toBeNull();
    expect(screen.queryByTestId(`calendar-${kind}-audience-select`)).toBeNull();
    expect(
      transport.request.mock.calls.filter(([request]) => request.url === '/groups')
    ).toHaveLength(2);
  }
);

it.each(['event', 'holiday'])(
  'blocks %s edits when the saved group is unavailable',
  async (kind) => {
    renderForm(kind, true, ['restricted']);
    expect(await screen.findByText(/saved audience group is unavailable/)).toBeVisible();
    expect(screen.queryByText(/restricted/)).toBeNull();
    expect(screen.queryByTestId(`calendar-${kind}-audience-select`)).toBeNull();
  }
);

it.each([
  ['event', false],
  ['event', true],
  ['holiday', false],
  ['holiday', true],
] as const)('selects a later active %s type in the form (edit=%s)', async (kind, edit) => {
  const url = `/calendar/${kind}-types`;
  renderForm(kind, edit);
  const selected = await screen.findByText(edit ? archived.name : 'Type 1');
  fireEvent.mouseDown(selected);
  fireEvent.click(await screen.findByText('Type 101'));
  await waitFor(() =>
    expect(screen.getByTestId(`calendar-${kind}-type-select`)).toHaveTextContent('Type 101')
  );
  if (kind === 'event') expect(screen.getAllByText('Meeting Date *').length).toBeGreaterThan(0);
  const calls = transport.request.mock.calls.filter(([request]) => request.url === url);
  expect(calls).toHaveLength(2);
  expect(calls.every(([request]) => request.params.activeOnly === true)).toBe(true);
  expect(calls.every(([request]) => request.expectedSessionOwner === transport.owner)).toBe(true);
});

it.each(['event', 'holiday'])(
  'allows a retry when a new %s receives a retired type',
  async (kind) => {
    let first = true;
    transport.request.mockImplementation((request) => {
      if (request.url !== `/calendar/${kind}-types`) return view;
      const item = first ? archived : types[0];
      first = false;
      return { data: { totalCount: 1, items: [item] } };
    });
    renderSchool(
      kind === 'event' ? (
        <AddEvent onClose={vi.fn()} />
      ) : (
        <HolidayForm initialValues={null} onClose={vi.fn()} />
      )
    );
    expect(await screen.findByText('Could not load calendar types.')).toBeVisible();
    expect(screen.queryByText(archived.name)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Type 1')).toBeVisible();
  }
);

it.each(['Event', 'Holiday'])(
  'lets staff filter by the last %s type and return to ALL',
  async (kind) => {
    const event = kind === 'Event';
    const url = event ? '/calendar/event-types' : '/calendar/holiday-types';
    const filter = event ? 'eventTypeIds' : 'holidayTypeIds';
    transport.request.mockImplementation((request) => {
      if (request.url === '/calendar/view') return view;
      return catalogResponse(request);
    });
    const initialRequests = await openFilter(`${kind} Type`);
    fireEvent.click(await screen.findByText('Type 101'));
    expect(initialRequests).toBe(1);
    const calls = transport.request.mock.calls.filter(([request]) => request.url === url);
    expect(calls).toHaveLength(2);
    expect(calls.every(([request]) => request.expectedSessionOwner === transport.owner)).toBe(true);
    expect(calls.every(([request]) => request.params.activeOnly === false)).toBe(true);
    await waitFor(() =>
      expect(transport.request.mock.lastCall?.[0].params.getAll(filter)).toEqual(['101'])
    );
    fireEvent.click(screen.getByText('ALL'));
    expect(
      await screen.findByText('No events or holidays are scheduled for these dates.')
    ).toBeVisible();
  }
);

it('does not show a partial catalog and retries after a failed second page', async () => {
  transport.request
    .mockResolvedValueOnce(view)
    .mockResolvedValueOnce({ data: { totalCount: 101, items: types.slice(0, 100) } })
    .mockResolvedValueOnce({ error: { status: 503 } })
    .mockResolvedValueOnce({ data: { totalCount: 1, items: types.slice(0, 1) } });
  await openFilter('Event Type');
  expect(await screen.findByText('Could not load types. Reopen to retry.')).toBeVisible();
  expect(screen.queryByText('Type 1')).toBeNull();
  const input = screen.getByRole('combobox', { name: 'Event Type' });
  fireEvent.keyDown(input, { key: 'Escape' });
  fireEvent.mouseDown(input);
  expect(await screen.findByText('Type 1')).toBeVisible();
});

it.each(['duplicate', 'owner change', 'count change'])(
  'rejects pages after a %s',
  async (change) => {
    transport.request
      .mockResolvedValueOnce({ data: { totalCount: 101, items: types.slice(0, 100) } })
      .mockImplementationOnce(() => {
        if (change === 'owner change') transport.owner = 'other:staff';
        return {
          data: {
            totalCount: change === 'count change' ? 102 : 101,
            items: [types[change === 'duplicate' ? 0 : 100]],
          },
        };
      });
    const result = await store.dispatch(
      calendarModuleApi.endpoints.getCalendarOptions.initiate({
        owner: transport.owner,
        kind: 'holiday',
      })
    );
    expect(result.isError).toBe(true);
    expect(result.data).toBeUndefined();
  }
);
