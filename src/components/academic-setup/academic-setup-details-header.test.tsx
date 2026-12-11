import { it, vi, expect } from 'vitest';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { setPermissions } from 'src/redux/auth/authSlice';
import { screen, fireEvent } from '@testing-library/react';
import { roomsApi } from 'src/redux/InstituteSetup/RoomApi/RoomApi';
import { instituteSetupPermissions } from 'src/constants/institute-setup';

import { AcademicSetupDetailsHeader } from './academic-setup-details-header';
import { renderAcademicOrder, createAcademicOrderStore } from './academic-order-test-utils';

import type { AcademicSetupNode } from './academic-setup-model';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});

const dates = { creationTime: '', creatorId: '', lastModificationTime: '', lastModifierId: '' };
const year = { id: 'year', name: '2026-2027' };
const roomId = '11111111-1111-1111-1111-111111111111';
const classRecord = {
  ...dates,
  id: 'class',
  name: 'Class 6',
  educationMediumStageId: 'stage',
  shiftId: 'morning',
  shift: { shiftName: 'Morning Shift' },
  divisions: [],
};
const division = { ...dates, id: 'division', name: 'A', standardId: 'class', strength: 50, roomId };
const classNode: AcademicSetupNode = {
  id: classRecord.id,
  name: classRecord.name,
  type: 'Standard',
  data: classRecord,
  parentsData: { year },
};
const divisionNode: AcademicSetupNode = {
  id: division.id,
  name: division.name,
  type: 'Division',
  data: division,
  parentsData: { year, standard: classRecord },
};

it('shows the assigned shift and room without entering edit mode and identifies the class in the edit dialog', async () => {
  mswServer.use(
    http.get('*/api/auth/session', () => HttpResponse.json(null)),
    http.get(`*/api/app/room/${roomId}`, () =>
      HttpResponse.json({
        id: roomId,
        roomName: 'Class 6 A',
        buildingName: 'Main Building',
        floorName: 'First Floor',
        capacity: 50,
      })
    ),
    http.get('*/api/app/room', () => HttpResponse.json({ items: [], totalCount: 0 })),
    http.get('*/api/app/academic-field-formatting', () => HttpResponse.json({ division: 0 }))
  );
  const store = createAcademicOrderStore();
  store.dispatch(
    setPermissions([
      { name: 'InstituteSetup.AcademicSetup.Edit', isGranted: true },
      { name: `${instituteSetupPermissions.roomsManagement.room}.View`, isGranted: true },
    ])
  );
  const handleCrumb = vi.fn();
  const { rerender } = renderAcademicOrder(
    <AcademicSetupDetailsHeader node={classNode} currentYear={year} onSelectCrumb={handleCrumb} />,
    store
  );
  expect(screen.getByText('Shift: Morning Shift')).toBeVisible();

  rerender(
    <AcademicSetupDetailsHeader
      node={divisionNode}
      currentYear={year}
      onSelectCrumb={handleCrumb}
    />
  );
  expect(await screen.findByText(/Room: Main Building › First Floor › Class 6 A/)).toBeVisible();
  expect(screen.getByText(/50 student capacity/)).toBeVisible();
  expect(screen.queryByText(roomId)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Edit division A' }));
  expect(await screen.findByRole('dialog', { name: 'Edit Division A — Class 6' })).toBeVisible();
});

it('shows the stored legacy name without requesting room details for a user without Room View', () => {
  const data = { ...division, roomNumber: 'Former classroom' };
  const store = createAcademicOrderStore(false);
  renderAcademicOrder(
    <AcademicSetupDetailsHeader
      node={{ ...divisionNode, data }}
      currentYear={year}
      onSelectCrumb={vi.fn()}
    />,
    store
  );
  expect(screen.getByText(/Room: Former classroom/)).toBeVisible();
  expect(roomsApi.endpoints.getRoomById.select(roomId)(store.getState()).isUninitialized).toBe(
    true
  );
});
