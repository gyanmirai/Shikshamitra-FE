import { it, vi, expect } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { renderWithProviders } from 'src/test/test-utils';
import { screen, waitFor, fireEvent } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';

import GroupDetailsDrawer from './GroupDetailsDrawer';

const { getGroupById, getAudienceRoster } = vi.hoisted(() => ({
  getGroupById: vi.fn(),
  getAudienceRoster: vi.fn(),
}));

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/redux/board/boardApi', () => ({ useGetAcademicHierarchyQuery: () => ({}) }));
vi.mock('src/redux/calendar/GroupManagement/groupManagementApi', () => ({
  useGetGroupByIdQuery: getGroupById,
  useGetGroupAudienceRosterQuery: getAudienceRoster,
  useGetStudentRuleFieldsQuery: () => ({
    currentData: [
      {
        fieldValue: 42,
        name: 'Pending Fees',
        operators: [{ value: 3, name: 'GreaterThan' }],
        options: null,
      },
    ],
  }),
  useGetEmployeeRuleFieldsQuery: () => ({}),
}));

const group = {
  id: 'audience-group',
  name: 'Morning Assembly',
  description: '',
  ruleBased: {
    academicSelection: { boards: [], mediums: [], stages: [], classes: [], divisions: [] },
    roleIds: [],
    studentFilters: [],
    employeeFilters: [],
  },
  nameBased: null,
};

function renderGroup({
  data,
  refetch,
  roster = { currentData: { items: [], totalCount: 0 } },
  onClose = vi.fn(),
}: {
  data?: unknown;
  refetch?: () => void;
  roster?: unknown;
  onClose?: () => void;
}) {
  getGroupById.mockReturnValue({ data, currentData: data, refetch });
  getAudienceRoster.mockReset().mockReturnValue(roster);
  renderWithProviders(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <GroupDetailsDrawer group={group} onClose={onClose} />
    </ThemeProvider>
  );
}

it('shows the rules and an empty Direct Members tab for a rules-only group', () => {
  renderGroup({
    data: {
      ...group,
      ruleBased: { ...group.ruleBased, roles: [{ id: 'role-1', name: 'Teacher' }] },
    },
  });

  expect(screen.getByRole('dialog', { name: 'Morning Assembly' })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Show rule details' }));
  expect(screen.getByText('Teacher')).toBeVisible();
  fireEvent.click(screen.getByRole('tab', { name: 'Direct Members' }));
  expect(screen.getByText('No one was added directly.')).toBeVisible();
});

it('shows direct members when the group has no rule-based selection', () => {
  renderGroup({
    data: {
      ...group,
      ruleBased: null,
      nameBased: {
        students: [
          { id: 'student-1', studentName: 'Asha Rao', firstName: 'Asha', lastName: 'Rao' },
        ],
        employees: [],
      },
    },
  });

  expect(screen.getByText('No inclusion rules are configured.')).toBeVisible();
  fireEvent.click(screen.getByRole('tab', { name: 'Direct Members' }));
  expect(screen.getByText('Asha Rao')).toBeVisible();
});

it('opens the combined audience first and searches the whole roster', async () => {
  renderGroup({
    data: group,
    roster: {
      currentData: {
        totalCount: 24,
        items: [
          { id: 'student-1', memberType: 0, displayName: 'Asha Rao', isDirect: false },
          { id: 'employee-1', memberType: 1, displayName: 'Kiran Shah', isDirect: true },
        ],
      },
    },
  });

  expect(screen.getByRole('tab', { name: 'All Audience' })).toHaveAttribute(
    'aria-selected',
    'true'
  );
  expect(screen.getByText('Asha Rao')).toBeVisible();
  expect(screen.getByText('Kiran Shah')).toBeVisible();
  expect(screen.getByText('Rule match')).toBeVisible();
  expect(screen.getByText('Direct member', { exact: true })).toBeVisible();

  fireEvent.change(screen.getByRole('textbox', { name: 'Search audience' }), {
    target: { value: 'Asha' },
  });
  await waitFor(() =>
    expect(getAudienceRoster).toHaveBeenLastCalledWith(
      expect.objectContaining({ id: 'audience-group', search: 'Asha', skipCount: 0 }),
      { skip: false }
    )
  );
});

it('shows the saved condition and labels a rule match without relabeling a direct member', () => {
  renderGroup({
    data: {
      ...group,
      memberCount: 2,
      studentCount: 2,
      employeeCount: 0,
      ruleBased: {
        ...group.ruleBased,
        studentFilters: [{ id: 'fee-rule', field: 42, operator: 3, value: '0' }],
      },
    },
    roster: {
      currentData: {
        totalCount: 2,
        items: [
          { id: 'rule', memberType: 0, displayName: 'Asha Rao', isDirect: false },
          { id: 'direct', memberType: 0, displayName: 'Kiran Shah', isDirect: true },
        ],
      },
    },
  });

  expect(screen.getByText('Pending Fees greater than 0')).toBeVisible();
  expect(screen.getByText('Pending Fees', { exact: true })).toBeVisible();
  expect(screen.getByText('Direct member', { exact: true })).toBeVisible();
  expect(screen.queryByRole('tab', { name: 'Rules' })).not.toBeInTheDocument();
});

it('dismisses the read-only drawer with the close button and Escape', () => {
  const onClose = vi.fn();
  renderGroup({ data: group, onClose });
  fireEvent.click(screen.getByRole('button', { name: 'Close group details' }));
  fireEvent.keyDown(screen.getByRole('dialog', { name: 'Morning Assembly' }), { key: 'Escape' });
  expect(onClose).toHaveBeenCalledTimes(2);
});

it('offers a retry when group details are unavailable', () => {
  const refetch = vi.fn();
  renderGroup({ refetch });

  expect(screen.getByRole('alert')).toHaveTextContent('Unable to load group details.');
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(refetch).toHaveBeenCalledOnce();
});
