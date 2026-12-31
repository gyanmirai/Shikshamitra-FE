import type {
  AdmissionApplication,
  AdmissionApplicationWorkflow,
} from 'src/redux/student/admissions/admission-applications-api';

import { vi, it, expect, beforeEach } from 'vitest';
import { render, screen, within, waitFor, fireEvent } from '@testing-library/react';

import { ApplicationAdmissionReview } from './application-admission-review';

const mocks = vi.hoisted(() => ({ state: {} as any, run: vi.fn() }));
vi.mock('./use-admission-approval', () => ({ useAdmissionApproval: () => mocks.state }));
vi.mock('react-redux', () => ({ useSelector: () => [] }));
vi.mock('src/components/iconify', () => ({ Iconify: () => <span /> }));
vi.mock('./application-finalized-summary', () => ({
  ApplicationFinalizedSummary: () => <div>Historical finalized summary</div>,
}));
vi.mock('./application-form-correction-drawer', () => ({
  ApplicationFormCorrectionDrawer: () => null,
}));
vi.mock('./application-applicant-identity-dialog', () => ({
  ApplicationApplicantIdentityDialog: () => null,
}));
vi.mock('./application-decision-dialog', () => ({ ApplicationDecisionDialog: () => null }));

const application = {
  id: 'qa-application',
  applicantId: 'qa-applicant',
  applicantName: 'QA Admission',
  status: 1,
  standardName: 'Class 2',
  concurrencyStamp: 'saved-stamp',
} as AdmissionApplication;
beforeEach(() => {
  mocks.run.mockReset().mockResolvedValue({ onboardingCaseId: 'qa-case' });
  mocks.state = {
    canManage: true,
    busy: false,
    runApproval: mocks.run,
    runDecision: vi.fn(),
    previewQuery: {
      data: {
        applicationId: application.id,
        items: [{ key: 'identity', passed: true }],
        possibleMatches: [],
        primaryContact: { name: 'QA Parent', email: 'qa@example.test' },
      },
    },
    historyQuery: {},
    reloadApplication: vi.fn(),
    resetRequest: vi.fn(),
  };
});

it('shows direct small decisions and pending setup without a manual verification checkbox', () => {
  render(<ApplicationAdmissionReview application={application} />);
  expect(screen.getByRole('button', { name: 'Waitlist' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Reject' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Approve' })).toBeEnabled();
  expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument();
  const header = within(
    screen.getByRole('heading', { name: 'Admission Decision' }).closest('header')!
  );
  expect(header.getByText('Status: Ready for Review')).toHaveAttribute('role', 'status');
  expect(header.getByRole('separator')).toBeVisible();
  const onboarding = within(screen.getByRole('region', { name: 'Next in Student Onboarding' }));
  expect(onboarding.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
    'Assign a division',
    'Set the GR number',
    'Set the roll number',
  ]);
  expect(
    onboarding.queryByText(/complete these|completed in Student Enrollment/i)
  ).not.toBeInTheDocument();
  const summary = within(screen.getByRole('region', { name: 'Admission Summary' }));
  expect(summary.getByText('QA Admission')).toBeVisible();
  expect(summary.getByText('Class 2')).toBeVisible();
  expect(summary.getByText('QA Parent')).toBeVisible();
  expect(summary.getByText('qa@example.test')).toBeVisible();
  expect(screen.queryByText('Profile Review Rules')).not.toBeInTheDocument();
  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
});

it('shows the student confirmation and cancels without recording approval', async () => {
  render(<ApplicationAdmissionReview application={application} />);
  fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
  const dialog = within(screen.getByRole('dialog', { name: 'Approve Admission' }));
  expect(dialog.getByText('Ready to welcome QA Admission?')).toBeVisible();
  expect(dialog.getByText('QA Admission')).toBeVisible();
  expect(dialog.getByText('Class 2')).toBeVisible();
  expect(mocks.run).not.toHaveBeenCalled();
  fireEvent.click(dialog.getByRole('button', { name: 'Cancel' }));
  await waitFor(() =>
    expect(screen.queryByRole('dialog', { name: 'Approve Admission' })).not.toBeInTheDocument()
  );
  expect(screen.getByRole('button', { name: 'Approve' })).toBeEnabled();
  expect(mocks.run).not.toHaveBeenCalled();
});

it('holds the opening state across committed cache updates and never mounts the summary', async () => {
  let finish!: (result: any) => void;
  mocks.run.mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      })
  );
  const onFinalized = vi.fn(() => true);
  const view = render(
    <ApplicationAdmissionReview application={application} onFinalized={onFinalized} />
  );
  fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
  expect(mocks.run).not.toHaveBeenCalled();
  const dialog = within(screen.getByRole('dialog', { name: 'Approve Admission' }));
  fireEvent.click(dialog.getByRole('button', { name: 'Approve Admission' }));
  const pendingApproval = dialog.getByRole('button', { name: 'Approve Admission' });
  expect(pendingApproval).toBeDisabled();
  expect(dialog.getByRole('button', { name: 'Cancel' })).toBeDisabled();
  fireEvent.click(pendingApproval);
  expect(mocks.run).toHaveBeenCalledOnce();
  const progress = screen.getByText('Finalizing admission…').closest('[role="status"]');
  expect(progress).not.toBeNull();
  expect(progress).toHaveStyle({ alignItems: 'center', justifyContent: 'center' });
  expect(screen.getAllByRole('progressbar')).toHaveLength(1);
  view.rerender(
    <ApplicationAdmissionReview
      application={{ ...application, status: 11 }}
      onFinalized={onFinalized}
    />
  );
  expect(screen.queryByText('Historical finalized summary')).not.toBeInTheDocument();
  finish({ onboardingCaseId: 'qa-case' });
  await waitFor(() => expect(screen.getByText('Opening Student Enrollment…')).toBeVisible());
  expect(screen.queryByRole('dialog', { name: 'Approve Admission' })).not.toBeInTheDocument();
  expect(screen.queryByText('Historical finalized summary')).not.toBeInTheDocument();
  expect(mocks.run).toHaveBeenCalledOnce();
});

it('blocks incomplete checks and keeps duplicate identity resolution explicit', () => {
  mocks.state.previewQuery.data.items = [
    { key: 'identity', label: 'Core identity', passed: false, detail: 'Date of birth missing' },
  ];
  mocks.state.previewQuery.data.possibleMatches = [
    { studentId: 'existing', studentName: 'QA Existing' },
  ];
  render(<ApplicationAdmissionReview application={application} />);
  expect(screen.getByRole('button', { name: 'Approve' })).toBeDisabled();
  expect(screen.queryByText('Status: Ready for Review')).not.toBeInTheDocument();
  expect(screen.getByText('Date of birth missing')).toBeVisible();
  expect(screen.getByRole('radiogroup', { name: 'Student Identity' })).toBeVisible();
});

it('reuses the final decision screen and only gives the Principal the finalization action', () => {
  const workflow = {
    stages: [],
    principalFinalizationRequired: true,
    canFinalizeAsPrincipal: false,
  } as unknown as AdmissionApplicationWorkflow;
  const view = render(<ApplicationAdmissionReview application={application} workflow={workflow} />);
  expect(screen.getByRole('region', { name: 'Admission Summary' })).toBeVisible();
  expect(screen.getByRole('region', { name: 'Next in Student Onboarding' })).toBeVisible();
  expect(screen.queryByRole('button', { name: /^(Approve|Finalize Admission)$/ })).toBeNull();
  view.rerender(
    <ApplicationAdmissionReview
      application={application}
      workflow={{ ...workflow, canFinalizeAsPrincipal: true } as AdmissionApplicationWorkflow}
    />
  );
  expect(screen.getByRole('button', { name: 'Finalize Admission' })).toBeEnabled();
  expect(screen.queryByRole('button', { name: 'Return to Admissions' })).toBeNull();
});

it('retains the review after a rejected request and permits a safe retry', async () => {
  mocks.run.mockResolvedValueOnce(null);
  render(<ApplicationAdmissionReview application={application} />);
  fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
  const dialog = within(screen.getByRole('dialog', { name: 'Approve Admission' }));
  fireEvent.click(dialog.getByRole('button', { name: 'Approve Admission' }));
  await waitFor(() => expect(dialog.getByRole('button', { name: 'Approve Admission' })).toBeEnabled());
  expect(mocks.run).toHaveBeenCalledOnce();
  fireEvent.click(dialog.getByRole('button', { name: 'Cancel' }));
  expect(screen.getByText('qa@example.test')).toBeVisible();
});

it('places navigation recovery outside the locked content and never repeats finalization', async () => {
  const target = document.createElement('footer');
  document.body.appendChild(target);
  const onFinalized = vi.fn(() => true);
  const view = render(
    <fieldset disabled>
      <ApplicationAdmissionReview
        application={application}
        footerElement={target}
        onFinalized={onFinalized}
      />
    </fieldset>
  );
  const button = screen.getByRole('button', { name: 'Approve' });
  fireEvent.click(button);
  fireEvent.click(screen.getByRole('button', { name: 'Approve Admission' }));
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Open Student Enrollment' })).toBeEnabled()
  );
  fireEvent.click(screen.getByRole('button', { name: 'Open Student Enrollment' }));
  expect(onFinalized).toHaveBeenCalledTimes(2);
  expect(mocks.run).toHaveBeenCalledOnce();
  view.unmount();
  target.remove();
});

it.each(['loading', 'error', 'permission', 'busy'])('fails closed for %s states', (state) => {
  if (state === 'loading') mocks.state.previewQuery.isFetching = true;
  if (state === 'error') mocks.state.previewQuery.isError = true;
  if (state === 'permission') mocks.state.canManage = false;
  if (state === 'busy') mocks.state.busy = true;
  render(<ApplicationAdmissionReview application={application} />);
  const button = screen.queryByRole('button', { name: 'Approve' });
  if (button) expect(button).toBeDisabled();
  else expect(state).toBe('permission');
});
