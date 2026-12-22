import type { AdmissionApplication } from 'src/redux/student/admissions/admission-applications-api';

import { it, vi, expect } from 'vitest';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import userEvent from '@testing-library/user-event';
import { shikshaMitraToast } from 'src/components/toast';
import { screen, within, waitFor, fireEvent } from '@testing-library/react';
import { reviewSummary } from 'src/redux/student/admissions/review-test-fixture';

import { renderReviewUi } from './review-ui-test-fixture';
import { ApplicationDecisionCard } from '../application-detail/application-decision-card';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});
const path = '*/api/student/enrollment/admissions/applications/application-1';
const application: AdmissionApplication = {
  id: 'application-1',
  applicationNumber: 'APP-TEST',
  applicantId: 'applicant-1',
  applicantName: 'Test applicant',
  admissionCycleId: 'cycle-1',
  admissionOfferingId: 'offering-1',
  status: 1,
  concurrencyStamp: 'old-stamp',
  reviewDecision: { ...reviewSummary.decision, canReject: true },
};

it.each([true, false])(
  'shows one error toast and checks the latest application on an explicit retry (still allowed: %s)',
  async (stillAllowed) => {
    let reloads = 0;
    const errorToast = vi.spyOn(shikshaMitraToast, 'error');
    const warningToast = vi.spyOn(shikshaMitraToast, 'warning');
    const bodies: { concurrencyStamp: string; reason: string }[] = [];
    mswServer.use(
      http.get(`${path}/decision-history`, () => HttpResponse.json([])),
      http.get(path, () => {
        reloads += 1;
        return HttpResponse.json({
          data: {
            ...application,
            concurrencyStamp: 'fresh-stamp',
            status: stillAllowed ? 1 : 11,
          },
        });
      }),
      http.post(`${path}/decision/reject`, async ({ request }) => {
        const body = (await request.json()) as { concurrencyStamp: string; reason: string };
        bodies.push(body);
        return body.concurrencyStamp === 'old-stamp'
          ? HttpResponse.json({ error: { message: 'Application changed.' } }, { status: 409 })
          : HttpResponse.json(application);
      })
    );
    const user = userEvent.setup();
    renderReviewUi(<ApplicationDecisionCard application={application} journeyCompleted={false} />, [
      'Students.Admissions.Applications.Add',
    ]);
    await user.click(screen.getByRole('button', { name: 'Reject' }));
    const dialog = within(screen.getByRole('dialog'));
    expect(
      dialog.queryByText('This decision is recorded in the application history.')
    ).not.toBeInTheDocument();
    await user.hover(dialog.getByRole('button', { name: 'Reject Application information' }));
    expect(await screen.findByRole('tooltip')).toHaveTextContent(
      'This decision is recorded in the application history.'
    );
    await user.unhover(dialog.getByRole('button', { name: 'Reject Application information' }));
    fireEvent.change(dialog.getByLabelText('Reason *'), {
      target: { value: 'Original decision reason.' },
    });
    await user.click(dialog.getByRole('button', { name: 'Reject' }));
    await waitFor(() => expect(errorToast).toHaveBeenCalledOnce());
    expect(dialog.getByLabelText('Reason *')).toHaveValue('Original decision reason.');
    expect(warningToast).not.toHaveBeenCalled();
    expect(dialog.queryByText(/Unable to confirm the decision/)).not.toBeInTheDocument();
    expect(dialog.queryByRole('button', { name: 'Reload Latest application' })).not.toBeInTheDocument();
    expect(reloads).toBe(0);
    await waitFor(() => expect(dialog.getByRole('button', { name: 'Reject' })).toBeEnabled());
    await user.click(dialog.getByRole('button', { name: 'Reject' }));
    // A successful write also invalidates the application cache and may trigger another GET.
    await waitFor(() => expect(reloads).toBeGreaterThanOrEqual(1));
    if (!stillAllowed) {
      await waitFor(() => expect(dialog.getByRole('button', { name: 'Reject' })).toBeDisabled());
      expect(dialog.getByLabelText('Reason *')).toHaveValue('Original decision reason.');
      expect(bodies).toHaveLength(1);
      return;
    }
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(bodies).toEqual([
      { concurrencyStamp: 'old-stamp', reason: 'Original decision reason.' },
      { concurrencyStamp: 'fresh-stamp', reason: 'Original decision reason.' },
    ]);
  },
  20000
);
