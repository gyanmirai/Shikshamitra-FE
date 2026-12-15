import type { ComponentProps } from 'react';

import { it, vi, expect } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { renderWithProviders } from 'src/test/test-utils';
import { screen, within, fireEvent } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';

import GroupTable from './GroupTable';

import type { IGroup } from './type';

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));

const ruleBased = {
  academicSelection: { boards: [], mediums: [], stages: [], classes: [], divisions: [] },
  roleIds: [],
  studentFilters: [],
  employeeFilters: [],
};
const groups: IGroup[] = [
  { id: 'choir', name: 'Choir', studentCount: 2 },
  { id: 'sports', name: 'Sports', studentCount: 10 },
].map((group) => ({
  ...group,
  description: '',
  ruleBased,
  nameBased: {
    ...ruleBased,
    selectedMembers: [],
    students: [],
    employees: [],
    studentCount: 0,
    employeeCount: 0,
  },
}));

const renderGroups = (overrides: Partial<ComponentProps<typeof GroupTable>> = {}) => {
  const actions = { onView: vi.fn(), onEdit: vi.fn(), onDelete: vi.fn(), onAdd: vi.fn() };
  renderWithProviders(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <GroupTable
        data={groups}
        isLoading={false}
        isRefreshing={false}
        onRetry={vi.fn()}
        {...actions}
        {...overrides}
      />
    </ThemeProvider>
  );
  return actions;
};

it('shows View and Edit directly and opens Delete from the row menu', async () => {
  const actions = renderGroups();
  const row = within(screen.getByRole('row', { name: /Choir/ }));

  fireEvent.click(row.getByRole('button', { name: 'View Choir' }));
  fireEvent.click(row.getByRole('button', { name: 'Edit Choir' }));
  expect(actions.onView).toHaveBeenCalledWith(groups[0]);
  expect(actions.onEdit).toHaveBeenCalledWith(groups[0]);
  expect(row.queryByRole('button', { name: 'Delete Choir' })).not.toBeInTheDocument();
  fireEvent.click(row.getByRole('button', { name: 'More actions for Choir' }));
  fireEvent.click(await screen.findByRole('menuitem', { name: 'Delete Choir' }));
  expect(actions.onDelete).toHaveBeenCalledWith(groups[0]);
});

it('compares audience counts numerically and clears the criterion', async () => {
  renderGroups();
  fireEvent.click(screen.getByRole('button', { name: 'Filter Students' }));
  const filter = within(screen.getByRole('dialog', { name: 'Filter Students' }));
  fireEvent.mouseDown(filter.getByRole('combobox', { name: 'Filter Type *' }));
  fireEvent.click(screen.getByRole('option', { name: 'Greater Than' }));
  fireEvent.change(filter.getByRole('spinbutton', { name: 'Students *' }), {
    target: { value: '9' },
  });
  fireEvent.click(filter.getByRole('button', { name: 'Apply' }));

  const clear = await screen.findByRole('button', { name: 'Clear (1)' });
  const table = within(await screen.findByRole('table', { name: 'Audience groups table' }));
  expect(table.getByRole('rowheader', { name: 'Sports' })).toBeVisible();
  expect(table.queryByRole('rowheader', { name: 'Choir' })).not.toBeInTheDocument();
  fireEvent.click(clear);
  expect(table.getByRole('rowheader', { name: 'Choir' })).toBeVisible();
});

it('offers server pagination without filtering an individual page in the browser', () => {
  const onServerPagination = vi.fn();
  renderGroups({
    serverPagination: { page: 0, rowsPerPage: 10, totalCount: 22, onServerPagination },
  });

  expect(screen.queryByRole('button', { name: 'Filter Students' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Sort by Group Name' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Export page' })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Go to next page' }));
  expect(onServerPagination).toHaveBeenCalledWith(2, 10);
});
