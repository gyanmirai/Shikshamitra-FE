import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { _api as iconifyApi } from '@iconify/react';
import { vi, it, expect, beforeEach } from 'vitest';
import { render, screen, within, waitFor, fireEvent } from '@testing-library/react';
import { createRoomTestWrapper } from 'src/components/timetable/room-defaults-test-fixture';

import RoomTable from './roomTable';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});
const room = {
  id: 'room-a',
  roomName: 'A101',
  capacity: 40,
  totalBenches: 20,
  buildingName: 'Main Building',
  floorName: 'First Floor',
  roomTypeName: 'Classroom',
  features: ['Projector', 'Whiteboard'],
};
const buildings = [
  {
    id: 'building-a',
    buildingName: 'Main Building',
    floors: [{ id: 'floor-a', floorName: 'First Floor', floorNo: 0, roomCount: 2 }],
  },
];
beforeEach(() => {
  iconifyApi.setFetch((...args) => fetch(...args));
  mswServer.use(
    http.get('*/api/auth/session', () => HttpResponse.json(null)),
    http.get('*/api/institute-setup/buildings', () => HttpResponse.json(buildings)),
    http.get('*/api/app/room', ({ request }) => {
      const filtered = Boolean(new URL(request.url).searchParams.get('filter'));
      return HttpResponse.json({ items: filtered ? [] : [room], totalCount: filtered ? 0 : 1 });
    }),
    http.get('https://api.iconify.design/:collection', ({ request, params }) =>
      HttpResponse.json({
        prefix: String(params.collection).replace('.json', ''),
        icons: {},
        not_found: new URL(request.url).searchParams.get('icons')?.split(',') ?? [],
      })
    )
  );
});
function renderTable() {
  const onEdit = vi.fn();
  const onDelete = vi.fn();
  render(<RoomTable onEdit={onEdit} onDelete={onDelete} />, createRoomTestWrapper());
  return { onEdit, onDelete };
}

it.each([
  { edit: false, remove: false },
  { edit: true, remove: false },
  { edit: false, remove: true },
])('shows only the room actions supplied by the workspace: %o', async ({ edit, remove }) => {
  render(
    <RoomTable onEdit={edit ? vi.fn() : undefined} onDelete={remove ? vi.fn() : undefined} />,
    createRoomTestWrapper()
  );
  await screen.findByText('A101');
  expect(Boolean(screen.queryByRole('button', { name: 'Edit room A101' }))).toBe(edit);
  expect(Boolean(screen.queryByRole('button', { name: 'Delete room A101' }))).toBe(remove);
  expect(Boolean(screen.queryByRole('columnheader', { name: 'Actions' }))).toBe(edit || remove);
});

it('names the table and row actions, searches rendered room values, and clears no-results', async () => {
  const { onEdit, onDelete } = renderTable();
  const table = await screen.findByRole('table', { name: 'Rooms table' });
  fireEvent.click(await screen.findByRole('button', { name: 'Edit room A101' }));
  fireEvent.click(screen.getByRole('button', { name: 'Delete room A101' }));
  expect(onEdit).toHaveBeenCalledWith(room);
  expect(onDelete).toHaveBeenCalledWith(
    room,
    expect.objectContaining({ maxResultCount: 25, skipCount: 0 })
  );
  fireEvent.change(screen.getByRole('textbox', { name: 'Search rooms' }), {
    target: { value: 'missing-room' },
  });
  expect(
    await within(table).findByText(/No results found for/, undefined, { timeout: 5000 })
  ).toBeInTheDocument();
  fireEvent.click(within(table).getByRole('button', { name: 'Clear search' }));
  expect(await within(table).findByText('A101', undefined, { timeout: 5000 })).toBeInTheDocument();
});

it('preserves the existing all-buildings table and scopes requests to an expanded floor', async () => {
  const requests: URL[] = [];
  mswServer.use(
    http.get('*/api/app/room', ({ request }) => {
      const url = new URL(request.url);
      requests.push(url);
      return HttpResponse.json({ items: [room], totalCount: 1 });
    })
  );
  renderTable();
  await screen.findByText('A101');
  expect(screen.getByRole('button', { name: 'First Floor 2 rooms' })).toHaveAttribute(
    'aria-expanded',
    'true'
  );
  expect(requests.at(-1)?.searchParams.get('buildingId')).toBe('building-a');
  expect(requests.at(-1)?.searchParams.get('floorId')).toBe('floor-a');
  expect(screen.queryByRole('button', { name: 'Sort by Building' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Sort by Floor' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Go to next page' })).not.toBeInTheDocument();
  expect(screen.getByText('Projector, Whiteboard')).toBeInTheDocument();
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Building' }));
  fireEvent.click(screen.getByRole('option', { name: 'All Buildings' }));
  await waitFor(() => expect(requests.at(-1)?.searchParams.has('buildingId')).toBe(false));
  expect(await screen.findByText('A101')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Sort by Building' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Sort by Floor' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Go to next page' })).toBeDisabled();
  expect(screen.queryByRole('button', { name: 'First Floor 2 rooms' })).not.toBeInTheDocument();
});

it('uses the building sequence and saves the complete room order for one floor', async () => {
  const secondRoom = { ...room, id: 'room-b', roomName: 'A102' };
  let data = [room, secondRoom];
  const save = vi.fn();
  mswServer.use(
    http.get('*/api/institute-setup/buildings', () =>
      HttpResponse.json([
        {
          ...buildings[0],
          floors: [
            { id: 'floor-b', floorName: 'Annex', floorNo: 2, roomCount: 0 },
            ...buildings[0].floors,
          ],
        },
      ])
    ),
    http.get('*/api/app/room', ({ request }) => {
      const floorId = new URL(request.url).searchParams.get('floorId');
      const items = floorId === 'floor-a' ? data : [];
      return HttpResponse.json({ items, totalCount: items.length });
    }),
    http.put(
      '*/api/institute-setup/rooms/buildings/building-a/floors/floor-a/order',
      async ({ request }) => {
        save(await request.json());
        data = [secondRoom, room];
        return new HttpResponse(null, { status: 204 });
      }
    )
  );
  renderTable();
  await screen.findByText('A101');
  expect(
    screen
      .getAllByRole('button', { expanded: true })
      .some((button) => button.textContent?.includes('First Floor'))
  ).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Arrange rooms' }));
  expect(await screen.findByRole('button', { name: 'Drag A101 to reorder' })).toBeEnabled();
  fireEvent.click(await screen.findByRole('button', { name: 'Move A101 down' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save order' }));
  await waitFor(() =>
    expect(save).toHaveBeenCalledWith({
      roomIds: ['room-b', 'room-a'],
      expectedRoomIds: ['room-a', 'room-b'],
    })
  );
  await waitFor(() =>
    expect(
      within(screen.getByRole('table', { name: 'Rooms table' })).getAllByRole('row')[1]
    ).toHaveTextContent('A102')
  );
  fireEvent.click(screen.getByRole('button', { name: 'Annex 0 rooms' }));
  expect(await screen.findByText('No rooms have been added yet')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'First Floor 2 rooms' })).toHaveAttribute(
    'aria-expanded',
    'false'
  );
  expect(screen.getByRole('button', { name: 'Annex 0 rooms' })).toHaveAttribute(
    'aria-expanded',
    'true'
  );
  expect(screen.getAllByRole('table', { name: 'Rooms table' })).toHaveLength(1);
});

it('shows a room request error and retries without presenting a successful empty result', async () => {
  let attempts = 0;
  mswServer.use(
    http.get('*/api/app/room', () => {
      attempts += 1;
      return attempts === 1
        ? HttpResponse.json({}, { status: 500 })
        : HttpResponse.json({ items: [room] });
    })
  );
  renderTable();
  const alert = await screen.findByRole('alert');
  expect(within(alert).getByText('Rooms could not be loaded')).toBeInTheDocument();
  expect(screen.queryByText('No rooms have been added yet')).not.toBeInTheDocument();
  fireEvent.click(within(alert).getByRole('button', { name: 'Retry' }));
  expect(await screen.findByText('A101')).toBeInTheDocument();
  expect(attempts).toBe(2);
});

it('retains the room list when building filters fail and recovers their controls on retry', async () => {
  let attempts = 0;
  mswServer.use(
    http.get('*/api/institute-setup/buildings', () => {
      attempts += 1;
      return attempts === 1 ? HttpResponse.json({}, { status: 500 }) : HttpResponse.json(buildings);
    })
  );
  renderTable();
  await screen.findByText('A101');
  const alert = await screen.findByRole('alert');
  expect(screen.getByRole('combobox', { name: 'Building' })).toHaveAttribute(
    'aria-disabled',
    'true'
  );
  fireEvent.click(within(alert).getByRole('button', { name: 'Retry' }));
  await waitFor(() =>
    expect(screen.getByRole('combobox', { name: 'Building' })).not.toHaveAttribute('aria-disabled')
  );
  expect(await screen.findByText('A101')).toBeInTheDocument();
});

it('sends shared-table pagination, numeric column filters and sorting to the server', async () => {
  const requests: URL[] = [];
  mswServer.use(
    http.get('*/api/app/room', ({ request }) => {
      requests.push(new URL(request.url));
      return HttpResponse.json({ items: [room], totalCount: 1201 });
    })
  );
  renderTable();
  await screen.findByText('A101');
  fireEvent.click(screen.getByRole('button', { name: 'Go to next page' }));
  await waitFor(() => expect(requests.at(-1)?.searchParams.get('skipCount')).toBe('25'));
  fireEvent.click(screen.getByRole('button', { name: 'Filter Seating Capacity' }));
  const filter = screen.getByRole('dialog', { name: 'Filter Seating Capacity' });
  fireEvent.mouseDown(within(filter).getByRole('combobox', { name: /Filter Type/ }));
  fireEvent.click(screen.getByRole('option', { name: 'Greater Than' }));
  fireEvent.change(within(filter).getByLabelText(/^Seating Capacity/), { target: { value: '20' } });
  fireEvent.click(within(filter).getByRole('button', { name: 'Apply' }));
  await waitFor(() =>
    expect(JSON.parse(requests.at(-1)?.searchParams.get('columnFilters') ?? '[]')).toEqual([
      { column: 'capacity', type: 'greaterThan', value: 20 },
    ])
  );
  expect(requests.at(-1)?.searchParams.get('skipCount')).toBe('0');
  fireEvent.click(screen.getByRole('button', { name: 'Sort by Seating Capacity' }));
  await waitFor(() => expect(requests.at(-1)?.searchParams.get('sorting')).toBe('capacity asc'));
});

it('shows assigned division capacity separately from seating capacity and identifies overcapacity', async () => {
  mswServer.use(
    http.get('*/api/app/room', () =>
      HttpResponse.json({
        items: [
          {
            ...room,
            assignedDivisions: [
              {
                divisionId: 'division-a',
                className: 'Class 1',
                divisionName: 'A',
                academicYearName: '2026-27',
                strength: 45,
              },
              {
                divisionId: 'division-b',
                className: 'Class 2',
                divisionName: 'B',
                academicYearName: '2026-27',
                strength: 30,
              },
            ],
          },
        ],
        totalCount: 1,
      })
    )
  );
  renderTable();
  expect(
    await screen.findByText('Class 1 / A (2026-27): 45 (exceeds seating capacity)')
  ).toBeVisible();
  expect(screen.getByText('Class 2 / B (2026-27): 30')).toBeVisible();
  expect(screen.getByText('40')).toBeVisible();
});
