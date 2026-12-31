import { useState } from 'react';
import { it, vi, expect } from 'vitest';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { render, screen, within } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';

import { StudentSetupFilters } from './student-setup-academic-filters';
import StudentSetupTaskNavigation from './student-setup-task-navigation';

vi.mock('src/components/iconify', () => ({
  Iconify: ({ icon }: { icon: string }) => <span data-icon={icon} />,
}));
vi.mock('react-redux', () => ({
  useDispatch: () => vi.fn(),
  useSelector: (select: (state: unknown) => unknown) =>
    select({ confirmPopup: { isChanges: false } }),
}));

function Filters({ taskFilters = false, showUnassigned = false } = {}) {
  const [classId, setClass] = useState('');
  const [divisionId, setDivision] = useState('');
  return (
    <StudentSetupFilters
      taskFilters={taskFilters}
      showUnassigned={showUnassigned}
      options={{
        academicYears: [],
        boards: [{ id: 'board-1', name: 'CBSE' }],
        mediums: [{ id: 'medium-1', name: 'English', parentId: 'board-1' }],
        standards: [
          { id: 'class-1', name: 'Class 1', parentId: 'medium-1' },
          { id: 'class-10', name: 'Class 10', parentId: 'medium-1' },
        ],
        divisions: [
          { id: 'division-1', name: 'A', parentId: 'class-1' },
          { id: 'division-10', name: 'A', parentId: 'class-10' },
          { id: 'division-10-b', name: 'B', parentId: 'class-10' },
        ],
      }}
      selectedBoardId="board-1"
      selectedMediumId="medium-1"
      selectedStandardId={classId}
      selectedDivisionId={divisionId}
      onBoardChange={() => {}}
      onMediumChange={() => {}}
      onStandardChange={(value) => {
        setClass(value);
        setDivision('');
      }}
      onDivisionChange={setDivision}
    />
  );
}

it('limits task filters to single choices and exposes only an explicit Unassigned option', async () => {
  const user = userEvent.setup();
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <Filters taskFilters showUnassigned />
    </ThemeProvider>
  );
  await user.click(screen.getByRole('combobox', { name: 'Class' }));
  expect(screen.queryByRole('option', { name: 'All Classes' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('option', { name: 'Class 1' }));
  await user.click(screen.getByRole('combobox', { name: 'Division' }));
  expect(screen.queryByRole('option', { name: 'All Divisions' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('option', { name: 'Unassigned' }));
  expect(screen.getByRole('combobox', { name: 'Division' })).toHaveTextContent('Unassigned');
});

it('offers searchable single-select Class and Division menus and resets Division when Class changes', async () => {
  const user = userEvent.setup();
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <Filters />
    </ThemeProvider>
  );
  await user.click(screen.getByRole('combobox', { name: 'Board' }));
  expect(screen.queryByRole('option', { name: 'All boards' })).not.toBeInTheDocument();
  await user.keyboard('{Escape}');
  await user.click(screen.getByRole('combobox', { name: 'Medium' }));
  expect(screen.queryByRole('option', { name: 'All mediums' })).not.toBeInTheDocument();
  await user.keyboard('{Escape}');
  expect(screen.getByRole('combobox', { name: 'Class' })).toHaveTextContent('All Classes');
  expect(screen.getByRole('combobox', { name: 'Division' })).toHaveTextContent('All Divisions');
  expect(screen.getByRole('combobox', { name: 'Division' })).toHaveAttribute(
    'aria-disabled',
    'true'
  );
  await user.click(screen.getByRole('combobox', { name: 'Class' }));
  expect(within(screen.getByRole('listbox')).queryByRole('checkbox')).not.toBeInTheDocument();
  expect(within(screen.getByRole('listbox')).getByRole('textbox', { name: 'Search Class' })).toBeVisible();
  await user.click(screen.getByRole('option', { name: 'Class 1' }));
  expect(screen.getByRole('combobox', { name: 'Class' })).toHaveAttribute('aria-expanded', 'false');
  expect(screen.getByRole('combobox', { name: 'Class' })).toHaveTextContent(/^Class 1$/);

  await user.click(screen.getByRole('combobox', { name: 'Division' }));
  expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
    'All Divisions',
    'A',
  ]);
  expect(within(screen.getByRole('listbox')).queryByRole('checkbox')).not.toBeInTheDocument();
  expect(screen.queryByRole('option', { name: 'B' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('option', { name: 'A' }));
  expect(screen.getByRole('combobox', { name: 'Division' })).toHaveAttribute(
    'aria-expanded',
    'false'
  );
  expect(screen.getByRole('combobox', { name: 'Division' })).toHaveTextContent(/^A$/);

  await user.click(screen.getByRole('combobox', { name: 'Class' }));
  await user.click(screen.getByRole('option', { name: 'Class 10' }));
  expect(screen.getByRole('combobox', { name: 'Class' })).toHaveTextContent(/^Class 10$/);
  expect(screen.getByRole('combobox', { name: 'Division' })).toHaveTextContent(/^All Divisions$/);
  await user.click(screen.getByRole('combobox', { name: 'Division' }));
  await user.click(screen.getByRole('option', { name: 'B' }));
  expect(screen.getByRole('combobox', { name: 'Division' })).toHaveTextContent(/^B$/);

  await user.click(screen.getByRole('combobox', { name: 'Class' }));
  await user.click(screen.getByRole('option', { name: 'All Classes' }));
  expect(screen.getByRole('combobox', { name: 'Division' })).toHaveTextContent(/^All Divisions$/);
  expect(screen.getByRole('combobox', { name: 'Division' })).toHaveAttribute(
    'aria-disabled',
    'true'
  );
});

it('renders task tabs in workflow order as links with accessible panel relationships', () => {
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <StudentSetupTaskNavigation
        activeView="division"
        getViewHref={(view) => `/student/onboarding/setup?view=${view}&board=board-1`}
      />
    </ThemeProvider>
  );
  const tabs = within(screen.getByRole('tablist', { name: 'Student setup tasks' })).getAllByRole(
    'tab'
  );
  expect(tabs.map((tab) => tab.textContent)).toEqual([
    'Setup Status',
    'Division',
    'GR Number',
    'Roll Number',
    'Fees',
    'App Login',
  ]);
  const values = ['readiness', 'division', 'gr-number', 'roll-number', 'fees', 'credentials'];
  tabs.forEach((tab, index) => {
    expect(tab.tagName).toBe('A');
    expect(tab).toHaveAttribute(
      'href',
      `/student/onboarding/setup?view=${values[index]}&board=board-1`
    );
    expect(tab).toHaveAttribute('aria-controls', `student-setup-${values[index]}-panel`);
    expect(tab).toHaveAttribute('aria-selected', values[index] === 'division' ? 'true' : 'false');
  });
});
