import type { ApplicationDocumentVerification } from 'src/redux/student/admissions/admission-document-types';

import { http, HttpResponse } from 'msw';
import { addIcon } from '@iconify/react';
import { mswServer } from 'src/test/mswServer';
import { it, vi, expect, beforeEach } from 'vitest';
import userEvent from '@testing-library/user-event';
import { screen, within, cleanup, waitFor, fireEvent } from '@testing-library/react';
import { renderDocumentUi } from 'src/screens/student/admissions/document-verification/document-ui-test-fixture';
import {
  documentPath,
  documentSummary,
  documentEvidence,
} from 'src/redux/student/admissions/document-test-fixture';

import { StudentOnboardingDocumentWorkspace } from './student-onboarding-document-workspace';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});
const responsive = vi.hoisted(() => ({ compact: false }));
const feedback = vi.hoisted(() => ({ error: vi.fn() }));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: {
    error: feedback.error,
    success: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
    dismiss: vi.fn(),
  },
}));
vi.mock('src/hooks/use-responsive', () => ({ useResponsive: () => responsive.compact }));
const createUrl = vi.fn(() => 'blob:student-private-preview');
const revokeUrl = vi.fn();
const endpoint = `${documentPath}/evidence/evidence-1/download`;
addIcon('mdi:lock-outline', { body: '<path d="M0 0h16v16H0z"/>', width: 16, height: 16 });
beforeEach(() => {
  feedback.error.mockClear();
  responsive.compact = false;
  createUrl.mockClear();
  revokeUrl.mockClear();
  vi.stubGlobal(
    'URL',
    class extends URL {
      static createObjectURL = createUrl;

      static revokeObjectURL = revokeUrl;
    }
  );
});
const permissions = {
  view: true,
  download: true,
  upload: true,
  original: true,
  review: true,
  waive: false,
};
function uploadedSummary(): ApplicationDocumentVerification {
  return {
    ...documentSummary,
    blockers: [],
    requirements: [
      {
        ...documentSummary.requirements[0],
        status: 'accepted',
        canUpload: false,
        canReview: false,
        evidence: [{ ...documentEvidence, status: 'accepted' }],
      },
    ],
  };
}
function reviewableSummary(): ApplicationDocumentVerification {
  const summary = uploadedSummary();
  summary.requirements[0].status = 'pendingReview';
  summary.requirements[0].canReview = true;
  summary.requirements[0].evidence = [{ ...documentEvidence, status: 'pendingReview' }];
  return summary;
}
function renderWorkspace({
  summary = uploadedSummary(),
  readOnly = false,
  disabled = false,
  isRefreshing = false,
  access = permissions,
  onAction = vi.fn(),
  onCheckOriginal = vi.fn(),
  onRecordPhysicalReceipt = vi.fn(),
  executeAction = vi.fn(async () => {}),
} = {}) {
  const store = renderDocumentUi(
    <StudentOnboardingDocumentWorkspace
      summary={summary}
      permissions={access}
      disabled={disabled}
      isRefreshing={isRefreshing}
      readOnly={readOnly}
      onAction={onAction}
      executeAction={executeAction}
      onCheckOriginal={onCheckOriginal}
      onRecordPhysicalReceipt={onRecordPhysicalReceipt}
    />
  );
  return { store, onAction, onCheckOriginal, onRecordPhysicalReceipt, executeAction };
}

it.each([false, true])('can check the original on a read-only online copy (mobile: %s)', async (compact) => {
  responsive.compact = compact;
  const summary = uploadedSummary();
  const requirement = {
    ...summary.requirements[0],
    physicalOriginalRequired: true,
    canCheckPhysicalOriginal: true,
  };
  summary.requirements = [requirement];
  const { onCheckOriginal } = renderWorkspace({ summary, readOnly: true });
  expect(screen.getByText('Approved')).toBeVisible();
  expect(screen.getByText('Pending review')).toBeVisible();
  expect(screen.getByText('0 of 1 originals checked')).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Mark original checked for Birth certificate' }));
  expect(onCheckOriginal).toHaveBeenCalledOnce();
  expect(onCheckOriginal).toHaveBeenCalledWith(requirement);
});

it('keeps View, Download and Document History direct when there are only three actions', () => {
  renderWorkspace();
  const table = screen.getByRole('table');
  expect(within(table).getAllByRole('columnheader')).toHaveLength(5);
  expect(within(table).getByText('Document Name')).toBeVisible();
  expect(within(table).getByText('Format')).toBeVisible();
  expect(within(table).getByText('Status')).toBeVisible();
  expect(within(table).queryByText('Physical Original')).not.toBeInTheDocument();
  expect(within(table).getByText('Physical Copy')).toBeVisible();
  expect(within(table).getByText('Approved')).toBeVisible();
  expect(screen.queryByText(/required documents resolved/)).not.toBeInTheDocument();
  const view = screen.getByRole('button', { name: 'View Document For Birth certificate' });
  const download = screen.getByRole('button', { name: 'Download Birth certificate' });
  const historyAction = screen.getByRole('button', { name: 'History for Birth certificate' });
  [view, download, historyAction].forEach((button) => expect(button).toHaveTextContent(''));
  expect(
    screen.queryByRole('button', { name: 'More Actions For Birth certificate' })
  ).not.toBeInTheDocument();
  const actionCell = view.closest('td')!;
  expect(actionCell).toHaveStyle({ textAlign: 'left' });
  expect(within(table).getAllByRole('columnheader')[4]).toHaveStyle({ textAlign: 'left' });
  expect(view.closest('.MuiBox-root')).toHaveStyle({ justifyContent: 'flex-start' });
  expect(screen.queryByText('Admission documents · Read-only')).not.toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Documents' })).not.toBeInTheDocument();
  const nameCell = within(table).getByText('Birth certificate').closest('td')!;
  expect(nameCell).toHaveTextContent('Birth certificate');
  expect(nameCell).toHaveTextContent(/Copy version/);
  expect(within(table).queryByText('birth-certificate.pdf')).not.toBeInTheDocument();
  expect(screen.getByRole('textbox', { name: 'Search Documents' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Columns' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Export' })).toBeVisible();
  expect(
    screen.queryByText('This document verification stage is read-only.')
  ).not.toBeInTheDocument();
});

it('keeps Document and icon Actions readable on mobile while retaining status in the document cell', () => {
  responsive.compact = true;
  renderWorkspace();
  const table = screen.getByRole('table');
  expect(within(table).getAllByRole('columnheader')).toHaveLength(2);
  expect(within(table).getByText('Birth certificate')).toBeVisible();
  const row = within(table).getAllByRole('row')[1];
  const cells = within(row).getAllByRole('cell');
  expect(within(cells[0]).getByText('Approved')).toBeVisible();
  expect(within(cells[1]).getByRole('button', { name: 'View Document For Birth certificate' })).toBeVisible();
  expect(within(table).queryByRole('button', { name: 'Sort by Status' })).not.toBeInTheDocument();
});

it('keeps loaded rows visible and displays table refresh feedback while documents reload', () => {
  renderWorkspace({ isRefreshing: true, disabled: true });
  expect(screen.getByRole('table')).toHaveAttribute('aria-busy', 'true');
  expect(screen.getByText('Birth certificate')).toBeVisible();
  expect(screen.getByRole('progressbar', { name: 'Refreshing Admission documents' })).toBeVisible();
});

it('loads only selected protected evidence in a dialog and releases the private URL on close', async () => {
  const request = vi.fn();
  mswServer.use(
    http.get(endpoint, () => {
      request();
      return new HttpResponse('private image', { headers: { 'Content-Type': 'image/png' } });
    })
  );
  const { store } = renderWorkspace();
  expect(request).not.toHaveBeenCalled();
  const view = screen.getByRole('button', { name: 'View Document For Birth certificate' });
  await userEvent.click(view);
  const image = await screen.findByRole('img', { name: 'Birth certificate Document Preview' });
  expect(image).toHaveAttribute('src', 'blob:student-private-preview');
  const dialog = screen.getByRole('dialog', { name: 'Birth certificate · Document Review' });
  expect(within(dialog).getByRole('img', { name: 'Birth certificate Document Preview' })).toBe(image);
  expect(dialog.contains(document.activeElement)).toBe(true);
  expect(JSON.stringify(store.getState().api)).not.toContain('blob:student-private-preview');
  await userEvent.click(screen.getByRole('button', { name: 'Zoom in' }));
  expect(screen.getByText('125%')).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Fit to page' }));
  expect(screen.getByText('100%')).toBeVisible();
  await userEvent.click(within(dialog).getByRole('button', { name: 'close' }));
  expect(screen.queryByRole('img', { name: 'Birth certificate Document Preview' })).not.toBeInTheDocument();
  expect(revokeUrl).toHaveBeenCalledWith('blob:student-private-preview');
  await waitFor(() => expect(view).toHaveFocus());
});

it('offers Accept in the preview only when allowed and routes it through the existing review action', async () => {
  const summary = reviewableSummary();
  const requirement = summary.requirements[0];
  const executeAction = vi.fn(async () => {});
  renderWorkspace({ summary, executeAction });

  await userEvent.click(screen.getByRole('button', { name: 'View Document For Birth certificate' }));
  const preview = await screen.findByRole('dialog', { name: 'Birth certificate · Document Review' });
  expect(within(preview).getByRole('button', { name: 'Approve' })).toBeEnabled();
  expect(within(preview).getByRole('button', { name: /^close$/i })).toBeVisible();
  await userEvent.click(within(preview).getByRole('button', { name: 'Approve' }));

  await waitFor(() => expect(executeAction).toHaveBeenCalledWith(expect.objectContaining({ applicationId: summary.applicationId }), requirement, 'accept', { file: null, notes: '' }));
  expect(screen.queryByRole('dialog', { name: 'Birth certificate · Document Review' })).not.toBeInTheDocument();
});

it('opens the shared Admissions review dialog from the common row action', async () => {
  renderWorkspace({ summary: reviewableSummary() });
  await userEvent.click(screen.getByRole('button', { name: 'View Document For Birth certificate' }));
  const dialog = await screen.findByRole('dialog', { name: 'Birth certificate · Document Review' });
  expect(within(dialog).getByRole('button', { name: 'Approve' })).toBeEnabled();
  expect(within(dialog).getByRole('button', { name: 'Reject' })).toBeEnabled();
});

it('does not offer Accept in the preview when the requirement cannot be accepted', async () => {
  renderWorkspace();
  await userEvent.click(screen.getByRole('button', { name: 'View Document For Birth certificate' }));
  const preview = await screen.findByRole('dialog', { name: 'Birth certificate · Document Review' });
  expect(within(preview).queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
});

it('closes a pending protected preview from its only close control without waiting for the read', async () => {
  let finishRead: (() => void) | undefined;
  mswServer.use(
    http.get(endpoint, async () => {
      await new Promise<void>((resolve) => {
        finishRead = resolve;
      });
      return new HttpResponse('image', { headers: { 'Content-Type': 'image/png' } });
    })
  );
  renderWorkspace();
  await userEvent.click(screen.getByRole('button', { name: 'View Document For Birth certificate' }));
  await waitFor(() => expect(finishRead).toBeDefined());
  expect(screen.getByLabelText('Loading Document Preview')).toBeVisible();
  const close = within(screen.getByRole('dialog')).getByRole('button', { name: /^close$/i });
  await userEvent.click(close);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  finishRead?.();
  expect(createUrl).not.toHaveBeenCalled();
});

it('embeds an authorized PDF with fallback instead of treating it as an image', async () => {
  mswServer.use(
    http.get(
      endpoint,
      () => new HttpResponse('%PDF-1.7', { headers: { 'Content-Type': 'application/pdf' } })
    )
  );
  renderWorkspace();
  await userEvent.click(screen.getByRole('button', { name: 'View Document For Birth certificate' }));
  expect(await screen.findByTitle('Birth certificate Document Preview')).toHaveAttribute(
    'data',
    'blob:student-private-preview'
  );
  expect(
    screen.getByText('Your browser cannot display this PDF. Download it to open it.')
  ).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Zoom in' })).not.toBeInTheDocument();
});

it('keeps Close and Download during a failed preview and shows one standard error toast', async () => {
  let requests = 0;
  mswServer.use(
    http.get(endpoint, () => {
      requests += 1;
      return requests === 1
        ? HttpResponse.json({ detail: 'Unavailable' }, { status: 503 })
        : new HttpResponse('image', { headers: { 'Content-Type': 'image/jpeg' } });
    })
  );
  renderWorkspace();
  await userEvent.click(screen.getByRole('button', { name: 'View Document For Birth certificate' }));
  await waitFor(() =>
    expect(feedback.error).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Unable to preview this document.',
      })
    )
  );
  expect(within(screen.getByRole('dialog')).getByRole('button', { name: 'close' })).toBeEnabled();
  expect(within(screen.getByRole('dialog')).getByRole('button', { name: 'Download Birth certificate' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Retry Preview' })).toBeEnabled();
  expect(requests).toBe(1);
});

it('handles unsupported formats and image decode failure without an unsafe URL', async () => {
  mswServer.use(
    http.get(endpoint, () => new HttpResponse('text', { headers: { 'Content-Type': 'text/html' } }))
  );
  renderWorkspace();
  await userEvent.click(screen.getByRole('button', { name: 'View Document For Birth certificate' }));
  expect(await screen.findByText(/Preview is unavailable for this format/)).toBeVisible();
  expect(createUrl).not.toHaveBeenCalled();
  mswServer.use(
    http.get(
      endpoint,
      () => new HttpResponse('image', { headers: { 'Content-Type': 'image/jpeg' } })
    )
  );
  await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'close' }));
  await userEvent.click(screen.getByRole('button', { name: 'View Document For Birth certificate' }));
  fireEvent.error(await screen.findByRole('img', { name: 'Birth certificate Document Preview' }));
  await waitFor(() =>
    expect(feedback.error).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Unable to preview this document.',
      })
    )
  );
  expect(screen.getByRole('button', { name: 'Retry Preview' })).toBeEnabled();
});

it('preserves uploaded copy when a later original was recorded and shows all evidence history', async () => {
  const summary = uploadedSummary();
  summary.requirements[0].evidence.push({
    ...documentEvidence,
    id: 'original-2',
    kind: 'original',
    versionNumber: 2,
    fileName: undefined,
    canDownload: false,
    originalSeen: true,
  });
  renderWorkspace({ summary });
  expect(screen.getByRole('button', { name: 'View Document For Birth certificate' })).toBeEnabled();
  await userEvent.click(screen.getByRole('button', { name: 'History for Birth certificate' }));
  const history = await screen.findByRole('dialog');
  expect(within(history).getByText(/Physical original recorded/i)).toBeVisible();
  expect(within(history).getByText('birth-certificate.pdf')).toBeVisible();
  expect(within(history).getByText('Version 2 · Latest')).toBeVisible();
});

it('keeps missing requirements honest and exposes only permitted write actions', async () => {
  const onAction = vi.fn();
  renderWorkspace({ summary: documentSummary, onAction });
  expect(screen.getByText('Pending')).toBeVisible();
  expect(screen.getAllByText('Birth certificate is required.')).toHaveLength(1);
  const view = screen.getByRole('button', { name: 'View Document For Birth certificate' });
  expect(view).toBeEnabled();
  await userEvent.click(view);
  const dialog = screen.getByRole('dialog');
  expect(within(dialog).getByText('No Document Uploaded')).toBeVisible();
  expect(within(dialog).getByRole('button', { name: 'Upload Document' })).toBeEnabled();
  expect(within(dialog).queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
  await userEvent.click(within(dialog).getByRole('button', { name: 'close' }));
  expect(screen.queryByRole('button', { name: 'Download Birth certificate' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Upload document for Birth certificate' })).toBeVisible();
  expect(screen.queryByRole('button', { name: 'History for Birth certificate' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'More Actions For Birth certificate' })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Upload document for Birth certificate' }));
  expect(onAction).toHaveBeenCalledWith('upload', documentSummary.requirements[0]);
  expect(screen.queryByRole('menuitem', { name: /waiv/i })).not.toBeInTheDocument();
});

it('allows physical copy receipt without an upload and keeps the receipt separate from approval', async () => {
  const requirement = { ...documentSummary.requirements[0], canRecordPhysicalReceipt: true };
  const summary = { ...documentSummary, requirements: [requirement] };
  const { onRecordPhysicalReceipt } = renderWorkspace({ summary });
  expect(screen.getByText('Not received')).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Mark physical copy received' }));
  expect(onRecordPhysicalReceipt).toHaveBeenCalledExactlyOnceWith(requirement);
  expect(screen.getByText('Pending')).toBeVisible();
  cleanup();
  renderWorkspace({ summary: { ...summary, requirements: [{ ...requirement, canRecordPhysicalReceipt: false,
    physicalReceipt: { receivedByName: 'Office Admin', receivedAt: '2026-12-09T06:00:00Z' } }] } });
  expect(screen.getByText('Received', { exact: true })).toBeVisible();
  expect(screen.getByText('Pending')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Mark physical copy received' })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'History for Birth certificate' }));
  expect(within(screen.getByRole('dialog')).getByText('Physical copy received')).toBeVisible();
});

it('opens the pending document from its row and requires a separate review decision', async () => {
  const summary = uploadedSummary();
  const requirement = {
    ...summary.requirements[0],
    status: 'pendingReview' as const,
    canReview: true,
    evidence: [documentEvidence],
  };
  summary.requirements = [requirement];
  mswServer.use(
    http.get(endpoint, () => new HttpResponse('image', { headers: { 'Content-Type': 'image/jpeg' } }))
  );
  const { executeAction } = renderWorkspace({ summary });
  await userEvent.click(screen.getByRole('button', { name: 'View Document For Birth certificate' }));

  const dialog = screen.getByRole('dialog');
  expect(await within(dialog).findByRole('img', { name: 'Birth certificate Document Preview' })).toBeVisible();
  expect(executeAction).not.toHaveBeenCalled();
  await userEvent.click(within(dialog).getByRole('button', { name: 'Reject' }));
  const rejection = await screen.findByRole('dialog', { name: 'Reject Document' });
  await userEvent.click(within(rejection).getByRole('button', { name: 'Reject' }));
  expect(executeAction).not.toHaveBeenCalled();
  await userEvent.type(within(rejection).getByRole('textbox', { name: /reason/i }), 'Please upload a readable copy.');
  await userEvent.click(within(rejection).getByRole('button', { name: 'Reject' }));
  await waitFor(() => expect(executeAction).toHaveBeenCalledWith(expect.objectContaining({ applicationId: summary.applicationId }), requirement, 'reject', { file: null, notes: 'Please upload a readable copy.' }));
});

it('respects read-only and access guards without fetching private bytes', () => {
  const request = vi.fn();
  mswServer.use(
    http.get(endpoint, () => {
      request();
      return new HttpResponse('secret');
    })
  );
  renderWorkspace({ summary: uploadedSummary(), readOnly: true });
  expect(screen.queryByRole('button', { name: 'Upload document for Birth certificate' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'History for Birth certificate' })).toBeVisible();
  expect(screen.queryByRole('button', { name: /More actions/ })).not.toBeInTheDocument();
  cleanup();
  renderWorkspace({ access: { ...permissions, view: false, download: false } });
  expect(screen.getByRole('button', { name: 'View Document For Birth certificate' })).toBeDisabled();
  expect(screen.queryByRole('button', { name: 'Download Birth certificate' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'History for Birth certificate' })).not.toBeInTheDocument();
  expect(request).not.toHaveBeenCalled();
});

it('locks the direct upload action while the parent operation is busy', () => {
  renderWorkspace({ summary: documentSummary, disabled: true });
  expect(screen.getByRole('button', { name: 'Upload document for Birth certificate' })).toBeDisabled();
  expect(screen.queryByRole('button', { name: 'More Actions For Birth certificate' })).not.toBeInTheDocument();
});

it('keeps Upload among three direct actions and labels overflow History consistently', async () => {
  const summary = uploadedSummary();
  summary.requirements[0].status = 'pendingReview';
  summary.requirements[0].canUpload = true;
  renderWorkspace({ summary });

  expect(screen.getByRole('button', { name: 'View Document For Birth certificate' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Download Birth certificate' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Upload replacement for Birth certificate' })).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'More Actions For Birth certificate' }));
  expect(screen.getByRole('menuitem', { name: 'History for Birth certificate' })).toBeVisible();
});

it('downloads the selected copy through the existing authenticated endpoint', async () => {
  const request = vi.fn();
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  mswServer.use(
    http.get(endpoint, () => {
      request();
      return new HttpResponse('download bytes', { headers: { 'Content-Type': 'application/pdf' } });
    })
  );
  renderWorkspace();
  await userEvent.click(screen.getByRole('button', { name: 'Download Birth certificate' }));
  await waitFor(() => expect(click).toHaveBeenCalledOnce());
  expect(request).toHaveBeenCalledOnce();
  expect(
    screen.queryByRole('region', { name: 'Birth certificate document preview' })
  ).not.toBeInTheDocument();
});

it('shows document blockers once and keeps independent stage blockers above the table', () => {
  const summary = uploadedSummary();
  const rowBlocker = 'Birth certificate: complete the evidence collection and obtain acceptance.';
  summary.blockers = [rowBlocker, 'Independent review is still required.'];
  summary.requirements[0].status = 'pendingReview';
  summary.requirements[0].blockers = [rowBlocker];
  renderWorkspace({ summary });
  expect(screen.getByText('Independent review is still required.')).toBeVisible();
  const table = screen.getByRole('table');
  expect(screen.getAllByText('Awaiting document approval.', { exact: true })).toEqual([
    within(table).getByText('Awaiting document approval.'),
  ]);
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.queryByText(/required documents resolved/)).not.toBeInTheDocument();
});

it('omits the redundant inactive-stage read-only notice without hiding document status', () => {
  const summary = uploadedSummary();
  summary.isActive = false;
  summary.blockers = ['This document verification stage is read-only.'];
  renderWorkspace({ summary });
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.queryByText('Admission documents · Read-only')).not.toBeInTheDocument();
  expect(screen.queryByText(/required documents resolved/)).not.toBeInTheDocument();
  expect(within(screen.getByRole('table')).getByText('Approved')).toBeVisible();
});

it('omits duplicated requirement blockers from the pre-table summary', () => {
  const summary = {
    ...documentSummary,
    blockers: ['Birth certificate: provide the required evidence.'],
    requirements: [
      {
        ...documentSummary.requirements[0],
        blockers: ['Birth certificate: provide the required evidence.'],
      },
    ],
  };
  renderWorkspace({ summary });
  expect(screen.getByText('Upload the required document.')).toBeVisible();
  expect(screen.getAllByText('Upload the required document.')).toHaveLength(1);
  expect(screen.queryByText(/required documents resolved/)).not.toBeInTheDocument();
});

it('retains genuine missing or approval blockers alongside an inactive-stage read-only notice', () => {
  const summary = uploadedSummary();
  summary.isActive = false;
  summary.requirements[0].status = 'missing';
  summary.requirements[0].evidence = [];
  summary.blockers = [
    'This document verification stage is read-only.',
    'Birth certificate is required.',
    'Approval is pending.',
  ];
  renderWorkspace({ summary });
  expect(screen.getByText('Birth certificate is required. Approval is pending.')).toBeVisible();
  expect(
    screen.queryByText('This document verification stage is read-only.')
  ).not.toBeInTheDocument();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.getByText('Pending')).toBeVisible();
});

it('hides not-applicable documents by default and closes their preview when hidden again', async () => {
  mswServer.use(
    http.get(
      endpoint,
      () => new HttpResponse('image', { headers: { 'Content-Type': 'image/png' } })
    )
  );
  const summary = uploadedSummary();
  summary.requirements[0].status = 'notRequired';
  summary.requirements[0].isRequired = false;
  summary.requirements[0].canUpload = false;
  renderWorkspace({ summary });
  expect(screen.queryByRole('button', { name: 'View Document For Birth certificate' })).not.toBeInTheDocument();
  expect(createUrl).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button', { name: 'Show not applicable (1)' }));
  expect(screen.getByText(/^Not applicable$/i)).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'View Document For Birth certificate' }));
  expect(await screen.findByRole('img', { name: 'Birth certificate Document Preview' })).toBeVisible();
  await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'close' }));
  await userEvent.click(screen.getByRole('button', { name: 'Hide not applicable (1)' }));
  expect(screen.queryByRole('img', { name: 'Birth certificate Document Preview' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'View Document For Birth certificate' })).not.toBeInTheDocument();
  expect(revokeUrl).toHaveBeenCalledWith('blob:student-private-preview');
  await userEvent.click(screen.getByRole('button', { name: 'Show not applicable (1)' }));
  expect(screen.queryByRole('img', { name: 'Birth certificate Document Preview' })).not.toBeInTheDocument();
});

it('opens a modal on mobile and restores the View button focus after Escape', async () => {
  responsive.compact = true;
  mswServer.use(
    http.get(
      endpoint,
      () => new HttpResponse('image', { headers: { 'Content-Type': 'image/png' } })
    )
  );
  renderWorkspace();
  const view = screen.getByRole('button', { name: 'View Document For Birth certificate' });
  await userEvent.click(view);
  const dialog = screen.getByRole('dialog', { name: 'Birth certificate · Document Review' });
  expect(dialog).toHaveAttribute('aria-modal', 'true');
  expect(await screen.findByRole('img', { name: 'Birth certificate Document Preview' })).toBeVisible();
  await userEvent.keyboard('{Escape}');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(revokeUrl).toHaveBeenCalledWith('blob:student-private-preview');
  await waitFor(() => expect(view).toHaveFocus());
});
