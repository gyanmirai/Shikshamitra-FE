import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { it, vi, expect, describe, beforeEach } from 'vitest';
import { academicPermissions } from 'src/constants/academic-menu';
import { defaultSettings } from 'src/components/settings/config-settings';
import { render, screen, within, waitFor, fireEvent } from '@testing-library/react';

import StudentDiaryWorkspace from './StudentDiaryWorkspace';

const fixture = vi.hoisted(() => {
  const studentQuery = vi.fn();
  const remarkQuery = vi.fn();
  const mutate = vi.fn();
  return {
    studentQuery,
    remarkQuery,
    // Keep the mutation pair as a tuple so TypeScript does not widen index 0
    // to `Mock | mutation state` in the hoisted Vitest fixture.
    mutation: [mutate, { isLoading: false }] as const,
    access: {
      currentData: { canCreateDraft: true, canSend: true, canEditOwn: false, canWithdraw: false },
    },
    options: { currentData: { boards: [], mediums: [], standards: [], divisions: [] } },
    subjects: { currentData: { items: [], canPostGeneralRemark: true } },
    categories: { currentData: [] as { id: string; name: string }[] },
    permissions: [] as { name: string; isGranted: boolean }[],
  };
});

vi.mock('react-redux', () => ({
  useDispatch: () => vi.fn(),
  useSelector: (selector: (state: unknown) => unknown) =>
    selector({
      auth: { permissions: fixture.permissions },
      globalState: { currentYear: { id: 'year-1' } },
      confirmPopup: { isChanges: false },
    }),
}));

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/components/custom-breadcrumbs', () => ({
  CustomBreadcrumbs: () => <h1>Student Diary</h1>,
}));
vi.mock('src/screens/student/records/student-directory-academic-filters', () => ({
  default: () => null,
}));
vi.mock('src/redux/student/records/student-records-api', () => ({
  useGetStudentRecordsDirectoryOptionsQuery: () => fixture.options,
}));
vi.mock('src/redux/academicAPI/StudentDiaryApi/student-diary-api', () => ({
  useGetMyStudentDiaryCapabilitiesQuery: () => fixture.access,
  useGetStudentDiaryStudentsQuery: (...args: unknown[]) => fixture.studentQuery(...args),
  useGetStudentDiaryRemarksQuery: (...args: unknown[]) => fixture.remarkQuery(...args),
  useGetStudentDiarySubjectsQuery: () => fixture.subjects,
  useGetStudentDiaryCategoriesQuery: () => fixture.categories,
  useCreateStudentDiaryRemarkMutation: () => fixture.mutation,
  useEditStudentDiaryRemarkMutation: () => fixture.mutation,
  useWithdrawStudentDiaryRemarkMutation: () => fixture.mutation,
  useSendStudentDiaryRemarkMutation: () => fixture.mutation,
}));

const renderWorkspace = () =>
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <StudentDiaryWorkspace />
    </ThemeProvider>
  );

beforeEach(() => {
  vi.clearAllMocks();
  fixture.mutation[0].mockReset();
  fixture.permissions = [{ name: `${academicPermissions.studentDiary}.Add`, isGranted: true }];
  fixture.access.currentData.canCreateDraft = true;
  fixture.access.currentData.canSend = true;
  fixture.studentQuery.mockImplementation(({ skipCount, maxResultCount }) => ({
    currentData: {
      totalCount: 61,
      items: Array.from({ length: Math.min(maxResultCount, 61 - skipCount) }, (_, index) => ({
        id: `student-${skipCount + index + 1}`,
        name: `Learner ${skipCount + index + 1}`,
        standardName: 'Class 8',
        divisionName: 'A',
      })),
    },
    isLoading: false,
    isFetching: false,
    refetch: vi.fn(),
  }));
  fixture.remarkQuery.mockImplementation(({ skipCount, maxResultCount }) => ({
    currentData: {
      totalCount: 30,
      items: Array.from({ length: Math.min(maxResultCount, 30 - skipCount) }, (_, index) => ({
        id: `remark-${skipCount + index + 1}`,
        studentName: 'Learner 1',
        title: `Remark ${skipCount + index + 1}`,
        text: 'Fixture remark',
        status: 'Draft',
        isSent: false,
        canPublish: true,
        canWithdraw: true,
      })),
    },
    isLoading: false,
    isFetching: false,
    refetch: vi.fn(),
  }));
});

describe('Student Diary row actions and server pagination', () => {
  it('opens only the selected student remark editor directly from the add action', async () => {
    renderWorkspace();
    expect(screen.getByRole('button', { name: 'Columns' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Full screen' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Filter Student' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Filter Class / Division' })).toBeVisible();
    expect(screen.queryByText('Admission number unavailable')).toBeNull();
    const add = screen.getByRole('button', { name: 'Add remark for Learner 2' });
    const row = add.closest('tr')!;
    expect(
      within(row)
        .getAllByRole('button')
        .map((button) => button.getAttribute('aria-label'))
    ).toEqual(['Add remark for Learner 2', 'View history for Learner 2']);

    fireEvent.click(add);

    expect(screen.getByRole('heading', { name: 'Add student remark' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Post remark' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Save draft' })).toBeVisible();
    expect(screen.getByText(/Learner 2’s linked family/)).toBeVisible();
    expect(screen.queryByTestId('student-diary-remarks-table')).toBeNull();
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(screen.queryByLabelText('Send to guardian')).toBeNull();
    expect(screen.queryByLabelText('Optional next step')).toBeNull();
    expect(screen.queryByLabelText('Subject (optional)')).toBeNull();
    expect(fixture.remarkQuery).toHaveBeenLastCalledWith(
      expect.objectContaining({ studentId: undefined, skipCount: 0 }),
      { skip: true }
    );
    expect(fixture.mutation[0]).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(add).toBeVisible();
  });

  it('shows draft-specific progress while saving and keeps post action distinct', async () => {
    fixture.categories.currentData = [{ id: 'category-1', name: 'Uniform' }];
    let finishCreate!: (value: { id: string; isSent: boolean; status: 'Draft' }) => void;
    fixture.mutation[0].mockReturnValue({ unwrap: () => new Promise((resolve) => { finishCreate = resolve; }) });
    renderWorkspace();
    fireEvent.click(screen.getByRole('button', { name: 'Add remark for Learner 1' }));
    fireEvent.mouseDown(screen.getByRole('combobox', { name: /Category/ }));
    fireEvent.click(screen.getByRole('option', { name: 'Uniform' }));
    fireEvent.change(screen.getByRole('textbox', { name: /Title/ }), { target: { value: 'Uniform reminder' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Description' }), { target: { value: 'Uniform needs attention.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));

    expect(await screen.findByRole('button', { name: 'Saving draft…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Post remark' })).toBeDisabled();
    expect(fixture.mutation[0]).toHaveBeenCalledWith(expect.objectContaining({ studentId: 'student-1', saveAsDraft: true }));

    finishCreate({ id: 'draft-1', isSent: false, status: 'Draft' });
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Add student remark' })).toBeNull());
    expect(screen.queryByTestId('student-diary-remarks-table')).toBeNull();
  }, 15000);

  it('keeps view history available without granting create access', () => {
    fixture.access.currentData.canSend = false;
    fixture.access.currentData.canCreateDraft = false;
    renderWorkspace();
    expect(screen.queryByRole('button', { name: 'Add remark for Learner 1' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'View history for Learner 1' }));
    expect(screen.queryByRole('heading', { name: 'Add student remark' })).toBeNull();
    expect(screen.getByTestId('student-diary-remarks-table')).toBeVisible();
  });

  it('offers a direct post action for saved drafts without guardian selection', () => {
    renderWorkspace();
    fireEvent.click(screen.getByRole('button', { name: 'View history for Learner 1' }));
    expect(screen.getAllByRole('button', { name: 'Post remark for Learner 1' })).not.toHaveLength(0);
  });

  it('submits the replacement text when withdrawing a remark', async () => {
    fixture.access.currentData.canWithdraw = true;
    fixture.permissions.push({ name: `${academicPermissions.studentDiary}.Delete`, isGranted: true });
    fixture.studentQuery.mockReturnValue({
      currentData: { totalCount: 1, items: [{ id: 'student-1', name: 'Learner 1' }] },
    });
    fixture.remarkQuery.mockReturnValue({
      currentData: {
        totalCount: 1,
        items: [
          {
            id: 'remark-1',
            studentName: 'Learner 1',
            title: 'Uniform reminder',
            text: 'Fixture remark',
            status: 'Acknowledged',
            isSent: true,
            isAcknowledged: true,
            canWithdraw: true,
          },
        ],
      },
    });
    fixture.mutation[0].mockReturnValue({ unwrap: () => Promise.resolve({ id: 'remark-1' }) });
    renderWorkspace();
    fireEvent.click(screen.getByRole('button', { name: 'View history for Learner 1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Withdraw remark for Learner 1' }));
    expect(screen.getByRole('heading', { name: 'Withdraw and replace remark' })).toBeVisible();
    fireEvent.change(screen.getByRole('textbox', { name: 'Replacement remark' }), {
      target: { value: 'Corrected uniform remark.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Withdraw and post replacement' }));

    await waitFor(() => expect(fixture.mutation[0]).toHaveBeenCalledWith({
      id: 'remark-1',
      replacementText: 'Corrected uniform remark.',
    }));
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Withdraw and replace remark' })).toBeNull());
  }, 15000);

  it('uses server offsets for next and previous roster pages and resets after search', async () => {
    renderWorkspace();
    const table = within(screen.getByTestId('student-diary-students-table'));
    expect(table.getByText('1–25 of 61')).toBeVisible();

    fireEvent.click(table.getByRole('button', { name: 'Go to next page' }));
    await waitFor(() => expect(table.getByText('26–50 of 61')).toBeVisible());
    expect(fixture.studentQuery).toHaveBeenLastCalledWith(
      expect.objectContaining({ skipCount: 25, maxResultCount: 25 }),
      expect.anything()
    );

    fireEvent.click(table.getByRole('button', { name: 'Go to previous page' }));
    await waitFor(() => expect(table.getByText('1–25 of 61')).toBeVisible());
    fireEvent.click(table.getByRole('button', { name: 'Go to next page' }));
    fireEvent.change(table.getByPlaceholderText('Search student name'), {
      target: { value: 'Learner' },
    });
    await waitFor(() =>
      expect(fixture.studentQuery).toHaveBeenLastCalledWith(
        expect.objectContaining({ filter: 'Learner', skipCount: 0 }),
        expect.anything()
      )
    );
  }, 15000);

  it('disables Next on the final roster page and resets when the page size changes', async () => {
    renderWorkspace();
    const table = within(screen.getByTestId('student-diary-students-table'));
    fireEvent.click(table.getByRole('button', { name: 'Go to next page' }));
    fireEvent.click(table.getByRole('button', { name: 'Go to next page' }));
    await waitFor(() => expect(table.getByText('51–61 of 61')).toBeVisible());
    expect(table.getByRole('button', { name: 'Go to next page' })).toBeDisabled();

    fireEvent.mouseDown(table.getByRole('combobox'));
    fireEvent.click(screen.getAllByRole('option', { name: '50' })[0]);
    await waitFor(() => expect(table.getByText('1–50 of 61')).toBeVisible());
    expect(fixture.studentQuery).toHaveBeenLastCalledWith(
      expect.objectContaining({ skipCount: 0, maxResultCount: 50 }),
      expect.anything()
    );
    expect(table.getByRole('button', { name: 'Go to previous page' })).toBeDisabled();
  });

  it('paginates the selected student history independently of the roster', async () => {
    renderWorkspace();
    fireEvent.click(screen.getByRole('button', { name: 'View history for Learner 1' }));
    const history = within(screen.getByTestId('student-diary-remarks-table'));
    expect(history.getByText('1–25 of 30')).toBeVisible();
    fireEvent.click(history.getByRole('button', { name: 'Go to next page' }));
    await waitFor(() => expect(history.getByText('26–30 of 30')).toBeVisible());
    expect(fixture.remarkQuery).toHaveBeenLastCalledWith(
      expect.objectContaining({ studentId: 'student-1', skipCount: 25, maxResultCount: 25 }),
      expect.anything()
    );
    expect(fixture.studentQuery).toHaveBeenLastCalledWith(
      expect.objectContaining({ skipCount: 0, maxResultCount: 25 }),
      expect.anything()
    );
    expect(history.getByRole('button', { name: 'Go to next page' })).toBeDisabled();
  });

  it('opens remark details by keyboard and keeps replacement identifiers out of view', async () => {
    fixture.studentQuery.mockReturnValue({
      currentData: { totalCount: 1, items: [{ id: 'student-1', name: 'Learner 1' }] },
    });
    fixture.remarkQuery.mockReturnValue({
      currentData: {
        totalCount: 1,
        items: [
          {
            id: 'remark-1',
            title: 'Uniform reminder',
            text: 'Fixture description',
            incidentDate: '2026-12-18',
            creationTime: '2026-12-19T10:00:00Z',
            subjectName: null,
            parentComment: null,
            status: 'Withdrawn',
            isSent: true,
            isWithdrawn: true,
            replacementRemarkId: 'internal-replacement-id',
            timeline: [
              {
                time: '2026-12-19T11:00:00Z',
                action: 'Withdrawn',
                details: 'Replacement: internal-replacement-id',
              },
            ],
          },
        ],
      },
    });

    renderWorkspace();
    fireEvent.click(screen.getByRole('button', { name: 'View history for Learner 1' }));
    const diary = screen.getByRole('dialog', { name: 'Student Diary' });
    const history = within(diary);
    expect(history.queryByRole('button', { name: 'Close student diary' })).toBeNull();
    expect(history.queryByRole('button', { name: 'Add remark' })).toBeNull();
    expect(history.getByRole('textbox', { name: 'Search remarks and comments' })).toBeVisible();
    expect(history.getByRole('button', { name: 'Export page' })).toBeVisible();
    expect(history.getByRole('columnheader', { name: 'Created' })).toBeVisible();
    expect(history.getByText('18 Dec 2026')).toBeVisible();
    expect(history.getByText('Class remark')).toBeVisible();
    expect(history.getByText('No comment')).toBeVisible();
    expect(history.getByText('Fixture description')).toBeVisible();

    const row = history.getByRole('row', { name: 'View remark: Uniform reminder' });
    row.focus();
    expect(row).toHaveFocus();
    fireEvent.keyDown(row, { key: 'Enter' });

    const detail = within(screen.getByRole('dialog', { name: 'Uniform reminder' }));
    expect(detail.getByRole('button', { name: 'Uniform reminder information' })).toBeVisible();
    expect(detail.getByText('Remark Details')).toBeVisible();
    expect(detail.getByText('Parent Follow-up')).toBeVisible();
    expect(detail.getByText('Remark Activity')).toBeVisible();
    expect(detail.getByText('Fixture description')).toBeVisible();
    expect(detail.getByText('This remark was withdrawn and a replacement was posted.')).toBeVisible();
    expect(detail.queryByText(/internal-replacement-id/)).toBeNull();

    fireEvent.click(detail.getByRole('button', { name: 'Close remark details' }));
    expect(screen.queryByRole('dialog', { name: 'Uniform reminder' })).toBeNull();
    expect(row).toHaveFocus();
    fireEvent.keyDown(diary, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Student Diary' })).toBeNull());
  });
});
