import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { it, vi, expect, beforeEach } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { useGetBoardsQuery } from 'src/redux/board/boardApi';
import confirmPopup from 'src/redux/confirmPopup/confirmPopupSlice';
import { useGetBasicInformationQuery } from 'src/redux/hr/employeeApi';
import { defaultSettings } from 'src/components/settings/config-settings';
import { act, render, screen, waitFor, fireEvent } from '@testing-library/react';

import EmployeeForm from './employee-form';

const api = vi.hoisted(() => ({
  compact: false,
  read: {} as Record<string, unknown>,
  basicFailed: false,
  boards: { items: [{ id: 'board', academicYearId: 'year' }] },
  retry: vi.fn(),
  save: vi.fn(),
}));

vi.mock('src/hooks/use-responsive', async (importOriginal) => ({
  ...(await importOriginal<typeof import('src/hooks/use-responsive')>()),
  useResponsive: (query: string) => (query === 'down' ? api.compact : !api.compact),
}));
vi.mock('src/redux/customQueryAndMutation', () => ({
  default: ({ type, currentQueryAndMutation, options }: any) => {
    if (type === 'mutation') return [api.save];
    if (options?.skip) return {};
    if (currentQueryAndMutation === useGetBoardsQuery) return { currentData: api.boards };
    if (currentQueryAndMutation !== useGetBasicInformationQuery)
      return { ...api.read, refetch: api.retry };
    return api.basicFailed
      ? { isError: true, refetch: api.retry }
      : { currentData: { id: 'staff', userId: 'user' } };
  },
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/components/scrollbar', () => ({ Scrollbar: ({ children }: any) => children }));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock('./payroll-profile-workspace', () => ({ PayrollProfileWorkspace: () => null }));
vi.mock('./payroll-edit-details', () => ({ PayrollEditDetails: () => null }));
vi.mock('src/screens/hr/setup/hr-setup-coordinator', () => ({ HrSetupCoordinator: () => null }));
vi.mock('./employee-form-fields', () => ({
  allFields: [
    [],
    [{ name: 'fatherName', label: 'Father' }],
    [{ name: 'secondLanguage', label: 'Second Language' }],
    [],
    [],
    [],
    [{ name: 'reportingManager', label: 'Manager' }],
    [],
  ],
}));
vi.mock('src/components/confirm-dialog', () => ({
  ConfirmDialog: ({ open, content, action }: any) =>
    open ? (
      <div role="dialog">
        {content}
        {action}
      </div>
    ) : null,
}));

function renderEditor(userId: string | null = 'user') {
  const store = configureStore({
    reducer: { globalState: () => ({ currentYear: { id: 'year' } }), confirmPopup },
  });
  const editor = () => (
    <Provider store={store}>
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <EmployeeForm editData={{ id: 'staff', userId }} handleClose={vi.fn()} />
      </ThemeProvider>
    </Provider>
  );
  const { rerender } = render(editor());
  return () => rerender(editor());
}

function openStep(name: string, userId: string | null = 'user') {
  const refresh = renderEditor(userId);
  fireEvent.click(screen.getByRole('button', { name }));
  return refresh;
}

beforeEach(() => {
  vi.clearAllMocks();
  api.compact = false;
  api.basicFailed = false;
  api.read = { currentData: { revision: '"read"', fatherDetails: { name: 'Alex' } } };
});

it('keeps a compact editor on the current step until discard is confirmed', async () => {
  api.compact = true;
  renderEditor();
  const step = () => screen.getByRole('combobox', { name: /Step \d of 8/ });
  fireEvent.change(step(), { target: { value: '1' } });
  const father = await screen.findByDisplayValue('Alex');
  fireEvent.change(father, { target: { value: 'Unsaved' } });
  await screen.findByRole('button', { name: 'Save' });
  fireEvent.change(step(), { target: { value: '2' } });
  expect(screen.getByRole('dialog')).toHaveTextContent(/unsaved changes/i);
  expect(step()).toHaveValue('1');
  expect(father).toHaveValue('Unsaved');
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Yes' }));
  });
  expect(step()).toHaveValue('2');
  expect(api.save).not.toHaveBeenCalled();
});

it('requires a discard decision on Back with a family draft', async () => {
  openStep('Step 2: Family Information');
  const father = await screen.findByDisplayValue('Alex');
  fireEvent.change(father, { target: { value: 'Unsaved' } });
  await screen.findByRole('button', { name: 'Save' });
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
  });
  expect(screen.getByRole('dialog')).toHaveTextContent(/unsaved changes/i);
  expect(father).toHaveValue('Unsaved');
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Yes' }));
  });
  fireEvent.click(screen.getByRole('button', { name: 'Step 2: Family Information' }));
  await screen.findByDisplayValue('Alex');
  expect(api.save).not.toHaveBeenCalled();
});

it.each([
  'Step 1: Personal Information',
  'Step 2: Family Information',
  'Step 3: Additional Details',
  'Step 5: Work Experience',
  'Step 7: Assign Reporting Manager',
])('blocks replacing a failed read and offers a retry for %s', async (name) => {
  api.basicFailed = name === 'Step 1: Personal Information';
  api.read = { isError: true };
  openStep(name);
  expect(screen.getByRole('button', { name: /Save & Next/i })).toBeDisabled();
  const retry = screen.getByRole('button', { name: 'Retry' });
  await act(async () => {
    fireEvent.submit(retry.closest('form')!);
  });
  fireEvent.click(retry);
  expect(api.retry).toHaveBeenCalledOnce();
  expect(api.save).not.toHaveBeenCalled();
});

it('allows assigning the first manager after an empty successful response', async () => {
  api.read = { currentData: { reportingManager: null } };
  api.save.mockReturnValue({ unwrap: async () => undefined });
  openStep('Step 7: Assign Reporting Manager');
  fireEvent.change(await screen.findByLabelText('Manager'), { target: { value: 'first' } });
  fireEvent.click(await screen.findByRole('button', { name: 'Save' }));
  await waitFor(() => expect(api.save).toHaveBeenCalledOnce());
  expect(api.save.mock.calls[0][0].body.reportingManagerId).toBe('first');
});

it('submits to the account loaded from personal details when the summary omits it', async () => {
  api.read = { currentData: { accessibleHierarchy: [] } };
  api.save.mockReturnValue({ unwrap: async () => ({}) });
  openStep('Step 8: Academic Permission', null);
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
  });
  expect(api.save).toHaveBeenCalledOnce();
  expect(api.save.mock.calls[0][0].userIds).toEqual(['user']);
});

it('waits for the initial refetch and keeps later background data out of the draft', async () => {
  api.read = { ...api.read, isFetching: true };
  const refresh = openStep('Step 2: Family Information');
  expect(screen.queryByDisplayValue('Alex')).toBeNull();
  expect(screen.getByRole('button', { name: 'Save & Next' })).toBeDisabled();
  api.read = { currentData: { revision: '"fresh"', fatherDetails: { name: 'Blair' } } };
  refresh();
  const input = await screen.findByDisplayValue('Blair');
  fireEvent.change(input, { target: { value: 'Local' } });
  api.read = { currentData: { revision: '"later"', fatherDetails: { name: 'Casey' } } };
  refresh();
  expect(input).toHaveValue('Local');
  api.save.mockReturnValue({ unwrap: async () => ({ revision: '"saved"' }) });
  fireEvent.click(await screen.findByRole('button', { name: 'Save' }));
  await waitFor(() => expect(api.save).toHaveBeenCalledOnce());
  expect(api.save.mock.calls[0][0].revision).toBe('"fresh"');
});

it('does not clear academic access after a failed read and accepts an empty hierarchy on retry', async () => {
  api.read = { isError: true };
  api.save.mockReturnValue({ unwrap: async () => ({}) });
  const refresh = openStep('Step 8: Academic Permission');
  const submit = screen.getByRole('button', { name: 'Submit' });
  await act(async () => {
    fireEvent.click(submit);
  });
  expect(api.save).not.toHaveBeenCalled();
  expect(submit).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(api.retry).toHaveBeenCalledOnce();
  api.read = { currentData: { accessibleHierarchy: [] } };
  refresh();
  expect(submit).toBeEnabled();
});

it('requires a fresh read on return to a clean step after direct navigation', async () => {
  api.read = { currentData: { secondLanguage: 'Hindi' } };
  openStep('Step 3: Additional Details');
  await screen.findByDisplayValue('Hindi');
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Step 4: Documents' }));
  });
  api.read = { isError: true };
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
  });
  expect(screen.getByRole('button', { name: 'Save & Next' })).toBeDisabled();
  expect(screen.queryByDisplayValue('Hindi')).toBeNull();
});

it('keeps edits made after an in-place save when a delayed read finishes', async () => {
  api.read = { currentData: { secondLanguage: 'Hindi' } };
  const refresh = openStep('Step 3: Additional Details');
  const input = await screen.findByDisplayValue('Hindi');
  fireEvent.change(input, { target: { value: 'English' } });
  api.save.mockReturnValue({ unwrap: async () => undefined });
  fireEvent.click(await screen.findByRole('button', { name: 'Save' }));
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Save' })).toBeNull());
  await act(async () => {
    fireEvent.change(input, { target: { value: 'Gujarati' } });
  });
  api.read = { currentData: { secondLanguage: 'English' } };
  refresh();
  expect(screen.getByLabelText('Second Language')).toHaveValue('Gujarati');
});

it('keeps the wizard draft on a conflict and retries with its original version', async () => {
  api.save.mockReturnValueOnce({
    unwrap: () => Promise.reject(Object.assign(new Error('Conflict'), { status: 412 })),
  });
  openStep('Step 2: Family Information');
  const input = await screen.findByDisplayValue('Alex');
  fireEvent.change(input, { target: { value: 'Blair' } });
  fireEvent.click(await screen.findByRole('button', { name: 'Save' }));
  await screen.findByText(/reload before saving/i);
  expect(input).toHaveValue('Blair');
  api.save.mockReturnValue({ unwrap: async () => ({ revision: '"saved"' }) });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Save' })).toBeNull());
  fireEvent.change(input, { target: { value: 'Casey' } });
  fireEvent.click(await screen.findByRole('button', { name: 'Save' }));
  await waitFor(() => expect(api.save).toHaveBeenCalledTimes(3));
  expect(api.save.mock.calls.map(([arg]) => arg.revision)).toEqual(['"read"', '"read"', '"saved"']);
});
