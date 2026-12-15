import type { ApplicationAssessment } from 'src/redux/student/admissions/admission-assessment-types';
import type { AssessmentRosterItem } from 'src/redux/student/admissions/admission-assessment-roster-api';

import { vi, it, expect, beforeEach } from 'vitest';
import { render, screen, within, waitFor, fireEvent } from '@testing-library/react';
import { DEFAULT_ASSESSMENT_POLICY } from 'src/redux/student/admissions/admission-assessment-policy';

import { AssessmentApplicantDrawer } from './assessment-workbench-drawers';

const mocks = vi.hoisted(() => ({
  query: vi.fn(),
  refetch: vi.fn(),
  info: vi.fn(),
  error: vi.fn(),
  dismiss: vi.fn(),
  permissions: { book: true, attendance: true, results: true, waive: true },
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => <span aria-hidden /> }));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { info: mocks.info, error: mocks.error, dismiss: mocks.dismiss },
}));
vi.mock('src/redux/student/admissions/admission-assessments-api', () => ({
  useGetApplicationAssessmentQuery: mocks.query,
}));
vi.mock('./use-assessment-permissions', () => ({
  useAssessmentPermissions: () => mocks.permissions,
}));

const assessment: ApplicationAssessment = {
  applicationId: 'application-1',
  stageInstanceId: 'stage-1',
  assessmentEnabled: true,
  policy: DEFAULT_ASSESSMENT_POLICY,
  attempts: [
    {
      id: 'attempt-1',
      attemptNumber: 1,
      sessionId: 'session-1',
      sessionName: 'Entrance exam',
      sessionStartsAt: '2026-11-18T10:00:00Z',
      sessionEndsAt: '2026-11-18T11:00:00Z',
      sessionLocation: 'Room A',
      attendance: 'pending',
      status: 'pending',
      outcome: 'pending',
      concurrencyStamp: 'attempt-stamp',
      createdAt: '2026-11-17T09:00:00Z',
    },
  ],
  concurrencyStamp: 'fresh-stamp',
  blockers: [
    'Record the required assessment attendance and result.',
    'Attendance and results become available when the session starts.',
  ],
  canComplete: false,
  canBook: false,
  canRecordAttendance: false,
  canRecordResult: false,
  canReview: false,
  canRetake: false,
  canWaive: true,
  canCancel: true,
};
const row: AssessmentRosterItem = {
  applicationId: 'application-1',
  applicationNumber: 'APP-2026-000001',
  applicantId: 'student-1',
  applicantName: 'QA Student',
  stageInstanceId: 'stage-1',
  stageName: 'Entrance assessment',
  applicationStatus: 0,
  stageStatus: 0,
  isActive: true,
  queue: 'attendance',
  assessment: { ...assessment, concurrencyStamp: 'older-stamp' },
};
const query = (data: ApplicationAssessment | undefined = assessment, extra = {}) => ({
  currentData: data,
  isError: false,
  isFetching: false,
  refetch: mocks.refetch,
  ...extra,
});
const drawer = (overrides = {}) => {
  const props = {
    row,
    canViewApplication: true,
    onAction: vi.fn(),
    onOpenApplication: vi.fn(),
    onClose: vi.fn(),
    ...overrides,
  };
  return { ...render(<AssessmentApplicantDrawer {...props} />), props };
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.permissions.book = true;
  mocks.permissions.attendance = true;
  mocks.permissions.results = true;
  mocks.permissions.waive = true;
  mocks.query.mockReturnValue(query());
});

it('uses the existing drawer section anatomy and dismisses through the header', async () => {
  const { props } = drawer();
  const dialog = screen.getByRole('dialog', { name: 'Assessment Details' });
  expect(dialog).toBeVisible();
  expect(dialog).not.toHaveAccessibleDescription('QA Student');
  expect(screen.getByRole('button', { name: 'Assessment Details information' })).toBeVisible();
  ['Student Details', 'Assessment Actions', 'Attempt History'].forEach((title) => {
    expect(screen.getByRole('region', { name: title })).toBeVisible();
    expect(screen.getByRole('button', { name: `${title} information` })).toBeVisible();
  });
  const identity = within(screen.getByRole('region', { name: 'Student Details' }));
  ['QA Student', 'APP-2026-000001', 'Entrance assessment'].forEach((text) =>
    expect(identity.getByText(text)).toBeVisible()
  );
  expect(identity.getByRole('button', { name: 'Open application' })).toBeVisible();
  expect(identity.getByText('Application number').parentElement).not.toContainElement(
    identity.getByRole('button', { name: 'Open application' })
  );
  expect(
    within(screen.getByRole('region', { name: 'Attempt History' })).getByText('Attempt 1')
  ).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Close' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Close Assessment Details' }));
  await waitFor(() => expect(props.onClose).toHaveBeenCalledOnce());
});

it('opens the application after the assessment drawer closes', async () => {
  const { props } = drawer();
  fireEvent.click(screen.getByRole('button', { name: 'Open application' }));
  await waitFor(() =>
    expect(props.onOpenApplication).toHaveBeenCalledExactlyOnceWith('application-1')
  );
});

it('groups attempt details into labelled fields without losing session or review information', () => {
  mocks.query.mockReturnValue(
    query({
      ...assessment,
      attempts: [
        {
          ...assessment.attempts[0],
          reviewNotes: 'Checked by staff',
          reviewedAt: '2026-11-19T09:00:00Z',
        },
      ],
    })
  );
  drawer();
  const history = within(screen.getByRole('region', { name: 'Attempt History' }));
  [
    'Slot name',
    'Attendance',
    'Created',
    'Date',
    'Starts at',
    'Ends at',
    '18/11/2026',
    '3:30 PM IST',
    '4:30 PM IST',
    'Room A',
    'Entrance exam',
    'Checked by staff',
  ].forEach((text) => expect(history.getByText(text)).toBeVisible());
});

it('shows a waived historical attempt with its booked slot and no pending score or actions', () => {
  mocks.query.mockReturnValue(
    query({
      ...assessment,
      blockers: ['Assessment history is read-only for this stage.', 'Other saved restriction.'],
      attempts: [
        {
          ...assessment.attempts[0],
          outcome: 'waived',
          status: 'completed',
          slotStartsAt: '2026-11-18T10:20:00Z',
          slotEndsAt: '2026-11-18T10:30:00Z',
        },
      ],
    })
  );
  drawer({ row: { ...row, isActive: false, displayStatus: 'waived' } });
  expect(screen.queryByRole('region', { name: 'Assessment Actions' })).not.toBeInTheDocument();
  const history = within(screen.getByRole('region', { name: 'Attempt History' }));
  const attempt = within(history.getByRole('article', { name: 'Attempt 1' }));
  expect(history.queryByText('Assessment history is read-only for this stage.')).not.toBeInTheDocument();
  expect(history.getByText('Other saved restriction.')).toBeVisible();
  expect(attempt.getByText('Waived')).toBeVisible();
  expect(attempt.getByText('Not Required')).toBeVisible();
  expect(attempt.queryByText('Pending')).not.toBeInTheDocument();
  expect(attempt.getByText('18/11/2026')).toBeVisible();
  expect(attempt.getByText('3:50 PM IST')).toBeVisible();
  expect(attempt.getByText('4:00 PM IST')).toBeVisible();
  expect(attempt.getByText('Room A')).toBeVisible();
  expect(attempt.queryByText('3:30 PM IST')).not.toBeInTheDocument();
  expect(attempt.queryByText('4:30 PM IST')).not.toBeInTheDocument();
});

it('shows one short session instruction in its owning section without opening a toast', () => {
  drawer();
  expect(
    screen.getAllByText('After the session starts, record attendance and enter the result.')
  ).toHaveLength(1);
  expect(screen.queryByText(assessment.blockers[0])).not.toBeInTheDocument();
  expect(screen.queryByText(assessment.blockers[1])).not.toBeInTheDocument();
  expect(mocks.info).not.toHaveBeenCalled();
});

it('keeps unknown backend blockers visible and passes the freshest assessment to action callbacks', async () => {
  mocks.query.mockReturnValue(
    query({ ...assessment, blockers: ['A required document is unavailable.'] })
  );
  const { props } = drawer();
  expect(screen.getByText('A required document is unavailable.')).toBeVisible();
  expect(
    screen.queryByRole('button', { name: 'Complete Assessment Step' })
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Cancel Attempt' }));
  expect(props.onAction).not.toHaveBeenCalled();
  await waitFor(() =>
    expect(props.onAction).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        assessment: expect.objectContaining({ concurrencyStamp: 'fresh-stamp' }),
      }),
      'cancel'
    )
  );
  expect(mocks.query).toHaveBeenCalledWith(
    { applicationId: row.applicationId, stageInstanceId: row.stageInstanceId },
    { refetchOnMountOrArgChange: true }
  );
});

it('keeps current permissions and background-refresh locks on existing actions', () => {
  mocks.permissions.book = false;
  mocks.permissions.waive = false;
  mocks.query.mockReturnValue(query({ ...assessment, blockers: [] }));
  const { rerender, props } = drawer({ canViewApplication: false });
  expect(screen.queryByRole('button', { name: 'Open application' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Cancel Attempt' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Waive Assessment' })).not.toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'Complete Assessment Step' })
  ).not.toBeInTheDocument();
  expect(screen.getByText('No actions are available for this assessment.')).toBeVisible();
  mocks.permissions.book = true;
  mocks.permissions.waive = true;
  mocks.query.mockReturnValue(query(assessment, { isFetching: true }));
  rerender(<AssessmentApplicantDrawer {...props} />);
  expect(screen.getByRole('button', { name: 'Cancel Attempt' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Waive Assessment' })).toBeDisabled();
  expect(
    screen.queryByText('No actions are available for this assessment.')
  ).not.toBeInTheDocument();
});

it('retains the record header and close control while detail data loads', () => {
  mocks.query.mockReturnValue({ ...query(), currentData: undefined, isFetching: true });
  drawer();
  expect(screen.getByText('QA Student')).toBeVisible();
  expect(screen.getByRole('status', { name: 'Loading Assessment Details' })).toBeVisible();
  expect(screen.queryByText('Attempt 1')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Close Assessment Details' })).toBeEnabled();
});

it('keeps request failure feedback with the existing retry owner and displays no stale attempts', () => {
  mocks.query.mockReturnValue(query(assessment, { isError: true }));
  drawer();
  expect(screen.getByRole('alert')).toHaveTextContent('Unable to load assessment details.');
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(mocks.refetch).toHaveBeenCalledOnce();
  expect(mocks.error).not.toHaveBeenCalled();
  expect(mocks.info).not.toHaveBeenCalled();
  expect(screen.queryByText('Attempt 1')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Close Assessment Details' })).toBeEnabled();
});

it('shows an empty attempt history without a completion control even when completion is allowed', () => {
  mocks.query.mockReturnValue(
    query({ ...assessment, attempts: [], blockers: [], canComplete: true })
  );
  drawer();
  expect(
    within(screen.getByRole('region', { name: 'Attempt History' })).getByText(
      'No attempts recorded yet.'
    )
  ).toBeVisible();
  expect(
    screen.queryByRole('button', { name: 'Complete Assessment Step' })
  ).not.toBeInTheDocument();
});
