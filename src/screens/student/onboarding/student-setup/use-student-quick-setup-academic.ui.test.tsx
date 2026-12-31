import type {
  StudentOnboardingCase,
  StudentOnboardingPlacementOption,
} from 'src/redux/student/onboarding/student-onboarding-types';

import '@testing-library/jest-dom/vitest';
import { vi, it, expect, beforeEach } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { defaultSettings } from 'src/components/settings/config-settings';
import {
  act,
  render,
  screen,
  within,
  waitFor,
  fireEvent,
  renderHook,
} from '@testing-library/react';

import StudentQuickSetupAcademic from './student-quick-setup-academic';
import { useStudentQuickSetupAcademic } from './use-student-quick-setup-academic';

const mocks = vi.hoisted(() => ({
  optionsQuery: vi.fn(),
  availableSeries: vi.fn(),
  toastError: vi.fn(),
  caseQuery: {
    currentData: undefined as StudentOnboardingCase | undefined,
    isLoading: false,
    isError: false,
    error: undefined as { status: number } | undefined,
    refetch: vi.fn(),
  },
  settingsQuery: {
    currentData: [
      {
        id: 'settings',
        concurrencyStamp: 's1',
        academicYearId: 'year',
        schemaVersion: 1,
        configurationJson: JSON.stringify({ grNumber: { assignmentMode: 'both' } }),
      },
    ],
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: vi.fn(),
  },
  placementQuery: {
    data: [
      {
        id: 'A',
        name: 'A',
        capacity: 40,
        activeEnrollments: 20,
        liveReservations: 1,
        availableSeats: 19,
        isFull: false,
      },
    ] as StudentOnboardingPlacementOption[],
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: vi.fn(),
  },
  seriesQuery: {
    error: undefined as unknown,
    data: [
      {
        id: 'series',
        concurrencyStamp: 's1',
        academicYearId: 'year',
        identifierType: 0,
        code: 'GR',
        name: 'GR',
        prefix: '',
        suffix: '',
        padding: 3,
        nextSequence: 1,
        effectiveFrom: '2026-01-01T00:00:00Z',
        isActive: true,
        nextPreview: '001',
      },
    ],
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: vi.fn(),
  },
  getCase: vi.fn(),
  getSeries: vi.fn(),
  place: vi.fn(),
  gr: vi.fn(),
  roll: vi.fn(),
  preview: vi.fn(),
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => <span /> }));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: {
    error: mocks.toastError,
    warning: vi.fn(),
    info: vi.fn(),
    success: vi.fn(),
    dismiss: vi.fn(),
  },
}));
vi.mock('src/redux/student/onboarding/student-onboarding-api', () => ({
  useGetStudentOnboardingCaseQuery: () => mocks.caseQuery,
  useGetStudentOnboardingSettingsQuery: () => mocks.settingsQuery,
  useGetStudentOnboardingPlacementOptionsQuery: (_id: string, options: { skip: boolean }) => {
    mocks.optionsQuery(options);
    return { ...mocks.placementQuery, currentData: mocks.placementQuery.data };
  },
  useGetAvailableStudentIdentifierSeriesQuery: (...args: unknown[]) => ({
    ...mocks.seriesQuery,
    currentData: mocks.availableSeries(...args),
  }),
  useLazyGetStudentOnboardingCaseQuery: () => [mocks.getCase],
  useLazyGetAvailableStudentIdentifierSeriesQuery: () => [mocks.getSeries],
  useSetStudentOnboardingPlacementMutation: () => [mocks.place],
  useAssignStudentOnboardingGrMutation: () => [mocks.gr],
  useAssignStudentOnboardingRollMutation: () => [mocks.roll],
  usePreviewStudentOnboardingRollMutation: () => [mocks.preview],
}));
const makeCase = (overrides: Partial<StudentOnboardingCase> = {}): StudentOnboardingCase => ({
  id: 'case',
  concurrencyStamp: 'v1',
  documentUploadsEnabled: true,
  applicationId: 'application',
  applicationNumber: 'APP-1',
  applicantId: 'applicant',
  studentId: 'student',
  studentName: 'Aarav',
  offeringId: 'offering',
  offeringCode: 'O-1',
  academicYearId: 'year',
  academicYearName: '2026-27',
  intendedBoardId: 'board',
  intendedMediumId: 'medium',
  intendedStageId: 'stage',
  intendedStandardId: 'class',
  intendedStandardName: 'Class 1',
  status: 1,
  dueAt: '2026-12-31T00:00:00Z',
  isHistoricalBackfill: false,
  divisionId: 'A',
  divisionName: 'A',
  grNumber: null,
  grManualEntryAllowed: true,
  rollNumber: null,
  rollAssignmentMode: 'both',
  progressPercent: 0,
  isOverdue: false,
  steps: [],
  events: [],
  ...overrides,
});
it('waits for the current case before requesting editable placement options', () => {
  mocks.caseQuery.currentData = undefined;
  renderHook(() => useStudentQuickSetupAcademic({ caseId: 'case', canManage: true }));
  expect(mocks.optionsQuery).toHaveBeenLastCalledWith({ skip: true });
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.caseQuery.currentData = makeCase();
  mocks.caseQuery.isError = false;
  mocks.caseQuery.isLoading = false;
  mocks.caseQuery.error = undefined;
  mocks.seriesQuery.isError = false;
  mocks.seriesQuery.error = undefined;
  mocks.availableSeries.mockReturnValue(mocks.seriesQuery.data);
  mocks.settingsQuery.currentData[0].configurationJson = JSON.stringify({
    grNumber: { assignmentMode: 'both' },
  });
  mocks.getCase.mockImplementation(() => ({ unwrap: async () => mocks.caseQuery.currentData }));
  mocks.getSeries.mockImplementation(() => ({ unwrap: async () => mocks.seriesQuery.data }));
  mocks.gr.mockImplementation(() => ({
    unwrap: async () => ({
      ...mocks.caseQuery.currentData!,
      grNumber: '001',
      concurrencyStamp: 'v2',
    }),
  }));
  mocks.preview.mockImplementation((input) => ({
    unwrap: async () => ({
      divisionId: input.divisionId ?? 'A',
      schoolAssignmentMode: 'both',
      rollAssignmentMode: input.rollAssignmentMode,
      proposedRollNumber: 7,
      concurrencyStamp: 'v1',
    }),
  }));
});

it.each([3, 4] as const)(
  'refreshes pending delivery independently of setup status %s',
  async (status) => {
    mocks.caseQuery.currentData = makeCase({
      status,
      studentEnrollmentId: 'enrollment-1',
      credentialsPending: true,
    });
    vi.useFakeTimers();
    const { unmount } = renderHook(() =>
      useStudentQuickSetupAcademic({ caseId: 'case', canManage: true })
    );

    try {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(15_000);
      });
      expect(mocks.caseQuery.refetch).toHaveBeenCalledOnce();
    } finally {
      unmount();
      vi.useRealTimers();
    }
  }
);

function Harness({
  canManage = true,
  disabled = false,
  overview = false,
}: {
  canManage?: boolean;
  disabled?: boolean;
  overview?: boolean;
}) {
  const editor = useStudentQuickSetupAcademic({ caseId: 'case', canManage, disabled });
  return (
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <StudentQuickSetupAcademic editor={editor} overview={overview} />
    </ThemeProvider>
  );
}

it('shows the published GR format and marks an invalid manual number immediately', async () => {
  mocks.availableSeries.mockReturnValue([{
    ...mocks.seriesQuery.data[0], prefix: 'GR-', suffix: '/A', nextPreview: 'GR-001/A',
  }]);
  render(<Harness />);
  fireEvent.click(await screen.findByRole('button', { name: 'Change GR number' }));
  const input = screen.getByRole('textbox', { name: 'GR number' });
  expect(input).toHaveAccessibleDescription('Format example GR-001/A');

  fireEvent.change(input, { target: { value: 'abc' } });
  expect(input).toBeInvalid();
  expect(input).toHaveAccessibleDescription('Enter a GR number in the format shown, for example GR-001/A.');

  fireEvent.change(input, { target: { value: 'GR-1234/A' } });
  expect(input).not.toBeInvalid();
});

it('names the uncovered academic path and links to the GR settings after an empty series response', async () => {
  mocks.caseQuery.currentData = makeCase({ intendedBoardName: 'CBSE', intendedMediumName: 'English' });
  mocks.availableSeries.mockReturnValue([]);
  render(<Harness />);

  expect(await screen.findByText(/No published GR series covers CBSE \/ English \/ Class 1/))
    .toBeVisible();
  expect(screen.getByRole('link', { name: 'Open GR settings' })).toHaveAttribute(
    'href', '/student/onboarding/settings?tab=gr-number'
  );
});

it('shows the matched GR series and the backend roll rule before assigning numbers', async () => {
  mocks.caseQuery.currentData = makeCase({ rollNumberRuleName: 'Class 1 roll rule' });
  mocks.preview.mockImplementation((input) => ({
    unwrap: async () => ({
      divisionId: input.divisionId,
      schoolAssignmentMode: 'both',
      rollAssignmentMode: 'automatic',
      proposedRollNumber: 7,
      concurrencyStamp: 'v1',
      rollNumberRuleName: 'CBSE · English · Class 1',
    }),
  }));
  render(<Harness />);
  const table = screen.getByRole('table', { name: 'Class & Numbers' });
  expect(within(table).queryByRole('button', { name: 'Auto' })).not.toBeInTheDocument();
  expect(within(table).getByRole('textbox', { name: 'GR number' })).toHaveValue('001');
  expect(within(table).queryByRole('group', { name: 'GR number assignment method' })).toBeNull();
  expect(screen.getByText('Series: GR')).toBeVisible();
  await waitFor(() =>
    expect(within(table).getByRole('textbox', { name: 'Roll number' })).toHaveValue('7')
  );
  fireEvent.click(within(table).getAllByRole('button', { name: 'Roll number rule' })[0]);
  expect(await screen.findByRole('tooltip')).toHaveTextContent('Rule: CBSE · English · Class 1');
  expect(mocks.gr).not.toHaveBeenCalled();
  expect(mocks.roll).not.toHaveBeenCalled();
});

it('opens manual GR entry with Edit and restores the automatic preview on cancel', async () => {
  render(<Harness />);
  expect(screen.getByRole('combobox', { name: 'Division' })).toHaveAccessibleDescription(
    '19 seats available'
  );
  const grEdit = screen.getByRole('button', { name: 'Change GR number' });
  const grField = screen.getByRole('textbox', { name: 'GR number' });

  expect(grField).toHaveAttribute('readonly');
  expect(grEdit).toHaveTextContent(/^$/);
  await act(async () => fireEvent.click(grEdit));
  expect(grField).not.toHaveAttribute('readonly');
  expect(grField).toHaveFocus();
  expect(screen.queryByRole('textbox', { name: 'GR change reason' })).not.toBeInTheDocument();
  await act(async () => fireEvent.change(grField, { target: { value: '045' } }));
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Cancel GR number edit' })));
  expect(grField).toHaveValue('001');
  expect(grField).toHaveAttribute('readonly');
  expect(screen.getByRole('textbox', { name: 'Roll number' })).toHaveAttribute('readonly');
  expect(mocks.gr).not.toHaveBeenCalled();
  expect(mocks.roll).not.toHaveBeenCalled();
});

it('requires a replacement GR number before saving a correction', async () => {
  mocks.caseQuery.currentData = makeCase({ grNumber: '001', rollNumber: 3 });
  const { result } = renderHook(() =>
    useStudentQuickSetupAcademic({ caseId: 'case', canManage: true })
  );

  await act(async () => result.current.changeGr());
  await act(async () => result.current.form.setFieldValue('grValue', '', false));
  await act(async () => {
    await expect(result.current.save()).rejects.toThrow('Review the highlighted fields.');
  });

  expect(result.current.form.errors).toEqual({ grValue: 'Enter a GR number.' });
  expect(mocks.gr).not.toHaveBeenCalled();
});

it('previews the GR series for an unsaved division without writing a placement or a number', async () => {
  const original = mocks.placementQuery.data;
  mocks.placementQuery.data = [
    ...original,
    {
      ...original[0],
      id: 'B',
      name: 'B',
      grNumberSeriesName: 'Division B GR',
      rollNumberRuleName: 'Division B roll rule',
    },
  ];
  try {
    mocks.availableSeries.mockImplementation((arg) =>
      arg?.divisionId === 'B'
        ? [{ ...mocks.seriesQuery.data[0], id: 'series-b', name: 'Division B GR', nextPreview: 'B-014' }]
        : mocks.seriesQuery.data
    );
    mocks.caseQuery.currentData = makeCase({ rollAssignmentMode: 'manual', rollNumberRuleName: 'Division A roll rule' });
    const { result } = renderHook(() =>
      useStudentQuickSetupAcademic({ caseId: 'case', canManage: true })
    );
    await act(async () => result.current.changeDivision('B'));
    await act(async () => result.current.form.setFieldValue('grMode', 'automatic'));
    render(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <StudentQuickSetupAcademic editor={result.current} />
      </ThemeProvider>
    );
    expect(screen.getByText('Series: Division B GR')).toBeVisible();
    fireEvent.click(screen.getAllByRole('button', { name: 'Roll number rule' })[0]);
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Rule: Division B roll rule');
    expect(mocks.availableSeries).toHaveBeenLastCalledWith(
      { id: 'case', divisionId: 'B' },
      { skip: false }
    );
    expect(screen.getByRole('textbox', { name: 'GR number' })).toHaveValue('B-014');
    expect(mocks.preview).not.toHaveBeenCalled();
    expect(mocks.place).not.toHaveBeenCalled();
    expect(mocks.gr).not.toHaveBeenCalled();
  } finally {
    mocks.placementQuery.data = original;
  }
});

it('shows one actionable GR limit message without a generic load toast or an available-number placeholder', async () => {
  mocks.seriesQuery.isError = true;
  mocks.seriesQuery.error = {
    status: 400,
    data: {
      errorCode: 'Students.Onboarding.IdentifierSeriesUnavailable',
      data: { ReasonCode: 'SeriesLimitReached', MaximumNumber: 5, NextSequence: 6 },
    },
  };
  render(<Harness />);
  expect(await screen.findByText(/The GR series limit of 5 has been reached/)).toBeVisible();
  expect(screen.getByRole('link', { name: 'GR settings' })).toHaveAttribute(
    'href',
    '/student/onboarding/settings?tab=gr-number'
  );
  expect(screen.queryByText('Could not load GR settings. Try again.')).not.toBeInTheDocument();
  expect(screen.getByRole('textbox', { name: 'GR number' })).toHaveValue('');
  expect(mocks.toastError).not.toHaveBeenCalled();
  expect(mocks.gr).not.toHaveBeenCalled();
});

it('shows readable academic values and opens the existing editor without saving', async () => {
  mocks.caseQuery.currentData = makeCase({ grNumber: '001', rollNumber: 3 });
  render(<Harness overview />);
  const edit = await screen.findByRole('button', { name: 'Edit Class & Numbers' });
  expect(screen.queryByRole('textbox', { name: 'GR number' })).not.toBeInTheDocument();
  expect(screen.getByText('001')).toBeVisible();
  fireEvent.click(edit);
  expect(screen.getByRole('textbox', { name: 'GR number' })).toHaveValue('001');
  expect(mocks.gr).not.toHaveBeenCalled();
  expect(mocks.roll).not.toHaveBeenCalled();
  expect(mocks.place).not.toHaveBeenCalled();
});

it('shows an unassigned roll number as missing in a closed setup overview', async () => {
  mocks.caseQuery.currentData = makeCase({ status: 4, grNumber: '001', rollNumber: null });
  render(<Harness overview />);
  const facts = within(await screen.findByLabelText('Class & Numbers summary'));
  expect(facts.getByText('Class & division').nextElementSibling).toHaveTextContent('Class 1 / A');
  expect(facts.getByText('Roll number').nextElementSibling).toHaveTextContent('Not assigned');
  expect(facts.queryByText(/seats available/)).not.toBeInTheDocument();
  const collapse = screen.getByRole('button', { name: 'Collapse Class & Numbers' });
  fireEvent.click(collapse);
  expect(collapse).toHaveAttribute('aria-expanded', 'false');
});

it('offers compact number edit actions without assigning until the existing save', async () => {
  mocks.caseQuery.currentData = makeCase({ grNumber: '001', rollNumber: 3 });
  render(<Harness />);
  fireEvent.click(await screen.findByRole('button', { name: 'Change roll number' }));
  expect(await screen.findByRole('textbox', { name: 'Roll number' })).not.toHaveAttribute(
    'readonly'
  );
  expect(screen.getByRole('button', { name: 'Cancel roll number edit' })).toBeEnabled();
  expect(mocks.roll).not.toHaveBeenCalled();
  expect(mocks.gr).not.toHaveBeenCalled();
});

it('does not offer compact edits for closed cases', async () => {
  mocks.caseQuery.currentData = makeCase({ grNumber: '001', rollNumber: 3, status: 4 });
  render(<Harness />);
  expect(await screen.findByRole('textbox', { name: 'Roll number' })).toHaveValue('3');
  expect(screen.queryByRole('button', { name: 'Change roll number' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Change GR number' })).not.toBeInTheDocument();
});

it.each(['automatic', 'manual'] as const)(
  'uses the %s GR assignment on save only',
  async (mode) => {
    mocks.caseQuery.currentData = makeCase({ rollNumber: 3 });
    const { result } = renderHook(() =>
      useStudentQuickSetupAcademic({ caseId: 'case', canManage: true })
    );
    if (mode === 'manual') {
      await act(async () => result.current.changeGr());
      await act(async () => result.current.form.setFieldValue('grValue', '045'));
    }
    expect(mocks.gr).not.toHaveBeenCalled();

    await act(async () => result.current.save());

    expect(mocks.gr).toHaveBeenCalledOnce();
    const [request] = mocks.gr.mock.calls[0];
    expect(request).toMatchObject({ id: 'case', numberSeriesId: 'series' });
    expect(request.manualValue).toBe(mode === 'manual' ? '045' : undefined);
    expect(mocks.roll).not.toHaveBeenCalled();
  }
);

it('opens manual-only GR setup read-only until staff selects Edit', async () => {
  mocks.settingsQuery.currentData[0].configurationJson = JSON.stringify({
    grNumber: { assignmentMode: 'manual' },
  });
  render(<Harness />);
  const field = await screen.findByRole('textbox', { name: 'GR number' });
  expect(field).toHaveValue('');
  expect(field).toHaveAttribute('readonly');
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Change GR number' })));
  expect(field).not.toHaveAttribute('readonly');
  expect(mocks.gr).not.toHaveBeenCalled();
});

it('shows the automatic GR preview without Edit when manual entry is disallowed', async () => {
  mocks.caseQuery.currentData = makeCase({ grManualEntryAllowed: false });
  render(<Harness />);
  const field = await screen.findByRole('textbox', { name: 'GR number' });
  expect(field).toHaveValue('001');
  expect(field).toHaveAttribute('readonly');
  expect(screen.queryByRole('button', { name: 'Change GR number' })).not.toBeInTheDocument();
});

it('shows an Auto preview in the compact academic card without assigning anything on open', async () => {
  render(<Harness />);
  expect(await screen.findByRole('heading', { name: 'Class & Numbers' })).toBeInTheDocument();
  expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(1);
  await waitFor(() =>
    expect(screen.getByRole('textbox', { name: 'Roll number' })).toHaveValue('7')
  );
  expect(screen.queryByRole('button', { name: 'Auto' })).not.toBeInTheDocument();
  expect(screen.queryByText('Preview only · confirmed when saved.')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Change roll number' }));
  expect(await screen.findByRole('textbox', { name: 'Roll number' })).toHaveValue('');
  expect(screen.getByRole('textbox', { name: 'Roll number' })).toHaveAttribute('placeholder', '0');
  expect(mocks.gr).not.toHaveBeenCalled();
  expect(mocks.roll).not.toHaveBeenCalled();
  expect(mocks.preview).toHaveBeenCalledOnce();
  fireEvent.change(screen.getByRole('textbox', { name: 'Roll number' }), { target: { value: '12' } });
  fireEvent.click(screen.getByRole('button', { name: 'Cancel roll number edit' }));
  await waitFor(() => expect(screen.getByRole('textbox', { name: 'Roll number' })).toHaveValue('7'));
  expect(mocks.roll).not.toHaveBeenCalled();
  expect(mocks.place).not.toHaveBeenCalled();
});

it('recovers a failed automatic roll preview using a retry action', async () => {
  mocks.preview.mockImplementationOnce(() => ({
    unwrap: async () => { throw new Error('Unavailable'); },
  }));
  render(<Harness />);
  fireEvent.click(await screen.findByRole('button', { name: 'Retry roll number preview' }));
  await waitFor(() => expect(screen.getByRole('textbox', { name: 'Roll number' })).toHaveValue('7'));
  expect(mocks.roll).not.toHaveBeenCalled();
});

it('preserves manual-only roll rules and requires the edit action', async () => {
  mocks.caseQuery.currentData = makeCase({ rollAssignmentMode: 'manual' });
  render(<Harness />);
  expect(screen.getByRole('textbox', { name: 'Roll number' })).toHaveValue('0');
  expect(screen.getByRole('textbox', { name: 'Roll number' })).toHaveAttribute('readonly');
  fireEvent.click(screen.getByRole('button', { name: 'Change roll number' }));
  expect(screen.getByRole('textbox', { name: 'Roll number' })).not.toHaveAttribute('readonly');
  expect(mocks.preview).not.toHaveBeenCalled();
});

it('does not show the pencil when only automatic roll assignment is allowed', async () => {
  mocks.caseQuery.currentData = makeCase({ rollAssignmentMode: 'automatic' });
  render(<Harness />);
  await waitFor(() => expect(screen.getByRole('textbox', { name: 'Roll number' })).toHaveValue('7'));
  expect(screen.queryByRole('button', { name: 'Change roll number' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Auto' })).not.toBeInTheDocument();
});

it('keeps zero and plain prerequisite guidance when no division is selected', async () => {
  mocks.caseQuery.currentData = makeCase({ divisionId: null });
  render(<Harness />);
  const field = await screen.findByRole('textbox', { name: 'Roll number' });
  expect(field).toHaveValue('0');
  const guidance = screen.getByText('Select a division to preview the roll number.');
  expect(guidance.querySelector('svg, [data-icon]')).toBeNull();
  expect(mocks.preview).not.toHaveBeenCalled();
  expect(mocks.roll).not.toHaveBeenCalled();
});

it('offers the GR preview and Edit while Roll methods are disabled without a division', async () => {
  mocks.caseQuery.currentData = makeCase({ divisionId: null });
  render(<Harness />);
  const grEdit = await screen.findByRole('button', { name: 'Change GR number' });
  expect(screen.getByRole('textbox', { name: 'GR number' })).toHaveValue('001');
  expect(grEdit).toBeEnabled();
  expect(screen.queryByRole('button', { name: 'Auto' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Change roll number' })).toBeDisabled();
  fireEvent.click(grEdit);
  const grField = screen.getByRole('textbox', { name: 'GR number' });
  expect(grField).toBeEnabled();
  expect(grField).not.toHaveAttribute('readonly');
  expect(mocks.preview).not.toHaveBeenCalled();
  expect(mocks.gr).not.toHaveBeenCalled();
  expect(mocks.roll).not.toHaveBeenCalled();
});

it('allows assigned GR edits and disables assigned Roll edits when division is missing', async () => {
  mocks.caseQuery.currentData = makeCase({ divisionId: null, grNumber: '001', rollNumber: 3 });
  render(<Harness />);
  expect(await screen.findByRole('button', { name: 'Change GR number' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Change roll number' })).toBeDisabled();
});

it('previews a selected unsaved division without saving placement, GR or Roll', async () => {
  mocks.caseQuery.currentData = makeCase({ divisionId: null });
  const { result } = renderHook(() =>
    useStudentQuickSetupAcademic({ caseId: 'case', canManage: true })
  );
  await act(async () => {
    await result.current.form.setFieldValue('divisionId', 'A');
  });
  await waitFor(() => expect(result.current.rollPreview.number).toBe(7));
  expect(mocks.preview).toHaveBeenCalledWith({
    id: 'case',
    divisionId: 'A',
    rollAssignmentMode: 'automatic',
  });
  expect(result.current.form.values.rollValue).toBe('');
  expect(mocks.place).not.toHaveBeenCalled();
  expect(mocks.gr).not.toHaveBeenCalled();
  expect(mocks.roll).not.toHaveBeenCalled();
});

it('recalculates on Save instead of assigning the earlier display preview', async () => {
  mocks.caseQuery.currentData = makeCase({ grNumber: '001' });
  mocks.preview.mockImplementation((input) => ({
    unwrap: async () => ({
      divisionId: input.divisionId ?? 'A',
      schoolAssignmentMode: 'both',
      rollAssignmentMode: 'automatic',
      proposedRollNumber: input.divisionId ? 7 : 9,
      concurrencyStamp: 'v1',
    }),
  }));
  mocks.roll.mockImplementation((input) => ({
    unwrap: async () => ({
      ...mocks.caseQuery.currentData,
      rollNumber: input.rollNumber,
      concurrencyStamp: 'v2',
    }),
  }));
  const { result } = renderHook(() =>
    useStudentQuickSetupAcademic({ caseId: 'case', canManage: true })
  );
  await waitFor(() => expect(result.current.rollPreview.number).toBe(7));
  expect(mocks.roll).not.toHaveBeenCalled();
  await act(async () => {
    await result.current.save();
  });
  expect(mocks.roll).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      rollNumber: 9,
      rollAssignmentMode: 'automatic',
      concurrencyStamp: 'v1',
    })
  );
  expect(result.current.caseData?.rollNumber).toBe(9);
});

it('shows an assigned Roll number without changing it on open', async () => {
  mocks.caseQuery.currentData = makeCase({ rollNumber: 1 });
  render(<Harness />);
  expect(await screen.findByRole('textbox', { name: 'Roll number' })).toHaveValue('1');
  expect(mocks.roll).not.toHaveBeenCalled();
});

it('retains entered fields and dirty state when background data refreshes', async () => {
  const { result, rerender } = renderHook(() =>
    useStudentQuickSetupAcademic({ caseId: 'case', canManage: true })
  );
  await act(async () => {
    await result.current.form.setFieldValue('grMode', 'manual');
    await result.current.form.setFieldValue('grValue', '123');
  });
  mocks.caseQuery.currentData = makeCase({ concurrencyStamp: 'v2', divisionName: 'Updated label' });
  rerender();
  expect(result.current.form.values.grValue).toBe('123');
  expect(result.current.dirty).toBe(true);
});

it('updates the visible state after activation while keeping the panel mounted', async () => {
  const { result, rerender } = renderHook(() =>
    useStudentQuickSetupAcademic({ caseId: 'case', canManage: true })
  );
  mocks.caseQuery.currentData = makeCase({
    studentEnrollmentId: 'enrollment',
    status: 4,
    grNumber: '001',
    rollNumber: 1,
  });
  rerender();
  await waitFor(() => expect(result.current.closed).toBe(true));
  expect(result.current.caseData?.studentEnrollmentId).toBe('enrollment');
  expect(mocks.gr).not.toHaveBeenCalled();
});

it('marks the old Roll as needing reassignment when division changes and keeps school mode', async () => {
  mocks.caseQuery.currentData = makeCase({ grNumber: '001', rollNumber: 5 });
  const { result } = renderHook(() =>
    useStudentQuickSetupAcademic({ caseId: 'case', canManage: true })
  );
  await act(async () => {
    result.current.changeDivision('B');
  });
  expect(result.current.form.values).toMatchObject({ divisionId: 'B', rollMode: 'automatic' });
  expect(mocks.place).not.toHaveBeenCalled();
  expect(mocks.preview).not.toHaveBeenCalled();
});

it('adopts a recovered school mode only when no user draft would be overwritten', async () => {
  mocks.settingsQuery.currentData[0].configurationJson = '{bad';
  const { result, rerender } = renderHook(() =>
    useStudentQuickSetupAcademic({ caseId: 'case', canManage: true })
  );
  expect(result.current.form.values.grMode).toBe('');
  mocks.settingsQuery.currentData[0].configurationJson = JSON.stringify({
    grNumber: { assignmentMode: 'both' },
  });
  rerender();
  await waitFor(() => expect(result.current.form.values.grMode).toBe('automatic'));
  expect(result.current.dirty).toBe(false);
});

it('uses the standard request-error toast without an inline Retry row or endless skeleton', async () => {
  mocks.caseQuery.currentData = undefined;
  mocks.caseQuery.isError = true;
  render(<Harness />);
  await waitFor(() =>
    expect(mocks.toastError).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Student setup could not be loaded.' })
    )
  );
  expect(screen.queryByText('Student setup could not be loaded.')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
  expect(document.querySelector('.MuiSkeleton-root')).not.toBeInTheDocument();
  const notice = mocks.toastError.mock.calls.findLast(
    ([options]) => options.message === 'Student setup could not be loaded.'
  )?.[0];
  const recovery = render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      {notice?.alertProps('academic-error').action}
    </ThemeProvider>
  );
  fireEvent.click(within(recovery.container).getByRole('button', { name: 'Retry' }));
  expect(mocks.caseQuery.refetch).toHaveBeenCalledOnce();
  expect(mocks.settingsQuery.refetch).not.toHaveBeenCalled();
  expect(mocks.placementQuery.refetch).not.toHaveBeenCalled();
  expect(mocks.seriesQuery.refetch).not.toHaveBeenCalled();
});

it('preserves manual-only school policy and disables all edit controls during an external lock', async () => {
  mocks.caseQuery.currentData = makeCase({ rollAssignmentMode: 'manual' });
  mocks.settingsQuery.currentData[0].configurationJson = JSON.stringify({
    grNumber: { assignmentMode: 'manual' },
  });
  render(<Harness disabled />);
  await waitFor(() => expect(screen.getByRole('textbox', { name: 'GR number' })).toBeDisabled());
  expect(screen.getByRole('textbox', { name: 'Roll number' })).toHaveAttribute('readonly');
  expect(screen.queryByRole('button', { name: 'Change GR number' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Change roll number' })).not.toBeInTheDocument();
});

it('rejects invalid manual Roll before any server reads or writes', async () => {
  const { result } = renderHook(() =>
    useStudentQuickSetupAcademic({ caseId: 'case', canManage: true })
  );
  await act(async () => {
    await result.current.form.setFieldValue('rollMode', 'manual');
    await result.current.form.setFieldValue('rollValue', '0');
  });
  await act(async () => {
    await expect(result.current.save()).rejects.toThrow('highlighted');
  });
  expect(result.current.form.errors.rollValue).toBe('Enter a positive whole roll number.');
  expect(mocks.getCase).not.toHaveBeenCalled();
});

it('blocks mutation for view-only staff', async () => {
  const { result } = renderHook(() =>
    useStudentQuickSetupAcademic({ caseId: 'case', canManage: false })
  );
  await expect(result.current.save()).rejects.toThrow('permission');
  expect(mocks.getCase).not.toHaveBeenCalled();
});

it('blocks save after a failed refresh even when a previously loaded case is cached', async () => {
  const { result, rerender } = renderHook(() =>
    useStudentQuickSetupAcademic({ caseId: 'case', canManage: true })
  );
  await act(async () => {
    await result.current.form.setFieldValue('grMode', 'manual');
    await result.current.form.setFieldValue('grValue', '123');
  });
  mocks.caseQuery.isError = true;
  mocks.caseQuery.error = { status: 503 };
  rerender();
  expect(result.current.readError).toBe(true);
  expect(result.current.permissionDenied).toBe(false);
  expect(result.current.disabled).toBe(true);
  expect(result.current.form.values.grValue).toBe('123');
  await expect(result.current.save()).rejects.toThrow('Retry before saving');
  expect(mocks.getCase).not.toHaveBeenCalled();
  expect(mocks.gr).not.toHaveBeenCalled();
});

it.each([401, 403])(
  'signals permission failure for parent-owned cached sections on status %s',
  async (status) => {
    mocks.caseQuery.isError = true;
    mocks.caseQuery.error = { status };
    const { result } = renderHook(() =>
      useStudentQuickSetupAcademic({ caseId: 'case', canManage: true })
    );
    expect(result.current.permissionDenied).toBe(true);
    expect(result.current.readError).toBe(true);
    await expect(result.current.save()).rejects.toThrow('Retry before saving');
    expect(mocks.getCase).not.toHaveBeenCalled();
    expect(mocks.gr).not.toHaveBeenCalled();
  }
);

it('keeps a failed manual draft and the server error available for retry', async () => {
  mocks.gr.mockImplementation(() => ({
    unwrap: async () => {
      throw Object.assign(new Error('Assignment failed.'), {
        data: { detail: 'GR number already exists.' },
      });
    },
  }));
  const { result } = renderHook(() =>
    useStudentQuickSetupAcademic({ caseId: 'case', canManage: true })
  );
  await act(async () => {
    await result.current.form.setFieldValue('grMode', 'manual');
    await result.current.form.setFieldValue('grValue', '123');
  });
  await act(async () => {
    await expect(result.current.save()).rejects.toBeDefined();
  });
  expect(result.current.form.values.grValue).toBe('123');
  expect(result.current.error).toBe(
    'This GR number is already in use or reserved. Enter a different number.'
  );
  expect(result.current.errorPresentation).toBe('toast');
  expect(result.current.busy).toBe(false);
  expect(result.current.dirty).toBe(true);
});

it('leaves save-result feedback to the page when it owns the operation', async () => {
  const failure = { status: 503, data: { detail: 'Service unavailable' } };
  mocks.gr.mockReturnValue({
    unwrap: () => Promise.reject(failure),
  });
  const { result } = renderHook(() =>
    useStudentQuickSetupAcademic({
      caseId: 'case',
      canManage: true,
      reportSaveErrors: false,
    })
  );
  await act(async () => {
    await result.current.form.setFieldValue('grMode', 'manual');
    await result.current.form.setFieldValue('grValue', '123');
  });
  await act(async () => {
    await expect(result.current.save()).rejects.toBe(failure);
  });
  expect(result.current.error).toBeUndefined();
  expect(result.current.form.values.grValue).toBe('123');
  expect(result.current.dirty).toBe(true);
  expect(mocks.toastError).not.toHaveBeenCalled();
});

it('keeps a missing GR numbering-rule choice local and preserves the unsaved draft', async () => {
  mocks.getSeries.mockImplementation(() => ({
    unwrap: async () => [mocks.seriesQuery.data[0], { ...mocks.seriesQuery.data[0], id: 'other' }],
  }));
  const { result } = renderHook(() =>
    useStudentQuickSetupAcademic({ caseId: 'case', canManage: true })
  );
  await act(async () => {
    await result.current.form.setFieldValue('grMode', 'manual');
    await result.current.form.setFieldValue('grValue', '123');
  });
  await act(async () => {
    await expect(result.current.save()).rejects.toThrow('Select the GR numbering rule.');
  });
  expect(result.current.errorPresentation).toBe('inline');
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <StudentQuickSetupAcademic editor={result.current} />
    </ThemeProvider>
  );
  const validation = screen.getByText('Select the GR numbering rule.');
  expect(
    validation.closest('[data-student-feedback]')?.querySelector('svg, [data-icon]')
  ).toBeNull();
  expect(mocks.toastError).not.toHaveBeenCalled();
  expect(result.current.form.values.grValue).toBe('123');
  expect(mocks.gr).not.toHaveBeenCalled();
});
