import type { AdmissionCycle } from 'src/redux/student/admissions/admission-cycles-api';

import { vi, it, expect } from 'vitest';
import userEvent from '@testing-library/user-event';
import { screen, waitFor, fireEvent } from '@testing-library/react';

import { renderDocumentUi } from './document-verification/document-ui-test-fixture';
import { AdmissionCycleConfigurationDialog } from './admission-cycle-configuration-dialog';

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
const academicYears = [
  {
    id: 'year',
    name: '2026�27',
    startDate: '2026-04-01',
    endDate: '2027-03-31',
    creationTime: '2026-01-01',
    creatorId: 'staff',
    lastModificationTime: '2026-01-01',
    lastModifierId: 'staff',
  },
];
const cycle: AdmissionCycle = {
  id: 'cycle',
  name: 'Annual intake',
  code: 'INTAKE',
  academicYearId: 'year',
  academicYearName: '2026�27',
  startDate: '2026-04-01',
  endDate: '2027-03-31',
  status: 0,
  windowStatus: 1,
  isAcceptingApplications: false,
  linkedOfferingCount: 0,
  activeOfferingCount: 0,
  applicationCount: 0,
  concurrencyStamp: 'saved-stamp',
  scheduledPublishAt: '2028-01-01T09:00',
  scheduledCloseAt: '2028-02-01T17:00',
};
it('uses sentence-case clone fields and submits the existing generated-code clone contract', async () => {
  const user = userEvent.setup();
  const onConfirm = vi.fn().mockResolvedValue(undefined);
  renderDocumentUi(
    <AdmissionCycleConfigurationDialog
      mode="clone"
      cycle={cycle}
      academicYears={academicYears}
      busy={false}
      onClose={vi.fn()}
      onConfirm={onConfirm}
    />
  );
  expect(screen.getByRole('textbox', { name: 'Cycle name' })).toBeVisible();
  expect(screen.getByRole('textbox', { name: 'Description' })).toBeVisible();
  expect(screen.getByRole('heading', { name: 'Cycle Configuration' })).toBeVisible();
  const copyNotice = screen.getByRole('alert');
  expect(copyNotice).toHaveTextContent(
    'The copy is created as a draft. Offerings and applications are not copied.'
  );
  expect(copyNotice.querySelector('.MuiAlert-icon')).toBeInTheDocument();
  expect(copyNotice).toContainElement(
    screen.getByRole('button', { name: 'Dismiss copy information' })
  );
  await user.click(screen.getByRole('button', { name: 'Dismiss copy information' }));
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Submit' }));
  await waitFor(() =>
    expect(onConfirm).toHaveBeenCalledWith(
      expect.objectContaining({
        sourceCycleId: 'cycle',
        code: '',
        academicYearId: 'year',
        startDate: '2026-04-01',
        endDate: '2027-03-31',
      })
    )
  );
});
it('revises the closing date while retaining the original opening date and required reason', async () => {
  const user = userEvent.setup();
  const onConfirm = vi.fn().mockResolvedValue(undefined);
  renderDocumentUi(
    <AdmissionCycleConfigurationDialog
      mode="window"
      cycle={cycle}
      academicYears={academicYears}
      busy={false}
      onClose={vi.fn()}
      onConfirm={onConfirm}
    />
  );
  expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
  const reason = screen.getByRole('textbox', { name: 'Reason for revising the window' });
  expect(reason.closest('form')).toHaveAttribute('novalidate');
  await user.click(
    screen.getByRole('group', { name: 'Applications close' }).querySelector('button')!
  );
  await user.click(screen.getByRole('gridcell', { name: /^30$/ }));
  await user.type(reason, 'Extend the intake window');
  fireEvent.submit(reason.closest('form')!);
  await waitFor(() =>
    expect(onConfirm).toHaveBeenCalledWith({
      concurrencyStamp: 'saved-stamp',
      startDate: '2026-04-01',
      endDate: '2027-03-30',
      reason: 'Extend the intake window',
    })
  );
});
it('accepts backdating both dates to the same day and keeps the reason required', async () => {
  const user = userEvent.setup();
  const onConfirm = vi.fn().mockResolvedValue(undefined);
  renderDocumentUi(
    <AdmissionCycleConfigurationDialog
      mode="window"
      cycle={{ ...cycle, status: 1, startDate: '2020-12-09', endDate: '2020-12-31' }}
      academicYears={academicYears}
      busy={false}
      onClose={vi.fn()}
      onConfirm={onConfirm}
    />
  );

  await user.click(
    screen.getByRole('group', { name: 'Applications open' }).querySelector('button')!
  );
  const earlierOpeningDay = screen.getByRole('gridcell', { name: /^8$/ });
  expect(earlierOpeningDay).toBeEnabled();
  await user.click(earlierOpeningDay);

  await user.click(
    screen.getByRole('group', { name: 'Applications close' }).querySelector('button')!
  );
  expect(screen.getByRole('gridcell', { name: /^7$/ })).toBeDisabled();
  await user.click(screen.getByRole('gridcell', { name: /^8$/ }));

  const submit = screen.getByRole('button', { name: 'Submit' });
  expect(submit).toBeDisabled();
  await user.type(
    screen.getByRole('textbox', { name: 'Reason for revising the window' }),
    '  Correct the recorded dates  '
  );
  expect(submit).toBeEnabled();
  await user.click(submit);
  expect(onConfirm).toHaveBeenCalledWith({
    concurrencyStamp: 'saved-stamp',
    startDate: '2020-12-08',
    endDate: '2020-12-08',
    reason: 'Correct the recorded dates',
  });
});
it('keeps scheduled instant payloads and sentence-case scheduling labels', async () => {
  const user = userEvent.setup();
  const onConfirm = vi.fn().mockResolvedValue(undefined);
  renderDocumentUi(
    <AdmissionCycleConfigurationDialog
      mode="schedule"
      cycle={cycle}
      academicYears={academicYears}
      busy={false}
      onClose={vi.fn()}
      onConfirm={onConfirm}
    />
  );
  expect(screen.getByText('Publish at', { selector: 'label' })).toBeVisible();
  expect(screen.getByText('Close at', { selector: 'label' })).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Submit' }));
  await waitFor(() =>
    expect(onConfirm).toHaveBeenCalledWith(
      expect.objectContaining({
        concurrencyStamp: 'saved-stamp',
        publishAt: expect.stringMatching(/^2028-01-01T/),
        closeAt: expect.stringMatching(/^2028-02-01T/),
      })
    )
  );
});
