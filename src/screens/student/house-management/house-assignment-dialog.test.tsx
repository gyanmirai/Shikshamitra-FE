import type { ReactNode } from 'react';
import type {
  House,
  HouseAssignmentPreview,
} from 'src/redux/student/house-management/house-management-types';

import { Provider } from 'react-redux';
import { vi, it, expect } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { defaultSettings } from 'src/components/settings/config-settings';
import {
  act,
  screen,
  waitFor,
  fireEvent,
  render as renderWithProviders,
} from '@testing-library/react';

import HouseAssignmentDialog from './house-assignment-dialog';

const store = configureStore({ reducer: { confirmPopup: () => ({ isChanges: false }) } });

function render(ui: ReactNode) {
  return renderWithProviders(ui, {
    wrapper: ({ children }) => <Provider store={store}>{children}</Provider>,
  });
}

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('./house-pickers', () => ({
  HousePicker: ({
    onChange,
    disabled,
    helperText,
  }: {
    onChange: (house: House) => void;
    disabled: boolean;
    helperText?: string;
  }) => (
    <>
      <button
        type="button"
        disabled={disabled}
        onClick={() =>
          onChange({
            id: 'h1',
            name: 'Falcon',
            color: '#123456',
            memberCount: 0,
            houseLeaderCount: 0,
            concurrencyStamp: 'h1-v1',
            canManage: true,
          })
        }
      >
        Choose Falcon
      </button>
      {helperText && <span>{helperText}</span>}
    </>
  ),
}));
const previewResult: HouseAssignmentPreview = {
  previewToken: 'read-token',
  students: [],
  clearedHouseLeaders: [],
  targetHouseId: null,
  targetHouseName: null,
};
const assignedStudent = {
  enrollmentId: 'e1',
  studentId: 's1',
  studentName: 'Riya Shah',
  standardId: 'c1',
  standardName: 'Class 6',
  houseId: 'h1',
  houseName: 'Falcon',
  isHouseLeader: false,
  isDivisionLeader: false,
  concurrencyStamp: 'v1',
};

it('requires a destination house before requesting an assignment preview', async () => {
  const onPreview = vi.fn();
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <HouseAssignmentDialog
        academicMediumId="m1"
        divisionId="d1"
        enrollmentIds={['e1']}
        onClose={vi.fn()}
        onPreview={onPreview}
        onCommit={vi.fn()}
      />
    </ThemeProvider>
  );
  fireEvent.click(screen.getByRole('button', { name: 'Preview change' }));
  expect(await screen.findByText('Choose a destination house.')).toBeVisible();
  expect(onPreview).not.toHaveBeenCalled();
});

it('defaults division previews to unassigned and requires a new review after choosing to move members', async () => {
  const student = {
    enrollmentId: 'e1',
    studentId: 's1',
    studentName: 'Riya Shah',
    standardId: 'c1',
    standardName: 'Class 6',
    isHouseLeader: false,
    isDivisionLeader: false,
    concurrencyStamp: 'v1',
  };
  const onPreview = vi
    .fn()
    .mockResolvedValueOnce({ ...previewResult, targetHouseName: 'Falcon', students: [student] })
    .mockResolvedValueOnce({
      ...previewResult,
      previewToken: 'move-token',
      targetHouseName: 'Falcon',
      students: [student],
    });
  const onCommit = vi.fn().mockResolvedValue(undefined);
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <HouseAssignmentDialog
        academicMediumId="m1"
        divisionId="d1"
        divisionLabel="Class 6 / A"
        enrollmentIds={['e1']}
        canAssignEntireDivision
        onClose={vi.fn()}
        onPreview={onPreview}
        onCommit={onCommit}
      />
    </ThemeProvider>
  );
  const title = screen.getByRole('heading', { name: 'Change House Membership' });
  expect(title.parentElement).toContainElement(
    screen.getByRole('button', { name: 'Change House Membership information' })
  );
  expect(title.parentElement).not.toContainElement(screen.getByRole('button', { name: 'close' }));
  const scope = screen.getByRole('checkbox', { name: 'Apply to the entire division' });
  expect(scope).not.toBeChecked();
  fireEvent.click(scope);
  expect(screen.getByText('Class 6 / A')).toBeVisible();
  const includeAssigned = screen.getByRole('checkbox', {
    name: 'Move students who already have a house',
  });
  expect(includeAssigned).not.toBeChecked();
  fireEvent.click(screen.getByRole('button', { name: 'Choose Falcon' }));
  fireEvent.click(screen.getByRole('button', { name: 'Preview change' }));
  expect(await screen.findByRole('button', { name: 'Confirm change' })).toBeEnabled();
  const expected = {
    academicMediumId: 'm1',
    divisionId: 'd1',
    houseId: 'h1',
    targetScope: 'division',
  };
  expect(onPreview).toHaveBeenLastCalledWith({ ...expected, includeAssigned: false });
  expect(includeAssigned).not.toBeInTheDocument();
  expect(onCommit).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Revise' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Move students who already have a house' }));
  fireEvent.click(screen.getByRole('button', { name: 'Preview change' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Confirm change' }));
  expect(onPreview).toHaveBeenLastCalledWith({ ...expected, includeAssigned: true });
  await waitFor(() =>
    expect(onCommit).toHaveBeenCalledExactlyOnceWith({
      ...expected,
      includeAssigned: true,
      previewToken: 'move-token',
    })
  );
});

it('previews unassigned selections first and adds eligible house members only after opting in', async () => {
  const student = {
    enrollmentId: 'e1',
    studentId: 's1',
    studentName: 'Dia Patel',
    standardId: 'c1',
    standardName: 'Class 6',
    isHouseLeader: false,
    isDivisionLeader: false,
    concurrencyStamp: 'v1',
  };
  const member = {
    ...student,
    enrollmentId: 'e2',
    studentId: 's2',
    studentName: 'Riya Shah',
    houseId: 'h2',
    houseName: 'Eagle',
    isHouseLeader: true,
  };
  const onPreview = vi
    .fn()
    .mockResolvedValueOnce({ ...previewResult, students: [student], targetHouseName: 'Falcon' })
    .mockResolvedValueOnce({
      ...previewResult,
      students: [student, member],
      clearedHouseLeaders: [member],
      targetHouseName: 'Falcon',
    });
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <HouseAssignmentDialog
        academicMediumId="m1"
        divisionId="d1"
        enrollmentIds={['e1']}
        assignedEnrollmentIds={['e2']}
        onClose={vi.fn()}
        onPreview={onPreview}
        onCommit={vi.fn()}
      />
    </ThemeProvider>
  );
  const moveOption = () =>
    screen.getByRole('checkbox', { name: 'Move students who already have a house' });
  expect(moveOption()).not.toBeChecked();
  fireEvent.click(screen.getByRole('button', { name: 'Choose Falcon' }));
  fireEvent.click(screen.getByRole('button', { name: 'Preview change' }));
  expect(await screen.findByRole('table', { name: 'Affected students' })).toBeVisible();
  expect(onPreview).toHaveBeenLastCalledWith(expect.objectContaining({ enrollmentIds: ['e1'] }));
  fireEvent.click(screen.getByRole('button', { name: 'Revise' }));
  fireEvent.click(moveOption());
  fireEvent.click(screen.getByRole('button', { name: 'Preview change' }));
  expect(await screen.findByRole('row', { name: /Riya Shah Eagle Move/ })).toBeVisible();
  expect(screen.getByText('Riya Shah will no longer lead Eagle.')).toBeVisible();
  expect(onPreview).toHaveBeenLastCalledWith(
    expect.objectContaining({ enrollmentIds: ['e1', 'e2'] })
  );
});

it('blocks a move if a selected student joined a different house before preview', async () => {
  const onPreview = vi.fn().mockResolvedValue({
    ...previewResult,
    students: [{ ...assignedStudent, houseId: 'h2', houseName: 'Eagle' }],
    targetHouseName: 'Falcon',
  });
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <HouseAssignmentDialog
        academicMediumId="m1"
        divisionId="d1"
        enrollmentIds={['e1']}
        onClose={vi.fn()}
        onPreview={onPreview}
        onCommit={vi.fn()}
      />
    </ThemeProvider>
  );
  fireEvent.click(screen.getByRole('button', { name: 'Choose Falcon' }));
  fireEvent.click(screen.getByRole('button', { name: 'Preview change' }));
  expect(await screen.findByText(/House membership changed/)).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Confirm change' })).not.toBeInTheDocument();
});

it.each([
  ['NoEligibleStudents', /There are no unassigned students/],
  ['AssignmentLimitExceeded', /Use Selected students to assign a smaller group/],
])('keeps the division preview editable when the server returns %s', async (code, guidance) => {
  const onPreview = vi.fn().mockRejectedValue({
    data: { errorCode: `Students:HouseManagement:${code}` },
  });
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <HouseAssignmentDialog
        academicMediumId="m1"
        divisionId="d1"
        enrollmentIds={['e1']}
        canAssignEntireDivision
        onClose={vi.fn()}
        onPreview={onPreview}
        onCommit={vi.fn()}
      />
    </ThemeProvider>
  );
  fireEvent.click(screen.getByRole('checkbox', { name: 'Apply to the entire division' }));
  fireEvent.click(screen.getByRole('button', { name: 'Choose Falcon' }));
  fireEvent.click(screen.getByRole('button', { name: 'Preview change' }));
  expect(await screen.findByText(guidance)).toBeVisible();
  expect(screen.getByRole('button', { name: 'Preview change' })).toBeEnabled();
  expect(screen.queryByRole('button', { name: 'Confirm change' })).not.toBeInTheDocument();
});

it.each(['Cancel', 'X', 'Escape'])(
  'allows %s during a pending preview and ignores its late result',
  async (method) => {
    let finishPreview: (value: HouseAssignmentPreview) => void = () => {};
    const onPreview = vi.fn(
      () =>
        new Promise<HouseAssignmentPreview>((resolve) => {
          finishPreview = resolve;
        })
    );
    const onClose = vi.fn();
    render(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <HouseAssignmentDialog
          academicMediumId="m1"
          divisionId="d1"
          enrollmentIds={['e1']}
          initialMode="remove"
          onClose={onClose}
          onPreview={onPreview}
          onCommit={vi.fn()}
        />
      </ThemeProvider>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Preview change' }));
    await waitFor(() => expect(onPreview).toHaveBeenCalledOnce());
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'close' })).toBeEnabled();
    if (method === 'Escape') fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    else
      fireEvent.click(
        screen.getByRole('button', {
          name: method === 'X' ? 'close' : method,
        })
      );
    await act(async () => finishPreview(previewResult));
    expect(screen.queryByRole('button', { name: 'Remove from house' })).not.toBeInTheDocument();
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  }
);

it('keeps an edited membership draft after cancelling a pending read and discards only explicitly', async () => {
  let finishPreview: (value: HouseAssignmentPreview) => void = () => {};
  const onClose = vi.fn();
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <HouseAssignmentDialog
        academicMediumId="m1"
        divisionId="d1"
        enrollmentIds={['e1']}
        onClose={onClose}
        onPreview={() =>
          new Promise<HouseAssignmentPreview>((resolve) => {
            finishPreview = resolve;
          })
        }
        onCommit={vi.fn()}
      />
    </ThemeProvider>
  );
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Change' }));
  fireEvent.click(screen.getByRole('option', { name: 'Remove from house' }));
  fireEvent.click(screen.getByRole('button', { name: 'Preview change' }));
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }));
  expect(screen.getByRole('combobox', { name: 'Change' })).toHaveTextContent('Remove from house');
  expect(onClose).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  await act(async () => finishPreview(previewResult));
  expect(screen.queryByRole('button', { name: 'Remove from house' })).not.toBeInTheDocument();
});

it('does not replace a newer preview token with a discarded read result', async () => {
  let finishOld: (value: HouseAssignmentPreview) => void = () => {};
  const onPreview = vi
    .fn()
    .mockImplementationOnce(
      () =>
        new Promise<HouseAssignmentPreview>((resolve) => {
          finishOld = resolve;
        })
    )
    .mockResolvedValueOnce({
      ...previewResult,
      previewToken: 'new-token',
      students: [assignedStudent],
    });
  const onCommit = vi.fn().mockResolvedValue(undefined);
  const onClose = vi.fn();
  const dialog = (key: string) => (
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <HouseAssignmentDialog
        key={key}
        academicMediumId="m1"
        divisionId="d1"
        enrollmentIds={['e1']}
        initialMode="remove"
        onClose={onClose}
        onPreview={onPreview}
        onCommit={onCommit}
      />
    </ThemeProvider>
  );
  const { rerender } = render(dialog('previous'));
  fireEvent.click(screen.getByRole('button', { name: 'Preview change' }));
  await waitFor(() => expect(onPreview).toHaveBeenCalledOnce());
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  rerender(dialog('next'));
  fireEvent.click(screen.getByRole('button', { name: 'Preview change' }));
  await screen.findByRole('button', { name: 'Remove from house' });
  await act(async () => finishOld({ ...previewResult, previewToken: 'old-token' }));
  fireEvent.click(screen.getByRole('button', { name: 'Remove from house' }));
  await waitFor(() =>
    expect(onCommit).toHaveBeenCalledWith(expect.objectContaining({ previewToken: 'new-token' }))
  );
});

it('keeps dismissal and duplicate submission locked while confirming a membership write', async () => {
  let finishWrite: () => void = () => {};
  const onClose = vi.fn();
  const onCommit = vi.fn(
    () =>
      new Promise<void>((resolve) => {
        finishWrite = resolve;
      })
  );
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <HouseAssignmentDialog
        academicMediumId="m1"
        divisionId="d1"
        enrollmentIds={['e1']}
        initialMode="remove"
        onClose={onClose}
        onPreview={vi.fn().mockResolvedValue({ ...previewResult, students: [assignedStudent] })}
        onCommit={onCommit}
      />
    </ThemeProvider>
  );
  fireEvent.click(screen.getByRole('button', { name: 'Preview change' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Remove from house' }));
  await waitFor(() => expect(onCommit).toHaveBeenCalledOnce());
  expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'close' })).toBeDisabled();
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
  fireEvent.click(screen.getByRole('button', { name: 'Remove from house' }));
  expect(onClose).not.toHaveBeenCalled();
  expect(onCommit).toHaveBeenCalledOnce();
  await act(async () => finishWrite());
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
});
it('requires a preview and names cleared house leadership before confirming removal', async () => {
  const student = { ...assignedStudent, isHouseLeader: true, isDivisionLeader: true };
  const onPreview = vi.fn().mockResolvedValue({
    previewToken: 'token',
    students: [student],
    clearedHouseLeaders: [student],
    targetHouseName: null,
  });
  const onCommit = vi.fn().mockResolvedValue(undefined);
  const onClose = vi.fn();
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <HouseAssignmentDialog
        academicMediumId="m1"
        divisionId="d1"
        enrollmentIds={['e1']}
        initialMode="remove"
        onClose={onClose}
        onPreview={onPreview}
        onCommit={onCommit}
      />
    </ThemeProvider>
  );
  expect(screen.queryByRole('button', { name: 'Remove from house' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Preview change' }));
  expect(await screen.findByText(/Riya Shah will no longer lead Falcon/)).toBeVisible();
  expect(screen.getByRole('row', { name: /Riya Shah Falcon Remove/ })).toBeVisible();
  expect(onCommit).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Remove from house' }));
  await waitFor(() =>
    expect(onCommit).toHaveBeenCalledWith({
      academicMediumId: 'm1',
      divisionId: 'd1',
      houseId: null,
      enrollmentIds: ['e1'],
      previewToken: 'token',
    })
  );
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
});
