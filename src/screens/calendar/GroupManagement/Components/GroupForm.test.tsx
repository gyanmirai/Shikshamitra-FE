import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { it, vi, expect, afterEach } from 'vitest';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { defaultSettings } from 'src/components/settings/config-settings';
import { act, render, screen, within, waitFor, fireEvent } from '@testing-library/react';

import GroupForm from './GroupForm';

const { createGroup, updateGroup, getGroupById, getUsersForSelection, getBoards, getStudentFields } = vi.hoisted(() => ({
  createGroup: vi.fn(),
  updateGroup: vi.fn(),
  getGroupById: vi.fn(() => ({})),
  getUsersForSelection: vi.fn(),
  getBoards: vi.fn(() => ({})),
  getStudentFields: vi.fn(() => ({})),
}));
const { validateDetails, previewSelection } = vi.hoisted(() => ({
  validateDetails: vi.fn(() => ({ unwrap: async () => undefined })),
  previewSelection: vi.fn(() => ({
    unwrap: async () => ({ memberCount: 1, studentCount: 1, employeeCount: 0, directMemberCount: 0 }),
  })),
}));

vi.mock('src/components/editor', () => ({ Editor: () => null }));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/redux/role/roleApi', () => ({
  useGetRolesQuery: () => ({
    data: { items: [{ id: 'teacher', name: 'Teacher' }, { id: 'clerk', name: 'Clerk' }] },
  }),
}));
vi.mock('src/redux/board/boardApi', () => ({ useGetBoardsQuery: getBoards }));
vi.mock('src/redux/calendar/GroupManagement/groupManagementApi', () => ({
  useGetGroupByIdQuery: getGroupById,
  useGetStudentRuleFieldsQuery: getStudentFields,
  useGetEmployeeRuleFieldsQuery: () => ({}),
  useCreateGroupMutation: () => [createGroup, {}],
  useUpdateGroupMutation: () => [updateGroup, {}],
  useValidateGroupDetailsMutation: () => [validateDetails, {}],
  usePreviewGroupSelectionMutation: () => [previewSelection, {}],
  useGetUsersForSelectionMutation: () => [getUsersForSelection, {}],
}));

afterEach(() => {
  getGroupById.mockReturnValue({});
  getBoards.mockReturnValue({});
  getStudentFields.mockReturnValue({});
  vi.clearAllMocks();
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

it('saves a numeric fee condition as part of the dynamic student rules', async () => {
  getStudentFields.mockReturnValue({
    data: [{ fieldValue: 9, name: 'Pending Fees', category: 'Finance', type: 'Number',
      operators: [{ name: 'GreaterThan', value: 5 }] }],
  });
  createGroup.mockReturnValueOnce({ unwrap: async () => ({ id: 'fees-group' }) });
  renderGroupForm();

  fireEvent.change(screen.getByLabelText(/group name/i), { target: { value: 'Pending fees' } });
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  const students = within(await screen.findByRole('region', { name: 'Student Rules' }));
  fireEvent.click(students.getByRole('button', { name: 'Add student rule' }));
  fireEvent.mouseDown(students.getByRole('combobox', { name: 'Field' }));
  fireEvent.click(await screen.findByRole('option', { name: 'Pending Fees' }));
  fireEvent.mouseDown(students.getByRole('combobox', { name: 'Operator' }));
  fireEvent.click(await screen.findByRole('option', { name: 'Greater Than' }));
  fireEvent.change(students.getByRole('spinbutton', { name: 'Value' }), { target: { value: '350.50' } });

  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  await screen.findByText('Final Preview');
  expect(within(screen.getByRole('group', { name: 'Students' })).getByText('1')).toBeVisible();
  expect(validateDetails).toHaveBeenCalledWith(expect.objectContaining({
    academicYearId: 'year-1',
    body: expect.objectContaining({ name: 'Pending fees' }),
  }));
  expect(previewSelection).toHaveBeenCalledWith(expect.objectContaining({
    academicYearId: 'year-1',
    body: expect.objectContaining({
      ruleBased: expect.objectContaining({ studentFilters: [{ field: 9, operator: 5, value: '350.50' }] }),
    }),
  }));
  expect(createGroup).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
  await waitFor(() => expect(createGroup).toHaveBeenCalledWith(expect.objectContaining({
    body: expect.objectContaining({
      ruleBased: expect.objectContaining({ studentFilters: [{ field: 9, operator: 5, value: '350.50' }] }),
    }),
  })));
}, 30_000);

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
  fireEvent.click(await screen.findByRole('checkbox', { name: 'Teacher' }));
  next();
  expect(await screen.findByText('Preview temporarily unavailable')).toBeVisible();
  expect(screen.getByRole('checkbox', { name: 'Teacher' })).toBeChecked();

  next();
  await screen.findByText('Final Preview');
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
});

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
  createGroup.mockReturnValueOnce({ unwrap: async () => ({ id: 'new-group' }) });
  const onClose = renderGroupForm();

  const next = () => fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  const name = screen.getByLabelText(/group name/i);
  next();
  expect(await screen.findByText('Group name is required')).toBeInTheDocument();
  expect(screen.getByLabelText('Step 2: Audience Builder')).not.toHaveAttribute('aria-invalid');

  fireEvent.change(name, { target: { value: 'Teaching staff' } });
  next();
  expect(await screen.findByRole('tab', { name: /rule-based selection/i })).toBeInTheDocument();

  fireEvent.click(screen.getByText('Back'));
  expect(screen.getByLabelText(/group name/i)).toHaveValue('Teaching staff');
  next();
  expect(await screen.findByRole('tab', { name: /rule-based selection/i })).toBeInTheDocument();

  next();
  expect(await screen.findByText(/at least one selection is required/i)).toBeInTheDocument();
  expect(screen.getByLabelText('Step 2: Audience Builder')).toHaveAttribute('aria-invalid', 'true');
  expect(screen.queryByText('Final Preview')).toBeNull();

  fireEvent.click(screen.getByRole('checkbox', { name: 'Teacher' }));
  fireEvent.click(screen.getByRole('button', { name: 'Add student rule' }));
  next();
  expect(await screen.findByText(/complete or remove unfinished rules/i)).toBeVisible();
  expect(screen.queryByText('Final Preview')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Remove student rule 1' }));
  next();
  expect(await screen.findByText('Final Preview')).toBeInTheDocument();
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
}, 15_000);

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
  expect(await screen.findByRole('tab', { name: /rule-based selection/i })).toBeVisible();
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
  fireEvent.click(await screen.findByRole('checkbox', { name: 'Teacher' }));
  next();
  fireEvent.click(await screen.findByRole('button', { name: 'Submit' }));

  expect(await screen.findByText('Group name already exists')).toBeVisible();
  const name = screen.getByRole('textbox', { name: /group name/i });
  expect(name).toHaveValue(' Teaching staff ');
  expect(name).toHaveAttribute('aria-invalid', 'true');
  fireEvent.change(name, { target: { value: 'New teaching staff' } });
  next();
  expect(await screen.findByRole('checkbox', { name: 'Teacher' })).toBeChecked();
});

it('keeps role choices, draft rule rows, and member search separate across method tabs', async () => {
  const user = userEvent.setup();
  const click = (element: HTMLElement) => act(async () => { fireEvent.click(element); });
  getUsersForSelection.mockReturnValue({ unwrap: async () => ({ items: [] }) });
  renderGroupForm();
  fireEvent.change(screen.getByRole('textbox', { name: /group name/i }), {
    target: { value: 'School notices' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));

  const ruleTab = await screen.findByRole('tab', { name: /rule-based selection/i });
  const directTab = screen.getByRole('tab', { name: /direct selection/i });
  const rulePanel = screen.getByRole('tabpanel', { name: /rule-based selection/i });
  expect(ruleTab).toHaveAttribute('aria-selected', 'true');
  expect(ruleTab).toHaveAttribute('aria-controls', rulePanel.id);
  const studentRules = within(rulePanel).getByRole('region', { name: 'Student Rules' });
  const academic = within(rulePanel).getByRole('region', { name: 'Academic Filters' });
  expect(within(academic).getByRole('button', { name: 'Choose academic filters' })).toBeVisible();
  expect(within(studentRules).queryByRole('button', { name: /academic filters/i })).toBeNull();
  await click(within(studentRules).getByRole('button', { name: 'Add student rule' }));
  await click(within(rulePanel).getByRole('checkbox', { name: 'Teacher' }));
  expect(within(studentRules).getByRole('button', { name: 'Remove student rule 1' })).toBeVisible();

  act(() => ruleTab.focus());
  await user.keyboard('{ArrowRight}');
  expect(directTab).toHaveFocus();
  await user.keyboard('{Enter}');
  expect(directTab).toHaveAttribute('aria-selected', 'true');
  const directPanel = screen.getByRole('tabpanel', { name: /direct selection/i });
  const search = within(directPanel).getByRole('textbox', { name: 'Search members' });
  await act(async () => { fireEvent.change(search, { target: { value: 'Teacher' } }); });
  await waitFor(() =>
    expect(getUsersForSelection).toHaveBeenLastCalledWith(
      expect.objectContaining({ roleFilters: [] })
    )
  );
  await click(within(directPanel).getByRole('button', { name: 'Show search filters' }));
  const directRole = await within(directPanel).findByRole('checkbox', { name: 'Teacher' });
  expect(within(directPanel).queryByRole('button', { name: /academic filters/i })).toBeNull();
  expect(directRole).not.toBeChecked();
  await click(directRole);
  await waitFor(() =>
    expect(getUsersForSelection).toHaveBeenLastCalledWith(
      expect.objectContaining({ searchTerm: 'Teacher', roleFilters: ['teacher'] })
    )
  );
  await click(ruleTab);
  expect(screen.getByRole('checkbox', { name: 'Teacher' })).toBeChecked();
  expect(screen.getByRole('button', { name: 'Remove student rule 1' })).toBeVisible();
  await click(directTab);
  expect(screen.getByRole('textbox', { name: 'Search members' })).toHaveValue('Teacher');
}, 30_000);

it('applies or cancels academic filters within Rule-based Selection only', async () => {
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
    within(await screen.findByRole('region', { name: 'Academic Filters' }));
  const openAcademic = async () =>
    click((await academicSection()).getByRole('button', { name: 'Choose academic filters' }));
  const chooseAll = async () => click(await screen.findByRole('button', { name: 'Select All' }));

  await openAcademic();
  await chooseAll();
  await click(screen.getByRole('button', { name: 'Cancel' }));
  expect((await academicSection()).getByText('No academic filters selected.')).toBeVisible();

  await openAcademic();
  await chooseAll();
  await click(screen.getByRole('button', { name: 'Apply' }));
  expect(await (await academicSection()).findByText(/Sample Board/)).toBeVisible();

  await click(screen.getByRole('tab', { name: 'Direct selection' }));
  await click(screen.getByRole('button', { name: 'Show search filters' }));
  const directPanel = screen.getByRole('tabpanel', { name: /direct selection/i });
  expect(await within(directPanel).findByRole('region', { name: 'Student Rules' })).toBeVisible();
  expect(within(directPanel).queryByRole('button', { name: /academic filters/i })).toBeNull();
  await click(screen.getByRole('tab', { name: 'Rule-based selection' }));
  expect(await (await academicSection()).findByText(/Sample Board/)).toBeVisible();
  await click((await academicSection()).getByRole('button', {
    name: /remove academic selection .*Division A.*Division B/i,
  }));
  expect((await academicSection()).getByText('No academic filters selected.')).toBeVisible();
  await click(screen.getByRole('button', { name: 'Next' }));
  expect(await screen.findByText(/at least one selection is required/i)).toBeVisible();
  expect(previewSelection).not.toHaveBeenCalled();
}, 25_000);

it('keeps saved direct members while editing rule-based roles and submits both methods', async () => {
  getGroupById.mockReturnValue({
    data: {
      id: 'group-1',
      name: 'School notices (legacy)',
      ruleBased: { roles: [{ id: 'teacher', name: 'Teacher' }] },
      nameBased: {
        roles: [{ id: 'clerk', name: 'Clerk' }],
        academicSelection: { divisions: ['legacy-division'] },
        selectedMembers: [{ memberType: 1, memberId: 'employee-1', displayName: 'Sample Staff' }],
      },
    },
  });
  getUsersForSelection.mockReturnValue({ unwrap: async () => ({ items: [] }) });
  updateGroup.mockReturnValueOnce({ unwrap: async () => ({ id: 'group-1' }) });
  const onClose = renderGroupForm('group-1');
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  const ruleTab = await screen.findByRole('tab', { name: /rule-based selection/i });
  expect(screen.getByRole('checkbox', { name: 'Teacher' })).toBeChecked();
  fireEvent.click(screen.getByRole('checkbox', { name: 'Clerk' }));
  fireEvent.click(screen.getByRole('tab', { name: /direct selection/i }));
  expect(screen.getByText('Sample Staff')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Show search filters' }));
  const directPanel = screen.getByRole('tabpanel', { name: /direct selection/i });
  expect(await within(directPanel).findByRole('checkbox', { name: 'Clerk' })).toBeChecked();
  expect(within(directPanel).getByRole('checkbox', { name: 'Teacher' })).not.toBeChecked();
  fireEvent.change(within(directPanel).getByRole('textbox', { name: 'Search members' }), {
    target: { value: 'Sample' },
  });
  await waitFor(() =>
    expect(getUsersForSelection).toHaveBeenLastCalledWith(
      expect.objectContaining({ divisionFilters: [], roleFilters: ['clerk'] })
    )
  );
  fireEvent.click(ruleTab);
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Submit' }));
  await vi.waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  expect(updateGroup).toHaveBeenCalledWith(
    expect.objectContaining({
      groupId: 'group-1',
      body: expect.objectContaining({
        name: 'School notices (legacy)',
        ruleBased: expect.objectContaining({ roleIds: ['teacher', 'clerk'] }),
        nameBased: expect.objectContaining({
          roleIds: ['clerk'],
          divisionIds: ['legacy-division'],
          selectedMembers: [{ memberType: 1, memberId: 'employee-1', userId: null }],
        }),
      }),
    })
  );
}, 25_000);
