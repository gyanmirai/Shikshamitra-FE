import type { ApplicationDocumentVerification } from 'src/redux/student/admissions/admission-document-types';

import { http, HttpResponse } from 'msw';
import { addIcon } from '@iconify/react';
import { mswServer } from 'src/test/mswServer';
import { it, vi, expect, beforeEach } from 'vitest';
import userEvent from '@testing-library/user-event';
import { setIsChanges } from 'src/redux/confirmPopup/confirmPopupSlice';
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
function renderWorkspace({
  summary = uploadedSummary(),
  readOnly = false,
  disabled = false,
  access = permissions,
  onAction = vi.fn(),
  onCheckOriginal = vi.fn(),
} = {}) {
  const store = renderDocumentUi(
    <StudentOnboardingDocumentWorkspace
      summary={summary}
      permissions={access}
      disabled={disabled}
      readOnly={readOnly}
      onAction={onAction}
      onCheckOriginal={onCheckOriginal}
    />
  );
  return { store, onAction, onCheckOriginal };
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
  expect(screen.getByText('Accepted')).toBeVisible();
  expect(screen.getByText('Pending check')).toBeVisible();
  expect(screen.getByText('0 of 1 originals checked')).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Mark original checked for Birth certificate' }));
  expect(onCheckOriginal).toHaveBeenCalledOnce();
  expect(onCheckOriginal).toHaveBeenCalledWith(requirement);
});

it('keeps View and Download direct while History remains reachable in overflow', async () => {
  const { store } = renderWorkspace();
  const confirm = vi.fn(() => false);
  vi.stubGlobal('confirm', confirm);
  const table = screen.getByRole('table');
  expect(within(table).getAllByRole('columnheader')).toHaveLength(4);
  expect(within(table).getByText('Online Copy')).toBeVisible();
  expect(within(table).getByText('Physical Original')).toBeVisible();
  expect(within(table).getByText('Accepted')).toBeVisible();
  expect(screen.getByText('1 of 1 required documents resolved')).toBeVisible();
  const view = screen.getByRole('button', { name: 'View Birth certificate' });
  const download = screen.getByRole('button', { name: 'Download Birth certificate' });
  expect(
    screen.queryByRole('button', { name: 'History for Birth certificate' })
  ).not.toBeInTheDocument();
  [view, download].forEach((button) => expect(button).toHaveTextContent(''));
  const actionCell = view.closest('td')!;
  expect(actionCell).toHaveStyle({ textAlign: 'left' });
  expect(within(table).getAllByRole('columnheader')[3]).toHaveStyle({ textAlign: 'left' });
  expect(view.closest('.MuiBox-root')).toHaveStyle({ justifyContent: 'flex-start' });
  expect(screen.queryByText('Admission documents · Read-only')).not.toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Documents' })).not.toBeInTheDocument();
  const nameCell = within(table).getByText('Birth certificate').closest('td')!;
  expect(nameCell).toHaveTextContent(/^Birth certificate$/);
  expect(within(table).queryByText('birth-certificate.pdf')).not.toBeInTheDocument();
  expect(within(table).queryByText(/Version/)).not.toBeInTheDocument();
  expect(
    screen.queryByText('This document verification stage is read-only.')
  ).not.toBeInTheDocument();
  store.dispatch(setIsChanges(true));
  await userEvent.click(screen.getByRole('button', { name: 'More actions for Birth certificate' }));
  await userEvent.click(screen.getByRole('menuitem', { name: 'History for Birth certificate' }));
  const history = screen.getByRole('dialog');
  expect(within(history).getByText('Version 1 · Latest')).toBeVisible();
  expect(within(history).getByText(/^Recorded 10\/09\/2026 \d{1,2}:\d{2} (am|pm)$/)).toBeVisible();
  await userEvent.click(within(history).getByRole('button', { name: 'Close' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'More actions for Birth certificate' }));
  await userEvent.click(screen.getByRole('menuitem', { name: 'History for Birth certificate' }));
  await userEvent.keyboard('{Escape}');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(confirm).not.toHaveBeenCalled();
  expect(store.getState().confirmPopup.isChanges).toBe(true);
});

it('keeps Document and icon Actions readable on mobile while retaining status in the document cell', () => {
  responsive.compact = true;
  renderWorkspace();
  const table = screen.getByRole('table');
  expect(within(table).getAllByRole('columnheader')).toHaveLength(2);
  expect(within(table).getByText('Birth certificate')).toBeVisible();
  const row = within(table).getAllByRole('row')[1];
  const cells = within(row).getAllByRole('cell');
  expect(within(cells[0]).getByText('Accepted')).toBeVisible();
  expect(within(cells[1]).getByRole('button', { name: 'View Birth certificate' })).toBeVisible();
  expect(within(table).queryByRole('button', { name: 'Sort by Online Copy' })).not.toBeInTheDocument();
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
  const view = screen.getByRole('button', { name: 'View Birth certificate' });
  await userEvent.click(view);
  const image = await screen.findByRole('img', { name: 'Birth certificate preview' });
  expect(image).toHaveAttribute('src', 'blob:student-private-preview');
  const dialog = screen.getByRole('dialog', { name: 'Birth certificate' });
  expect(within(dialog).getByRole('img', { name: 'Birth certificate preview' })).toBe(image);
  expect(dialog.contains(document.activeElement)).toBe(true);
  expect(JSON.stringify(store.getState().api)).not.toContain('blob:student-private-preview');
  await userEvent.click(screen.getByRole('button', { name: 'Zoom in' }));
  expect(screen.getByText('125%')).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Fit to page' }));
  expect(screen.getByText('100%')).toBeVisible();
  await userEvent.click(within(dialog).getByRole('button', { name: 'close' }));
  expect(screen.queryByRole('img', { name: 'Birth certificate preview' })).not.toBeInTheDocument();
  expect(revokeUrl).toHaveBeenCalledWith('blob:student-private-preview');
  await waitFor(() => expect(view).toHaveFocus());
});

it('closes a pending protected preview from the footer without waiting for the read', async () => {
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
  await userEvent.click(screen.getByRole('button', { name: 'View Birth certificate' }));
  await waitFor(() => expect(finishRead).toBeDefined());
  expect(screen.getByLabelText('Loading document preview')).toBeVisible();
  await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Close' }));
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
  await userEvent.click(screen.getByRole('button', { name: 'View Birth certificate' }));
  expect(await screen.findByTitle('Birth certificate preview')).toHaveAttribute(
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
  await userEvent.click(screen.getByRole('button', { name: 'View Birth certificate' }));
  await waitFor(() =>
    expect(feedback.error).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'The document could not be opened. Try again or download it.',
      })
    )
  );
  expect(within(screen.getByRole('dialog')).getByRole('button', { name: 'close' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Download Birth certificate' })).toBeEnabled();
  expect(screen.queryByRole('button', { name: 'Retry preview' })).not.toBeInTheDocument();
  expect(requests).toBe(1);
});

it('handles unsupported formats and image decode failure without an unsafe URL', async () => {
  mswServer.use(
    http.get(endpoint, () => new HttpResponse('text', { headers: { 'Content-Type': 'text/html' } }))
  );
  renderWorkspace();
  await userEvent.click(screen.getByRole('button', { name: 'View Birth certificate' }));
  expect(await screen.findByText(/Preview is unavailable for this format/)).toBeVisible();
  expect(createUrl).not.toHaveBeenCalled();
  mswServer.use(
    http.get(
      endpoint,
      () => new HttpResponse('image', { headers: { 'Content-Type': 'image/jpeg' } })
    )
  );
  await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'close' }));
  await userEvent.click(screen.getByRole('button', { name: 'View Birth certificate' }));
  fireEvent.error(await screen.findByRole('img', { name: 'Birth certificate preview' }));
  await waitFor(() =>
    expect(feedback.error).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'The document could not be opened. Try again or download it.',
      })
    )
  );
  expect(screen.queryByRole('button', { name: 'Retry preview' })).not.toBeInTheDocument();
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
  expect(screen.getByRole('button', { name: 'View Birth certificate' })).toBeEnabled();
  await userEvent.click(screen.getByRole('button', { name: 'More actions for Birth certificate' }));
  await userEvent.click(screen.getByRole('menuitem', { name: 'History for Birth certificate' }));
  const history = await screen.findByRole('dialog');
  expect(within(history).getByText(/Physical original recorded/i)).toBeVisible();
  expect(within(history).getByText('birth-certificate.pdf')).toBeVisible();
  expect(within(history).getByText('Version 2 · Latest')).toBeVisible();
});

it('keeps missing requirements honest and exposes only permitted write actions', async () => {
  const onAction = vi.fn();
  renderWorkspace({ summary: documentSummary, onAction });
  expect(screen.getByText('Missing')).toBeVisible();
  expect(screen.getByRole('button', { name: /View Birth certificate:/ })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Download Birth certificate' })).toBeDisabled();
  await userEvent.click(screen.getByRole('button', { name: 'More actions for Birth certificate' }));
  await userEvent.click(screen.getByRole('menuitem', { name: 'Upload document' }));
  expect(onAction).toHaveBeenCalledWith('upload', documentSummary.requirements[0]);
  expect(screen.queryByRole('menuitem', { name: /waiv/i })).not.toBeInTheDocument();
});

it('respects read-only and access guards without fetching private bytes', async () => {
  const request = vi.fn();
  mswServer.use(
    http.get(endpoint, () => {
      request();
      return new HttpResponse('secret');
    })
  );
  renderWorkspace({ summary: documentSummary, readOnly: true });
  await userEvent.click(screen.getByRole('button', { name: /More actions/ }));
  expect(screen.queryByRole('menuitem', { name: 'Upload document' })).not.toBeInTheDocument();
  expect(screen.getByRole('menuitem', { name: 'History for Birth certificate' })).toHaveAttribute(
    'aria-disabled',
    'true'
  );
  cleanup();
  renderWorkspace({ access: { ...permissions, view: false, download: false } });
  expect(screen.getByRole('button', { name: /View Birth certificate:/ })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Download Birth certificate' })).toBeDisabled();
  await userEvent.click(screen.getByRole('button', { name: /More actions/ }));
  expect(screen.getByRole('menuitem', { name: 'History for Birth certificate' })).toHaveAttribute(
    'aria-disabled',
    'true'
  );
  expect(request).not.toHaveBeenCalled();
});

it('locks document mutation menu while the parent operation is busy', async () => {
  renderWorkspace({ summary: documentSummary, disabled: true });
  await userEvent.click(screen.getByRole('button', { name: 'More actions for Birth certificate' }));
  expect(screen.getByRole('menuitem', { name: 'Upload document' })).toHaveAttribute(
    'aria-disabled',
    'true'
  );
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

it('keeps real document blockers visible even when no write action is currently available', () => {
  const summary = uploadedSummary();
  summary.blockers = ['Independent review is still required.'];
  summary.requirements[0].status = 'pendingReview';
  renderWorkspace({ summary });
  expect(screen.getByText('Independent review is still required.')).toBeVisible();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.getByText('0 of 1 required documents resolved')).toBeVisible();
});

it('omits the redundant inactive-stage read-only notice without hiding document status', () => {
  const summary = uploadedSummary();
  summary.isActive = false;
  summary.blockers = ['This document verification stage is read-only.'];
  renderWorkspace({ summary });
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.queryByText('Admission documents · Read-only')).not.toBeInTheDocument();
  expect(screen.getByText('1 of 1 required documents resolved')).toBeVisible();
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
  expect(screen.getByText('Missing')).toBeVisible();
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
  expect(screen.queryByRole('button', { name: 'View Birth certificate' })).not.toBeInTheDocument();
  expect(createUrl).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button', { name: 'Show not applicable (1)' }));
  expect(screen.getByText(/^Not applicable$/i)).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'View Birth certificate' }));
  expect(await screen.findByRole('img', { name: 'Birth certificate preview' })).toBeVisible();
  await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'close' }));
  await userEvent.click(screen.getByRole('button', { name: 'Hide not applicable (1)' }));
  expect(screen.queryByRole('img', { name: 'Birth certificate preview' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'View Birth certificate' })).not.toBeInTheDocument();
  expect(revokeUrl).toHaveBeenCalledWith('blob:student-private-preview');
  await userEvent.click(screen.getByRole('button', { name: 'Show not applicable (1)' }));
  expect(screen.queryByRole('img', { name: 'Birth certificate preview' })).not.toBeInTheDocument();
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
  const view = screen.getByRole('button', { name: 'View Birth certificate' });
  await userEvent.click(view);
  const dialog = screen.getByRole('dialog', { name: 'Birth certificate' });
  expect(dialog).toHaveAttribute('aria-modal', 'true');
  expect(await screen.findByRole('img', { name: 'Birth certificate preview' })).toBeVisible();
  await userEvent.keyboard('{Escape}');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(revokeUrl).toHaveBeenCalledWith('blob:student-private-preview');
  await waitFor(() => expect(view).toHaveFocus());
});
