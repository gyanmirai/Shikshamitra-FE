import type { ApplicationAssessment } from 'src/redux/student/admissions/admission-assessment-types';
import type { AdmissionApplicationStage } from 'src/redux/student/admissions/admission-applications-api';

import { vi, it, expect, beforeEach } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { defaultSettings } from 'src/components/settings';
import { act, render, screen, within, waitFor, fireEvent } from '@testing-library/react';
import { DEFAULT_ASSESSMENT_POLICY } from 'src/redux/student/admissions/admission-assessment-policy';

import { ApplicationAssessmentPanel } from './application-assessment-panel';

const mocks = vi.hoisted(() => ({
  query: vi.fn(),
  refetch: vi.fn(),
  run: vi.fn(),
  start: vi.fn(),
  error: vi.fn(),
  success: vi.fn(),
  dismiss: vi.fn(),
  permissions: { view: true, book: true, attendance: true, results: true, waive: true },
}));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { error: mocks.error, success: mocks.success, dismiss: mocks.dismiss },
}));
vi.mock('src/redux/student/admissions/admission-assessments-api', () => ({
  useGetApplicationAssessmentQuery: mocks.query,
  useBookAssessmentAttemptMutation: () => [mocks.start],
}));
vi.mock('./use-assessment-permissions', () => ({
  useAssessmentPermissions: () => mocks.permissions,
}));
vi.mock('./use-assessment-actions', () => ({ useAssessmentActions: () => mocks.run }));
vi.mock('./assessment-action-dialog', () => ({
  AssessmentActionDialog: ({ action, onClose }: { action: string; onClose: () => void }) => (
    <div role="dialog">
      <span>Action {action}</span>
      <button type="button" onClick={onClose}>
        Close assessment action
      </button>
    </div>
  ),
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => <span aria-hidden /> }));
vi.mock('react-redux', () => ({
  useSelector: (select: (state: unknown) => unknown) =>
    select({ confirmPopup: { isChanges: false } }),
  useDispatch: () => vi.fn(),
}));
vi.mock('./assessment-pipeline-booking-dialog', () => ({
  AssessmentPipelineBookingDialog: ({ onClose }: { onClose: () => void }) => (
    <div role="dialog" aria-label="Book Assessment Slot">
      <button type="button" onClick={onClose}>
        Close assessment action
      </button>
    </div>
  ),
}));

const base: ApplicationAssessment = {
  applicationId: 'application-1',
  stageInstanceId: 'stage-1',
  assessmentEnabled: true,
  policy: DEFAULT_ASSESSMENT_POLICY,
  attempts: [],
  concurrencyStamp: 'stamp',
  blockers: [],
  canComplete: false,
  canBook: true,
  canRecordAttendance: false,
  canRecordResult: false,
  canReview: false,
  canRetake: false,
  canWaive: true,
  canCancel: false,
};
const stage = {
  id: 'stage-1',
  name: 'Entrance assessment',
  definitionStageId: 'definition-1',
  status: 1,
} as AdmissionApplicationStage;

const query = (data = base, extra = {}) => ({
  currentData: data,
  isLoading: false,
  isFetching: false,
  isError: false,
  refetch: mocks.refetch,
  ...extra,
});
const panel = (onComplete = vi.fn(), compact = true, refreshHeaderActions?: HTMLElement) =>
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <ApplicationAssessmentPanel
        compact={compact}
        refreshHeaderActions={refreshHeaderActions}
        applicationId="application-1"
        admissionOfferingId="offering-1"
        stage={stage}
        canAdvance
        advancing={false}
        onComplete={onComplete}
      />
    </ThemeProvider>
  );

beforeEach(() => {
  vi.clearAllMocks();
  mocks.start.mockReset();
  mocks.permissions.view = true;
  mocks.permissions.attendance = true;
  mocks.permissions.results = true;
  mocks.permissions.waive = true;
  mocks.run.mockResolvedValue(undefined);
  mocks.query.mockReturnValue(query());
});

it('keeps empty requirements and start/waive actions visible in compact mode', () => {
  panel();
  expect(screen.getByText('No Assessment Attempt Yet')).toBeVisible();
  expect(screen.queryByText('Assessment attempts and results will appear here.')).not.toBeInTheDocument();
  expect(screen.queryByText('Attempts')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Waive Assessment' })).toBeEnabled();
  expect(screen.queryByRole('button', { name: 'Discard Result' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Start Assessment' })).toBeEnabled();
});

it.each(['Waive Assessment', 'Book slot'])(
  'shows the assessment skeleton when %s closes during a refresh',
  (action) => {
    const assessment = {
      ...base,
      policy: { ...DEFAULT_ASSESSMENT_POLICY, schedulingEnabled: true },
    };
    mocks.query.mockReturnValue(query(assessment));
    panel();
    fireEvent.click(screen.getByRole('button', { name: action }));
    mocks.query.mockReturnValue(query(assessment, { isFetching: true }));
    fireEvent.click(screen.getByRole('button', { name: 'Close assessment action' }));
    expect(screen.getByRole('status', { name: 'Loading Assessment' })).toBeVisible();
    expect(screen.queryByText('No Assessment Attempt Yet')).not.toBeInTheDocument();
  }
);

it('refreshes from the applicant toolbar and omits the compact pass/fail summary', () => {
  render(<header aria-label="Student toolbar" />);
  const toolbar = screen.getByRole('banner', { name: 'Student toolbar' });
  mocks.query.mockReturnValue(
    query({ ...base, policy: { ...DEFAULT_ASSESSMENT_POLICY, scoringEnabled: false } })
  );
  panel(vi.fn(), true, toolbar);

  const refresh = within(toolbar).getByRole('button', { name: 'Refresh' });
  expect(screen.getAllByRole('button', { name: 'Refresh' })).toEqual([refresh]);
  expect(refresh).not.toHaveTextContent('Refresh');
  expect(screen.queryByText('Pass or fail')).not.toBeInTheDocument();
  fireEvent.click(refresh);
  expect(mocks.refetch).toHaveBeenCalledOnce();
});

it('starts an unscheduled assessment from the applicant panel and opens the result', async () => {
  const assessment = { ...base, policy: { ...DEFAULT_ASSESSMENT_POLICY, schedulingEnabled: false } };
  mocks.query.mockReturnValue(query(assessment));
  mocks.start.mockReturnValue({ unwrap: async () => ({ ...assessment, canRecordResult: true }) });
  panel();
  fireEvent.click(screen.getByRole('button', { name: 'Start Assessment' }));
  expect(await screen.findByText('Action result')).toBeVisible();
  expect(mocks.start).toHaveBeenCalledWith({
    applicationId: 'application-1',
    stageInstanceId: 'stage-1',
    concurrencyStamp: 'stamp',
  });
});

it('leaves Start Assessment available to retry when the request fails', async () => {
  mocks.start.mockReturnValue({ unwrap: async () => { throw new Error('Request failed'); } });
  panel();
  const start = screen.getByRole('button', { name: 'Start Assessment' });
  fireEvent.click(start);
  await waitFor(() => expect(mocks.error).toHaveBeenCalledOnce());
  expect(start).toBeEnabled();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('removes the redundant start banner while retaining actionable stage blockers', () => {
  mocks.query.mockReturnValue(
    query({
      ...base,
      canBook: false,
      canWaive: false,
      blockers: [
        'Create an assessment attempt or record an authorized waiver.',
        'Record the required assessment attendance and result.',
        'Attendance and results become available when the session starts.',
        'This assessment stage is not active.',
      ],
    })
  );
  panel();
  expect(
    screen.queryByText('Create an assessment attempt or record an authorized waiver.')
  ).not.toBeInTheDocument();
  expect(screen.getByText('This assessment stage is not active.')).toBeVisible();
  expect(
    screen.queryByText('Record the required assessment attendance and result.')
  ).not.toBeInTheDocument();
  expect(
    screen.queryByText('Attendance and results become available when the session starts.')
  ).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Start Assessment' })).not.toBeInTheDocument();
});

it('keeps current and previous attempts as cards without a table or history section', () => {
  const attempt = {
    id: 'old',
    attemptNumber: 1,
    attendance: 'present' as const,
    status: 'completed' as const,
    outcome: 'failed' as const,
    createdAt: '2026-10-08T10:00:00Z',
    concurrencyStamp: 'attempt-stamp',
  };
  mocks.query.mockReturnValue(
    query({
      ...base,
      attempts: [attempt, { ...attempt, id: 'latest', attemptNumber: 2, outcome: 'passed' }],
    })
  );
  panel();
  expect(screen.getByText('Attempt 2')).toBeVisible();
  expect(screen.getByText('Attempt 1')).toBeVisible();
  expect(screen.getByRole('article', { name: 'Assessment Attempt 2' })).toBeVisible();
  expect(screen.getByRole('article', { name: 'Assessment Attempt 1' })).toBeVisible();
  expect(screen.queryByRole('table')).not.toBeInTheDocument();
  expect(screen.queryByText('Activity')).not.toBeInTheDocument();
  expect(screen.queryByText('Attempt History')).not.toBeInTheDocument();
  expect(screen.queryByText('Save Result to continue')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Previous attempts/ })).not.toBeInTheDocument();
});

it('retains completion capability checks and does not forward click events', () => {
  const onComplete = vi.fn();
  mocks.query.mockReturnValue(query({ ...base, canComplete: true }));
  panel(onComplete);
  fireEvent.click(screen.getByRole('button', { name: 'Complete Assessment Step' }));
  expect(onComplete).toHaveBeenCalledWith();
});

it('does not expose assessment controls without view access and skips the query', () => {
  mocks.permissions.view = false;
  panel();
  expect(mocks.query).toHaveBeenCalledWith(
    { applicationId: 'application-1', stageInstanceId: 'stage-1' },
    { skip: true }
  );
  expect(screen.queryByRole('button', { name: 'Start Assessment' })).not.toBeInTheDocument();
  expect(screen.getByText('Assessment access is Required', { exact: false })).toBeVisible();
});

it('locks compact stage controls during refresh and announces query failures through the shared toast', () => {
  mocks.query.mockReturnValue(query(base, { isFetching: true }));
  const { unmount } = panel();
  expect(screen.getByRole('button', { name: 'Start Assessment' })).toBeDisabled();
  expect(screen.getByRole('status', { name: 'Loading Assessment' })).toBeVisible();
  expect(screen.queryByText('No Assessment Attempt Yet')).not.toBeInTheDocument();
  unmount();
  mocks.query.mockReturnValue(query(base, { isError: true }));
  panel();
  expect(mocks.error).toHaveBeenCalledWith(
    expect.objectContaining({ message: 'Unable to load this enrollment data.' })
  );
  expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
  expect(mocks.refetch).not.toHaveBeenCalled();
});

it.each([false, true])(
  'announces a background assessment refresh and retains evidence when it settles (error: %s)',
  (isError) => {
    const assessment = {
      ...base,
      canBook: false,
      attempts: [
        {
          id: 'waived',
          attemptNumber: 1,
          attendance: 'pending' as const,
          status: 'completed' as const,
          outcome: 'waived' as const,
          createdAt: '',
          concurrencyStamp: 'waived-stamp',
          notes: 'Prior school assessment accepted',
        },
      ],
    };
    mocks.query.mockReturnValue(query(assessment, { isFetching: true }));
    const { rerender } = panel();
    const attempt = screen.getByRole('article', { name: 'Assessment Attempt 1' });
    expect(attempt).toBeVisible();
    expect(screen.getByRole('progressbar', { name: 'Refreshing Assessment' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Refresh' })).toBeDisabled();
    mocks.query.mockReturnValue(query(assessment, { isError }));
    rerender(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <ApplicationAssessmentPanel
          compact
          applicationId="application-1"
          admissionOfferingId="offering-1"
          stage={stage}
          canAdvance
          advancing={false}
          onComplete={vi.fn()}
        />
      </ThemeProvider>
    );
    expect(
      screen.queryByRole('progressbar', { name: 'Refreshing Assessment' })
    ).not.toBeInTheDocument();
    expect(screen.getByRole('article', { name: 'Assessment Attempt 1' })).toBe(attempt);
    expect(screen.getByRole('button', { name: 'Refresh' })).toBeEnabled();
  }
);

it('aligns the compact summary with the actions and opens booking from Book slot', () => {
  mocks.query.mockReturnValue(
    query({ ...base, policy: { ...DEFAULT_ASSESSMENT_POLICY, schedulingEnabled: true } })
  );
  const { rerender } = panel();
  expect(screen.queryByText('Book a slot before the entrance exam')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Go to Assessments' })).not.toBeInTheDocument();
  const actions = screen.getByRole('group', { name: 'Assessment Actions' });
  expect(screen.getByText('Pass mark').closest('dl')?.parentElement).toBe(actions.parentElement);
  expect(screen.queryByRole('button', { name: 'Assessment Information' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Book slot' })).toBeEnabled();
  expect(screen.queryByRole('dialog', { name: 'Book Assessment Slot' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Book slot' }));
  expect(screen.getByRole('dialog', { name: 'Book Assessment Slot' })).toBeVisible();
  mocks.query.mockReturnValue(
    query({
      ...base,
      policy: { ...DEFAULT_ASSESSMENT_POLICY, schedulingEnabled: true },
      attempts: [
        {
          id: 'booked',
          attemptNumber: 1,
          sessionId: 'session-1',
          status: 'pending',
          attendance: 'pending',
          outcome: 'pending',
          createdAt: '',
          concurrencyStamp: '',
        },
      ],
    })
  );
  rerender(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <ApplicationAssessmentPanel
        compact
        applicationId="application-1"
        admissionOfferingId="offering-1"
        stage={stage}
        canAdvance
        advancing={false}
        onComplete={vi.fn()}
      />
    </ThemeProvider>
  );
  expect(screen.queryByText('Book a slot before the entrance exam')).not.toBeInTheDocument();
});

it('reports completion readiness to the page without rendering a duplicate Continue action', () => {
  const onReadinessChange = vi.fn();
  mocks.query.mockReturnValue(query({ ...base, canComplete: true }));
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <ApplicationAssessmentPanel
        compact
        applicationId="application-1"
        admissionOfferingId="offering-1"
        stage={stage}
        canAdvance
        advancing={false}
        onComplete={vi.fn()}
        showCompletionAction={false}
        onReadinessChange={onReadinessChange}
      />
    </ThemeProvider>
  );
  expect(
    screen.queryByRole('button', { name: 'Complete Assessment Step' })
  ).not.toBeInTheDocument();
  expect(onReadinessChange).toHaveBeenLastCalledWith({
    stageId: 'stage-1',
    canComplete: true,
    busy: false,
    concurrencyStamp: 'stamp',
  });
});

it.each([2, 3, 4])('does not suggest scheduling for historical stage status %i', (status) => {
  mocks.query.mockReturnValue(
    query({ ...base, policy: { ...DEFAULT_ASSESSMENT_POLICY, schedulingEnabled: true } })
  );
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <ApplicationAssessmentPanel
        compact
        applicationId="application-1"
        admissionOfferingId="offering-1"
        stage={{ ...stage, status } as AdmissionApplicationStage}
        canAdvance={false}
        advancing={false}
        onComplete={vi.fn()}
      />
    </ThemeProvider>
  );
  expect(screen.queryByText('Book a slot before the entrance exam')).not.toBeInTheDocument();
});

it('does not suggest scheduling when server booking capability is unavailable', () => {
  mocks.query.mockReturnValue(
    query({
      ...base,
      canBook: false,
      policy: { ...DEFAULT_ASSESSMENT_POLICY, schedulingEnabled: true },
    })
  );
  panel();
  expect(screen.queryByText('Book a slot before the entrance exam')).not.toBeInTheDocument();
});

const pendingAttempt = {
  id: 'attempt-1',
  attemptNumber: 1,
  attendance: 'pending' as const,
  status: 'pending' as const,
  outcome: 'pending' as const,
  concurrencyStamp: 'reviewed-attempt-stamp',
  createdAt: '2026-10-10T05:00:00Z',
};
const editable = (extra: Partial<ApplicationAssessment> = {}) => ({
  ...base,
  canBook: false,
  canRecordAttendance: true,
  canRecordResult: false,
  canCancel: true,
  attempts: [pendingAttempt],
  ...extra,
});

it.each([true, false])('hides the waiver for a passed assessment (compact: %s)', (compact) => {
  mocks.query.mockReturnValue(
    query(
      editable({
        attempts: [
          { ...pendingAttempt, status: 'completed', outcome: 'passed', marks: 80 },
        ],
        canRecordAttendance: false,
        canCancel: false,
        canComplete: true,
        canWaive: true,
      })
    )
  );
  panel(vi.fn(), compact);
  expect(screen.getByText('Passed')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Waive Assessment' })).not.toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'More Actions for Attempt 1' })
  ).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Discard Result' })).not.toBeInTheDocument();
});

it('shows the booked session, school-local date/time and room in the attempt card', () => {
  mocks.query.mockReturnValue(
    query(
      editable({
        attempts: [
          {
            ...pendingAttempt,
            sessionId: 'session-1',
            sessionName: 'School exam · Entrance assessment · 15 Oct 2026',
            sessionStartsAt: '2026-10-15T09:40:00Z',
            sessionEndsAt: '2026-10-15T09:45:00Z',
            sessionLocation: 'A001',
          },
        ],
      })
    )
  );
  panel();
  const card = screen.getByRole('article', { name: 'Assessment Attempt 1' });
  expect(within(card).getByText('School exam · Entrance assessment · 15 Oct 2026')).toBeVisible();
  expect(within(card).getByText('15/10/2026')).toBeVisible();
  expect(within(card).getByText('3:10 PM–3:15 PM IST')).toBeVisible();
  expect(within(card).getByText('A001')).toBeVisible();
  expect(within(card).getByText('Result Pending')).toHaveClass('mnl__label__root');
  const details = within(card).getByRole('region', { name: 'Exam Details' });
  expect(within(details).getByRole('heading', { name: 'Exam Details' })).toBeVisible();
  expect(within(details).getByText('Date')).toBeVisible();
  expect(within(details).getByText('Time')).toBeVisible();
  expect(within(details).getByText('Room')).toBeVisible();
  expect(within(details).getByText('Attendance')).toBeVisible();
  expect(within(details).getByRole('button', { name: 'Mark Attempt 1 Present' })).toBeEnabled();
});

it('keeps one pass mark beside a small Save Result action and submits the same result form', async () => {
  mocks.query.mockReturnValue(query(editable({ canRecordResult: true })));
  panel();
  const result = screen.getByRole('region', { name: 'Result' });
  const marks = within(result).getByRole('textbox', { name: 'Marks / 100' });
  const save = within(result).getByRole('button', {
    name: 'Save Result for Attempt 1',
  }) as HTMLButtonElement;
  const form = marks.closest('form');
  expect(within(result).getByText('Pass mark')).toBeVisible();
  expect(screen.getAllByText(/^Pass mark:?/i)).toHaveLength(1);
  expect(save).toHaveClass('MuiButton-sizeSmall');
  expect(save).toHaveTextContent('Save Result');
  expect(save.form).toBe(form);
  expect(save.closest('article')).toBe(marks.closest('article'));
  fireEvent.change(marks, { target: { value: '80' } });
  fireEvent.click(save);
  await waitFor(() =>
    expect(mocks.run).toHaveBeenCalledWith(
      'result',
      expect.objectContaining({ marks: 80 }),
      expect.anything()
    )
  );
});

it.each(['present', 'absent'])('records %s directly without a form popup', async (attendance) => {
  mocks.query.mockReturnValue(query(editable()));
  panel();
  fireEvent.click(
    screen.getByRole('button', {
      name: `Mark Attempt 1 ${attendance === 'present' ? 'Present' : 'Absent'}`,
    })
  );
  await waitFor(() =>
    expect(mocks.run).toHaveBeenCalledWith(
      'attendance',
      expect.objectContaining({ attendance }),
      expect.objectContaining({ attempts: [pendingAttempt] })
    )
  );
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Save Result for Attempt 1' })).toBeDisabled();
});

it('preserves decimal marks and the reviewed stamp when a later refresh changes the record', async () => {
  const reviewed = editable({
    canRecordResult: true,
    attempts: [{ ...pendingAttempt, attendance: 'present' }],
  });
  mocks.query.mockReturnValue(query(reviewed));
  const { rerender } = panel();
  fireEvent.change(screen.getByRole('textbox', { name: 'Marks / 100' }), {
    target: { value: '69.25' },
  });
  mocks.query.mockReturnValue(
    query({ ...reviewed, attempts: [{ ...reviewed.attempts[0], concurrencyStamp: 'new-stamp' }] })
  );
  rerender(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <ApplicationAssessmentPanel
        compact
        applicationId="application-1"
        admissionOfferingId="offering-1"
        stage={stage}
        canAdvance
        advancing={false}
        onComplete={vi.fn()}
      />
    </ThemeProvider>
  );
  fireEvent.click(screen.getByRole('button', { name: 'Save Result for Attempt 1' }));
  await waitFor(() =>
    expect(mocks.run).toHaveBeenCalledWith(
      'result',
      expect.objectContaining({ marks: 69.25 }),
      reviewed
    )
  );
});

it('validates the configured mark limit and retains the draft after a failed save', async () => {
  mocks.query.mockReturnValue(
    query(
      editable({
        canRecordResult: true,
        policy: { ...DEFAULT_ASSESSMENT_POLICY, totalMarks: 80, passingMarks: 32 },
      })
    )
  );
  mocks.run.mockRejectedValue({ data: { detail: 'The attempt changed. Reload and try again.' } });
  panel();
  fireEvent.change(screen.getByRole('textbox', { name: 'Marks / 80' }), {
    target: { value: '81' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save Result for Attempt 1' }));
  expect(await screen.findByText('Enter marks between 0 and 80')).toBeVisible();
  expect(mocks.run).not.toHaveBeenCalled();
  fireEvent.change(screen.getByRole('textbox', { name: 'Marks / 80' }), {
    target: { value: '69' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save Result for Attempt 1' }));
  expect(await screen.findByText('The attempt changed. Reload and try again.')).toBeVisible();
  expect(screen.getByRole('textbox', { name: 'Marks / 80' })).toHaveValue('69');
  fireEvent.click(screen.getByRole('button', { name: 'Discard Result' }));
  await waitFor(() => expect(screen.getByRole('textbox', { name: 'Marks / 80' })).toHaveValue(''));
});

it('locks conflicting controls and prevents duplicate writes during inline saving', async () => {
  let resolve!: () => void;
  mocks.run.mockReturnValue(
    new Promise<void>((done) => {
      resolve = done;
    })
  );
  mocks.query.mockReturnValue(query(editable()));
  panel();
  fireEvent.click(screen.getByRole('button', { name: 'Mark Attempt 1 Present' }));
  fireEvent.click(screen.getByRole('button', { name: 'Mark Attempt 1 Absent' }));
  expect(mocks.run).toHaveBeenCalledOnce();
  expect(screen.getByRole('button', { name: 'Mark Attempt 1 Absent' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Refresh' })).toBeDisabled();
  await act(async () => resolve());
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Mark Attempt 1 Absent' })).toBeEnabled()
  );
});

it('keeps saved results in the same card without editable completed controls', () => {
  mocks.query.mockReturnValue(
    query(
      editable({
        attempts: [
          {
            ...pendingAttempt,
            attendance: 'present',
            status: 'completed',
            outcome: 'passed',
            marks: 69,
          },
        ],
        canRecordAttendance: false,
        canRecordResult: false,
        canComplete: true,
      })
    )
  );
  panel();
  expect(screen.getByText('69 / 100')).toBeVisible();
  expect(screen.getByText('Passed')).toHaveClass('mnl__label__root');
  expect(screen.queryByRole('textbox', { name: 'Marks / 100' })).not.toBeInTheDocument();
});

it('retains audited Waive/Cancel dialogs in the shared row menu', () => {
  mocks.query.mockReturnValue(query(editable()));
  panel();
  fireEvent.click(screen.getByRole('button', { name: 'More Actions for Attempt 1' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Cancel Attempt' }));
  expect(screen.getByRole('dialog')).toHaveTextContent('Action cancel');
});

it('changes recorded attendance through the existing notes dialog', () => {
  mocks.query.mockReturnValue(
    query(editable({ attempts: [{ ...pendingAttempt, attendance: 'present' }] }))
  );
  panel();
  expect(screen.getByText('Present')).toHaveClass('mnl__label__root');
  const change = screen.getByRole('button', { name: 'Change Attendance for Attempt 1' });
  expect(change).toHaveClass('MuiButton-sizeSmall');
  fireEvent.click(change);
  expect(screen.getByRole('dialog')).toHaveTextContent('Action attendance');
  expect(mocks.run).not.toHaveBeenCalled();
});

it('keeps a failed result visible and routes retakes through the existing reason dialog', () => {
  mocks.query.mockReturnValue(
    query(
      editable({
        attempts: [
          {
            ...pendingAttempt,
            status: 'completed',
            attendance: 'present',
            outcome: 'failed',
            marks: 22,
          },
        ],
        canRetake: true,
        canRecordAttendance: false,
      })
    )
  );
  const onComplete = vi.fn();
  panel(onComplete);
  expect(screen.getByText('22 / 100')).toBeVisible();
  expect(screen.getByText('Failed')).toHaveClass('mnl__label__root');
  expect(screen.queryByRole('textbox', { name: 'Marks / 100' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'More Actions for Attempt 1' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Allow Retake' }));
  expect(screen.getByRole('dialog')).toHaveTextContent('Action retake');
  expect(onComplete).not.toHaveBeenCalled();
});

it('shows the assigned interview slot instead of the whole session window', () => {
  mocks.query.mockReturnValue(
    query(
      editable({
        attempts: [
          {
            ...pendingAttempt,
            sessionStartsAt: '2026-10-15T03:30:00Z',
            sessionEndsAt: '2026-10-15T05:30:00Z',
            slotStartsAt: '2026-10-15T04:00:00Z',
            slotEndsAt: '2026-10-15T04:15:00Z',
          },
        ],
      })
    )
  );
  panel();
  expect(screen.getByText('9:30 AM–9:45 AM IST')).toBeVisible();
  expect(screen.queryByText('9:00 AM–11:00 AM IST')).not.toBeInTheDocument();
});

it('does not expose inline write controls when action permissions are denied', () => {
  mocks.permissions.attendance = false;
  mocks.permissions.results = false;
  mocks.permissions.waive = false;
  mocks.query.mockReturnValue(query(editable({ canRecordResult: true, canCancel: false })));
  panel();
  expect(screen.queryByRole('button', { name: 'Mark Attempt 1 Present' })).not.toBeInTheDocument();
  expect(screen.getByRole('textbox', { name: 'Marks / 100' })).toBeDisabled();
  expect(
    screen.queryByRole('button', { name: 'More Actions for Attempt 1' })
  ).not.toBeInTheDocument();
});

it('retains entered marks through a failed background read and locks stale writes', async () => {
  const data = editable({ canRecordResult: true });
  mocks.query.mockReturnValue(query(data));
  const { rerender } = panel();
  fireEvent.change(screen.getByRole('textbox', { name: 'Marks / 100' }), {
    target: { value: '57' },
  });
  mocks.query.mockReturnValue(query(data, { isError: true }));
  rerender(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <ApplicationAssessmentPanel
        compact
        applicationId="application-1"
        admissionOfferingId="offering-1"
        stage={stage}
        canAdvance
        advancing={false}
        onComplete={vi.fn()}
      />
    </ThemeProvider>
  );
  expect(screen.getByRole('textbox', { name: 'Marks / 100' })).toHaveValue('57');
  expect(screen.getByRole('button', { name: 'Save Result for Attempt 1' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Discard Result' }));
  await waitFor(() => expect(screen.getByRole('textbox', { name: 'Marks / 100' })).toHaveValue(''));
});

it('offers discard when the edited attempt disappears after refresh', async () => {
  mocks.query.mockReturnValue(query(editable({ canRecordResult: true })));
  const { rerender } = panel();
  fireEvent.change(screen.getByRole('textbox', { name: 'Marks / 100' }), {
    target: { value: '57' },
  });
  mocks.query.mockReturnValue(query(editable({ attempts: [], canRecordResult: false })));
  rerender(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <ApplicationAssessmentPanel
        compact
        applicationId="application-1"
        admissionOfferingId="offering-1"
        stage={stage}
        canAdvance
        advancing={false}
        onComplete={vi.fn()}
      />
    </ThemeProvider>
  );
  expect(
    await screen.findByText(
      'The assessment attempt changed. Discard the unsaved result and try again.'
    )
  ).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Discard Result' }));
  await waitFor(() =>
    expect(screen.queryByRole('button', { name: 'Discard Result' })).not.toBeInTheDocument()
  );
  expect(mocks.run).not.toHaveBeenCalled();
});

it('records a pass/fail result when scoring and required attendance are disabled', async () => {
  mocks.query.mockReturnValue(
    query(
      editable({
        canRecordResult: true,
        canRecordAttendance: false,
        policy: { ...DEFAULT_ASSESSMENT_POLICY, scoringEnabled: false, attendanceRequired: false },
      })
    )
  );
  panel();
  expect(screen.queryByRole('textbox', { name: /Marks/ })).not.toBeInTheDocument();
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Result' }));
  fireEvent.click(screen.getByRole('option', { name: 'Passed' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save Result for Attempt 1' }));
  await waitFor(() =>
    expect(mocks.run).toHaveBeenCalledWith(
      'result',
      expect.objectContaining({ outcome: 'passed' }),
      expect.anything()
    )
  );
});

it('reports unsaved results to the page and blocks continuation until discard', async () => {
  const onReadinessChange = vi.fn();
  mocks.query.mockReturnValue(query(editable({ canRecordResult: true, canComplete: true })));
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <ApplicationAssessmentPanel
        compact
        applicationId="application-1"
        admissionOfferingId="offering-1"
        stage={stage}
        canAdvance
        advancing={false}
        onComplete={vi.fn()}
        onReadinessChange={onReadinessChange}
      />
    </ThemeProvider>
  );
  fireEvent.change(screen.getByRole('textbox', { name: 'Marks / 100' }), {
    target: { value: '57' },
  });
  await waitFor(() =>
    expect(onReadinessChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ dirty: true, canComplete: false })
    )
  );
  expect(screen.getByRole('button', { name: 'Complete Assessment Step' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Discard Result' }));
  await waitFor(() =>
    expect(onReadinessChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ canComplete: true })
    )
  );
});

it('hides discard after clearing the only entered subject mark', async () => {
  const profile = {
    id: 'profile',
    name: 'Class 1 entrance',
    boardId: 'board',
    mediumId: 'medium',
    standardIds: ['class-1'],
    passRule: 'overall' as const,
    passingMarks: 20,
    subjects: [{ code: 'english', name: 'English', totalMarks: 50, passingMarks: 20 }],
  };
  mocks.query.mockReturnValue(
    query(
      editable({
        policy: { ...DEFAULT_ASSESSMENT_POLICY, version: 2, scoringMode: 'subjects' },
        effectiveProfile: profile,
        attempts: [{ ...pendingAttempt, effectiveProfile: profile }],
        canRecordResult: true,
      })
    )
  );
  panel();
  const field = screen.getByRole('textbox', { name: /English \/ 50/ });
  expect(screen.queryByRole('button', { name: 'Discard Result' })).not.toBeInTheDocument();
  fireEvent.change(field, { target: { value: '0' } });
  expect(screen.getByRole('button', { name: 'Discard Result' })).toBeEnabled();
  fireEvent.change(field, { target: { value: '' } });
  await waitFor(() =>
    expect(screen.queryByRole('button', { name: 'Discard Result' })).not.toBeInTheDocument()
  );
  expect(mocks.run).not.toHaveBeenCalled();
});

it('restores saved draft marks and requires every subject mark before submitting the result card', async () => {
  const profile = {
    id: 'profile',
    name: 'Class 1, Class 10, Class 11, Class 12, Class 2',
    boardId: 'board',
    mediumId: 'medium',
    standardIds: ['class-1'],
    passRule: 'both' as const,
    passingMarks: 40,
    subjects: [
      { code: 'english', name: 'English', totalMarks: 50, passingMarks: 20 },
      { code: 'maths', name: 'Maths', totalMarks: 50, passingMarks: 20 },
    ],
  };
  const attempt = {
    id: 'subject-attempt',
    attemptNumber: 1,
    attendance: 'present' as const,
    status: 'pending' as const,
    outcome: 'pending' as const,
    createdAt: '',
    concurrencyStamp: 'reviewed',
    effectiveProfile: profile,
    subjectScores: [
      { code: 'english', marks: 0 },
      { code: 'maths', marks: null },
    ],
  };
  const assessment = {
    ...base,
    policy: { ...DEFAULT_ASSESSMENT_POLICY, version: 2 as const, scoringMode: 'subjects' as const },
    effectiveProfile: profile,
    attempts: [attempt],
    canRecordResult: true,
    canSaveResultDraft: true,
    canBook: false,
  };
  mocks.query.mockReturnValue(query(assessment));
  const complete = vi.fn();
  panel(complete);
  const result = screen.getByRole('region', { name: 'Result' });
  const submit = within(result).getByRole('button', { name: 'Submit Result' });
  expect(within(result).queryByRole('button', { name: 'Save Draft' })).not.toBeInTheDocument();
  expect(within(result).queryByText(profile.name)).not.toBeInTheDocument();
  expect(within(result).getByText('Overall and Every Subject · Passing: 40')).toBeVisible();
  expect(screen.getByRole('textbox', { name: /English \/ 50/ })).toHaveValue('0');
  expect(screen.getByRole('textbox', { name: /Maths \/ 50/ })).toHaveValue('');
  expect(screen.queryByRole('button', { name: 'Discard Result' })).not.toBeInTheDocument();
  fireEvent.change(screen.getByRole('textbox', { name: /English \/ 50/ }), {
    target: { value: '' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Discard Result' }));
  expect(screen.getByRole('textbox', { name: /English \/ 50/ })).toHaveValue('0');
  expect(screen.queryByRole('button', { name: 'Discard Result' })).not.toBeInTheDocument();
  fireEvent.change(screen.getByRole('textbox', { name: /English \/ 50/ }), {
    target: { value: '15.25' },
  });
  fireEvent.click(submit);
  await waitFor(() => expect(screen.getByText('Enter Maths marks between 0 and 50')).toBeVisible());
  expect(mocks.run).not.toHaveBeenCalled();
  fireEvent.change(screen.getByRole('textbox', { name: /Maths \/ 50/ }), {
    target: { value: '24.75' },
  });
  fireEvent.click(submit);
  await waitFor(() =>
    expect(mocks.run).toHaveBeenCalledExactlyOnceWith(
      'result',
      expect.objectContaining({ subjectScores: { english: '15.25', maths: '24.75' } }),
      expect.objectContaining({ canComplete: false })
    )
  );
  expect(screen.getByRole('button', { name: 'Complete Assessment Step' })).toBeDisabled();
  expect(complete).not.toHaveBeenCalled();
});
