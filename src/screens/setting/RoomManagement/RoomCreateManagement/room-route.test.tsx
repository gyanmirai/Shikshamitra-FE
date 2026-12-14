import type { GrantedPermission } from 'src/utils/permissions';

import { it, vi, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import SettingLayout from 'src/app/(auth-route)/setting/layout';
import RoomsPage from 'src/app/(auth-route)/setting/(room-management)/room/page';

const auth = vi.hoisted(() => ({
  permissions: [] as GrantedPermission[],
  loading: false,
  permissionsInitialized: true,
}));

vi.mock('react-redux', () => ({
  useSelector: (select: (state: { auth: typeof auth }) => unknown) => select({ auth }),
}));
vi.mock('src/sections/error', () => ({ View403: () => <div>No permission</div> }));
vi.mock('src/components/loading-screen', () => ({
  SplashScreen: () => <div>Loading permissions</div>,
}));
vi.mock('src/screens/setting/RoomManagement/RoomCreateManagement', () => ({
  default: () => <div>Rooms workspace</div>,
}));

const roomView = {
  name: 'ShikshaMitra.Module.InstituteSetup.RoomManagement.Room.View',
  isGranted: true,
};

function roomRoute() {
  return (
    <SettingLayout>
      <RoomsPage />
    </SettingLayout>
  );
}

beforeEach(() => {
  auth.permissionsInitialized = true;
  auth.permissions = [
    { name: 'ShikshaMitra.Module.InstituteSetup', isGranted: true },
    { name: 'ShikshaMitra.Module.InstituteSetup.RoomManagement', isGranted: true },
    { name: 'ShikshaMitra.Module.InstituteSetup.RoomManagement.Room', isGranted: true },
  ];
});

it('requires the room View action even with navigation visibility and Add', () => {
  auth.permissions.push(
    { name: 'ShikshaMitra.Module.InstituteSetup.RoomManagement.Room.Add', isGranted: true },
    { ...roomView, isGranted: false }
  );
  const page = render(roomRoute());
  expect(screen.getByText('No permission')).toBeVisible();
  expect(screen.queryByText('Rooms workspace')).not.toBeInTheDocument();

  auth.permissions = [...auth.permissions.slice(0, -1), roomView];
  page.rerender(roomRoute());
  expect(screen.getByText('Rooms workspace')).toBeVisible();
});

it('blocks the room workspace while permission initialization is pending', () => {
  auth.permissions.push(roomView);
  auth.permissionsInitialized = false;
  const page = render(roomRoute());
  expect(screen.getByText('Loading permissions')).toBeVisible();
  expect(screen.queryByText('Rooms workspace')).not.toBeInTheDocument();

  auth.permissionsInitialized = true;
  page.rerender(roomRoute());
  expect(screen.getByText('Rooms workspace')).toBeVisible();
});
