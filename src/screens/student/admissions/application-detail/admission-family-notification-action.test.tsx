import { Provider } from 'react-redux';
import { it, vi, expect } from 'vitest';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import userEvent from '@testing-library/user-event';
import { render, screen, within, waitFor } from '@testing-library/react';
import { createDocumentTestStore } from 'src/redux/student/admissions/document-test-fixture';

import { AdmissionFamilyNotificationAction } from './admission-family-notification-action';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});
vi.mock('src/components/iconify', () => ({ Iconify: () => <span /> }));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { success: vi.fn(), error: vi.fn(), dismiss: vi.fn() },
}));

const path = '*/api/student/enrollment/admissions/applications/application-1/family-notifications';
const campaignPath = '*/api/communication/campaigns/campaign-1';

function renderAction(kind: 'document-reminder') {
  mswServer.use(http.get('*/api/auth/session', () => HttpResponse.json(null)));
  return render(
    <Provider store={createDocumentTestStore()}>
      <AdmissionFamilyNotificationAction
        applicationId="application-1"
        concurrencyStamp="application-stamp"
        kind={kind}
      />
    </Provider>
  );
}

it('prepares a document reminder to the saved recipient only after explicit confirmation', async () => {
  let documentReminderCampaign: { campaignId: string; status: string } | undefined;
  const prepare = vi.fn();
  const publish = vi.fn();
  mswServer.use(
    http.get(path, () =>
      HttpResponse.json({
        data: {
          canPrepareDocumentReminder: true,
          documentReminderRecipient: 'Robin Parent',
          documentReminderCampaign,
        },
      })
    ),
    http.post(`${path}/document-reminder`, async ({ request }) => {
      prepare(await request.json());
      documentReminderCampaign = { campaignId: 'campaign-1', status: 'Draft' };
      return HttpResponse.json({ data: documentReminderCampaign });
    }),
    http.put(`${campaignPath}/publish`, () => {
      publish();
      return HttpResponse.json({ status: 4 });
    })
  );

  const user = userEvent.setup();
  renderAction('document-reminder');
  await user.click(await screen.findByRole('button', { name: 'Prepare Document Reminder' }));
  const dialog = within(screen.getByRole('dialog'));
  expect(dialog.getByText('Robin Parent')).toBeVisible();
  expect(prepare).not.toHaveBeenCalled();
  await user.click(dialog.getByRole('button', { name: 'Prepare Document Reminder' }));
  expect(await screen.findByRole('button', { name: 'Review Document Reminder' })).toBeEnabled();
  expect(screen.getByText('Draft')).toBeVisible();
  expect(prepare).toHaveBeenCalledOnce();
  expect(prepare).toHaveBeenCalledWith({
    concurrencyStamp: 'application-stamp',
    idempotencyKey: expect.stringMatching(/^[\da-f-]+$/i),
  });
  expect(publish).not.toHaveBeenCalled();
});

it('reviews the exact saved reminder and confirms approval and delivery separately', async () => {
  let status = 'PendingApproval';
  const approve = vi.fn();
  const publish = vi.fn();
  mswServer.use(
    http.get(path, () =>
      HttpResponse.json({
        data: {
          canPrepareDocumentReminder: true,
          canApprove: true,
          canPublish: true,
          documentReminderRecipient: 'Robin Parent',
          documentReminderCampaign: {
            campaignId: 'campaign-1',
            status,
            subject: 'Outstanding documents',
            body: 'Please upload the birth certificate.',
          },
        },
      })
    ),
    http.put(`${campaignPath}/approve`, async ({ request }) => {
      approve(await request.json());
      status = 'Approved';
      return HttpResponse.json({ status: 2 });
    }),
    http.put(`${campaignPath}/publish`, async ({ request }) => {
      publish(await request.text());
      status = 'Queued';
      return HttpResponse.json({ status: 4 });
    })
  );

  const user = userEvent.setup();
  renderAction('document-reminder');
  expect(await screen.findByText('Pending Approval')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Review Document Reminder' }));
  const review = within(screen.getByRole('dialog'));
  expect(review.getByText('Outstanding documents')).toBeVisible();
  expect(review.getByText('Please upload the birth certificate.')).toBeVisible();
  expect(review.queryByRole('button', { name: 'Send Email' })).not.toBeInTheDocument();
  expect(approve).not.toHaveBeenCalled();
  const approveButton = review.getByRole('button', { name: 'Approve Email' });
  await waitFor(() => expect(approveButton).toBeEnabled());
  await user.click(approveButton);
  expect(await screen.findByText('Approved')).toBeVisible();
  expect(approve).toHaveBeenCalledWith({});
  expect(publish).not.toHaveBeenCalled();

  await user.click(screen.getByRole('button', { name: 'Review Document Reminder' }));
  const send = within(screen.getByRole('dialog'));
  const sendButton = send.getByRole('button', { name: 'Send Email' });
  await waitFor(() => expect(sendButton).toBeEnabled());
  await user.click(sendButton);
  expect(await screen.findByText('Queued')).toBeVisible();
  expect(publish).toHaveBeenCalledWith('');
});

it('hides preparation when the server says the saved recipient is unavailable', async () => {
  const context = vi.fn();
  mswServer.use(
    http.get(path, () => {
      context();
      return HttpResponse.json({
        data: { canPrepareDocumentReminder: false },
      });
    })
  );
  renderAction('document-reminder');
  await waitFor(() => expect(context).toHaveBeenCalledOnce());
  expect(
    screen.queryByRole('button', { name: 'Prepare Document Reminder' })
  ).not.toBeInTheDocument();
});

it('offers an inline retry when the family email context fails to load', async () => {
  let requests = 0;
  mswServer.use(
    http.get(path, () => {
      requests += 1;
      if (requests === 1) return HttpResponse.json({}, { status: 500 });
      return HttpResponse.json({
        data: {
          canPrepareDocumentReminder: true,
          documentReminderRecipient: 'Robin Parent',
        },
      });
    })
  );
  renderAction('document-reminder');
  const feedback = within(await screen.findByRole('alert', { name: 'Document reminder details' }));
  expect(feedback.getByText('Could not load the document reminder details.')).toBeVisible();
  expect(
    screen.queryByRole('button', { name: 'Prepare Document Reminder' })
  ).not.toBeInTheDocument();
  await userEvent.setup().click(feedback.getByRole('button', { name: 'Retry' }));
  expect(await screen.findByRole('button', { name: 'Prepare Document Reminder' })).toBeEnabled();
  expect(
    screen.queryByRole('alert', { name: 'Document reminder details' })
  ).not.toBeInTheDocument();
});

it('requests approval after the school begins requiring it for an existing decision draft', async () => {
  let status = 'Draft';
  let requiresApproval = false;
  const publish = vi.fn();
  const submit = vi.fn();
  mswServer.use(
    http.get(path, () =>
      HttpResponse.json({
        data: {
          concurrencyStamp: 'saved-stamp',
          canPrepareDocumentReminder: true,
          canApprove: true,
          canPublish: true,
          documentReminderRecipient: 'Robin Parent',
          documentReminderCampaign: {
            campaignId: 'campaign-1',
            status,
            requiresApproval,
            subject: 'Admission decision',
            body: 'The application has been approved.',
          },
        },
      })
    ),
    http.put(`${campaignPath}/publish`, () => {
      publish();
      requiresApproval = true;
      return HttpResponse.json({ detail: 'Approval required.' }, { status: 409 });
    }),
    http.put(`${campaignPath}/submit-for-approval`, () => {
      submit();
      status = 'PendingApproval';
      return HttpResponse.json({ status: 1 });
    })
  );
  const user = userEvent.setup();
  renderAction('document-reminder');
  await user.click(await screen.findByRole('button', { name: 'Review Document Reminder' }));
  const dialog = within(screen.getByRole('dialog'));
  const send = dialog.getByRole('button', { name: 'Send Email' });
  await waitFor(() => expect(send).toBeEnabled());
  await user.click(send);
  expect(
    await dialog.findByText(
      'Email details changed. Close this window and review the latest information.'
    )
  ).toBeVisible();
  expect(publish).toHaveBeenCalledOnce();
  await user.click(dialog.getByRole('button', { name: 'Close' }));
  await user.click(screen.getByRole('button', { name: 'Review Document Reminder' }));
  const review = within(screen.getByRole('dialog'));
  expect(review.queryByRole('button', { name: 'Send Email' })).not.toBeInTheDocument();
  const request = review.getByRole('button', { name: 'Request Approval' });
  await waitFor(() => expect(request).toBeEnabled());
  await user.click(request);
  expect(await screen.findByText('Pending Approval')).toBeVisible();
  expect(submit).toHaveBeenCalledOnce();
  expect(publish).toHaveBeenCalledOnce();
});

it('prepares a new draft for a confirmed failed reminder without sending it', async () => {
  const card = { campaignId: 'campaign-1', status: 'Failed', canRetry: true };
  const body = { subject: 'Outstanding documents', body: 'Please upload the birth certificate.' };
  const prepare = vi.fn();
  const publish = vi.fn();
  mswServer.use(
    http.get(path, () =>
      HttpResponse.json({
        data: {
          concurrencyStamp: 'saved-stamp',

          canPrepareDocumentReminder: true,
          canPublish: true,
          documentReminderRecipient: 'Robin Parent',
          documentReminderCampaign: { ...card, ...body },
        },
      })
    ),
    http.post(`${path}/document-reminder`, async ({ request }) => {
      prepare(await request.json());
      card.campaignId = 'campaign-2';
      card.status = 'Draft';
      card.canRetry = false;
      return HttpResponse.json({ data: { ...card, ...body } });
    }),
    http.put(`${campaignPath}/publish`, () => {
      publish();
      return HttpResponse.json({ status: 4 });
    })
  );
  const user = userEvent.setup();
  renderAction('document-reminder');
  await user.click(await screen.findByRole('button', { name: 'Review Document Reminder' }));
  const dialog = within(screen.getByRole('dialog'));
  expect(dialog.getByText(body.subject)).toBeVisible();
  expect(dialog.queryByRole('button', { name: 'Send Email' })).not.toBeInTheDocument();
  const retry = dialog.getByRole('button', { name: 'Prepare Retry' });
  await waitFor(() => expect(retry).toBeEnabled());
  expect(prepare).not.toHaveBeenCalled();
  await user.click(retry);
  expect(await screen.findByText('Draft')).toBeVisible();
  expect(prepare).toHaveBeenCalledWith({
    concurrencyStamp: 'saved-stamp',
    idempotencyKey: expect.stringMatching(/^[\da-f-]+$/i),
    retryCampaignId: 'campaign-1',
  });
  expect(publish).not.toHaveBeenCalled();
});

it('reuses the reviewed stamp and idempotency key after an uncertain preparation', async () => {
  let documentReminderCampaign: { campaignId: string; status: string } | undefined;
  const requests: unknown[] = [];
  mswServer.use(
    http.get(path, () =>
      HttpResponse.json({
        data: {
          concurrencyStamp: 'saved-stamp',

          canPrepareDocumentReminder: true,
          documentReminderRecipient: 'Robin Parent',
          documentReminderCampaign,
        },
      })
    ),
    http.post(`${path}/document-reminder`, async ({ request }) => {
      requests.push(await request.json());
      if (requests.length === 1) return HttpResponse.error();
      documentReminderCampaign = { campaignId: 'campaign-1', status: 'Draft' };
      return HttpResponse.json({ data: documentReminderCampaign });
    })
  );
  const user = userEvent.setup();
  renderAction('document-reminder');
  await user.click(await screen.findByRole('button', { name: 'Prepare Document Reminder' }));
  const confirm = within(screen.getByRole('dialog')).getByRole('button', {
    name: 'Prepare Document Reminder',
  });
  await user.click(confirm);
  await waitFor(() => expect(requests).toHaveLength(1));
  await waitFor(() => expect(confirm).toBeEnabled());
  await user.click(confirm);
  expect(await screen.findByRole('button', { name: 'Review Document Reminder' })).toBeEnabled();
  expect(requests).toEqual([
    { concurrencyStamp: 'saved-stamp', idempotencyKey: expect.any(String) },
    requests[0],
  ]);
});
