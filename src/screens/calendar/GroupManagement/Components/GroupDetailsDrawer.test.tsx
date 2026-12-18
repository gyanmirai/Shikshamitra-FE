import { it, vi, expect } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { renderWithProviders } from 'src/test/test-utils';
import { defaultSettings } from 'src/components/settings/config-settings';
import { act, screen, within, waitFor, fireEvent } from '@testing-library/react';

import GroupDetailsDrawer from './GroupDetailsDrawer';

const { getGroupById, getAudienceRoster, getAcademicHierarchy } = vi.hoisted(() => ({
  getGroupById: vi.fn(),
  getAudienceRoster: vi.fn(),
  getAcademicHierarchy: vi.fn(),
}));

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/redux/board/boardApi', () => ({ useGetAcademicHierarchyQuery: getAcademicHierarchy }));
vi.mock('src/redux/calendar/GroupManagement/groupManagementApi', () => ({
  useGetGroupByIdQuery: getGroupById,
  useGetGroupAudienceRosterQuery: getAudienceRoster,
  useGetStudentRuleFieldsQuery: () => ({
    currentData: [
      {
        fieldValue: 42,
        name: 'Pending Fees',
        operators: [{ value: 5, name: 'GreaterThan' }],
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
  hierarchy = {},
  roster = { currentData: { items: [], totalCount: 0 } },
  onClose = vi.fn(),
}: {
  data?: unknown;
  refetch?: () => void;
  hierarchy?: unknown;
  roster?: unknown;
  onClose?: () => void;
}) {
  getGroupById.mockReturnValue({ data, currentData: data, refetch });
  getAcademicHierarchy.mockReset().mockReturnValue(hierarchy);
  getAudienceRoster.mockReset().mockReturnValue(roster);
  renderWithProviders(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <GroupDetailsDrawer group={group} onClose={onClose} />
    </ThemeProvider>
  );
}

it('shows saved roles immediately without mounting either audience list', () => {
  renderGroup({
    data: {
      ...group,
      ruleBased: { ...group.ruleBased, roles: [{ id: 'role-1', name: 'Teacher' }] },
    },
  });

  expect(screen.getByRole('dialog', { name: 'Morning Assembly' })).toBeVisible();
  expect(screen.getByRole('cell', { name: 'Teacher' })).toBeVisible();
  expect(screen.queryByText('Audience Summary')).not.toBeInTheDocument();
  expect(screen.queryByRole('textbox', { name: 'Search audience' })).not.toBeInTheDocument();
  expect(getAudienceRoster).not.toHaveBeenCalled();
});

it('keeps the preview available when a group has no rules', () => {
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
    roster: {
      currentData: {
        totalCount: 1,
        items: [{ id: 'student-1', memberType: 0, displayName: 'Asha Rao', isDirect: true }],
      },
    },
  });

  expect(screen.getByText('No inclusion rules are configured.')).toBeVisible();
  expect(screen.queryByText('Asha Rao')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Preview audience' }));
  expect(screen.getByText('Asha Rao')).toBeVisible();
});

it('opens the combined audience only on request and searches the whole roster', async () => {
  renderGroup({
    data: group,
    roster: {
      currentData: {
        totalCount: 24,
        items: [
          {
            id: 'student-1',
            memberType: 0,
            displayName: 'Asha Rao',
            grNumber: '10015',
            rollNumber: '7',
            standardName: 'Class 3',
            divisionName: 'B',
            isDirect: false,
          },
          {
            id: 'employee-1',
            memberType: 1,
            displayName: 'Kiran Shah',
            identifier: 'EMP001',
            designation: 'Teacher',
            mobileNumber: '9876543210',
            email: 'kiran@example.com',
            isDirect: true,
          },
        ],
      },
    },
  });

  const previewButton = screen.getByRole('button', { name: 'Preview audience' });
  act(() => previewButton.focus());
  expect(getAudienceRoster).not.toHaveBeenCalled();
  fireEvent.click(previewButton);
  const preview = screen.getByRole('dialog', { name: 'Audience Preview' });
  expect(within(preview).getByText('Asha Rao')).toBeVisible();
  expect(within(preview).getByText('Kiran Shah')).toBeVisible();
  expect(within(preview).getAllByRole('columnheader')).toHaveLength(4);
  ['Name', 'Class / division', 'Designation', 'Included by'].forEach((column) => {
    expect(within(preview).getByRole('button', { name: `Sort by ${column}` })).toBeVisible();
    expect(within(preview).getByRole('button', { name: `Filter ${column}` })).toBeVisible();
  });
  expect(within(preview).getByText('GR 10015 · Roll 7')).toBeVisible();
  expect(within(preview).getByText('Code EMP001')).toBeVisible();
  expect(within(preview).getByRole('cell', { name: 'Class 3 / B' })).toBeVisible();
  expect(within(preview).queryByText('9876543210')).not.toBeInTheDocument();
  expect(within(preview).queryByText('kiran@example.com')).not.toBeInTheDocument();
  fireEvent.mouseDown(within(preview).getByRole('combobox', { name: 'Audience type' }));
  fireEvent.click(screen.getByRole('option', { name: 'Students' }));
  expect(getAudienceRoster).toHaveBeenLastCalledWith(
    expect.objectContaining({ memberType: 0, skipCount: 0 }),
    { skip: false }
  );
  expect(screen.getByText('Rule-based')).toBeVisible();
  expect(screen.getByText('Direct member', { exact: true })).toBeVisible();

  vi.useFakeTimers();
  try {
    fireEvent.change(within(preview).getByRole('textbox', { name: 'Search audience' }), {
      target: { value: 'Asha' },
    });
    act(() => {
      vi.advanceTimersByTime(500);
    });
  } finally {
    vi.useRealTimers();
  }
  expect(getAudienceRoster).toHaveBeenLastCalledWith(
    expect.objectContaining({ id: 'audience-group', search: 'Asha', memberType: 0, skipCount: 0 }),
    { skip: false }
  );
  fireEvent.click(within(preview).getByRole('button', { name: 'Sort by Designation' }));
  expect(getAudienceRoster).toHaveBeenLastCalledWith(
    expect.objectContaining({
      sorting: 'designation asc',
      search: 'Asha',
      memberType: 0,
      skipCount: 0,
    }),
    { skip: false }
  );
  fireEvent.click(within(preview).getByRole('button', { name: 'Filter Included by' }));
  const filter = screen.getByRole('dialog', { name: 'Filter Included by' });
  fireEvent.mouseDown(within(filter).getByRole('combobox', { name: /Included by/ }));
  fireEvent.click(screen.getByRole('option', { name: 'Rule-based' }));
  fireEvent.click(within(filter).getByRole('button', { name: 'Apply' }));
  await waitFor(() =>
    expect(getAudienceRoster).toHaveBeenLastCalledWith(
      expect.objectContaining({
        sorting: 'designation asc',
        search: 'Asha',
        memberType: 0,
        skipCount: 0,
        columnFilters: [expect.objectContaining({ column: 'isDirect', type: 'equals', value: false })],
      }),
      { skip: false }
    )
  );
  await waitFor(() =>
    expect(screen.queryByRole('dialog', { name: 'Filter Included by' })).not.toBeInTheDocument()
  );
  fireEvent.keyDown(preview, { key: 'Escape' });
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Audience Preview' })).not.toBeInTheDocument());
  expect(screen.getByRole('dialog', { name: 'Morning Assembly' })).toBeVisible();
  expect(previewButton).toHaveFocus();
});

it('shows saved conditions in the drawer and general inclusion labels in the preview', () => {
  renderGroup({
    data: {
      ...group,
      memberCount: 2,
      studentCount: 2,
      employeeCount: 0,
      ruleBased: {
        ...group.ruleBased,
        studentFilters: [{ id: 'fee-rule', field: 42, operator: 5, value: '0' }],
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

  const conditions = screen.getByRole('table', { name: 'Rule-based Selection conditions' });
  expect(within(conditions).getByRole('cell', { name: 'Pending Fees' })).toBeVisible();
  expect(within(conditions).getByRole('cell', { name: 'Greater than' })).toBeVisible();
  expect(within(conditions).getByRole('cell', { name: '0' })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Preview audience' }));
  const preview = screen.getByRole('dialog', { name: 'Audience Preview' });
  expect(within(preview).getByText('Rule-based')).toBeVisible();
  expect(within(preview).queryByText('Pending Fees')).not.toBeInTheDocument();
  expect(screen.getByText('Direct member', { exact: true })).toBeVisible();
  expect(screen.queryByRole('tab', { name: 'Rules' })).not.toBeInTheDocument();
});

it('groups the saved academic sections under their board, medium, level and class', () => {
  renderGroup({
    data: {
      ...group,
      academicYearId: 'year-1',
      ruleBased: {
        ...group.ruleBased,
        studentFilters: [{ id: 'fee-rule', field: 42, operator: 5, value: '0' }],
        academicSelection: { ...group.ruleBased.academicSelection, divisions: ['a', 'b'] },
      },
    },
    hierarchy: {
      currentData: {
        items: [{
          id: 'cbse',
          name: 'CBSE',
          educationMediums: [{
            id: 'english',
            name: 'English',
            educationMediumStages: [{
              id: 'pre-primary',
              name: 'Pre-Primary',
              standards: [{
                id: 'lkg',
                name: 'LKG',
                divisions: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }],
              }],
            }],
          }],
        }],
      },
    },
  });

  const academic = screen.getByRole('heading', { name: 'Academic Selection' });
  const conditions = screen.getByRole('heading', { name: 'Conditions' });
  expect(academic.compareDocumentPosition(conditions)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  expect(screen.queryByText('Group rules', { exact: true })).not.toBeInTheDocument();

  expect(getAcademicHierarchy).toHaveBeenCalledWith('year-1');
  const table = screen.getByRole('table', { name: 'Academic selection for CBSE · English' });
  expect(within(table).getByRole('rowheader', { name: 'Pre-Primary' })).toBeVisible();
  expect(within(table).getByRole('cell', { name: 'LKG' })).toBeVisible();
  expect(within(table).getByRole('cell', { name: 'A, B' })).toBeVisible();
  expect(getAudienceRoster).not.toHaveBeenCalled();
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
