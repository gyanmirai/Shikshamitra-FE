import type { ApplicationDocumentVerification } from 'src/redux/student/admissions/admission-document-types';

import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import userEvent from '@testing-library/user-event';
import { it, vi, expect, describe, beforeEach } from 'vitest';
import { screen, within, waitFor, fireEvent } from '@testing-library/react';
import {
  documentPath,
  documentSummary,
  documentEvidence,
  documentStagePath,
} from 'src/redux/student/admissions/document-test-fixture';

import { ApplicationDocuments } from './application-documents';
import { ApplicationDocumentsPanel } from './application-documents-panel';
import { documentStage, renderDocumentUi } from './document-ui-test-fixture';
import { getDocumentTableFile, getDocumentTableFormat } from './document-table-model';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});

beforeEach(() => {
  mswServer.use(
    http.get(
      '*/api/student/enrollment/admissions/document-verification/evidence/evidence-1/download',
      () => new HttpResponse(null, { status: 403 })
    )
  );
});

function stubDocumentUrls(objectUrl: string) {
  const createObjectURL = vi.fn(() => objectUrl);
  const revokeObjectURL = vi.fn();
  vi.stubGlobal(
    'URL',
    class extends URL {
      static createObjectURL = createObjectURL;

      static revokeObjectURL = revokeObjectURL;
    }
  );
  return { createObjectURL, revokeObjectURL };
}

function renderTable(
  summary = documentSummary,
  permissions = ['View', 'Add', 'Delete'],
  historical = false,
  disabled = false
) {
  mswServer.use(http.get(documentStagePath, () => HttpResponse.json(summary)));
  renderDocumentUi(
    <ApplicationDocumentsPanel
      applicationId="application-1"
      stage={documentStage}
      layout="table"
      historical={historical}
      disabled={disabled}
    />,
    permissions
  );
}

function reviewedSummary(): ApplicationDocumentVerification {
  return {
    ...documentSummary,
    requirements: [
      {
        ...documentSummary.requirements[0],
        status: 'pendingReview',
        canAccept: false,
        canReview: true,
        canRecordOriginal: true,
        evidence: [
          documentEvidence,
          {
            ...documentEvidence,
            id: 'original-2',
            versionNumber: 2,
            kind: 'original',
            fileName: undefined,
            canDownload: false,
            originalSeen: true,
          },
        ],
      },
    ],
  };
}

async function openHistory() {
  const name = 'History for Birth certificate';
  const direct = screen.queryByRole('button', { name });
  if (direct) {
    await userEvent.click(direct);
  } else {
    await userEvent.click(screen.getByRole('button', { name: 'More Actions For Birth certificate' }));
    await userEvent.click(await screen.findByRole('menuitem', { name }));
  }
}

describe('admission document table', { timeout: 15000 }, () => {
  it('records physical receipt for an upload-only requirement without approving the copy', async () => {
    const requirement = {
      ...documentSummary.requirements[0],
      canRecordPhysicalReceipt: true,
      status: 'pendingReview' as const,
      evidence: [documentEvidence],
    };
    let summary: ApplicationDocumentVerification = {
      ...documentSummary,
      requirements: [requirement],
    };
    const receive = vi.fn();
    renderTable(summary);
    mswServer.use(
      http.get(documentStagePath, () => HttpResponse.json(summary)),
      http.post(`${documentStagePath}/requirements/BIRTH_CERTIFICATE/physical-receipt`, async ({ request }) => {
        receive(await request.json());
        summary = {
          ...summary,
          concurrencyStamp: 'updated-stamp',
          requirements: [{
            ...requirement,
            canRecordPhysicalReceipt: false,
            physicalReceipt: { receivedAt: '2026-12-09T06:00:00Z', receivedByName: 'Office Admin' },
          }],
        };
        return HttpResponse.json(summary);
      })
    );
    await screen.findByText('Not received');
    fireEvent.click(screen.getByRole('button', { name: 'Mark physical copy received' }));
    const confirm = await screen.findByRole('dialog', { name: 'Mark Physical Copy Received' });
    fireEvent.click(within(confirm).getByRole('button', { name: 'Mark received' }));
    const table = await screen.findByRole('table', { name: 'Document Requirements table' });
    expect(await within(table).findByText('Received', { exact: true })).toBeVisible();
    expect(within(table).getByText('Pending Review')).toBeVisible();
    expect(receive).toHaveBeenCalledExactlyOnceWith({ concurrencyStamp: 'application-stamp' });
    await openHistory();
    const history = await screen.findByRole('dialog', { name: 'Birth certificate · History' });
    expect(within(history).getByText('Physical copy received')).toBeVisible();
    expect(within(history).getByText(/Office Admin/)).toBeVisible();
  });

  it('allows history on a receipt-only row and keeps historical and view-only rows read-only', async () => {
    const requirement = {
      ...documentSummary.requirements[0],
      canRecordPhysicalReceipt: true,
      physicalReceipt: { receivedAt: '2026-12-09T06:00:00Z', receivedByName: 'Office Admin' },
    };
    renderTable({ ...documentSummary, requirements: [requirement] }, ['View'], true);
    expect(await screen.findByText('Received', { exact: true })).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'View Document For Birth certificate' }));
    const preview = await screen.findByRole('dialog', { name: 'Birth certificate · Document Review' });
    expect(within(preview).getByText('No Document Uploaded')).toBeVisible();
    expect(within(preview).queryByRole('button', { name: 'Upload Document' })).not.toBeInTheDocument();
    await userEvent.click(within(preview).getByRole('button', { name: /^close$/i }));
    expect(screen.queryByRole('button', { name: 'Mark physical copy received' })).not.toBeInTheDocument();
    await openHistory();
    expect(await screen.findByText('Physical copy received')).toBeVisible();
  });

  it('keeps upcoming document guidance on the affected row', async () => {
    const notice =
      'Documents can be prepared now. Continue admission from the current journey stage.';
    const evidence = 'Birth certificate: provide the required evidence.';
    const mapping =
      'The mapped document type is unavailable. Existing evidence history remains available.';
    renderTable({
      ...documentSummary,
      isActive: false,
      blockers: [evidence, notice],
      requirements: [{ ...documentSummary.requirements[0], blockers: [evidence, mapping] }],
    });
    const row = within(await screen.findByRole('row', { name: /Birth certificate/ }));
    expect(row.getByText('Missing')).toBeVisible();
    expect(row.getByText('Provide the required evidence.')).toBeVisible();
    expect(row.getByText(mapping)).toBeVisible();
    expect(screen.queryByText(evidence)).not.toBeInTheDocument();
    expect(screen.queryByText(notice)).not.toBeInTheDocument();
  });

  it('shows pending requirements honestly when the workflow allows onboarding deferral', async () => {
    mswServer.use(
      http.get(documentStagePath, () =>
        HttpResponse.json({ ...documentSummary, canComplete: true })
      )
    );
    renderDocumentUi(
      <ApplicationDocumentsPanel
        applicationId="application-1"
        stage={documentStage}
        layout="table"
        canAdvance
        onComplete={vi.fn()}
      />
    );
    await screen.findByRole('table');
    expect(screen.queryByText('Birth Certificate is Required.')).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Complete These pending Documents in Student Onboarding/)
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('progressbar', { name: 'Required Document Progress' })
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Document verification help' })).not.toBeInTheDocument();
    const continueButton = screen.getByRole('button', { name: 'Continue' });
    expect(continueButton).toBeEnabled();
    expect(continueButton).toHaveAccessibleDescription(
      'Verify required document evidence in Student Onboarding before activation.'
    );
    expect(screen.queryByText(/Document Requirements are Complete/)).not.toBeInTheDocument();
  });

  it('shows completion only after document blockers are resolved', async () => {
    renderTable({
      ...documentSummary,
      canComplete: true,
      blockers: [],
      requirements: [{ ...documentSummary.requirements[0], status: 'accepted' }],
    });
    await screen.findByRole('table');
    expect(screen.queryByText(/Document Requirements are Complete/)).not.toBeInTheDocument();
    expect(within(screen.getByRole('table')).getByText('Accepted')).toBeVisible();
    expect(screen.queryByText(/Complete These pending Documents/)).not.toBeInTheDocument();
  });

  it('opens upload directly from the table and allows viewing a missing requirement', async () => {
    renderTable();
    const view = await screen.findByRole('button', { name: 'View Document For Birth certificate' });
    const table = screen.getByRole('table');
    ['Document Name', 'Format', 'Status', 'Actions'].forEach((name) =>
      expect(within(table).getByText(name)).toBeInTheDocument()
    );
    expect(within(table).queryByText('Accepted: PDF')).not.toBeInTheDocument();
    expect(within(table).getByText('Missing')).toBeInTheDocument();
    expect(view).toBeEnabled();
    expect(view).toHaveTextContent('');
    const upload = screen.getByRole('button', { name: 'Upload document for Birth certificate' });
    expect(upload).toBeEnabled();
    expect(upload).toHaveTextContent('');
    const row = within(table).getAllByRole('row')[1];
    expect(within(row).getAllByRole('button')).toEqual([
      view,
      upload,
      screen.getByRole('button', { name: 'Waive Requirement' }),
    ]);
    await userEvent.hover(upload);
    expect(
      await screen.findByRole('tooltip', { name: 'Upload document' })
    ).toBeVisible();
    await userEvent.click(upload);
    const dialog = await screen.findByRole('dialog', {
      name: 'Upload Document',
    });
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(within(dialog).getByText('PDF · Maximum 10 MB')).toBeInTheDocument();
    expect(
      within(dialog).getByRole('button', { name: 'Drop files here or browse' })
    ).toHaveAttribute('aria-disabled', 'false');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Upload Document' }));
    expect(await screen.findByText('Choose a document to upload')).toBeInTheDocument();
    fireEvent.change(
      within(dialog).getByRole('group', { name: 'Document' }).querySelector('input')!,
      {
        target: { files: [new File(['copy'], 'birth.pdf', { type: 'application/pdf' })] },
      }
    );
    expect(within(dialog).getByText('birth.pdf')).toBeVisible();
    await waitFor(() =>
      expect(within(dialog).queryByText('Choose a document to upload')).not.toBeInTheDocument()
    );
  });

  it('retains the uploaded copy and shows the latest original and evidence history in View', async () => {
    renderTable(reviewedSummary());
    await screen.findByRole('table');
    expect(screen.getByText('PDF', { exact: true })).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', { name: 'View Document For Birth certificate' })
    );
    const dialog = await screen.findByRole('dialog', {
      name: 'Birth certificate · Document Review',
    });
    expect(within(dialog).getByText('birth-certificate.pdf')).toBeVisible();
    expect(within(dialog).queryByRole('button', { name: /History/ })).not.toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: /^close$/i }));
    await openHistory();
    const history = within(screen.getByRole('dialog', { name: 'Birth certificate · History' }));
    expect(history.getByText('Version 2 · Latest')).toBeInTheDocument();
    expect(history.getByText('birth-certificate.pdf')).toBeInTheDocument();
    expect(history.getByText('Physical Original Recorded')).toBeInTheDocument();
  });

  it('opens actual uploaded bytes on View instead of evidence history and restores focus on Close', async () => {
    stubDocumentUrls('blob:uploaded-copy');
    mswServer.use(
      http.get(
        '*/api/student/enrollment/admissions/document-verification/evidence/evidence-1/download',
        () => new HttpResponse('uploaded image', { headers: { 'Content-Type': 'image/png' } })
      )
    );
    renderTable(reviewedSummary());
    const view = await screen.findByRole('button', {
      name: 'View Document For Birth certificate',
    });
    await userEvent.click(view);
    expect(
      await screen.findByRole('img', { name: 'Birth certificate Document Preview' })
    ).toHaveAttribute('src', 'blob:uploaded-copy');
    expect(screen.getByText('birth-certificate.pdf')).toBeVisible();
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: /^close$/i })
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(view).toHaveFocus();
  });

  it('respects incomplete evidence and collection/waiver permissions inside View', async () => {
    renderTable(reviewedSummary());
    await userEvent.click(
      await screen.findByRole('button', { name: 'View Document For Birth certificate' })
    );
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Reject' })).toBeEnabled();
    await userEvent.click(within(dialog).getByRole('button', { name: /^close$/i }));
    await userEvent.click(
      screen.getByRole('button', { name: 'More Actions For Birth certificate' })
    );
    expect(screen.getByRole('menuitem', { name: 'Record Physical Original' })).toBeEnabled();
    await userEvent.click(screen.getByRole('menuitem', { name: 'Waive Requirement' }));
    const waiverDialog = await screen.findByRole('dialog', { name: 'Waive Requirement' });
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(within(waiverDialog).getByRole('textbox', { name: 'Reason' })).toBeInTheDocument();
  });

  it('explains when independent review prevents approval', async () => {
    const summary = reviewedSummary();
    renderTable({
      ...summary,
      policy: { ...summary.policy!, requireIndependentReview: true },
      requirements: [{ ...summary.requirements[0], canReview: false }],
    });
    await userEvent.click(
      await screen.findByRole('button', { name: 'View Document For Birth certificate' })
    );
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.getByRole('button', { name: 'Approve' })).toBeDisabled();
    expect(dialog.getByRole('button', { name: 'Approve' })).toHaveAccessibleDescription(
      'A different authorized reviewer must approve this document.'
    );
    expect(dialog.queryByRole('button', { name: 'Reject' })).not.toBeInTheDocument();
  });

  it('shows the latest rejection reason in Document Review', async () => {
    const reason = 'The date of birth is blurred.';
    renderTable({
      ...documentSummary,
      requirements: [
        {
          ...documentSummary.requirements[0],
          status: 'rejected',
          evidence: [
            {
              ...documentEvidence,
              status: 'rejected',
              reviews: [
                {
                  id: 'review-1',
                  decision: 'rejected',
                  reason,
                  reviewedBy: 'staff-1',
                  reviewedAt: '2026-12-01T09:30:00Z',
                },
              ],
            },
          ],
        },
      ],
    });
    await userEvent.click(
      await screen.findByRole('button', { name: 'View Document For Birth certificate' })
    );
    expect(within(screen.getByRole('dialog')).getByText(reason)).toBeVisible();
  });

  it('previews and downloads the selected copy through the protected evidence endpoint', async () => {
    stubDocumentUrls('blob:private-document');
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    let evidenceRequests = 0;
    mswServer.use(
      http.get(
        '*/api/student/enrollment/admissions/document-verification/evidence/evidence-1/download',
        () => {
          evidenceRequests += 1;
          return new HttpResponse('private file', {
            headers: { 'Content-Type': 'application/pdf' },
          });
        }
      )
    );
    renderTable(reviewedSummary());
    await userEvent.click(
      await screen.findByRole('button', { name: 'View Document For Birth certificate' })
    );
    await screen.findByTitle('Birth certificate Document Preview');
    expect(evidenceRequests).toBe(1);
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: /^close$/i })
    );
    await userEvent.click(screen.getByRole('button', { name: 'Download Birth certificate' }));
    await waitFor(() => expect(click).toHaveBeenCalledOnce());
    expect(evidenceRequests).toBe(2);
  });

  it('keeps historical evidence available while all mutations are locked', async () => {
    renderTable(reviewedSummary(), ['View', 'Add', 'Delete'], true);
    await userEvent.click(
      await screen.findByRole('button', { name: 'View Document For Birth certificate' })
    );
    const dialog = screen.getByRole('dialog');
    expect(
      within(dialog).queryByRole('button', {
        name: /Upload Replacement|Reject|Approve|Waive Requirement|Record Physical Original/,
      })
    ).not.toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: /^close$/i }));
    await openHistory();
    expect(screen.getByText('Version 2 · Latest')).toBeVisible();
  });

  it('does not infer review/download grants or offer policy-forbidden waivers', async () => {
    const summary = reviewedSummary();
    summary.policy = { ...summary.policy!, allowWaivers: false };
    summary.requirements[0].evidence[0] = { ...documentEvidence, canDownload: false };
    let downloads = 0;
    mswServer.use(
      http.get(
        '*/api/student/enrollment/admissions/document-verification/evidence/evidence-1/download',
        () => {
          downloads += 1;
          return HttpResponse.error();
        }
      )
    );
    renderTable(summary, ['View', 'Delete']);
    await userEvent.click(
      await screen.findByRole('button', { name: 'View Document For Birth certificate' })
    );
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Preview Unavailable')).toBeVisible();
    expect(
      within(dialog).queryByRole('button', {
        name: /Upload|Approve|Reject|Waive Requirement|Record Physical Original|Download/,
      })
    ).not.toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: /^close$/i }));
    await openHistory();
    expect(screen.getByText('Version 2 · Latest')).toBeVisible();
    expect(downloads).toBe(0);
  });

  it('renders all configured rows without a hidden ten-row limit', async () => {
    renderTable({
      ...documentSummary,
      requirements: Array.from({ length: 12 }, (_, index) => ({
        ...documentSummary.requirements[0],
        code: `DOCUMENT_${index}`,
        name: `Document ${index}`,
      })),
    });
    await screen.findByText('Document 0');
    const table = screen.getByRole('table');
    expect(within(table).getAllByRole('row')).toHaveLength(13);
    expect(within(table).getByText('Document 11')).toBeInTheDocument();
  });

  it('pages larger configured checklists and keeps file-action headers free of sort/filter controls', async () => {
    renderTable({
      ...documentSummary,
      requirements: Array.from({ length: 26 }, (_, index) => ({
        ...documentSummary.requirements[0],
        code: `DOCUMENT_${index}`,
        name: `Document ${index}`,
      })),
    });
    await screen.findByText('Document 0');
    const table = screen.getByRole('table');
    expect(within(table).getAllByRole('row')).toHaveLength(26);
    expect(within(table).queryByText('Document 25')).not.toBeInTheDocument();
    ['Actions'].forEach((name) => {
      expect(
        within(within(table).getByRole('columnheader', { name })).queryByRole('button')
      ).not.toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: 'Filter Status' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Go to next page' }));
    expect(within(table).getByText('Document 25')).toBeInTheDocument();
    expect(within(table).getAllByRole('row')).toHaveLength(2);
    fireEvent.change(screen.getByRole('textbox', { name: 'Search Documents' }), {
      target: { value: 'Document 12' },
    });
    expect(within(table).getByText('Document 12')).toBeInTheDocument();
    expect(within(table).queryByText('Document 25')).not.toBeInTheDocument();
  });

  it('locks current-step mutations while busy and retains permitted read access', async () => {
    const summary = reviewedSummary();
    summary.requirements[0].canAccept = true;
    renderTable(summary, ['View', 'Add', 'Delete'], false, true);
    await userEvent.click(
      await screen.findByRole('button', { name: 'View Document For Birth certificate' })
    );
    const dialog = screen.getByRole('dialog');
    ['Approve', 'Reject'].forEach((name) => {
      expect(within(dialog).getByRole('button', { name })).toBeDisabled();
    });
    await userEvent.click(within(dialog).getByRole('button', { name: /^close$/i }));
    await openHistory();
    expect(screen.getByText('Version 2 · Latest')).toBeVisible();
  });

  it('returns to a valid page when not-applicable requirements are hidden', async () => {
    renderTable({
      ...documentSummary,
      requirements: [
        documentSummary.requirements[0],
        ...Array.from({ length: 25 }, (_, index) => ({
          ...documentSummary.requirements[0],
          code: `NOT_APPLICABLE_${index}`,
          name: `Not applicable document ${index}`,
          status: 'notRequired' as const,
          isRequired: false,
        })),
      ],
    });
    await screen.findByRole('table');
    await userEvent.click(screen.getByRole('button', { name: /Show Documents Not Applicable/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Go to next page' }));
    expect(
      within(screen.getByRole('table')).queryByText('Birth certificate')
    ).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Hide Documents Not Applicable/ }));
    expect(within(screen.getByRole('table')).getByText('Birth certificate')).toBeInTheDocument();
  });

  it('offers direct Approve only inside View when the evidence and reviewer are eligible', async () => {
    const summary = reviewedSummary();
    summary.requirements[0].canAccept = true;
    let reviews = 0;
    mswServer.use(
      http.post(`${documentPath}/evidence/original-2/review`, () => {
        reviews += 1;
        return HttpResponse.json(summary);
      })
    );
    renderTable(summary, ['View', 'Add']);
    const view = await screen.findByRole('button', { name: 'View Document For Birth certificate' });
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
    await userEvent.click(view);
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).queryByRole('textbox', { name: 'Notes' })).not.toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(reviews).toBe(1));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('opts into one selected completed stage as read-only without fetching current documents', async () => {
    const completed = { ...documentStage, status: 2 };
    const current = { ...documentStage, id: 'new-stage', name: 'Current documents' };
    let currentCalls = 0;
    mswServer.use(
      http.get(documentStagePath, () => HttpResponse.json(reviewedSummary())),
      http.get(
        '*/api/student/enrollment/admissions/document-verification/applications/application-1/stages/new-stage',
        () => {
          currentCalls += 1;
          return HttpResponse.json(documentSummary);
        }
      )
    );
    renderDocumentUi(
      <ApplicationDocuments
        applicationId="application-1"
        stages={[completed, current]}
        currentStage={current}
        selectedStageId={completed.id}
        layout="table"
        canAdvance
        advancing={false}
        onComplete={vi.fn()}
      />
    );
    await screen.findByRole('table');
    expect(screen.queryByText('Current documents')).not.toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', { name: 'View Document For Birth certificate' })
    );
    expect(
      within(screen.getByRole('dialog')).queryByRole('button', { name: 'Upload Replacement' })
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Continue' })).not.toBeInTheDocument();
    expect(currentCalls).toBe(0);
  });

  it('keeps existing consumers on cards by default', async () => {
    mswServer.use(http.get(documentStagePath, () => HttpResponse.json(documentSummary)));
    renderDocumentUi(
      <ApplicationDocumentsPanel applicationId="application-1" stage={documentStage} />
    );
    await screen.findByRole('button', { name: 'Upload Document' });
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });
});

describe('document table file metadata', () => {
  it('selects the newest file and never falls back around its download denial', () => {
    const requirement = reviewedSummary().requirements[0];
    requirement.evidence.push({
      ...documentEvidence,
      id: 'replacement',
      versionNumber: 3,
      canDownload: false,
      fileName: 'replacement.jpg',
    });
    expect(getDocumentTableFile(requirement)?.id).toBe('replacement');
    expect(getDocumentTableFile(requirement)?.canDownload).toBe(false);
    expect(getDocumentTableFormat(requirement, documentSummary.policy)).toMatchObject({
      actual: 'JPG',
      accepted: 'PDF',
    });
  });
  it('does not invent a format for missing files or physical originals', () => {
    expect(
      getDocumentTableFormat(
        { ...documentSummary.requirements[0], collectionMode: 'original', code: 'ORIGINAL' },
        null
      )
    ).toMatchObject({ actual: undefined, accepted: undefined, fallback: 'Physical original' });
  });
});
