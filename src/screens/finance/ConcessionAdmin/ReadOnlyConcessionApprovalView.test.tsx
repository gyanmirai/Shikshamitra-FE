import type { ReactElement } from 'react';

import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { shikshaMitraToast } from 'src/components/toast';
import { it, vi, expect, describe, beforeEach } from 'vitest';
import { defaultSettings } from 'src/components/settings/config-settings';
import {
  act,
  screen,
  within,
  waitFor,
  fireEvent,
  render as renderComponent,
} from '@testing-library/react';

import ReadOnlyConcessionApprovalView from './ReadOnlyConcessionApprovalView';
import { approvalContext } from '../../../../e2e/fixtures/concession-request-ui/data';

const mocks = vi.hoisted(() => ({
  context: {} as any,
  preview: vi.fn(),
  approve: vi.fn(),
  refetch: vi.fn(),
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/components/customizabaleTable', () => ({ default: () => null }));
vi.mock('../feeRefund/Components/CashRefundRouting', () => ({
  default: ({ onChange }: { onChange: (value: { expenseCategoryId: string }) => void }) => (
    <button type="button" onClick={() => onChange({ expenseCategoryId: 'cash-expense' })}>
      Use cash expense category
    </button>
  ),
}));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock('src/redux/finance/ConcessionManagement/concessionManagementApi', () => ({
  useGetConcessionApprovalContextQuery: () => ({ ...mocks.context, refetch: mocks.refetch }),
  usePreviewConcessionApprovalMutation: () => [mocks.preview, { isLoading: false }],
  useApproveConcessionRequestMutation: () => [mocks.approve, { isLoading: false }],
}));
const item = {
  studentConcessionTypeRequestId: 'request',
  concessionTypeName: 'Sibling tuition concession',
} as any;
const theme = createTheme(defaultSettings);
const render = (element: ReactElement) =>
  renderComponent(<ThemeProvider theme={theme}>{element}</ThemeProvider>);
beforeEach(() => {
  vi.clearAllMocks();
  mocks.context = { data: approvalContext, isLoading: false, isError: false };
  mocks.preview.mockImplementation(() => ({
    unwrap: async () => ({
      totalApprovedAmount: 400,
      refundRequestAmount: 100,
      autoCreateRefund: false,
    }),
  }));
  mocks.approve.mockImplementation(() => ({ unwrap: async () => ({ refundRequests: [] }) }));
});
describe('concession approval review', () => {
  it('shows the reviewed amount when checking finishes and waits for approval before returning', async () => {
    const onBack = vi.fn();
    let finishPreview!: (value: {
      totalApprovedAmount: number;
      refundRequestAmount: number;
      autoCreateRefund: boolean;
    }) => void;
    let finishApproval!: (value: { refundRequests: [] }) => void;
    mocks.preview.mockReturnValue({
      unwrap: () =>
        new Promise((resolve) => {
          finishPreview = resolve;
        }),
    });
    mocks.approve.mockReturnValue({
      unwrap: () =>
        new Promise((resolve) => {
          finishApproval = resolve;
        }),
    });
    render(<ReadOnlyConcessionApprovalView selectedItem={item} mode="Approve" onBack={onBack} />);

    const review = screen.getByRole('button', { name: 'Review impact' });
    fireEvent.click(review);
    expect(screen.getByRole('status')).toHaveTextContent('Checking financial impact');
    expect(review).toBeDisabled();
    expect(screen.getByLabelText('Approval note')).toBeDisabled();
    expect(screen.queryByText('Concession to approve')).not.toBeInTheDocument();

    await act(async () =>
      finishPreview({ totalApprovedAmount: 400, refundRequestAmount: 0, autoCreateRefund: true })
    );
    const status = within(screen.getByRole('status'));
    expect(status.getByText('Concession to approve')).toBeVisible();
    expect(status.getByText(/₹\s*400/)).toBeVisible();
    expect(screen.getByLabelText('Approval note')).toBeEnabled();

    const confirm = screen.getByRole('button', { name: 'Confirm approval' });
    fireEvent.click(confirm);
    fireEvent.click(confirm);
    expect(screen.getByRole('status')).toHaveTextContent('Approving concession');
    expect(confirm).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Back' })).toBeDisabled();
    expect(mocks.approve).toHaveBeenCalledTimes(1);
    expect(onBack).not.toHaveBeenCalled();

    await act(async () => finishApproval({ refundRequests: [] }));
    expect(shikshaMitraToast.success).toHaveBeenCalledWith({
      message: 'Concession approved successfully.',
    });
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('requires a new review when refreshed balances have a different fingerprint', async () => {
    const view = () => (
      <ReadOnlyConcessionApprovalView selectedItem={item} mode="Approve" onBack={vi.fn()} />
    );
    const { rerender } = render(view());

    fireEvent.click(screen.getByRole('button', { name: 'Review impact' }));
    await screen.findByRole('button', { name: 'Confirm approval' });
    mocks.context = {
      ...mocks.context,
      data: { ...approvalContext, previewFingerprint: 'new-fingerprint' },
    };
    rerender(<ThemeProvider theme={theme}>{view()}</ThemeProvider>);

    expect(screen.queryByText('Concession to approve')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Review impact' }));
    await screen.findByRole('button', { name: 'Confirm approval' });
    expect(mocks.preview).toHaveBeenLastCalledWith({
      concessionRequestId: 'request',
      body: { requestConcurrencyStamp: 'stamp', previewFingerprint: 'new-fingerprint' },
    });
    expect(mocks.approve).not.toHaveBeenCalled();
  });

  it('requires server review before confirming and preserves approval metadata and note', async () => {
    const onBack = vi.fn();
    render(<ReadOnlyConcessionApprovalView selectedItem={item} mode="Approve" onBack={onBack} />);
    fireEvent.change(screen.getByLabelText('Approval note'), {
      target: { value: '  Verified documents  ' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Review impact' }));
    await screen.findByRole('button', { name: 'Confirm approval' });
    expect(mocks.approve).not.toHaveBeenCalled();
    expect(screen.getByText(/create its linked refund requests manually/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm approval' }));
    await waitFor(() => expect(mocks.approve).toHaveBeenCalled());
    expect(mocks.approve.mock.calls[0][0]).toMatchObject({
      studentConcessionTypeRequestId: 'request',
      body: {
        message: 'Verified documents',
        requestConcurrencyStamp: 'stamp',
        previewFingerprint: 'fingerprint',
        idempotencyKey: expect.any(String),
      },
    });
    await waitFor(() => expect(onBack).toHaveBeenCalled());
  });
  it('reports that an automatically approved refund is ready for payout', async () => {
    mocks.preview.mockReturnValue({
      unwrap: async () => ({
        totalApprovedAmount: 400,
        refundRequestAmount: 100,
        autoCreateRefund: true,
        allowedRefundMethods: ['Cheque'],
        refundPreviewFingerprint: 'refund-fingerprint',
      }),
    });
    mocks.approve.mockReturnValue({
      unwrap: async () => ({ refundRequests: [{ status: 'Approved' }] }),
    });
    render(<ReadOnlyConcessionApprovalView selectedItem={item} mode="Approve" onBack={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Review impact' }));
    const confirm = await screen.findByRole('button', { name: 'Confirm approval' });
    expect(confirm).toBeDisabled();
    fireEvent.mouseDown(screen.getByRole('combobox', { name: /refund method/i }));
    fireEvent.click(await screen.findByRole('option', { name: 'Cheque' }));
    expect(confirm).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/student.*parent name/i), {
      target: { value: 'Anita Rao' },
    });
    fireEvent.click(confirm);
    expect(mocks.approve).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({
          refundPayment: {
            method: 'Cheque',
            paymentDetails: { payeeName: 'Anita Rao' },
            previewFingerprint: 'refund-fingerprint',
          },
        }),
      })
    );
    await waitFor(() =>
      expect(shikshaMitraToast.success).toHaveBeenCalledWith({
        message: 'Concession approved. Record the payout in Approved refunds.',
      })
    );
  });
  it('submits a cash refund for independent review without authorizing a payout', async () => {
    mocks.preview.mockReturnValue({
      unwrap: async () => ({
        totalApprovedAmount: 400,
        refundRequestAmount: 100,
        autoCreateRefund: true,
        allowedRefundMethods: ['Cash'],
        canCompleteCashRefund: false,
        canFundCashRefund: false,
        refundPreviewFingerprint: 'cash-refund-fingerprint',
        academicYearId: 'year',
      }),
    });
    mocks.approve.mockReturnValue({
      unwrap: async () => ({ refundRequests: [{ method: 'Cash', status: 'Submitted' }] }),
    });
    render(<ReadOnlyConcessionApprovalView selectedItem={item} mode="Approve" onBack={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Review impact' }));
    fireEvent.mouseDown(await screen.findByRole('combobox', { name: /refund method/i }));
    fireEvent.click(await screen.findByRole('option', { name: 'Cash' }));
    const approve = screen.getByRole('button', { name: 'Confirm approval' });
    expect(approve).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/received by/i), { target: { value: 'Anita Rao' } });
    expect(screen.queryByRole('button', { name: 'Use cash expense category' })).toBeNull();
    expect(screen.getByText(/Do not hand over cash now/)).toBeVisible();
    expect(screen.queryByRole('checkbox', { name: /cash was handed/i })).not.toBeInTheDocument();
    expect(approve).toBeEnabled();
    fireEvent.click(approve);
    expect(mocks.approve).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({
          refundPayment: {
            method: 'Cash',
            paymentDetails: { receivedBy: 'Anita Rao' },
            previewFingerprint: 'cash-refund-fingerprint',
          },
        }),
      })
    );
    await waitFor(() =>
      expect(shikshaMitraToast.success).toHaveBeenCalledWith({
        message: expect.stringContaining('independent approval'),
      })
    );
  });

  it('replays an uncertain approval with the original command and idempotency key', async () => {
    mocks.approve.mockReturnValueOnce({
      unwrap: async () => {
        throw Object.assign(new Error('Connection interrupted'), { status: 'FETCH_ERROR' });
      },
    });
    render(<ReadOnlyConcessionApprovalView selectedItem={item} mode="Approve" onBack={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Review impact' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Confirm approval' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Retry approval' }));
    expect(mocks.approve.mock.calls).toHaveLength(2);
    expect(mocks.approve.mock.calls[1]).toEqual(mocks.approve.mock.calls[0]);
  });

  it('blocks approval for changed balances', () => {
    mocks.context = {
      data: {
        ...approvalContext,
        feeHeadGroups: [{ ...approvalContext.feeHeadGroups[0], hasChangedSinceSubmission: true }],
      },
    };
    render(<ReadOnlyConcessionApprovalView selectedItem={item} mode="Approve" onBack={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Review impact' })).toBeDisabled();
    expect(screen.getByRole('alert')).toHaveTextContent('changed since submission');
  });
  it('retains a retry action when loading fails', () => {
    mocks.context = { isError: true };
    render(<ReadOnlyConcessionApprovalView selectedItem={item} mode="Approve" onBack={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(mocks.refetch).toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Review impact' })).not.toBeInTheDocument();
  });
});
