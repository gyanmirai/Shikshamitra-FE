import { it, vi, expect } from 'vitest';
import { renderWithProviders } from 'src/test/test-utils';
import { screen, waitFor, fireEvent } from '@testing-library/react';

import { ReservationDecisionDialog } from './ReservationDecisionDialog';

it('requires a rejection reason and keeps it available after a failed save', async () => {
  const close = vi.fn();
  const reject = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  renderWithProviders(
    <ReservationDecisionDialog
      decision={{ id: 'request-1', type: 'reject' }}
      approving={false}
      onClose={close}
      onReject={reject}
    />
  );
  const confirm = await screen.findByRole('button', { name: 'Confirm Rejection' });
  const reason = screen.getByRole('textbox', { name: /Rejection Reason/ });
  fireEvent.change(reason, { target: { value: '  ' } });
  fireEvent.click(confirm);
  expect(await screen.findByText('Rejection reason is mandatory.')).toBeInTheDocument();
  expect(reject).not.toHaveBeenCalled();
  fireEvent.change(reason, { target: { value: 'Occupied' } });
  fireEvent.click(confirm);
  await waitFor(() => expect(confirm).toBeEnabled());
  expect(reject).toHaveBeenCalledWith('request-1', 'Occupied');
  expect(reason).toHaveValue('Occupied');
  expect(close).not.toHaveBeenCalled();
  fireEvent.click(confirm);
  await waitFor(() => expect(close).toHaveBeenCalledOnce());
  expect(reject).toHaveBeenCalledTimes(2);
});

it('approves only the selected reservation', async () => {
  const approve = vi.fn();
  const close = vi.fn();
  renderWithProviders(
    <ReservationDecisionDialog
      decision={{ id: 'request-2', type: 'approve' }}
      approving={false}
      onClose={close}
      onApprove={approve}
    />
  );
  fireEvent.click(await screen.findByRole('button', { name: 'Approve' }));
  expect(approve).toHaveBeenCalledWith('request-2');
  expect(close).toHaveBeenCalledOnce();
});
