import type { AdmissionApplication } from 'src/redux/student/admissions/admission-applications-api';

import { it, vi, expect } from 'vitest';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import userEvent from '@testing-library/user-event';
import { shikshaMitraToast } from 'src/components/toast';
import { screen, within, waitFor, fireEvent } from '@testing-library/react';

import { renderReviewUi } from './review-ui-test-fixture';
import { ApplicationDecisionCard } from '../application-detail/application-decision-card';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});
const application: AdmissionApplication = {
  id: 'application-1',
  applicationNumber: 'APP-TEST',
  applicantId: 'applicant-1',
  applicantName: 'Test applicant',
  admissionCycleId: 'cycle-1',
  admissionOfferingId: 'offering-1',
  status: 1,
  concurrencyStamp: 'stamp',
};
const path = '*/api/student/enrollment/admissions/applications/application-1';

it.each([3, 5] as const)(
  'retires decision emails in the compact decision workspace for status %i',
  async (status) => {
    mswServer.use(
      http.get(`${path}/decision-history`, () => HttpResponse.json([])),
      http.get(`${path}/family-notifications`, () =>
        HttpResponse.json({
          data: {
            canPrepareDecision: true,
            canPrepareDocumentReminder: false,
            decisionRecipient: 'Robin Parent',
          },
        })
      )
    );
    renderReviewUi(
      <ApplicationDecisionCard
        compact
        application={{ ...application, status }}
        journeyCompleted={false}
      />,
      ['Students.Admissions.Applications.View']
    );
    expect(
      screen.queryByRole('button', { name: 'Prepare Decision Email' })
    ).not.toBeInTheDocument();
  }
);

it.each([true, false])(
  'keeps the finalized view free of decision email and duplicate status controls (simplified=%s)',
  async (simplified) => {
    const notificationRequest = vi.fn();
    mswServer.use(
      http.get(`${path}/decision-history`, () => HttpResponse.json([])),
      http.get(`${path}/family-notifications`, () => {
        notificationRequest();
        return HttpResponse.json({
          data: { canPrepareDecision: true, decisionRecipient: 'Robin Parent' },
        });
      })
    );
    renderReviewUi(
      <ApplicationDecisionCard
        compact
        simplified={simplified}
        application={{ ...application, status: 11 }}
        journeyCompleted
        stageStatus={2}
      />,
      ['Students.Admissions.Applications.View']
    );
    expect(await screen.findByRole('heading', { name: 'Admission Finalized' })).toBeVisible();
    expect(screen.queryByText('Completed', { exact: true })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /decision email|back to applications/i })
    ).not.toBeInTheDocument();
    expect(notificationRequest).not.toHaveBeenCalled();
  }
);

it('records a reasoned rejection with the application concurrency token and no Review/Offer actions', async () => {
  let body: unknown;
  mswServer.use(
    http.get(`${path}/decision-history`, () => HttpResponse.json([])),
    http.post(`${path}/decision/reject`, async ({ request }) => {
      body = await request.json();
      return HttpResponse.json(application);
    })
  );
  const user = userEvent.setup();
  renderReviewUi(<ApplicationDecisionCard application={application} journeyCompleted={false} />, [
    'Students.Admissions.Applications.Add',
  ]);
  expect(screen.getByRole('button', { name: 'Approve' })).toBeEnabled();
  expect(screen.queryByRole('button', { name: /review|offer/i })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Reject' }));
  const dialog = within(screen.getByRole('dialog'));
  fireEvent.change(dialog.getByLabelText('Reason *'), {
    target: { value: 'The submitted evidence does not meet the criteria.' },
  });
  await user.click(dialog.getByRole('button', { name: 'Reject' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(body).toEqual({
    concurrencyStamp: 'stamp',
    reason: 'The submitted evidence does not meet the criteria.',
  });
});

it.each([true, false])(
  'offers finalization only for an approved completed journey (completed=%s)',
  (journeyCompleted) => {
    mswServer.use(
      http.get(`${path}/decision-history`, () => HttpResponse.json([])),
      http.get(`${path}/finalization-preview`, () =>
        HttpResponse.json({ canFinalize: true, items: [], possibleMatches: [] })
      )
    );
    renderReviewUi(
      <ApplicationDecisionCard
        application={{ ...application, status: 6 }}
        journeyCompleted={journeyCompleted}
      />,
      ['Students.Admissions.Applications.Add']
    );
    if (journeyCompleted)
      expect(screen.getByRole('button', { name: 'Finalize Admission' })).toBeEnabled();
    else
      expect(screen.queryByRole('button', { name: 'Finalize Admission' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Offer/i })).not.toBeInTheDocument();
  }
);

it('does not expose decisions or finalization without application manage permission', () => {
  mswServer.use(http.get(`${path}/decision-history`, () => HttpResponse.json([])));
  renderReviewUi(<ApplicationDecisionCard application={application} journeyCompleted />, [
    'Students.Admissions.Applications.View',
  ]);
  expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Finalize Admission' })).not.toBeInTheDocument();
});

it.each(['waitlist', 'reject'] as const)(
  'records inline %s through the existing API contract',
  async (action) => {
    const requests: unknown[] = [];
    mswServer.use(
      http.get(`${path}/decision-history`, () => HttpResponse.json([])),
      http.post(`${path}/decision/${action}`, async ({ request }) => {
        requests.push(await request.json());
        return HttpResponse.json({ ...application, status: action === 'reject' ? 3 : 5 });
      })
    );
    renderReviewUi(
      <ApplicationDecisionCard
        compact
        simplified={false}
        application={application}
        journeyCompleted={false}
      />,
      ['Students.Admissions.Applications.Add']
    );
    fireEvent.click(
      screen.getByRole('radio', { name: action === 'reject' ? 'Reject' : 'Waitlist' })
    );
    expect(requests).toEqual([]);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox', { name: 'Reason' }), {
      target: { value: '  School review reason  ' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Record Decision' }));
    await waitFor(() =>
      expect(requests).toEqual([{ concurrencyStamp: 'stamp', reason: 'School review reason' }])
    );
    await waitFor(() => expect(screen.queryByRole('textbox')).not.toBeInTheDocument());
  }
);

it('reconsiders a rejected application only with a reason and retains its rejection history', async () => {
  const reconsider = vi.fn();
  const errorToast = vi.spyOn(shikshaMitraToast, 'error');
  const warningToast = vi.spyOn(shikshaMitraToast, 'warning');
  const reason = 'Previously rejected';
  mswServer.use(
    http.get(path, () => HttpResponse.json({ ...application, status: 3, concurrencyStamp: 'latest' })),
    http.get(`${path}/decision-history`, () =>
      HttpResponse.json([{ id: 'old', status: 3, reason, occurredAt: '2026-12-22T03:00:00Z' }])
    ),
    http.post(`${path}/reconsider`, async ({ request }) => {
      reconsider(await request.json());
      if (reconsider.mock.calls.length === 1) {
        return HttpResponse.json({ detail: 'The requested resource was not found.' }, { status: 404 });
      }
      return HttpResponse.json({ ...application, status: 1 });
    })
  );
  const user = userEvent.setup();
  renderReviewUi(
    <ApplicationDecisionCard
      compact
      application={{ ...application, status: 3, decisionReason: reason }}
      journeyCompleted={false}
    />,
    ['Students.Admissions.Applications.Add']
  );
  expect(await screen.findByText(reason)).toBeVisible();
  expect(screen.getAllByText(reason)).toHaveLength(1);
  expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Reconsider Admission' }));
  const dialog = within(screen.getByRole('dialog'));
  await user.click(dialog.getByRole('button', { name: 'Reconsider Admission' }));
  expect(reconsider).not.toHaveBeenCalled();
  fireEvent.change(dialog.getByLabelText('Reason *'), {
    target: { value: '  New evidence provided  ' },
  });
  await user.click(dialog.getByRole('button', { name: 'Reconsider Admission' }));
  await waitFor(() =>
    expect(reconsider).toHaveBeenCalledWith({
      reason: 'New evidence provided',
      concurrencyStamp: 'stamp',
    })
  );
  await waitFor(() => expect(errorToast).toHaveBeenCalledOnce());
  expect(errorToast).toHaveBeenCalledWith({ message: 'The requested resource was not found.' });
  expect(warningToast).not.toHaveBeenCalled();
  expect(dialog.getByLabelText('Reason *')).toHaveValue('  New evidence provided  ');
  expect(dialog.queryByText(/Unable to confirm the decision/)).not.toBeInTheDocument();
  expect(dialog.queryByRole('button', { name: /Reload Latest/i })).not.toBeInTheDocument();
  await waitFor(() => expect(dialog.getByRole('button', { name: 'Reconsider Admission' })).toBeEnabled());
  await user.click(dialog.getByRole('button', { name: 'Reconsider Admission' }));
  await waitFor(() => expect(reconsider).toHaveBeenLastCalledWith({
    reason: 'New evidence provided',
    concurrencyStamp: 'latest',
  }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(errorToast).toHaveBeenCalledOnce();
});
