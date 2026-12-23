import type { Board } from 'src/types/school';

import { Provider } from 'react-redux';
import { api } from 'src/redux/service';
import { it, vi, expect } from 'vitest';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { configureStore } from '@reduxjs/toolkit';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

import { DivisionRoomField } from './division-room-field';
import { AcademicSetupContext } from './academic-setup-context';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});

const rooms = [
  {
    id: 'b101',
    roomName: 'B101',
    buildingName: 'Science Block',
    floorName: 'First Floor',
    capacity: 24,
  },
  {
    id: 'a001',
    roomName: 'A001',
    buildingName: 'Main Block',
    floorName: 'Ground Floor',
    capacity: 30,
  },
  {
    id: 'b102',
    roomName: 'B102',
    buildingName: 'Science Block',
    floorName: 'First Floor',
    capacity: 32,
  },
];

function renderPicker(roomNumber?: string, boards?: Board[]) {
  const onChange = vi.fn();
  const store = configureStore({
    reducer: { [api.reducerPath]: api.reducer },
    middleware: (defaults) => defaults().concat(api.middleware),
  });
  mswServer.use(http.get('*/api/auth/session', () => HttpResponse.json(null)));
  render(
    <Provider store={store}>
      <AcademicSetupContext.Provider value={{ isOnboarding: false, boards }}>
        <DivisionRoomField
          classId="standard-1"
          divisionId="division-1"
          disabled={false}
          hasClassShift
          roomNumber={roomNumber}
          strength={16}
          onChange={onChange}
        />
      </AcademicSetupContext.Provider>
    </Provider>
  );
  const input = screen.getByRole('combobox', { name: 'Room' });
  fireEvent.focus(input);
  return { onChange, input };
}

it('groups interleaved results and selects and clears a stable room ID', async () => {
  mswServer.use(
    http.get('*/api/app/room', ({ request }) => {
      const filter = new URL(request.url).searchParams.get('filter') ?? '';
      return HttpResponse.json({ items: filter.includes('›') ? [] : rooms, totalCount: 3 });
    })
  );
  const { input, onChange } = renderPicker();
  expect(await screen.findByRole('option', { name: 'B101' })).toBeVisible();
  expect(screen.getAllByText('Science Block › First Floor')).toHaveLength(1);
  expect(screen.getByText('Main Block › Ground Floor')).toBeVisible();
  fireEvent.click(screen.getByRole('option', { name: 'B102' }));
  expect(onChange).toHaveBeenLastCalledWith('b102', 32);
  expect(input).toHaveValue('Science Block › First Floor › B102');
  fireEvent.click(screen.getByRole('button', { name: 'Open' }));
  expect(await screen.findByRole('option', { name: 'B101' })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
  expect(onChange).toHaveBeenLastCalledWith('', undefined);
});

it('explains how to reach more rooms and keeps booked rooms visible when paging', async () => {
  const moreRooms = Array.from({ length: 24 }, (_, index) => ({
    ...rooms[0],
    id: `floor-room-${index}`,
    roomName: `Floor room ${index + 1}`,
  }));
  const conflict = 'Room already booked for A in Morning';
  mswServer.use(
    http.get('*/api/app/room', ({ request }) => {
      const offset = new URL(request.url).searchParams.get('skipCount');
      return HttpResponse.json({
        items:
          offset === '0'
            ? [rooms[0], ...moreRooms]
            : [{ ...rooms[1], divisionBookingConflict: conflict }],
        totalCount: 26,
      });
    })
  );
  const { input } = renderPicker();
  await screen.findByRole('option', { name: 'Floor room 24' });
  expect(input).toHaveAccessibleDescription(
    expect.stringContaining('Type to search all 26 rooms.')
  );
  const listbox = screen.getByRole('listbox');
  Object.defineProperties(listbox, {
    scrollHeight: { value: 600 },
    offsetHeight: { value: 300 },
  });
  listbox.scrollTop = 300;
  fireEvent.scroll(listbox);
  expect(await screen.findByRole('option', { name: /A001.*Room already booked/ })).toHaveAttribute(
    'aria-disabled',
    'true'
  );
  expect(screen.getByRole('option', { name: 'Floor room 24' })).toBeVisible();
});

it('shows booked rooms as disabled with the conflict while allowing a free room', async () => {
  const divisionBookingConflict = 'Room already booked for A in Morning';
  mswServer.use(
    http.get('*/api/app/room', () =>
      HttpResponse.json({
        items: [{ ...rooms[0], divisionBookingConflict }, rooms[1]],
        totalCount: 2,
      })
    )
  );
  const { input, onChange } = renderPicker();
  const booked = await screen.findByRole('option', {
    name: /B101.*Room already booked for A in Morning/,
  });
  expect(booked).toHaveAttribute('aria-disabled', 'true');
  expect(booked).toHaveTextContent('B101');
  expect(booked).not.toHaveTextContent(divisionBookingConflict);
  fireEvent.mouseOver(booked);
  expect(await screen.findByRole('tooltip')).toHaveTextContent(divisionBookingConflict);
  fireEvent.click(booked);
  expect(onChange).not.toHaveBeenCalled();
  expect(screen.getByRole('listbox')).toBeVisible();
  fireEvent.mouseLeave(booked);
  fireEvent.keyDown(input, { key: 'End' });
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(onChange).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('option', { name: rooms[1].roomName }));
  expect(onChange).toHaveBeenCalledWith(rooms[1].id, rooms[1].capacity);
});

it('names the holding class only when the scoped hierarchy identifies it unambiguously', async () => {
  const recordDates = {
    creationTime: '',
    creatorId: '',
    lastModificationTime: '',
    lastModifierId: '',
  };
  const classWithRoom = (id: string, className: string, roomId: string) => ({
    ...recordDates,
    id,
    name: className,
    educationMediumStageId: 'primary',
    shift: { shiftName: 'Morning' },
    divisions: [{ ...recordDates, id: `${id}-a`, name: 'A', roomId, standardId: id, strength: 25 }],
  });
  const boards: Board[] = [
    {
      ...recordDates,
      id: 'board',
      type: 0,
      name: 'CBSE',
      academicYearId: 'year',
      educationMediums: [
        {
          ...recordDates,
          id: 'medium',
          name: 'English',
          educationBoardId: 'board',
          educationMediumStages: [
            {
              ...recordDates,
              id: 'primary',
              name: 'Primary',
              educationMediumId: 'medium',
              standards: [
                classWithRoom('owner', 'Class 1', rooms[0].id),
                classWithRoom('possibly-hidden', 'Class 2', rooms[1].id),
                classWithRoom('same-name-left', 'Class 3', rooms[2].id),
                classWithRoom('same-name-right', 'Class 4', rooms[2].id),
              ],
            },
          ],
        },
      ],
    },
  ];
  const namedConflict = 'Room already booked for A in Morning';
  mswServer.use(
    http.get('*/api/app/room', () =>
      HttpResponse.json({
        items: [
          { ...rooms[0], divisionBookingConflict: namedConflict },
          { ...rooms[1], divisionBookingConflict: 'Room already booked for another division' },
          { ...rooms[2], divisionBookingConflict: namedConflict },
        ],
        totalCount: 3,
      })
    )
  );
  const { input } = renderPicker(undefined, boards);
  expect(
    await screen.findByRole('option', { name: /B101.*Class 1, Division A in Morning/ })
  ).toHaveAttribute('aria-disabled', 'true');
  expect(
    screen.getByRole('option', { name: /A001.*Room already booked for another division/ })
  ).toBeVisible();
  expect(
    screen.getByRole('option', { name: /B102.*Room already booked for A in Morning/ })
  ).toBeVisible();
  expect(input).toHaveAccessibleDescription(
    'Divisions can share a room when their class shifts do not overlap.'
  );
});

it.each(['Science', 'First Floor', 'B101'])(
  'searches the server for %s and keeps matching groups',
  async (query) => {
    const queries: string[] = [];
    mswServer.use(
      http.get('*/api/app/room', ({ request }) => {
        const filter = new URL(request.url).searchParams.get('filter') ?? '';
        queries.push(filter);
        return HttpResponse.json({
          items: filter ? [rooms[0]] : rooms,
          totalCount: filter ? 1 : 3,
        });
      })
    );
    const { input } = renderPicker();
    await screen.findByRole('option', { name: 'A001' });
    fireEvent.change(input, { target: { value: query } });
    expect(await screen.findByRole('option', { name: 'B101' })).toBeVisible();
    await waitFor(() => expect(queries).toContain(query));
    expect(input).toHaveValue(query);
    expect(screen.queryByRole('option', { name: 'A001' })).not.toBeInTheDocument();
  }
);

it('preserves an edit assignment when search fails and retries without losing it', async () => {
  let fail = true;
  mswServer.use(
    http.get('*/api/app/room', () =>
      fail
        ? new HttpResponse(null, { status: 500 })
        : HttpResponse.json({ items: rooms, totalCount: 3 })
    )
  );
  const { input, onChange } = renderPicker('Legacy room');
  await screen.findByRole('alert');
  expect(input).toHaveValue('Legacy room');
  fail = false;
  fireEvent.click(await screen.findByRole('button', { name: 'Retry results' }));
  expect(await screen.findByRole('option', { name: 'B101' })).toBeVisible();
  expect(onChange).not.toHaveBeenCalled();
});

it('supports keyboard selection and Escape without changing the saved choice', async () => {
  mswServer.use(
    http.get('*/api/app/room', () => HttpResponse.json({ items: rooms, totalCount: 3 }))
  );
  const { input, onChange } = renderPicker();
  await screen.findByRole('option', { name: 'A001' });
  fireEvent.keyDown(input, { key: 'ArrowDown' });
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(onChange).toHaveBeenLastCalledWith('a001', 30);
  fireEvent.click(screen.getByRole('button', { name: 'Open' }));
  fireEvent.keyDown(input, { key: 'Escape' });
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  expect(onChange).toHaveBeenCalledTimes(1);
});

it('browses rooms after resolving the saved room details on edit', async () => {
  const savedId = '11111111-1111-1111-1111-111111111111';
  const queries: string[] = [];
  const savedRoomResponse = Promise.withResolvers<void>();
  mswServer.use(
    http.get(`*/api/app/room/${savedId}`, async () => {
      await savedRoomResponse.promise;
      return HttpResponse.json({ ...rooms[0], id: savedId });
    }),
    http.get('*/api/app/room', ({ request }) => {
      const filter = new URL(request.url).searchParams.get('filter') ?? '';
      queries.push(filter);
      return HttpResponse.json({ items: filter.includes('›') ? [] : rooms, totalCount: 3 });
    })
  );
  const { input, onChange } = renderPicker(savedId);
  expect(input).toHaveValue('');
  expect(input).toHaveAttribute('placeholder', 'Loading saved room…');
  expect(screen.getByLabelText('Strength')).toHaveValue(16);
  savedRoomResponse.resolve();
  await waitFor(() => expect(input).toHaveValue('Science Block › First Floor › B101'));
  expect(screen.getByLabelText('Strength')).toHaveValue(24);
  fireEvent.focus(input);
  expect(await screen.findByRole('option', { name: 'A001' })).toBeVisible();
  await waitFor(() => expect(screen.queryByRole('progressbar')).not.toBeInTheDocument());
  expect(queries.some((query) => query.includes('›'))).toBe(false);
  expect(onChange).not.toHaveBeenCalled();
});

it('preserves an unresolved room assignment without exposing its identifier when the detail lookup fails', async () => {
  const savedId = '22222222-2222-2222-2222-222222222222';
  mswServer.use(
    http.get(`*/api/app/room/${savedId}`, () => new HttpResponse(null, { status: 404 })),
    http.get('*/api/app/room', () => HttpResponse.json({ items: rooms, totalCount: 3 }))
  );
  const { input, onChange } = renderPicker(savedId);
  await screen.findByText('Saved room details could not be loaded.');
  expect(input).toHaveValue('Saved room unavailable');
  expect(screen.getByLabelText('Strength')).toHaveValue(16);
  expect(onChange).not.toHaveBeenCalled();
  fireEvent.focus(input);
  fireEvent.click(await screen.findByRole('button', { name: 'Clear' }));
  expect(onChange).toHaveBeenCalledWith('', undefined);
  expect(screen.queryByText('Saved room details could not be loaded.')).not.toBeInTheDocument();
});
