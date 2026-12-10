import { vi, it, expect } from 'vitest';
import userEvent from '@testing-library/user-event';
import { screen, waitFor } from '@testing-library/react';
import { renderWithProviders as render } from 'src/test/test-utils';

import { ApplicationResumeJourneyDialog } from './application-resume-journey-dialog';

// Keep these form-behavior tests independent of external icon requests.
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));

const preview = {
  canResume: true,
  closureHistoryId: 'closure',
  concurrencyStamp: 'stamp',
  targetStageId: 'documents',
  targetStageName: 'Document verification',
  targetWorkspace: 'Pipeline' as const,
  blockers: [],
  warnings: [],
};
const props = {
  applicationNumber: 'APP-35',
  applicantName: 'Adarsh',
  preview,
  loading: false,
  saving: false,
  error: '',
  onRetry: vi.fn(),
  onClose: vi.fn(),
  onSubmit: vi.fn(),
};

it('keeps retention guidance in the section tooltip and actual blockers visible', async () => {
  const guidance =
    'Released assessment bookings and cancelled follow-ups stay cancelled. Existing evidence and payments are retained.';
  render(
    <ApplicationResumeJourneyDialog
      {...props}
      preview={{
        ...preview,
        canResume: false,
        warnings: [guidance],
        blockers: ['The original stage could not be recovered.'],
      }}
    />
  );
  expect(screen.queryByText(guidance)).not.toBeInTheDocument();
  expect(screen.getByText('The original stage could not be recovered.')).toBeVisible();
  await userEvent.hover(screen.getByRole('button', { name: 'Resume Details information' }));
  expect(await screen.findByRole('tooltip')).toHaveTextContent(guidance);
});

it('shows the unchanged reference and actual target stage and requires an audit reason', async () => {
  const submit = vi.fn();
  const user = userEvent.setup();
  render(<ApplicationResumeJourneyDialog {...props} onSubmit={submit} />);
  expect(screen.getByText('APP-35')).toBeVisible();
  expect(screen.getByText('Document verification')).toBeVisible();
  const details = screen.getByText('Applicant').closest('dl');
  expect(details).toHaveStyle({ display: 'grid' });
  expect(details).toContainElement(screen.getByText('APP-35'));
  expect(details).toContainElement(screen.getByText('Document verification'));
  await user.click(screen.getByRole('button', { name: 'Resume Admission' }));
  expect(await screen.findByText('A reason is required')).toBeVisible();
  expect(submit).not.toHaveBeenCalled();
});

it('retains entered reason and actual server error after failure, then closes on successful retry', async () => {
  const user = userEvent.setup();
  const onSubmit = vi
    .fn()
    .mockResolvedValueOnce('The admission period is now closed.')
    .mockResolvedValueOnce(null);
  const onClose = vi.fn();
  render(<ApplicationResumeJourneyDialog {...props} onSubmit={onSubmit} onClose={onClose} />);
  await user.type(screen.getByRole('textbox', { name: 'Reason' }), 'Parent wants to continue');
  await user.click(screen.getByRole('button', { name: 'Resume Admission' }));
  expect(await screen.findByText('The admission period is now closed.')).toBeVisible();
  expect(screen.getByRole('textbox', { name: 'Reason' })).toHaveValue('Parent wants to continue');
  expect(onClose).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Resume Admission' }));
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
}, 15000);

it('shows the actual blocker and prevents resume while loading or blocked', () => {
  render(
    <ApplicationResumeJourneyDialog
      {...props}
      preview={{
        ...preview,
        canResume: false,
        blockers: ['The original stage could not be recovered.'],
      }}
    />
  );
  expect(screen.getByText('The original stage could not be recovered.')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Resume Admission' })).toBeDisabled();
});

it('locks reason and dismissal while saving', () => {
  render(<ApplicationResumeJourneyDialog {...props} saving />);
  expect(screen.getByRole('textbox', { name: 'Reason' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'close' })).toBeDisabled();
});

it('keeps the reason when staff keep editing and discards only after confirmation', async () => {
  const user = userEvent.setup();
  const onClose = vi.fn();
  render(<ApplicationResumeJourneyDialog {...props} onClose={onClose} />);
  await user.type(screen.getByRole('textbox', { name: 'Reason' }), 'Continue the saved journey');
  await user.click(screen.getByRole('button', { name: 'Cancel' }));
  await user.click(screen.getByRole('button', { name: 'Keep editing' }));
  expect(screen.getByRole('textbox', { name: 'Reason' })).toHaveValue('Continue the saved journey');
  expect(onClose).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Cancel' }));
  await user.click(screen.getByRole('button', { name: 'Discard changes' }));
  expect(onClose).toHaveBeenCalledOnce();
});
