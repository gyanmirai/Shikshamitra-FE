import { useEffect } from 'react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { vi, it, expect, afterEach } from 'vitest';
import { hrPaths, hrPermissions } from 'src/constants/hr-menus';
import { act, render, screen, cleanup } from '@testing-library/react';

import { InitialNavList } from '../nav-section/initial-nav-list';
import StudentPermissionGuard from '../student-permission-guard';
import {
  InitialWorkspaceReads,
  useReleaseWorkspaceReads,
  useWorkspaceReadsDeferred,
} from './initial-workspace-reads';

let pathname: string;
vi.mock('next/navigation', () => ({ usePathname: () => pathname }));
vi.mock('src/sections/error', () => ({ View403: () => <div>Denied</div> }));
vi.mock('src/components/loading-screen', () => ({ SplashScreen: () => null }));

const register = hrPaths.attendance.attendanceTracking;
const approval = hrPaths.payroll.settings.approvalWorkflow;

function Header() {
  return useWorkspaceReadsDeferred() ? null : <div>Year picker</div>;
}

function Page({ onMount, ready }: { onMount: () => void; ready: boolean }) {
  useReleaseWorkspaceReads(ready);
  useEffect(onMount, [onMount]);
  return <main>Workspace</main>;
}

function mount(path: string, granted = true) {
  pathname = path;
  const onMount = vi.fn(() => ({
    yearPicker: Boolean(screen.queryByText('Year picker')),
    navigation: Boolean(screen.queryByText('Navigation')),
    footer: Boolean(screen.queryByText('Settings')),
  }));
  const recordMount = () => {
    onMount();
  };
  const name = hrPermissions.attendance.attendanceTracking;
  const store = configureStore({
    reducer: {
      auth: () => ({
        permissionsInitialized: true,
        permissions: [{ name, isGranted: granted }],
      }),
    },
  });
  const tree = (ready = false) => (
    <Provider store={store}>
      <InitialWorkspaceReads>
        <Header />
        <InitialNavList singleItem={false}>
          <li>Navigation</li>
        </InitialNavList>
        <InitialNavList singleItem>
          <li>Settings</li>
        </InitialNavList>
        <StudentPermissionGuard permissionKey={name}>
          <Page key={pathname} onMount={recordMount} ready={ready} />
        </StudentPermissionGuard>
      </InitialWorkspaceReads>
    </Provider>
  );
  const { rerender } = render(tree());
  return {
    onMount,
    navigate(next: string, ready = false) {
      pathname = next;
      rerender(tree(ready));
    },
  };
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it.each([register, `${register}/`])('mounts %s once before secondary reads', (path) => {
  const { onMount, navigate } = mount(path);
  expect(onMount).toHaveReturnedWith({ yearPicker: false, navigation: false, footer: true });
  const picker = screen.getByText('Year picker');
  const nav = screen.getByText('Navigation');
  navigate(path);
  expect(onMount).toHaveBeenCalledOnce();
  expect(screen.getByText('Year picker')).toBe(picker);
  expect(screen.getByText('Navigation')).toBe(nav);
});

it('preserves the header and navigation across client visits', () => {
  const { navigate, onMount } = mount(hrPaths.dashboard);
  const picker = screen.getByText('Year picker');
  const nav = screen.getByText('Navigation');
  navigate(register);
  expect(onMount).toHaveLastReturnedWith({ yearPicker: true, navigation: true, footer: true });
  expect(screen.getByText('Year picker')).toBe(picker);
  expect(screen.getByText('Navigation')).toBe(nav);
});

it('releases the shell even when the permission guard denies the register', () => {
  const { onMount } = mount(register, false);
  expect(screen.getByText('Denied')).toBeVisible();
  expect(onMount).not.toHaveBeenCalled();
  expect(screen.getByText('Year picker')).toBeVisible();
  expect(screen.getByText('Navigation')).toBeVisible();
});

it('retains the existing approval release and deadline', () => {
  vi.useFakeTimers();
  const { navigate } = mount(approval);
  expect(screen.queryByText('Year picker')).toBeNull();
  expect(screen.getByText('Navigation')).toBeVisible();
  navigate(approval, true);
  expect(screen.getByText('Year picker')).toBeVisible();
  cleanup();
  mount(approval);
  act(() => {
    vi.advanceTimersByTime(2000);
  });
  expect(screen.getByText('Year picker')).toBeVisible();
});
