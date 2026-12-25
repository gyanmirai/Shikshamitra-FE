import type { IColumn } from 'src/components/customizabaleTable/types';

import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { it, vi, expect, afterEach } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { defaultSettings } from 'src/components/settings/config-settings';
import { act, render, screen, within, waitFor, fireEvent } from '@testing-library/react';

import GroupForm from './GroupForm';

const { createGroup, updateGroup, getGroupById, previewRoster, getBoards, getStudentFields, getEmployeeFields } = vi.hoisted(() => ({
  createGroup: vi.fn(),
  updateGroup: vi.fn(),
  getGroupById: vi.fn(() => ({})),
  previewRoster: vi.fn((
    input: { ruleBased: { roleIds: string[] }; skipCount: number; search?: string; excludedEmployeeIds?: string[] },
    { skip }: { skip: boolean }
  ) => ({
    currentData: skip ? undefined : {
      items: input.ruleBased.roleIds.includes('teacher') && input.skipCount === 0 &&
        (!input.search || 'matching teacher'.includes(input.search.toLowerCase())) &&
        !input.excludedEmployeeIds?.includes('matching-employee')
        ? [{ id: 'matching-employee', memberType: 1, displayName: 'Matching Teacher', roleName: 'Class Teacher', designation: 'Senior Teacher' }]
        : [],
      totalCount: input.ruleBased.roleIds.includes('teacher') ? 11 : 0,
    },
    isFetching: false,
    refetch: vi.fn(),
  })),
  getBoards: vi.fn(() => ({})),
  getStudentFields: vi.fn(() => ({})),
  getEmployeeFields: vi.fn(() => ({})),
}));
const { validateDetails, previewSelection, previewStudentIds, searchMembers } = vi.hoisted(() => ({
  validateDetails: vi.fn(() => ({ unwrap: async () => undefined })),
  previewSelection: vi.fn(() => ({
    unwrap: async () => ({ memberCount: 1, studentCount: 1, employeeCount: 0, directMemberCount: 0 }),
  })),
  previewStudentIds: vi.fn(),
  searchMembers: vi.fn<(_args: { search: string }, _options: { skip: boolean }) => object>(() => ({})),
}));

vi.mock('src/components/editor', () => ({ Editor: () => null }));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/components/customizabaleTable', () => ({
  default: ({
    tableId, headerContent, data, columns, noDataText, onServerPagination, searchTerm,
    searchFieldProps, onSearchInputChange, onServerSearch, toolbarFilters,
  }: {
    tableId: string;
    headerContent: React.ReactNode;
    data: { id: string; memberType: number; displayName: string; roleName?: string }[];
    columns: IColumn[];
    noDataText: string;
    onServerPagination: (page: number, pageSize: number) => void;
    searchTerm: string;
    searchFieldProps: { inputProps: { 'aria-label': string }; disabled: boolean };
    onSearchInputChange: (value: string) => void;
    onServerSearch: (value: string) => void;
    toolbarFilters: React.ReactNode;
  }) => tableId.startsWith('group-extra-members-') ? (
    <>
      {headerContent}
      {data.map((row) => (
        <div key={row.id}>
          {row.displayName}
          <span>{columns.find(({ id }) => id === 'roleName')?.render?.(row.roleName, row)}</span>
          {columns.find(({ id }) => id === 'action')?.render?.(undefined, row)}
        </div>
      ))}
    </>
  ) : tableId.startsWith('group-matching-members-') && (
    <>
      {headerContent}
      {toolbarFilters}
      <input
        aria-label={searchFieldProps.inputProps['aria-label']}
        disabled={searchFieldProps.disabled}
        value={searchTerm}
        onChange={(event) => {
          onSearchInputChange(event.target.value);
          onServerSearch(event.target.value);
        }}
      />
      {data.length > 0 ? (
        <>
          {data.map((row) => (
            <div key={row.id}>
              {row.displayName}
              <span>{columns.find(({ id }) => id === 'roleName')?.render?.(row.roleName, row)}</span>
              {columns[0]?.render?.(undefined, row)}
              {columns.find(({ id }) => id === 'action')?.render?.(undefined, row)}
            </div>
          ))}
          <button type="button" onClick={() => onServerPagination(2, 10)}>Next matches page</button>
        </>
      ) : <p>{noDataText}</p>}
    </>
  ),
}));
vi.mock('src/redux/role/roleApi', () => ({
  useGetRolesQuery: () => ({
    data: { items: [{ id: 'teacher', name: 'Teacher' }, { id: 'clerk', name: 'Clerk' }] },
  }),
}));
vi.mock('src/redux/board/boardApi', () => ({ useGetBoardsQuery: getBoards }));
vi.mock('src/redux/calendar/GroupManagement/groupManagementApi', () => ({
  useGetGroupByIdQuery: getGroupById,
  useGetStudentRuleFieldsQuery: getStudentFields,
  useGetEmployeeRuleFieldsQuery: getEmployeeFields,
  useCreateGroupMutation: () => [createGroup, {}],
  useUpdateGroupMutation: () => [updateGroup, {}],
  useValidateGroupDetailsMutation: () => [validateDetails, {}],
  usePreviewGroupSelectionMutation: () => [previewSelection, {}],
  usePreviewGroupAudienceRosterQuery: previewRoster,
  usePreviewGroupStudentIdsMutation: () => [previewStudentIds, {}],
  useSearchExtraGroupMembersQuery: searchMembers,
}));

afterEach(() => {
  vi.resetAllMocks();
});

function renderGroupForm(groupId?: string) {
  const onClose = vi.fn();
  const store = configureStore({
    reducer: {
      globalState: () => ({ currentYear: { id: 'year-1' } }),
      confirmPopup: () => ({ isChanges: true }),
    },
  });

  render(
    <Provider store={store}>
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <GroupForm
          initialValues={groupId ? { id: groupId } : undefined}
          isEdit={!!groupId}
          onClose={onClose}
        />
      </ThemeProvider>
    </Provider>
  );
  return onClose;
}

async function selectAudienceTab(name: 'Students' | 'Employees') {
  fireEvent.click(await screen.findByRole('tab', { name }));
}

it.each(['350.50', '0'])('saves a fee condition with value %s alongside an empty employee rule', async (value) => {
  getStudentFields.mockReturnValue({
    data: [{ fieldValue: 9, name: 'Pending Fees', category: 'Finance', type: 'Number',
      operators: [{ name: 'GreaterThan', value: 5 }] }],
  });
  createGroup.mockReturnValueOnce({ unwrap: async () => ({ id: 'fees-group' }) });
  renderGroupForm();

  fireEvent.change(screen.getByLabelText(/group name/i), { target: { value: 'Pending fees' } });
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  const studentPanel = within(await screen.findByRole('tabpanel', { name: 'Students' }));
  expect(studentPanel.getByRole('region', { name: 'Academic Filters' })).toBeVisible();
  const students = within(studentPanel.getByRole('region', { name: 'Student Rules' }));
  fireEvent.click(students.getByRole('button', { name: 'Add student rule' }));
  const dialog = within(await studentPanel.findByRole('group', { name: 'student rule 1' }));
  fireEvent.change(dialog.getByRole('combobox', { name: 'Field' }), {
    target: { value: 'pending' },
  });
  fireEvent.click(await screen.findByRole('option', { name: 'Pending Fees' }));
  fireEvent.mouseDown(dialog.getByRole('combobox', { name: 'Operator' }));
  const greaterThan = await screen.findByRole('option', { name: 'Greater than' });
  expect(greaterThan).toHaveTextContent('>');
  fireEvent.click(greaterThan);
  const valueInput = dialog.getByRole('combobox', { name: 'Value' });
  fireEvent.focus(valueInput);
  fireEvent.change(valueInput, { target: { value } });
  fireEvent.click(await screen.findByRole('option', { name: `Use ${value}` }, { timeout: 5000 }));
  expect(screen.queryByRole('dialog', { name: 'Add Student Rule' })).not.toBeInTheDocument();
  await selectAudienceTab('Employees');
  const employeePanel = within(screen.getByRole('tabpanel', { name: 'Employees' }));
  expect(employeePanel.getByRole('group', { name: 'Roles' })).toBeVisible();
  expect(screen.queryByRole('tabpanel', { name: 'Students' })).not.toBeInTheDocument();
  const employeeRules = within(employeePanel.getByRole('region', { name: 'Employee Rules' }));
  fireEvent.click(employeeRules.getByRole('button', { name: 'Add employee rule' }));
  fireEvent.click(employeeRules.getByRole('button', { name: 'Delete employee rule 1' }));

  fireEvent.click(await screen.findByRole('button', { name: 'Next' }));
  await screen.findByRole('region', { name: 'General Information' });
  const review = within(screen.getByRole('region', { name: 'Student Rules' }));
  expect(review.getByText('1 rule')).toBeVisible();
  expect(review.getByText('Pending Fees')).toBeVisible();
  expect(review.getByText('>')).toBeVisible();
  expect(review.getByText(value)).toBeVisible();
  expect(screen.getByRole('region', { name: 'Employee Rules' })).toHaveTextContent('No employee rules applied.');
  expect(within(screen.getByRole('group', { name: 'Students' })).getByText('1')).toBeVisible();
  expect(validateDetails).toHaveBeenCalledWith(expect.objectContaining({
    academicYearId: 'year-1',
    body: expect.objectContaining({ name: 'Pending fees' }),
  }));
  expect(previewSelection).toHaveBeenCalledWith(expect.objectContaining({
    academicYearId: 'year-1',
    body: expect.objectContaining({
      ruleBased: expect.objectContaining({
        studentFilters: [{ field: 9, operator: 5, value }],
        employeeFilters: [],
      }),
    }),
  }));
  expect(createGroup).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
  await waitFor(() => expect(createGroup).toHaveBeenCalledWith(expect.objectContaining({
    body: expect.objectContaining({
      ruleBased: expect.objectContaining({
        studentFilters: [{ field: 9, operator: 5, value }],
        employeeFilters: [],
      }),
    }),
  })));
}, 120_000);

it('keeps rules after a preview error and refreshes the counts after going back', async () => {
  previewSelection.mockReturnValueOnce({
    unwrap: () => Promise.reject(new Error('Preview temporarily unavailable')),
  });
  renderGroupForm();
  const next = () => fireEvent.click(screen.getByRole('button', { name: 'Next' }));

  fireEvent.change(screen.getByRole('textbox', { name: /group name/i }), {
    target: { value: 'Teaching staff' },
  });
  next();
  await selectAudienceTab('Employees');
  fireEvent.click(await screen.findByRole('checkbox', { name: 'Teacher' }));
  next();
  expect(await screen.findByText('Preview temporarily unavailable')).toBeVisible();
  expect(screen.getByRole('checkbox', { name: 'Teacher' })).toBeChecked();

  next();
  await screen.findByRole('region', { name: 'General Information' });
  expect(within(screen.getByRole('region', { name: 'Roles' })).getByText('Teacher')).toBeVisible();
  expect(screen.getByRole('region', { name: 'Employee Rules' })).toHaveTextContent('No employee rules applied.');
  fireEvent.click(screen.getByRole('button', { name: 'Back' }));
  fireEvent.click(await screen.findByRole('checkbox', { name: 'Clerk' }));
  previewSelection.mockReturnValueOnce({
    unwrap: async () => ({ memberCount: 0, studentCount: 0, employeeCount: 0, directMemberCount: 0 }),
  });
  next();
  expect(await screen.findByText(/No one matches the current rules/)).toBeVisible();
  expect(within(screen.getByRole('group', { name: 'Students' })).getByText('0')).toBeVisible();
  expect(previewSelection).toHaveBeenLastCalledWith(expect.objectContaining({
    body: expect.objectContaining({
      ruleBased: expect.objectContaining({ roleIds: ['teacher', 'clerk'] }),
    }),
  }));
}, 60_000);

it('guards drawer dismissal and preserves the form when the user keeps editing', async () => {
  const onClose = renderGroupForm();
  const drawer = screen.getByRole('dialog', { name: 'Add Group' });
  const name = screen.getByRole('textbox', { name: /group name/i });

  fireEvent.change(name, { target: { value: 'Teaching staff' } });
  fireEvent.keyDown(drawer, { key: 'Escape' });
  fireEvent.click(await screen.findByRole('button', { name: 'Keep editing' }));
  expect(name).toHaveValue('Teaching staff');
  expect(onClose).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Discard changes' }));
  expect(onClose).toHaveBeenCalledTimes(1);
});

it('validates each step and submits the group from the preview', async () => {
  getStudentFields.mockReturnValue({
    data: [{ fieldValue: 9, name: 'Pending Fees', category: 'Finance', type: 'Number',
      operators: [{ name: 'GreaterThan', value: 5 }] }],
  });
  createGroup.mockReturnValueOnce({ unwrap: async () => ({ id: 'new-group' }) });
  const onClose = renderGroupForm();

  const next = () => fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  const name = screen.getByLabelText(/group name/i);
  next();
  expect(await screen.findByText('Group name is required')).toBeInTheDocument();
  expect(screen.getByLabelText('Step 2: Audience Builder')).not.toHaveAttribute('aria-invalid');

  fireEvent.change(name, { target: { value: 'Teaching staff' } });
  next();
  expect(await screen.findByRole('region', { name: 'Academic Filters' })).toBeInTheDocument();

  fireEvent.click(screen.getByText('Back'));
  expect(screen.getByLabelText(/group name/i)).toHaveValue('Teaching staff');
  next();
  expect(await screen.findByRole('region', { name: 'Academic Filters' })).toBeInTheDocument();

  next();
  expect(await screen.findByText(/at least one selection is required/i)).toBeInTheDocument();
  expect(screen.getByLabelText('Step 2: Audience Builder')).toHaveAttribute('aria-invalid', 'true');
  expect(screen.queryByRole('region', { name: 'General Information' })).toBeNull();

  await selectAudienceTab('Employees');
  fireEvent.click(screen.getByRole('checkbox', { name: 'Teacher' }));
  await selectAudienceTab('Students');
  fireEvent.click(screen.getByRole('button', { name: 'Add student rule' }));
  const ruleDialog = within(await screen.findByRole('group', { name: 'student rule 1' }));
  fireEvent.mouseDown(ruleDialog.getByRole('combobox', { name: 'Field' }));
  fireEvent.click(await screen.findByRole('option', { name: 'Pending Fees' }));
  next();
  const operator = ruleDialog.getByRole('combobox', { name: 'Operator' });
  await waitFor(() => expect(operator).toHaveAttribute('aria-invalid', 'true'));
  expect(operator).toHaveAccessibleDescription('Choose an operator.');
  fireEvent.mouseDown(operator);
  fireEvent.click(await screen.findByRole('option', { name: 'Greater than' }));
  next();
  const value = ruleDialog.getByRole('combobox', { name: 'Value' });
  await waitFor(() => expect(value).toHaveAttribute('aria-invalid', 'true'));
  expect(value).toHaveAccessibleDescription('Choose or enter a value.');
  fireEvent.click(ruleDialog.getByRole('button', { name: 'Delete student rule 1' }));
  await waitFor(() => expect(screen.queryByRole('group', { name: 'student rule 1' })).not.toBeInTheDocument());
  expect(screen.getByRole('region', { name: 'Student Rules' })).toHaveTextContent('0 rules');
  next();
  expect(await screen.findByRole('region', { name: 'General Information' })).toBeInTheDocument();
  expect(screen.getByRole('group', { name: 'Direct members' })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
  await vi.waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  expect(createGroup).toHaveBeenCalledWith(
    expect.objectContaining({
      academicYearId: 'year-1',
      body: expect.objectContaining({
        name: 'Teaching staff',
        ruleBased: expect.objectContaining({ roleIds: ['teacher'] }),
      }),
    })
  );
}, 120_000);

it('filters unsupported characters and validates the group name length before advancing', async () => {
  renderGroupForm();
  const name = screen.getByRole('textbox', { name: /group name/i });
  const next = () => fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  const lengthError = 'Group name must be between 3 and 100 characters';

  expect(name).toHaveAttribute('maxlength', '100');
  fireEvent.change(name, { target: { value: '  A!2  ' } });
  expect(name).toHaveValue('  A2  ');
  next();
  expect(await screen.findByText(lengthError)).toBeVisible();

  fireEvent.change(name, { target: { value: 'A'.repeat(100) } });
  await waitFor(() => expect(screen.queryByText(lengthError)).not.toBeInTheDocument());
  fireEvent.change(name, { target: { value: 'A'.repeat(101) } });
  next();
  expect(await screen.findByText(lengthError)).toBeVisible();

  fireEvent.change(name, { target: { value: 'शिक्षक 2' } });
  next();
  expect(await screen.findByRole('region', { name: 'Academic Filters' })).toBeVisible();
});

it('returns to the name field when the server rejects a duplicate group name', async () => {
  createGroup.mockReturnValueOnce({
    unwrap: () =>
      Promise.reject(Object.assign(new Error('Duplicate group'), {
        data: { error: { message: "A group with name 'Teaching staff' already exists." } },
      })),
  });
  renderGroupForm();
  const next = () => fireEvent.click(screen.getByRole('button', { name: 'Next' }));

  fireEvent.change(screen.getByRole('textbox', { name: /group name/i }), {
    target: { value: ' Teaching staff ' },
  });
  next();
  await selectAudienceTab('Employees');
  fireEvent.click(await screen.findByRole('checkbox', { name: 'Teacher' }));
  next();
  fireEvent.click(await screen.findByRole('button', { name: 'Submit' }));

  expect(await screen.findByText('Group name already exists', {}, { timeout: 5000 })).toBeVisible();
  const name = screen.getByRole('textbox', { name: /group name/i });
  expect(name).toHaveValue(' Teaching staff ');
  expect(name).toHaveAttribute('aria-invalid', 'true');
  fireEvent.change(name, { target: { value: 'New teaching staff' } });
  next();
  expect(await screen.findByRole('checkbox', { name: 'Teacher' })).toBeChecked();
}, 60_000);

it('keeps unchecked rule matches visible and resets the table page when filters change', async () => {
  const click = (element: HTMLElement) => act(async () => { fireEvent.click(element); });
  renderGroupForm();
  fireEvent.change(screen.getByRole('textbox', { name: /group name/i }), {
    target: { value: 'School notices' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));

  expect(await screen.findByRole('heading', { name: 'Matching Students' })).toBeVisible();
  expect(screen.getByText('Choose criteria to see matching students.')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Extra member' })).toBeEnabled();
  expect(screen.getByRole('textbox', { name: 'Search matching members' })).toBeDisabled();
  expect(previewRoster).toHaveBeenLastCalledWith(expect.anything(), { skip: true });

  await selectAudienceTab('Employees');
  const ruleRole = screen.getByRole('checkbox', { name: 'Teacher' });
  await click(ruleRole);
  expect(await screen.findByText('Matching Teacher')).toBeVisible();
  expect(screen.getByText('Class Teacher')).toBeVisible();
  expect(previewRoster).toHaveBeenLastCalledWith(
    expect.objectContaining({ ruleBased: expect.objectContaining({ roleIds: ['teacher'] }), skipCount: 0 }),
    { skip: false }
  );
  const included = screen.getByRole('checkbox', { name: 'Include Matching Teacher' });
  expect(included).toBeChecked();
  await click(included);
  expect(included).not.toBeChecked();
  expect(screen.getByText('Matching Teacher')).toBeVisible();
  await click(included);
  expect(included).toBeChecked();
  await click(screen.getByRole('button', { name: 'Next matches page' }));
  expect(previewRoster).toHaveBeenLastCalledWith(expect.objectContaining({ skipCount: 10 }), { skip: false });
  fireEvent.change(screen.getByRole('textbox', { name: 'Search matching members' }), {
    target: { value: 'Matching' },
  });
  expect(previewRoster).toHaveBeenLastCalledWith(
    expect.objectContaining({ search: 'Matching', skipCount: 0 }),
    { skip: false }
  );
  await click(ruleRole);
  await click(screen.getByRole('checkbox', { name: 'Clerk' }));
  await waitFor(() =>
    expect(previewRoster).toHaveBeenLastCalledWith(
      expect.objectContaining({ ruleBased: expect.objectContaining({ roleIds: ['clerk'] }), skipCount: 0 }),
      { skip: false }
    )
  );
  expect(screen.queryByText('Matching Teacher')).toBeNull();
  expect(screen.getByText('No members match the current filters.')).toBeVisible();
}, 120_000);

it('saves extra members from multiple searches and removes a direct member from the draft', async () => {
  searchMembers.mockImplementation(({ search }) => ({
    currentData: {
      totalCount: 1,
      items: search === 'CB-123'
        ? [{ id: 'extra-student', memberType: 0, displayName: 'Extra Student', grNumber: 'CB-123' }]
        : search === 'CB-456'
          ? [{ id: 'second-student', memberType: 0, displayName: 'Second Student', grNumber: 'CB-456' }]
          : [{ id: 'extra-employee', memberType: 1, displayName: 'Extra Employee', identifier: 'EMP-123', roleName: 'Office Clerk', designation: 'Senior Clerk' }],
    },
  }));
  renderGroupForm();
  fireEvent.change(screen.getByRole('textbox', { name: /group name/i }), {
    target: { value: 'School notices' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Extra member' }));

  const dialog = screen.getByRole('dialog', { name: 'Add Extra Member' });
  const search = within(dialog).getByRole('searchbox');
  const save = within(dialog).getByRole('button', { name: 'Save' });
  expect(save).toBeDisabled();
  expect(within(dialog).queryByText('Extra Student')).toBeNull();
  expect(searchMembers).toHaveBeenLastCalledWith(expect.anything(), { skip: true });
  fireEvent.change(search, { target: { value: 'CB-123' } });
  fireEvent.click(await within(dialog).findByRole('checkbox', { name: /Extra Student/ }));
  expect(searchMembers).toHaveBeenLastCalledWith(
    expect.objectContaining({ search: 'CB-123', academicYearId: 'year-1' }),
    { skip: false }
  );
  expect(dialog).toBeVisible();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
  const confirmation = screen.getByRole('dialog', { name: 'Discard Unsaved Changes?' });
  fireEvent.click(within(confirmation).getByRole('button', { name: 'Keep editing' }));
  expect(within(dialog).getByRole('checkbox', { name: /Extra Student/ })).toBeChecked();
  fireEvent.change(search, { target: { value: 'CB-456' } });
  fireEvent.click(await within(dialog).findByRole('checkbox', { name: /Second Student/ }));
  expect(within(dialog).getByText('2 selected')).toBeVisible();
  fireEvent.click(save);

  expect(await screen.findByText('Extra Student')).toBeVisible();
  expect(screen.getByText('Second Student')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Remove Second Student from extra members' }));
  expect(screen.queryByText('Second Student')).not.toBeInTheDocument();
  await selectAudienceTab('Employees');
  fireEvent.click(screen.getByRole('button', { name: 'Extra member' }));
  const reopened = screen.getByRole('dialog', { name: 'Add Extra Member' });
  fireEvent.change(within(reopened).getByRole('searchbox'), { target: { value: 'EMP-123' } });
  fireEvent.click(await within(reopened).findByRole('checkbox', { name: /Extra Employee/ }));
  fireEvent.click(within(reopened).getByRole('button', { name: 'Save' }));
  expect(await screen.findByText('Extra Employee')).toBeVisible();
  expect(screen.getByText('Office Clerk')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Extra member' }));
  const discardDialog = screen.getByRole('dialog', { name: 'Add Extra Member' });
  fireEvent.change(within(discardDialog).getByRole('searchbox'), { target: { value: 'EMP-123' } });
  fireEvent.click(await within(discardDialog).findByRole('checkbox', { name: /Extra Employee/ }));
  fireEvent.click(within(discardDialog).getByRole('button', { name: 'Close extra member search' }));
  fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Add Extra Member' })).not.toBeInTheDocument());
  expect(screen.getByText('Extra Employee')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Remove Extra Employee from extra members' }));
  expect(screen.queryByText('Extra Employee')).not.toBeInTheDocument();
  await selectAudienceTab('Students');
  expect(screen.getByText('Extra Student')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  await screen.findByRole('region', { name: 'General Information' });
  expect(previewSelection).toHaveBeenLastCalledWith(expect.objectContaining({
    body: expect.objectContaining({
      excludedStudentIds: [],
      excludedEmployeeIds: [],
      nameBased: expect.objectContaining({
        selectedMembers: [{ memberId: 'extra-student', memberType: 0, userId: null }],
      }),
    }),
  }));
}, 120_000);

it('shows academic filter error and retry feedback before allowing changes', async () => {
  const refetch = vi.fn();
  getBoards.mockReturnValue({ isError: true, refetch });
  renderGroupForm();
  fireEvent.change(screen.getByRole('textbox', { name: /group name/i }), {
    target: { value: 'Academic group' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Choose academic filters' }));
  const drawer = within(await screen.findByRole('dialog', { name: 'Academic Filters' }));
  expect(drawer.getByRole('button', { name: 'Academic filters information' })).toBeVisible();
  expect(drawer.getByText('Unable to load academic filters.')).toBeVisible();
  expect(drawer.getByRole('button', { name: 'Apply' })).toBeDisabled();
  fireEvent.click(drawer.getByRole('button', { name: 'Retry' }));
  expect(refetch).toHaveBeenCalledOnce();
  fireEvent.click(drawer.getByRole('button', { name: 'Cancel' }));
  expect(await screen.findByText('No academic filters selected.')).toBeVisible();
});

it('applies academic filters and keeps unapplied academic changes out of preview', async () => {
  getBoards.mockReturnValue({
    data: {
      items: [{
        id: 'board-1',
        name: 'Sample Board',
        academicYearId: 'year-1',
        educationMediums: [{
          id: 'medium-1',
          name: 'English',
          educationMediumStages: [{
            id: 'stage-1',
            name: 'Middle School',
            standards: [{
              id: 'class-1',
              name: 'Grade 8',
              divisions: [
                { id: 'division-1', name: 'Division A' },
                { id: 'division-2', name: 'Division B' },
              ],
            }],
          }],
        }],
      }],
    },
  });
  const click = (element: HTMLElement) => act(async () => { fireEvent.click(element); });
  renderGroupForm();
  fireEvent.change(screen.getByRole('textbox', { name: /group name/i }), {
    target: { value: 'School notices' },
  });
  await click(screen.getByRole('button', { name: 'Next' }));

  const academicSection = async () =>
    within(await screen.findByRole('region', { name: 'Academic Filters' }, { timeout: 5000 }));
  const openAcademic = async () =>
    click((await academicSection()).getByRole('button', { name: 'Choose academic filters' }));
  const chooseAll = async () => click(await screen.findByRole('button', { name: 'Select All' }));

  await openAcademic();
  await chooseAll();
  expect(screen.getByText('2 divisions selected')).toBeVisible();
  await click(screen.getByRole('button', { name: 'Clear All' }));
  expect(screen.getByText('0 divisions selected')).toBeVisible();
  await chooseAll();
  await click(screen.getByRole('button', { name: 'Cancel' }));
  expect((await academicSection()).getByText('No academic filters selected.')).toBeVisible();

  await openAcademic();
  await chooseAll();
  await click(screen.getByRole('button', { name: 'Apply' }));
  expect(await (await academicSection()).findByText(/Sample Board/)).toBeVisible();

  await click(screen.getByRole('button', { name: 'Next' }));
  await screen.findByRole('region', { name: 'General Information' });
  expect(previewSelection).toHaveBeenLastCalledWith(expect.objectContaining({
    body: expect.objectContaining({
      ruleBased: expect.objectContaining({ divisionIds: ['division-1', 'division-2'] }),
      excludedStudentIds: [],
    }),
  }));
  const applied = await academicSection();
  expect(await applied.findByText('Sample Board · All divisions')).toBeVisible();
  await click(screen.getByRole('button', { name: 'Back' }));
  expect(await (await academicSection()).findByText(/Sample Board/)).toBeVisible();
  await click((await academicSection()).getByRole('button', {
    name: /remove academic selection Sample Board.*All divisions/i,
  }));
  expect((await academicSection()).getByText('No academic filters selected.')).toBeVisible();
  await click(screen.getByRole('button', { name: 'Next' }));
  expect(await screen.findByText(/at least one selection is required/i)).toBeVisible();
  expect(previewSelection).toHaveBeenCalledTimes(1);
}, 120_000);

it.each([
  { operator: 0, value: '3', symbol: '=', displayValue: 'Administration' },
  { operator: 9, value: '1,2', symbol: '∈', displayValue: 'Finance, Academic' },
])('keeps saved direct members and shows employee rules independently from roles ($symbol)', async ({ operator, value, symbol, displayValue }) => {
  const employeeRule = { field: 9, operator, value };
  getEmployeeFields.mockReturnValue({
    data: [{
      fieldValue: 9,
      name: 'Department',
      type: 'Enum',
      operators: [{ name: 'Equals', value: 0 }, { name: 'In', value: 9 }],
      options: [{ value: '1', label: 'Finance' }, { value: '2', label: 'Academic' }, { value: '3', label: 'Administration' }],
    }],
  });
  getGroupById.mockReturnValue({
    data: {
      id: 'group-1',
      name: 'School notices (legacy)',
      excludedStudentIds: ['excluded-student'],
      excludedEmployeeIds: ['excluded-employee-1', 'excluded-employee-2'],
      ruleBased: {
        roles: [{ id: 'teacher', name: 'Teacher' }],
        employeeFilters: [employeeRule],
      },
      nameBased: {
        roles: [{ id: 'clerk', name: 'Clerk' }],
        academicSelection: { divisions: ['legacy-division'] },
        selectedMembers: [{ memberType: 1, memberId: 'employee-1', displayName: 'Sample Staff' }],
      },
    },
  });
  updateGroup.mockReturnValueOnce({ unwrap: async () => ({ id: 'group-1' }) });
  const onClose = renderGroupForm('group-1');
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  await selectAudienceTab('Employees');
  expect(await screen.findByRole('checkbox', { name: 'Teacher' })).toBeChecked();
  fireEvent.click(screen.getByRole('checkbox', { name: 'Clerk' }));
  expect(screen.getByRole('button', { name: 'Remove Sample Staff from extra members' })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  await screen.findByRole('region', { name: 'General Information' });
  const applied = within(await screen.findByRole('region', { name: 'Employee Rules' }));
  expect(applied.getByText('1 rule')).toBeVisible();
  expect(applied.getByText('Department')).toBeVisible();
  expect(applied.getByText(symbol)).toBeVisible();
  expect(applied.getByText(displayValue)).toBeVisible();
  expect(applied.getByText('2 employees excluded')).toBeVisible();
  expect(within(screen.getByRole('region', { name: 'Student Rules' })).getByText('1 student excluded')).toBeVisible();
  expect(applied.queryByText('Employee role')).toBeNull();
  const roles = within(screen.getByRole('region', { name: 'Roles' }));
  expect(roles.getByText('Teacher')).toBeVisible();
  expect(roles.getByText('Clerk')).toBeVisible();
  expect(screen.queryByText('Sample Staff')).toBeNull();
  expect(screen.queryByText('Member Search Filters')).toBeNull();
  fireEvent.click(await screen.findByRole('button', { name: 'Submit' }));
  await vi.waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  expect(updateGroup).toHaveBeenCalledWith(
    expect.objectContaining({
      groupId: 'group-1',
      body: expect.objectContaining({
        name: 'School notices (legacy)',
        ruleBased: expect.objectContaining({
          roleIds: ['teacher', 'clerk'],
          employeeFilters: [employeeRule],
        }),
        nameBased: expect.objectContaining({
          roleIds: ['clerk'],
          divisionIds: ['legacy-division'],
          selectedMembers: [{ memberType: 1, memberId: 'employee-1', userId: null }],
        }),
      }),
    })
  );
}, 60_000);

it('inserts and removes inline clauses and preserves And/Or connectors for both audiences', async () => {
  const gender = {
    fieldValue: 4, name: 'Gender', type: 'Enum',
    operators: [{ name: 'Equals', value: 0 }],
    options: [{ value: 'Male', label: 'Male' }, { value: 'Female', label: 'Female' }],
  };
  getStudentFields.mockReturnValue({ data: [{ ...gender, fieldValue: 2 }] });
  getEmployeeFields.mockReturnValue({ data: [gender] });
  getGroupById.mockReturnValue({
    data: {
      id: 'group-1', name: 'Joined rules',
      ruleBased: {
        studentFilters: [
          { id: 's1', field: 2, operator: 0, value: 'Male' },
          { id: 's2', field: 2, operator: 0, value: 'Female' },
        ],
        employeeFilters: [
          { id: 'e1', field: 4, operator: 0, value: 'Male' },
          { id: 'e2', field: 4, operator: 0, value: 'Female' },
        ],
      },
    },
  });
  updateGroup.mockReturnValueOnce({ unwrap: async () => ({ id: 'group-1' }) });
  renderGroupForm('group-1');
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));

  const studentRules = within(await screen.findByRole('region', { name: 'Student Rules' }));
  fireEvent.click(studentRules.getByRole('button', { name: 'Insert clause below row 1' }));
  const inserted = within(studentRules.getByRole('group', { name: 'student rule 2' }));
  expect(inserted.getByRole('combobox', { name: 'Field' })).toHaveValue('');
  expect(within(studentRules.getByRole('group', { name: 'student rule 3' })).getByRole('combobox', { name: 'Value' })).toHaveValue('Female');
  fireEvent.click(inserted.getByRole('button', { name: 'Delete student rule 2' }));
  fireEvent.mouseDown(studentRules.getByRole('combobox', { name: 'And/Or clause 2' }));
  fireEvent.click(await screen.findByRole('option', { name: 'Or' }));

  await selectAudienceTab('Employees');
  const employeeRules = within(screen.getByRole('region', { name: 'Employee Rules' }));
  fireEvent.mouseDown(employeeRules.getByRole('combobox', { name: 'And/Or clause 2' }));
  fireEvent.click(await screen.findByRole('option', { name: 'Or' }));
  expect(screen.queryByRole('dialog', { name: /rule/i })).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  await screen.findByRole('region', { name: 'General Information' });
  expect(within(screen.getByRole('region', { name: 'Student Rules' })).getByText('Or')).toBeVisible();
  expect(within(screen.getByRole('region', { name: 'Employee Rules' })).getByText('Or')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
  await waitFor(() => expect(updateGroup).toHaveBeenCalledWith(expect.objectContaining({
    body: expect.objectContaining({
      ruleBased: expect.objectContaining({
        studentFilters: [
          { field: 2, operator: 0, value: 'Male' },
          { field: 2, operator: 0, value: 'Female', conjunction: 1 },
        ],
        employeeFilters: [
          { field: 4, operator: 0, value: 'Male' },
          { field: 4, operator: 0, value: 'Female', conjunction: 1 },
        ],
      }),
    }),
  })));
}, 120_000);
