import type { ScheduleListItem } from 'src/redux/communication/schoolScheduleApi';

import { it, vi, expect } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { renderWithProviders } from 'src/test/test-utils';
import { screen, fireEvent, within } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';
import { TableRefreshIndicatorContext } from 'src/components/customizabaleTable/refresh-indicator-context';

import SchoolScheduleTable from './SchoolScheduleTable';

const mocks = vi.hoisted(() => ({ list: vi.fn(), lazyList: vi.fn() }));

vi.mock('src/redux/communication/schoolScheduleApi', () => ({
  useGetSchoolSchedulesQuery: mocks.list,
  useLazyGetSchoolSchedulesQuery: () => [mocks.lazyList],
}));

vi.mock('src/redux/board/boardApi', () => ({
  useGetAcademicHierarchyQuery: () => ({ currentData: { items: [] }, isFetching: false }),
}));

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('./ScheduleDeliveryDialog', () => ({
  default: ({ selection }: { selection: { schedule: ScheduleListItem; status: string } }) => (
    <div role="dialog">{`${selection.status} ${selection.schedule.deliveryOccurrenceKey}`}</div>
  ),
}));

const item: ScheduleListItem = {
  id: 'meeting-1',
  title: 'Parent teacher meeting',
  kind: 'Meeting',
  state: 'Draft',
  date: null,
  recurring: false,
  canManage: true,
  version: 'version-1',
  invitees: null,
  location: 'Room 1',
  timeZone: 'Asia/Kolkata',
  allDay: false,
};

const data = {
  items: [item],
  totalCount: 1,
  counts: { Draft: 1, Scheduled: 0, Ongoing: 0, Completed: 0, Cancelled: 0 },
};

it('keeps the row and its edit and delete buttons clickable during a same-scope refresh', () => {
  const onOpen = vi.fn();
  const onRecordAction = vi.fn();
  const theme = createTheme(defaultSettings);
  const workspace = () => (
    <ThemeProvider theme={theme}>
      <TableRefreshIndicatorContext.Provider value="skeleton">
        <SchoolScheduleTable
          academicYearId="year-1"
          status="Draft"
          initialStatus="Draft"
          onStatusChange={vi.fn()}
          canManage
          onCreate={vi.fn()}
          onOpen={onOpen}
          onRecordAction={onRecordAction}
          scope={{}}
          onScopeChange={vi.fn()}
          viewMode="list"
          onViewChange={vi.fn()}
        />
      </TableRefreshIndicatorContext.Provider>
    </ThemeProvider>
  );

  mocks.list.mockReturnValue({ currentData: data, fulfilledTimeStamp: 1, isFetching: false });
  const view = renderWithProviders(workspace());
  const row = screen.getByRole('row', { name: 'View Parent teacher meeting' });
  const edit = within(row).getByRole('button', { name: 'Edit Parent teacher meeting' });
  const remove = within(row).getByRole('button', { name: 'Delete draft Parent teacher meeting' });

  fireEvent.mouseDown(row);
  mocks.list.mockReturnValue({ currentData: data, fulfilledTimeStamp: 1, isFetching: true });
  view.rerender(workspace());

  expect(screen.getByRole('table')).toHaveAttribute('aria-busy', 'true');
  expect(screen.getByRole('row', { name: 'View Parent teacher meeting' })).toBe(row);
  expect(edit).toBeVisible();
  expect(remove).toBeVisible();

  fireEvent.click(row);
  fireEvent.click(edit);
  fireEvent.click(remove);

  expect(onOpen).toHaveBeenCalledExactlyOnceWith(item.id, undefined);
  expect(onRecordAction.mock.calls).toEqual([
    [item, 'edit', undefined],
    [item, 'cancel', undefined],
  ]);
});

it('opens occurrence-specific delivery details and removes standalone delivery statuses', () => {
  const onOpen = vi.fn();
  const scheduled = {
    ...item,
    state: 'Scheduled',
    deliveryOccurrenceKey: '2026-12-30',
    sendingCount: 1,
    sentCount: 3,
    failedCount: 2,
  };
  mocks.list.mockReturnValue({
    currentData: { ...data, items: [scheduled] },
    isFetching: false,
    fulfilledTimeStamp: 1,
  });
  renderWithProviders(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <SchoolScheduleTable
        academicYearId="year-1"
        status="Scheduled"
        initialStatus="Draft"
        onStatusChange={vi.fn()}
        canManage
        onCreate={vi.fn()}
        onOpen={onOpen}
        onRecordAction={vi.fn()}
        scope={{}}
        onScopeChange={vi.fn()}
        viewMode="list"
        onViewChange={vi.fn()}
      />
    </ThemeProvider>
  );
  expect(screen.queryByRole('tab', { name: /Sending/ })).not.toBeInTheDocument();
  expect(screen.queryByRole('tab', { name: /Failed/ })).not.toBeInTheDocument();
  expect(screen.getByRole('columnheader', { name: /Sending/ })).toBeVisible();
  fireEvent.click(
    screen.getByRole('button', { name: 'View 2 failed deliveries for Parent teacher meeting' })
  );
  expect(screen.getByRole('dialog')).toHaveTextContent('Failed 2026-12-30');
  expect(onOpen).not.toHaveBeenCalled();
});
