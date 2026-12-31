import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { it, vi, expect, describe } from 'vitest';
import userEvent from '@testing-library/user-event';
import { setPermissions } from 'src/redux/auth/authSlice';
import { expectStudentErrorToast } from 'src/test/student-toast-test-fixture';
import { act, screen, within, waitFor, fireEvent } from '@testing-library/react';
import {
  documentPath,
  documentSummary,
  documentEvidence,
  documentStagePath,
} from 'src/redux/student/admissions/document-test-fixture';

import { ApplicationDocumentsPanel } from './application-documents-panel';
import { documentStage, renderDocumentUi } from './document-ui-test-fixture';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));

function reviewSummary() {
  return {
    ...documentSummary,
    requirements: [
      {
        ...documentSummary.requirements[0],
        status: 'pendingReview' as const,
        canAccept: true,
        canReview: true,
        // Metadata review must remain possible when a protected file is unavailable.
        evidence: [{ ...documentEvidence, canDownload: false }],
      },
    ],
  };
}

async function openReview() {
  renderDocumentUi(
    <ApplicationDocumentsPanel applicationId="application-1" stage={documentStage} layout="table" />
  );
  await userEvent.click(
    await screen.findByRole('button', { name: 'View Document For Birth certificate' })
  );
  return within(screen.getByRole('dialog'));
}

describe('document review commands', { timeout: 15000 }, () => {
  it('opens an uncollected requirement with the shared empty preview and collection action', async () => {
    mswServer.use(http.get(documentStagePath, () => HttpResponse.json(documentSummary)));
    const dialog = await openReview();
    expect(dialog.getByText('No Document Uploaded')).toBeVisible();
    expect(dialog.getByRole('button', { name: 'Upload Document' })).toBeEnabled();
    expect(dialog.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
    expect(dialog.queryByRole('button', { name: 'Reject' })).not.toBeInTheDocument();
  });

  it('shows approval request failures only as a toast and keeps the review open for retry', async () => {
    const summary = reviewSummary();
    let attempts = 0;
    const message = 'Document review is temporarily unavailable. Try again.';
    mswServer.use(
      http.get(documentStagePath, () => HttpResponse.json(summary)),
      http.post(`${documentPath}/evidence/evidence-1/review`, () => {
        attempts += 1;
        return attempts === 1
          ? HttpResponse.json({ detail: message }, { status: 503 })
          : HttpResponse.json(summary);
      })
    );
    const dialog = await openReview();
    const approve = dialog.getByRole('button', { name: 'Approve' });
    await userEvent.click(approve);
    await expectStudentErrorToast(message);
    expect(dialog.queryByText(message)).not.toBeInTheDocument();
    await waitFor(() => expect(approve).toBeEnabled());
    await userEvent.click(approve);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(attempts).toBe(2);
  });

  it('approves the pinned evidence with the existing concurrency contract and closes on success', async () => {
    const summary = reviewSummary();
    let submitted: unknown;
    let reads = 0;
    mswServer.use(
      http.get(documentStagePath, () => {
        reads += 1;
        return HttpResponse.json(summary);
      }),
      http.post(`${documentPath}/evidence/evidence-1/review`, async ({ request }) => {
        submitted = await request.json();
        return HttpResponse.json(summary);
      })
    );
    const dialog = await openReview();
    expect(dialog.queryByRole('textbox', { name: 'Notes' })).not.toBeInTheDocument();
    expect(dialog.queryByRole('textbox', { name: /Reason/i })).not.toBeInTheDocument();
    expect(dialog.getAllByRole('button', { name: /^close$/i })).toHaveLength(1);
    await userEvent.click(dialog.getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(submitted).toEqual({
      decision: 'accepted',
      concurrencyStamp: 'application-stamp',
    });
    await waitFor(() => expect(reads).toBe(2));
  });

  it('requires a rejection reason and retains it when review and background refresh fail', async () => {
    let failed = false;
    let reads = 0;
    let submitted: unknown;
    mswServer.use(
      http.get(documentStagePath, () => {
        reads += 1;
        return failed
          ? HttpResponse.json({ detail: 'Checklist temporarily unavailable' }, { status: 503 })
          : HttpResponse.json(reviewSummary());
      }),
      http.post(`${documentPath}/evidence/evidence-1/review`, async ({ request }) => {
        submitted = await request.json();
        failed = true;
        return HttpResponse.json(
          { detail: 'The evidence changed. Reopen this document before reviewing it.' },
          { status: 409 }
        );
      })
    );
    const preview = await openReview();
    await userEvent.click(preview.getByRole('button', { name: 'Reject' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Reject Document' }));
    expect(dialog.getByText('Birth certificate')).toBeVisible();
    expect(dialog.queryByText(/Explain what needs correcting/)).not.toBeInTheDocument();
    const reject = dialog.getByRole('button', { name: 'Reject' });
    expect(reject).toHaveClass('MuiButton-containedInherit');
    await userEvent.click(reject);
    expect(await dialog.findByText('Give a reason for this decision')).toBeVisible();
    expect(submitted).toBeUndefined();
    await userEvent.type(
      dialog.getByRole('textbox', { name: 'Rejection Reason' }),
      ' Replace blurred scan '
    );
    await userEvent.click(reject);
    const message = 'The evidence changed. Reopen this document before reviewing it.';
    await expectStudentErrorToast(message);
    expect(dialog.queryByText(message)).not.toBeInTheDocument();
    await waitFor(() => expect(reads).toBe(2));
    expect(dialog.getByRole('textbox', { name: 'Rejection Reason' })).toHaveValue(
      ' Replace blurred scan '
    );
    expect(within(reject).queryByRole('progressbar')).not.toBeInTheDocument();
    expect(submitted).toEqual({
      decision: 'rejected',
      concurrencyStamp: 'application-stamp',
      reason: 'Replace blurred scan',
    });
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
  });

  it('locks competing controls and dismissal while one review request is pending', async () => {
    let release: (() => void) | undefined;
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    let reviews = 0;
    mswServer.use(
      http.get(documentStagePath, () => HttpResponse.json(reviewSummary())),
      http.post(`${documentPath}/evidence/evidence-1/review`, async () => {
        reviews += 1;
        await pending;
        return HttpResponse.json(reviewSummary());
      })
    );
    const dialog = await openReview();
    const approve = dialog.getByRole('button', { name: 'Approve' });
    try {
      await userEvent.dblClick(approve);
      await waitFor(() => expect(reviews).toBe(1));
      expect(approve).toBeDisabled();
      expect(within(approve).getByRole('progressbar')).toBeInTheDocument();
      expect(dialog.queryByRole('textbox', { name: 'Notes' })).not.toBeInTheDocument();
      expect(dialog.getByRole('button', { name: 'close' })).toBeDisabled();
      expect(dialog.getByRole('button', { name: 'Reject' })).toBeDisabled();
      expect(dialog.queryByRole('button', { name: /History/ })).not.toBeInTheDocument();
      await userEvent.keyboard('{Escape}');
      fireEvent.click(approve);
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(reviews).toBe(1);
    } finally {
      release?.();
    }
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('does not replace the reviewed evidence/stamp after a checklist refresh', async () => {
    let summary = reviewSummary();
    let submitted: unknown;
    mswServer.use(
      http.get(documentStagePath, () => HttpResponse.json(summary)),
      http.post(`${documentPath}/evidence/evidence-1/review`, async ({ request }) => {
        submitted = await request.json();
        return HttpResponse.json(
          { detail: 'Refresh the changed evidence before reviewing it.' },
          { status: 409 }
        );
      })
    );
    const preview = await openReview();
    await userEvent.click(preview.getByRole('button', { name: 'Reject' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Reject Document' }));
    await userEvent.type(
      dialog.getByRole('textbox', { name: 'Rejection Reason' }),
      'Version one is unclear'
    );
    summary = {
      ...summary,
      concurrencyStamp: 'new-stamp',
      requirements: [
        {
          ...summary.requirements[0],
          evidence: [
            { ...documentEvidence, id: 'evidence-2', versionNumber: 2, canDownload: false },
          ],
        },
      ],
    };
    // The checklist stays mounted behind the dialog; a refresh must not silently retarget a decision.
    fireEvent.click(screen.getByRole('button', { name: 'Refresh', hidden: true }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Refresh', hidden: true })).toBeEnabled()
    );
    await userEvent.click(dialog.getByRole('button', { name: 'Reject' }));
    const message = 'Refresh the changed evidence before reviewing it.';
    await expectStudentErrorToast(message);
    expect(dialog.queryByText(message)).not.toBeInTheDocument();
    expect(submitted).toEqual({
      decision: 'rejected',
      concurrencyStamp: 'application-stamp',
      reason: 'Version one is unclear',
    });
    expect(screen.getByText('birth-certificate.pdf')).toBeInTheDocument();
  });

  it('returns to the same preview without a mutation when rejection is cancelled', async () => {
    let reviews = 0;
    mswServer.use(
      http.get(documentStagePath, () => HttpResponse.json(reviewSummary())),
      http.post(`${documentPath}/evidence/evidence-1/review`, () => {
        reviews += 1;
        return HttpResponse.json(reviewSummary());
      })
    );
    const preview = await openReview();
    const fileName = preview.getByText('birth-certificate.pdf');
    await userEvent.click(preview.getByRole('button', { name: 'Reject' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Reject Document' }));
    await userEvent.click(dialog.getByRole('button', { name: 'Cancel' }));
    expect(
      screen.getByRole('dialog', { name: 'Birth certificate · Document Review' })
    ).toBeVisible();
    expect(preview.getByText('birth-certificate.pdf')).toBe(fileName);
    expect(preview.getByRole('button', { name: 'Reject' })).toHaveFocus();
    expect(reviews).toBe(0);
    expect(preview.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('retains the upload draft and blocks submission when collection permission is removed', async () => {
    let uploads = 0;
    mswServer.use(
      http.get(documentStagePath, () => HttpResponse.json(documentSummary)),
      http.post(`${documentStagePath}/requirements/BIRTH_CERTIFICATE/upload`, () => {
        uploads += 1;
        return HttpResponse.json(documentSummary);
      })
    );
    const store = renderDocumentUi(
      <ApplicationDocumentsPanel
        applicationId="application-1"
        stage={documentStage}
        layout="table"
      />
    );
    await userEvent.click(
      await screen.findByRole('button', { name: 'Upload document for Birth certificate' })
    );
    const dialog = within(screen.getByRole('dialog'));
    const file = new File(['%PDF'], 'birth.pdf', { type: 'application/pdf' });
    fireEvent.change(dialog.getByRole('group', { name: 'Document' }).querySelector('input')!, {
      target: { files: [file] },
    });
    act(() => {
      store.dispatch(
        setPermissions([{ name: 'Students.Admissions.Documents.View', isGranted: true }])
      );
    });
    expect(dialog.getByRole('button', { name: 'Upload Document' })).toBeDisabled();
    fireEvent.submit(dialog.getByRole('button', { name: 'Upload Document' }).closest('form')!);
    const message = 'This action is no longer available. Refresh the checklist before continuing.';
    await expectStudentErrorToast(message);
    expect(dialog.queryByText(message)).not.toBeInTheDocument();
    expect(dialog.getByText('birth.pdf')).toBeVisible();
    expect(uploads).toBe(0);
  });
});
