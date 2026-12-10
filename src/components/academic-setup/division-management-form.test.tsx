import { it, vi, expect } from 'vitest';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { screen, waitFor, fireEvent } from '@testing-library/react';

import { DivisionManagementForm } from './division-management-form';
import { renderAcademicOrder, createAcademicOrderStore } from './academic-order-test-utils';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});

it('shows the available room before read-only strength and submits its capacity', async () => {
  const room = { id: 'available', roomName: 'A001', capacity: 28 };
  let submitted: unknown;
  mswServer.use(
    http.get('*/api/auth/session', () => HttpResponse.json(null)),
    http.get('*/api/app/academic-field-formatting', () => HttpResponse.json({ division: 0 })),
    http.get('*/api/app/room', ({ request }) => {
      const standard = new URL(request.url).searchParams.get('divisionStandardId');
      return HttpResponse.json(
        standard === 'standard-1' ? { items: [room], totalCount: 1 } : { items: [], totalCount: 0 }
      );
    }),
    http.post('*/api/app/division', async ({ request }) => {
      submitted = await request.json();
      return HttpResponse.json({ id: 'new-division' });
    })
  );
  const close = vi.fn();
  renderAcademicOrder(
    <DivisionManagementForm
      classId="standard-1"
      classShiftId="morning"
      editData={null}
      handleClose={close}
    />,
    createAcademicOrderStore()
  );

  const picker = screen.getByRole('combobox', { name: /room/i });
  const strength = screen.getByLabelText(/strength/i);
  expect(picker.compareDocumentPosition(strength)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  expect(strength).toHaveAttribute('readonly');
  fireEvent.change(screen.getByLabelText(/division name/i), { target: { value: 'A' } });
  fireEvent.click(screen.getByRole('button', { name: 'Open' }));
  fireEvent.click(await screen.findByRole('option', { name: 'A001' }));
  expect(strength).toHaveValue(28);
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Confirm' }));
  await waitFor(() => expect(close).toHaveBeenCalledOnce());
  expect(submitted).toEqual({
    name: 'A',
    strength: 28,
    standardId: 'standard-1',
    roomNumber: 'available',
  });
});

it('requires the class to have a shift before a new division can choose a room', async () => {
  const fetchRooms = vi.fn();
  mswServer.use(
    http.get('*/api/auth/session', () => HttpResponse.json(null)),
    http.get('*/api/app/academic-field-formatting', () => HttpResponse.json({ division: 0 })),
    http.get('*/api/app/room', () => {
      fetchRooms();
      return HttpResponse.json({ items: [], totalCount: 0 });
    })
  );
  renderAcademicOrder(
    <DivisionManagementForm classId="standard-1" editData={null} handleClose={vi.fn()} />,
    createAcademicOrderStore()
  );
  const room = screen.getByRole('combobox', { name: /room/i });
  expect(room).toBeDisabled();
  expect(room).toHaveAccessibleDescription('Select a shift for the class before assigning a room.');
  expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
  expect(fetchRooms).not.toHaveBeenCalled();
});
