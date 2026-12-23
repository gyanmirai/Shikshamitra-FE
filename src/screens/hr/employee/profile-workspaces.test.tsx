import { Provider } from 'react-redux';
import { it, vi, expect } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { render, screen } from '@testing-library/react';
import { libraryPaths, libraryPermissions } from 'src/constants/library-menus';
import { communicationPaths, communicationPermissions } from 'src/constants/comminication-menu';

import EmployeeLibrary from './EmployeeLibrary';
import EmployeeCommunication from './employee-communication';

vi.mock('src/routes/components/router-link', () => ({ RouterLink: 'a' }));

function renderTabs(names: string[], permissionsInitialized = true) {
  const auth = {
    loading: false,
    permissionsInitialized,
    permissions: names.map((name) => ({ name, isGranted: true })),
  };
  const store = configureStore({ reducer: { auth: () => auth } });
  render(
    <Provider store={store}>
      <EmployeeCommunication />
      <EmployeeLibrary />
    </Provider>
  );
}

const navigation = communicationPermissions.announcement;
const view = communicationPermissions.announcementView;
const library = libraryPermissions.members;

it('reports unavailable staff history without fetching example books or showing sample messages', () => {
  renderTabs([]);
  expect(screen.getByText(/communication history for this staff member/i)).toBeVisible();
  expect(screen.getByText(/library loans, reservations and charges/i)).toBeVisible();
  expect(screen.queryByText(/mandatory staff safety drill/i)).toBeNull();
  expect(screen.queryByRole('link')).toBeNull();
});

it.each([navigation, view])('does not expose announcements with only %s', (permission) => {
  renderTabs([permission]);
  expect(screen.queryByRole('link')).toBeNull();
});

it('does not show links before permission initialization', () => {
  renderTabs([navigation, view, library], false);
  expect(screen.queryByRole('link')).toBeNull();
});

it('opens authorized school workspaces without forwarding a selected staff identity', () => {
  renderTabs([navigation, view, library]);
  expect(screen.getByRole('link', { name: 'Open school announcements' })).toHaveAttribute(
    'href',
    communicationPaths.announcements
  );
  expect(screen.getByRole('link', { name: 'Open library members' })).toHaveAttribute(
    'href',
    libraryPaths.members
  );
});
