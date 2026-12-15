import React from 'react';
import { it, vi, expect, describe, beforeEach } from 'vitest';
import { ConcessionStatusType } from 'src/enums/concession-status-type';
import { act, render, screen, within, waitFor, fireEvent } from '@testing-library/react';
import { concessionRequestErrorMessage } from 'src/utils/concession-request-error';
import { useRejectConcessionRequestMutation } from 'src/redux/finance/ConcessionManagement/concessionManagementApi';

import ViewConcessionRequest from './ConcessionAdminViewForm';

vi.mock('src/components/confirm-dialog', () => ({ ConfirmDialog: () => null }));
vi.mock('src/components/customDialog', () => ({
  default: ({ open, title, headerContent, children }: any) =>
    open ? (
      <div role="dialog" aria-label={title}>
        {headerContent}
        {children}
      </div>
    ) : null,
  DialogScrollContent: ({ children }: any) => children,
}));

const state = vi.hoisted(() => ({
  check: vi.fn(),
  preview: vi.fn(),
  approve: vi.fn(),
  reject: vi.fn(),
  toast: vi.fn(),
  refetch: vi.fn(),
  queryPhase: 'ready',
  totalCount: 1,
  userId: 'checker',
  yearId: 'year',
  availableActions: ['view', 'approve', 'reject'] as string[],
}));
vi.mock('react-redux', () => ({
  useSelector: (select: any) =>
    select({
      globalState: { currentYear: { id: state.yearId } },
      auth: { user: { sub: state.userId }, permissions: [] },
    }),
}));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { error: state.toast, success: vi.fn() },
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/components/scrollbar', () => ({
  Scrollbar: ({ children }: any) => <div>{children}</div>,
}));
vi.mock('src/components/preview-document/DocumentPreviewDialog', () => ({ default: () => null }));
vi.mock('./StucentConcessionCard', () => ({ default: () => <div>Student information</div> }));
vi.mock('./ConcessionFeeHeadApprovalView', () => ({
  default: ({ onBack }: { onBack: () => void }) => (
    <div>
      Approval panel
      <button type="button" onClick={onBack}>
        Back to requests
      </button>
    </div>
  ),
}));
vi.mock('./ConcessionRequestDetails', () => ({
  default: ({ item, onClose }: any) => (
    <div role="dialog" aria-label="Request details">
      {item.studentConcessionTypeRequestId}
      <button type="button" onClick={onClose}>
        Close details
      </button>
    </div>
  ),
}));
vi.mock('./ConcessionItemCard', () => ({
  default: ({ item, onApprove, onReject, onViewDetails, approvalChecking }: any) => (
    <>
      <button type="button" disabled={approvalChecking} onClick={() => onApprove(item)}>
        Approve request
      </button>
      <button type="button" onClick={() => onReject(item)}>
        Reject request
      </button>
      <button type="button" onClick={() => onViewDetails(item)}>
        View request details
      </button>
    </>
  ),
}));
vi.mock('src/redux/finance/ConcessionManagement/concessionManagementApi', () => ({
  useGetStudentConcessionDetailsQuery: vi.fn(),
  useDeleteConcessionApplicationMutation: vi.fn(),
  useRejectConcessionRequestMutation: vi.fn(),
  useUploadConcessionDocumentsMutation: vi.fn(),
  useUploadConcessionDocumentFileMutation: vi.fn(),
  useGetConcessionApprovalContextQuery: () => ({}),
  usePreviewConcessionApprovalMutation: () => [
    (args: unknown) => ({ unwrap: () => state.preview(args) }),
    {},
  ],
  useApproveConcessionRequestMutation: () => [
    (args: unknown) => ({ unwrap: () => state.approve(args) }),
    {},
  ],
  useLazyGetConcessionApprovalContextQuery: () => [
    (...args: unknown[]) => ({ unwrap: () => state.check(...args) }),
  ],
}));
vi.mock('src/redux/customQueryAndMutation', () => ({
  default: ({ type, currentQueryAndMutation }: any) => {
    if (type === 'mutation') {
      return [
        (args: unknown) => ({
          unwrap: () =>
            currentQueryAndMutation === useRejectConcessionRequestMutation
              ? state.reject(args)
              : Promise.resolve(),
        }),
        {},
      ];
    }
    const currentData =
      state.queryPhase === 'error' || state.queryPhase === 'loading'
        ? undefined
        : {
            totalCount: state.totalCount,
            items: [
              {
                id: 'request',
                studentConcessionTypeRequestId: 'request',
                requesterId: 'maker',
                availableActions: state.availableActions,
                status: ConcessionStatusType.Pending,
                requiredDocuments: [],
                totalAmount: 500,
                concurrencyStamp: 'request-stamp',
              },
            ],
          };
    return {
      data: currentData,
      currentData,
      isError: state.queryPhase === 'error',
      isFetching: state.queryPhase === 'loading' || state.queryPhase === 'refreshing',
      refetch: state.refetch,
    };
  },
}));

const setup = () =>
  render(<ViewConcessionRequest student={{ studentId: 'student' } as any} onClose={vi.fn()} />);
const approve = () => fireEvent.click(screen.getByRole('button', { name: 'Approve request' }));
const duplicateMessage = concessionRequestErrorMessage('Finance:Concession:010034');

describe('Student concession approval entry', () => {
  it.each(['year', 'student'])('closes selected details when the %s scope changes', (scope) => {
    const view = setup();
    fireEvent.click(screen.getByRole('button', { name: 'View request details' }));
    expect(screen.getByRole('dialog', { name: 'Request details' })).toHaveTextContent('request');
    if (scope === 'year') state.yearId = 'other-year';
    view.rerender(
      <ViewConcessionRequest
        student={{ studentId: scope === 'student' ? 'other-student' : 'student' } as any}
        onClose={vi.fn()}
      />
    );
    expect(screen.queryByRole('dialog', { name: 'Request details' })).not.toBeInTheDocument();
  });

  beforeEach(() => {
    state.userId = 'checker';
    state.yearId = 'year';
    state.availableActions = ['view', 'approve', 'reject'];
    state.queryPhase = 'ready';
    state.totalCount = 1;
    state.refetch.mockClear();
    state.check.mockReset().mockResolvedValue({
      requestConcurrencyStamp: 'request-stamp',
      previewFingerprint: 'context-fingerprint',
    });
    state.preview.mockReset().mockResolvedValue({
      requestConcurrencyStamp: 'request-stamp',
      previewFingerprint: 'preview-fingerprint',
      totalApprovedAmount: 500,
    });
    state.approve.mockReset().mockResolvedValue({});
    state.reject.mockReset().mockResolvedValue({});
    state.toast.mockClear();
  });

  it('keeps status navigation available while the first request is loading', () => {
    state.queryPhase = 'loading';
    setup();
    const tab = screen.getByRole('tab', { name: 'Pending' });
    const panel = screen.getByRole('tabpanel', { name: 'Pending' });
    expect(tab).toHaveAttribute('aria-controls', panel.id);
    expect(panel).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('group', { name: 'Loading concession requests' })).toBeVisible();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  });

  it('retains the current request and uses skeleton counts during refresh', () => {
    state.queryPhase = 'refreshing';
    const view = setup();
    expect(screen.getByRole('button', { name: 'View request details' })).toBeVisible();
    expect(screen.getByRole('tabpanel', { name: 'Pending' })).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();

    state.queryPhase = 'ready';
    view.rerender(<ViewConcessionRequest student={{ studentId: 'student' } as any} onClose={vi.fn()} />);
    expect(screen.getByRole('tab', { name: 'Pending 1' })).toBeVisible();
  });

  it('shows an error with retry when the request fails', () => {
    state.queryPhase = 'error';
    setup();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Unable to load this student’s concessions.'
    );
    expect(
      screen.queryByText('This student has no concession requests yet.')
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(state.refetch).toHaveBeenCalledOnce();
  });

  it('identifies counts based on a partial page and offers the full worklist', () => {
    state.totalCount = 25;
    const onClose = vi.fn();
    render(<ViewConcessionRequest student={{ studentId: 'student' } as any} onClose={onClose} />);
    expect(screen.getByText(/Showing the latest 1 of 25 requests/)).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Open concessions worklist' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('does not open approval when the server offers only View', () => {
    state.availableActions = ['view'];
    setup();
    approve();
    expect(state.check).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog', { name: 'Approve Concession' })).not.toBeInTheDocument();
  });

  it('opens a simple approval dialog over the concession view and submits only on confirmation', async () => {
    render(
      <ViewConcessionRequest
        student={{ studentId: 'student' } as any}
        onClose={vi.fn()}
        renderHeader={() => (
          <header>
            <h1>View Concession</h1>
            <button type="button">Back to concessions</button>
          </header>
        )}
      />
    );
    expect(screen.getByRole('button', { name: 'Back to concessions' })).toBeVisible();
    approve();
    const dialog = within(await screen.findByRole('dialog', { name: 'Approve Concession' }));
    expect(screen.getByRole('heading', { name: 'View Concession' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Back to concessions' })).toBeVisible();
    expect(screen.queryByText('Approval panel')).not.toBeInTheDocument();
    fireEvent.change(dialog.getByRole('textbox', { name: 'Approval note (optional)' }), {
      target: { value: 'Verified documents.' },
    });
    expect(state.approve).not.toHaveBeenCalled();
    fireEvent.click(dialog.getByRole('button', { name: 'Approve' }));
    await waitFor(() =>
      expect(state.approve).toHaveBeenCalledWith({
        studentConcessionTypeRequestId: 'request',
        body: {
          message: 'Verified documents.',
          requestConcurrencyStamp: 'request-stamp',
          previewFingerprint: 'preview-fingerprint',
          idempotencyKey: expect.any(String),
        },
      })
    );
  });

  it('opens the rejection dialog directly and submits the entered reason', async () => {
    render(
      <ViewConcessionRequest
        student={{
          studentId: 'student',
          name: 'Asha Patel',
          grNo: '001001',
          rollNo: '7',
          standardName: 'Class 4',
          divisionName: 'B',
        } as any}
        onClose={vi.fn()}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Reject request' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Reject Concession' }));
    expect(dialog.getByText('Asha Patel')).toBeVisible();
    expect(dialog.getByText('Student Details')).toBeVisible();
    expect(dialog.getByText('001001', { exact: true })).toBeVisible();
    expect(dialog.getByText('7', { exact: true })).toBeVisible();
    expect(dialog.getByText('Class 4 / B')).toBeVisible();
    expect(state.check).not.toHaveBeenCalled();
    expect(dialog.queryByText(/Requested impact/)).not.toBeInTheDocument();
    fireEvent.click(dialog.getByRole('button', { name: 'Reject' }));
    expect(await dialog.findByText('Reason is required')).toBeVisible();
    expect(state.reject).not.toHaveBeenCalled();
    fireEvent.change(dialog.getByRole('textbox', { name: /Reason/ }), {
      target: { value: '  Supporting evidence is incomplete.  ' },
    });
    fireEvent.click(dialog.getByRole('button', { name: 'Reject' }));
    await waitFor(() =>
      expect(state.reject).toHaveBeenCalledWith({
        studentConcessionTypeRequestId: 'request',
        body: {
          message: 'Supporting evidence is incomplete.',
          requestConcurrencyStamp: 'request-stamp',
          idempotencyKey: expect.any(String),
        },
      })
    );
  });

  it.each([
    { benefitBlocker: { code: 'Finance:Concession:010034', message: 'Finance:Concession:010034' } },
    { benefitBlocker: { code: 'Finance:Concession:010034', message: duplicateMessage } },
  ])('keeps the request card visible and toasts the context blocker', async (context) => {
    state.check.mockResolvedValue(context);
    setup();
    approve();
    await waitFor(() => expect(state.toast).toHaveBeenCalledWith({ message: duplicateMessage }));
    expect(screen.queryByRole('dialog', { name: 'Approve Concession' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Approve request' })).toBeEnabled();
  });

  it('maps a duplicate-benefit HTTP error to a toast without opening approval', async () => {
    state.check.mockRejectedValue({
      status: 403,
      data: {
        error: {
          code: 'Finance:Concession:010034',
          message: 'An internal error occurred during your request!',
        },
      },
    });
    setup();
    approve();
    await waitFor(() => expect(state.toast).toHaveBeenCalledWith({ message: duplicateMessage }));
    expect(screen.queryByRole('dialog', { name: 'Approve Concession' })).not.toBeInTheDocument();
  });

  it('waits for fresh eligibility and prevents duplicate clicks before opening approval', async () => {
    let resolve!: (value: object) => void;
    state.check.mockReturnValue(
      new Promise((done) => {
        resolve = done;
      })
    );
    setup();
    approve();
    expect(screen.queryByRole('dialog', { name: 'Approve Concession' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Approve request' })).toBeDisabled();
    approve();
    expect(state.check).toHaveBeenCalledTimes(1);
    expect(state.check).toHaveBeenCalledWith('request', false);
    await act(async () => resolve({}));
    expect(screen.getByRole('dialog', { name: 'Approve Concession' })).toBeVisible();
    expect(state.toast).not.toHaveBeenCalled();
  });

  it('stays on the list after a failed check and permits a fresh retry', async () => {
    state.check.mockRejectedValueOnce({ status: 500, data: { title: 'Request failed' } });
    setup();
    approve();
    await waitFor(() => expect(state.toast).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole('dialog', { name: 'Approve Concession' })).not.toBeInTheDocument();
    approve();
    expect(await screen.findByRole('dialog', { name: 'Approve Concession' })).toBeVisible();
    expect(state.check).toHaveBeenCalledTimes(2);
  });

  it('preserves the maker-checker restriction before making a preflight request', () => {
    state.userId = 'maker';
    setup();
    approve();
    expect(state.check).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog', { name: 'Approve Concession' })).not.toBeInTheDocument();
  });

  it('does not toast or open approval after leaving the view', async () => {
    let reject!: (error: object) => void;
    state.check.mockReturnValue(
      new Promise((_, fail) => {
        reject = fail;
      })
    );
    const view = setup();
    approve();
    view.unmount();
    await act(async () => reject({ status: 500 }));
    expect(state.toast).not.toHaveBeenCalled();
  });
});
