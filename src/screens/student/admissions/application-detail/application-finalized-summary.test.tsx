import type { StudentOnboardingCase } from 'src/redux/student/onboarding/student-onboarding-types';
import type {
  AdmissionApplication,
  AdmissionApplicationWorkflow,
} from 'src/redux/student/admissions/admission-applications-api';

import { vi, it, expect, beforeEach } from 'vitest';
import userEvent from '@testing-library/user-event';
import { studentPaths } from 'src/constants/student-menu';
import { render, screen, waitFor } from '@testing-library/react';
import { createTheme, ThemeProvider } from '@mui/material/styles';
import { expectStudentErrorToast } from 'src/test/student-toast-test-fixture';

import {
  ApplicationFinalizedActions,
  ApplicationFinalizedSummary,
} from './application-finalized-summary';

const mocks = vi.hoisted(() => ({
  caseQuery: vi.fn(),
  feeQuery: vi.fn(),
  retryCase: vi.fn(),
  retryFee: vi.fn(),
  retryHistory: vi.fn(),
  recordsLinkPending: false,
  permissions: [] as Array<{ name: string; isGranted: boolean }>,
}));
vi.mock('next/link', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/link')>()),
  useLinkStatus: () => ({ pending: mocks.recordsLinkPending }),
}));
vi.mock('react-redux', () => ({
  useSelector: (selector: (state: unknown) => unknown) =>
    selector({ auth: { permissions: mocks.permissions } }),
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => <span aria-hidden /> }));
vi.mock('src/redux/student/onboarding/student-onboarding-api', () => ({
  useGetStudentOnboardingCaseQuery: mocks.caseQuery,
}));
vi.mock('src/redux/student/admissions/admission-fee-selection-api', () => ({
  useGetAdmissionFeeSelectionQuery: mocks.feeQuery,
}));

const application = {
  id: 'application-1',
  applicationNumber: 'APP-2026-000012',
  applicantName: 'Test Applicant',
  standardName: 'Class 5',
  status: 11,
  onboardingCaseId: 'case-1',
  finalizedAt: '2026-10-10T04:15:00Z',
  assignedCounsellorName: 'Different counsellor',
} as AdmissionApplication;
const onboardingCase = {
  id: 'case-1',
  documentUploadsEnabled: false,
  concurrencyStamp: 'case-stamp',
  applicationId: application.id,
  applicationNumber: application.applicationNumber,
  applicantId: 'applicant-1',
  studentId: 'student-1',
  offeringId: 'offering-1',
  offeringCode: 'CLASS5',
  academicYearId: 'year-1',
  intendedBoardId: 'board-1',
  intendedMediumId: 'medium-1',
  intendedStageId: 'stage-1',
  intendedStandardId: 'standard-1',
  dueAt: '2026-10-12T00:00:00Z',
  isHistoricalBackfill: false,
  isOverdue: false,
  progressPercent: 0,
  studentName: 'Test Applicant',
  intendedStandardName: 'Class 5',
  academicYearName: '2026–2027',
  intendedBoardName: 'CBSE',
  intendedMediumName: 'English',
  status: 0,
  steps: [
    {
      id: 'step-1',
      key: 'placement',
      displayOrder: 0,
      required: true,
      status: 0,
      label: 'Choose a division',
    },
  ],
  events: [],
} as StudentOnboardingCase;
const workflow = {
  stages: [
    { id: 'fees', name: 'Fee confirmation', stageType: 4, status: 2 },
    { id: 'docs', name: 'Document verification', stageType: 5, status: 2 },
  ],
} as AdmissionApplicationWorkflow;
const history = [
  {
    id: 'finalization',
    status: 11 as const,
    occurredAt: application.finalizedAt!,
    actorName: 'Finalizing Staff',
    reason: 'Admission finalized and transferred to Student Onboarding',
  },
];
const renderSummary = (props = {}) =>
  render(
    <ThemeProvider theme={createTheme()}>
      <ApplicationFinalizedSummary
        application={application}
        workflow={workflow}
        history={history}
        historyLoading={false}
        historyError={false}
        onRetryHistory={mocks.retryHistory}
        {...props}
      />
    </ThemeProvider>
  );

beforeEach(() => {
  vi.clearAllMocks();
  mocks.recordsLinkPending = false;
  mocks.permissions = [{ name: 'Students.Onboarding.View', isGranted: true }];
  mocks.caseQuery.mockReturnValue({ currentData: onboardingCase, refetch: mocks.retryCase });
  mocks.feeQuery.mockReturnValue({
    currentData: {
      applicationId: application.id,
      available: true,
      ownerStageId: 'fees',
      selection: { structureName: 'Class 5 Regular Fees', revisionNumber: 2 },
    },
    refetch: mocks.retryFee,
  });
});

it('shows real finalization data without the success banner, UUIDs, or an assumed activation/payment', () => {
  renderSummary();
  expect(screen.getByRole('heading', { name: 'Admission Finalized' })).toBeVisible();
  expect(screen.getByText('Finalizing Staff')).toBeVisible();
  expect(screen.queryByText('Different counsellor')).not.toBeInTheDocument();
  expect(screen.getByText('Class 5 / 2026–2027')).toBeVisible();
  expect(screen.getByText('CBSE / English')).toBeVisible();
  expect(screen.getByText('Class 5 Regular Fees · Revision 2')).toBeVisible();
  expect(screen.getByText('Choose a division')).toBeVisible();
  expect(screen.getByText('GR: Not Assigned')).toBeVisible();
  expect(
    screen.queryByText(/successfully|durable onboarding|Student-1|case-1|Paid|Activated/)
  ).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Continue Onboarding' })).toHaveAttribute(
    'href',
    expect.stringContaining('search=APP-2026-000012')
  );
});

it('discloses helper guidance through the accessible handoff info icon and history on request', async () => {
  renderSummary();
  expect(screen.queryByText(/Admission is complete\. Continue/)).not.toBeInTheDocument();
  expect(screen.getByRole('region', { name: 'Admission Summary' })).toBeVisible();
  expect(screen.getByRole('region', { name: 'Admission Evidence' })).toBeVisible();
  const handoverHelp = screen.getByRole('button', { name: 'Onboarding Handover information' });
  await userEvent.tab();
  await userEvent.tab();
  expect(handoverHelp).toHaveFocus();
  await waitFor(
    () => expect(screen.getByRole('tooltip')).toHaveTextContent('Placement, GR and roll numbers'),
    { timeout: 2000 }
  );
  const historyToggle = screen.getByRole('button', { name: 'Expand Decision & Finalization History' });
  const historyContent = document.getElementById(historyToggle.getAttribute('aria-controls')!);
  expect(historyContent).not.toBeVisible();
  await userEvent.click(historyToggle);
  expect(historyToggle).toHaveAttribute('aria-expanded', 'true');
  await waitFor(() =>
    expect(screen.getByText(/Admission finalized and transferred/)).toBeVisible()
  );
  expect(historyContent).toBeVisible();
  await userEvent.keyboard('[Space]');
  expect(historyToggle).toHaveAttribute('aria-expanded', 'false');
});

it('uses the persisted activation evidence and actual identifiers, including roll number zero', () => {
  mocks.caseQuery.mockReturnValue({
    currentData: {
      ...onboardingCase,
      status: 6,
      completedAt: null,
      studentEnrollmentId: 'enrollment-1',
      divisionName: 'A',
      grNumber: '1042',
      rollNumber: 0,
      credentialsPending: true,
    },
    refetch: mocks.retryCase,
  });
  renderSummary();
  expect(screen.getByText('Provisioning')).toBeVisible();
  expect(screen.getByText('Activated')).toBeVisible();
  expect(screen.getByText('Class 5 / A')).toBeVisible();
  expect(screen.getByText('GR: 1042')).toBeVisible();
  expect(screen.getByText('· Roll: 0')).toBeVisible();
  expect(screen.getByText(/Complete pending Credentials/)).toBeVisible();
});

it('does not fetch or offer onboarding navigation without the View grant', () => {
  mocks.permissions = [];
  mocks.caseQuery.mockReturnValue({ refetch: mocks.retryCase });
  renderSummary();
  expect(mocks.caseQuery).toHaveBeenCalledWith('case-1', expect.objectContaining({ skip: true }));
  expect(screen.getByText(/Onboarding viewing access is required/)).toBeVisible();
  expect(screen.queryByRole('link', { name: 'Continue Onboarding' })).not.toBeInTheDocument();
  expect(screen.queryByText('Pending')).not.toBeInTheDocument();
});

it('shows loading and toast errors instead of pretending handover data is pending', async () => {
  mocks.caseQuery.mockReturnValue({ isLoading: true, refetch: mocks.retryCase });
  const view = renderSummary();
  expect(screen.getByLabelText('Loading Onboarding Handover')).toBeVisible();
  view.unmount();
  mocks.caseQuery.mockReturnValue({
    isError: true,
    currentData: onboardingCase,
    refetch: mocks.retryCase,
  });
  mocks.feeQuery.mockReturnValue({ isError: true, refetch: mocks.retryFee });
  renderSummary({ historyError: true });
  expect(screen.getByText('History unavailable')).toBeVisible();
  expect(screen.queryByText('Finalizing Staff')).not.toBeInTheDocument();
  expect(screen.queryByText('GR: Not Assigned')).not.toBeInTheDocument();
  await expectStudentErrorToast('Onboarding details could not be loaded.');
  await expectStudentErrorToast('Fee confirmation could not be loaded.');
  expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
  expect(mocks.retryCase).not.toHaveBeenCalled();
  expect(mocks.retryFee).not.toHaveBeenCalled();
  expect(screen.queryByText('Verified')).not.toBeInTheDocument();
});

it('never shows a previous applicant case while the next record loads', () => {
  mocks.caseQuery.mockReturnValue({
    currentData: {
      ...onboardingCase,
      applicationId: 'old-application',
      divisionName: 'Old division',
    },
    isFetching: true,
    refetch: mocks.retryCase,
  });
  renderSummary();
  expect(screen.getByLabelText('Loading Onboarding Handover')).toBeVisible();
  expect(screen.queryByText(/Old division/)).not.toBeInTheDocument();
});

it('preserves missing-case and skipped-stage states without claiming checks were verified', () => {
  mocks.caseQuery.mockReturnValue({ refetch: mocks.retryCase });
  mocks.feeQuery.mockReturnValue({
    currentData: { applicationId: application.id, available: false, selection: null },
    refetch: mocks.retryFee,
  });
  renderSummary({
    application: { ...application, onboardingCaseId: null },
    workflow: { ...workflow, stages: [{ ...workflow.stages[1], status: 3 }] },
    history: [],
  });
  expect(mocks.caseQuery).toHaveBeenCalledWith('', expect.objectContaining({ skip: true }));
  expect(screen.getByText('No onboarding case is linked to this application.')).toBeVisible();
  expect(screen.getByText('Skipped')).toBeVisible();
  expect(screen.getByText('Not Configured')).toBeVisible();
  expect(screen.queryByText('Verified')).not.toBeInTheDocument();
});

it('keeps saved-but-uncompleted fee selections distinct from confirmation', () => {
  renderSummary({ workflow: { ...workflow, stages: [{ ...workflow.stages[0], status: 3 }] } });
  expect(screen.getByText('Selected')).toBeVisible();
  expect(screen.queryByText('Confirmed')).not.toBeInTheDocument();
});

it('disables onward navigation while the workspace is busy', () => {
  render(<ApplicationFinalizedActions application={application} disabled />);
  expect(screen.getByRole('button', { name: 'Continue Onboarding' })).toBeDisabled();
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
});

it.each([0, 1, 2, 3, 6] as const)(
  'retains onboarding navigation for unfinished case status %s, including active provisioning',
  (status) => {
    mocks.caseQuery.mockReturnValue({
      currentData: {
        ...onboardingCase,
        status,
        studentEnrollmentId: status === 6 ? 'enrollment-1' : null,
      },
      refetch: mocks.retryCase,
    });
    render(<ApplicationFinalizedActions application={application} />);
    expect(screen.getByRole('link', { name: 'Continue Onboarding' })).toHaveAttribute(
      'href',
      `${studentPaths.onboarding.setup}?search=${encodeURIComponent(application.applicationNumber)}`
    );
    expect(screen.queryByRole('link', { name: 'View in Student Records' })).not.toBeInTheDocument();
  }
);

it('replaces both completed summary and footer navigation with the exact Student Records profile', () => {
  mocks.permissions.push({ name: 'Students.Records.StudentList.View', isGranted: true });
  mocks.caseQuery.mockReturnValue({
    currentData: {
      ...onboardingCase,
      status: 4,
      completedAt: '2026-10-12T09:30:00Z',
      studentEnrollmentId: 'enrollment-1',
    },
    refetch: mocks.retryCase,
  });
  const view = renderSummary();
  expect(
    screen.getByText('Onboarding completed. Review the student in Student Records.')
  ).toBeVisible();
  expect(screen.queryByRole('link', { name: 'Continue Onboarding' })).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'View in Student Records' })).toHaveAttribute(
    'href',
    `${studentPaths.records.studentList}?student=student-1`
  );
  view.unmount();
  render(<ApplicationFinalizedActions application={application} />);
  expect(screen.queryByText('Onboarding Completed')).not.toBeInTheDocument();
  const recordsLink = screen.getByRole('link', { name: 'View in Student Records' });
  expect(recordsLink).toHaveAttribute('href', `${studentPaths.records.studentList}?student=student-1`);
  expect(recordsLink.querySelector('.MuiButton-startIcon')).toBeInTheDocument();
});

it('updates the action when the same case changes from in progress to completed', () => {
  mocks.permissions.push({ name: 'Students.Records.StudentList.View', isGranted: true });
  mocks.caseQuery.mockReturnValue({ currentData: { ...onboardingCase, status: 1 } });
  const view = render(<ApplicationFinalizedActions application={application} />);
  expect(screen.getByRole('link', { name: 'Continue Onboarding' })).toBeVisible();
  mocks.caseQuery.mockReturnValue({ currentData: { ...onboardingCase, status: 4 } });
  view.rerender(<ApplicationFinalizedActions application={application} />);
  expect(screen.queryByRole('link', { name: 'Continue Onboarding' })).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'View in Student Records' })).toBeVisible();
});

it('shows progress on the Records link during navigation and clears it when navigation settles', () => {
  mocks.permissions.push({ name: 'Students.Records.StudentList.View', isGranted: true });
  mocks.caseQuery.mockReturnValue({ currentData: { ...onboardingCase, status: 4 } });
  const view = render(<ApplicationFinalizedActions application={application} />);
  expect(screen.getByRole('link', { name: 'View in Student Records' })).toBeVisible();
  expect(screen.queryByText('Opening Student Records…')).not.toBeInTheDocument();
  mocks.recordsLinkPending = true;
  view.rerender(<ApplicationFinalizedActions application={application} />);
  expect(screen.getByRole('status')).toHaveTextContent('Opening Student Records…');
  expect(screen.getByRole('link', { name: 'View in Student Records' })).toHaveAttribute(
    'href',
    `${studentPaths.records.studentList}?student=student-1`
  );
  mocks.recordsLinkPending = false;
  view.rerender(<ApplicationFinalizedActions application={application} />);
  expect(screen.queryByText('Opening Student Records…')).not.toBeInTheDocument();
});

it('withholds the Records link without access and locks it while busy', () => {
  mocks.caseQuery.mockReturnValue({ currentData: { ...onboardingCase, status: 4 } });
  const view = render(<ApplicationFinalizedActions application={application} />);
  expect(screen.queryByText('Onboarding Completed')).not.toBeInTheDocument();
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
  mocks.permissions.push({ name: 'Students.Records.StudentList.View', isGranted: true });
  view.rerender(<ApplicationFinalizedActions application={application} disabled />);
  expect(screen.getByRole('button', { name: 'View in Student Records' })).toBeDisabled();
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
});

it.each([
  { isLoading: true },
  { isError: true, currentData: { ...onboardingCase, status: 4 } },
  { currentData: { ...onboardingCase, applicationId: 'previous-application', status: 4 } },
  { currentData: { ...onboardingCase, id: 'previous-case', status: 4 } },
])('does not navigate using unavailable or mismatched onboarding status: %j', (query) => {
  mocks.permissions.push({ name: 'Students.Records.StudentList.View', isGranted: true });
  mocks.caseQuery.mockReturnValue(query);
  render(<ApplicationFinalizedActions application={application} />);
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
  expect(screen.queryByText('Onboarding Completed')).not.toBeInTheDocument();
});
