import { Provider } from 'react-redux';
import { it, vi, expect } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { render, screen, fireEvent } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';

import GroupForm from './GroupForm';

const { createGroup } = vi.hoisted(() => ({ createGroup: vi.fn() }));

vi.mock('src/components/editor', () => ({ Editor: () => null }));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/redux/role/roleApi', () => ({
  useGetRolesQuery: () => ({ data: { items: [{ id: 'teacher', name: 'Teacher' }] } }),
}));
vi.mock('src/redux/board/boardApi', () => ({ useGetBoardsQuery: () => ({}) }));
vi.mock('src/redux/calendar/GroupManagement/groupManagementApi', () => ({
  useGetGroupByIdQuery: () => ({}),
  useGetStudentRuleFieldsQuery: () => ({}),
  useGetEmployeeRuleFieldsQuery: () => ({}),
  useCreateGroupMutation: () => [createGroup, {}],
  useUpdateGroupMutation: () => [vi.fn(), {}],
  useGetUsersForSelectionMutation: () => [vi.fn(), {}],
}));

function renderGroupForm(onClose = vi.fn()) {
  const store = configureStore({
    reducer: { globalState: () => ({ currentYear: { id: 'year-1' } }) },
  });

  render(
    <Provider store={store}>
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <GroupForm onClose={onClose} />
      </ThemeProvider>
    </Provider>
  );
  return onClose;
}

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
  expect(await screen.findByText('Rule-Based Audience')).toBeInTheDocument();

  fireEvent.click(screen.getByText('Back'));
  expect(screen.getByLabelText(/group name/i)).toHaveValue('Teaching staff');
  next();
  expect(await screen.findByText('Rule-Based Audience')).toBeInTheDocument();

  next();
  expect(await screen.findByText(/at least one selection is required/i)).toBeInTheDocument();
  expect(screen.getByLabelText('Step 2: Audience Builder')).toHaveAttribute('aria-invalid', 'true');
  expect(screen.queryByText('Final Preview')).toBeNull();

  const [ruleBasedRole] = screen.getAllByLabelText('Teacher');
  fireEvent.click(ruleBasedRole);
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
