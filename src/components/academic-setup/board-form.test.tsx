import { vi, it, expect, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

import { BoardForm } from './board-form';

const { useImpact, refetch, updateBoard } = vi.hoisted(() => ({
  useImpact: vi.fn(),
  refetch: vi.fn(),
  updateBoard: vi.fn(),
}));

vi.mock('src/redux/board/boardApi', () => ({
  useGetBoardEditImpactQuery: useImpact,
  useAddBoardMutation: () => [vi.fn(), {}],
  useUpdateBoardMutation: () => [updateBoard, {}],
}));

vi.mock('./board-name-field', () => ({ BoardNameField: () => <input aria-label="Board name" /> }));
vi.mock('./board-date-fields', () => ({ BoardDateFields: () => null }));

beforeEach(() => {
  useImpact.mockReset();
  refetch.mockReset();
  updateBoard.mockReset();
});

const editData = { id: 'board-1', type: 0, startDate: '2026-04-01', endDate: '2027-03-31' };

it('shows usage and instructions in place of the edit fields for a board in use', () => {
  useImpact.mockReturnValue({ currentData: [{ label: 'Mediums of instruction', count: 2 }] });
  const close = vi.fn();
  render(<BoardForm editData={editData} academicYearId="year-1" handleClose={close} />);

  expect(screen.getByText('Mediums of instruction')).toBeVisible();
  expect(screen.getByText('2')).toBeVisible();
  expect(screen.getByText(/remove or reassign/i)).toBeVisible();
  expect(screen.queryByRole('textbox', { name: 'Board name' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Submit' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(close).toHaveBeenCalledOnce();
});

it('keeps editing unavailable during loading or failure and offers a retry', () => {
  const props = { editData, academicYearId: 'year-1', handleClose: vi.fn() };
  useImpact.mockReturnValue({ isFetching: true, currentData: [] });
  const { rerender } = render(<BoardForm {...props} />);
  expect(screen.getByRole('status')).toHaveTextContent('Checking board usage');
  expect(screen.queryByRole('button', { name: 'Submit' })).not.toBeInTheDocument();

  useImpact.mockReturnValue({ isError: true, currentData: [], refetch });
  rerender(<BoardForm {...props} />);
  expect(screen.queryByRole('button', { name: 'Submit' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(refetch).toHaveBeenCalledOnce();

  useImpact.mockReturnValue({ currentData: [] });
  rerender(<BoardForm {...props} />);
  expect(screen.getByRole('textbox', { name: 'Board name' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Submit' })).toBeEnabled();
});

it('refreshes the list when the server rejects a save because new usage appeared', async () => {
  useImpact.mockReturnValue({ currentData: [], refetch });
  updateBoard.mockReturnValue({
    unwrap: async () => {
      throw Object.assign(new Error('Board is in use'), {
        data: { errorCode: 'ShikshaMitra.TenantSettings:EducationBoardInUse' },
      });
    },
  });
  const props = { editData, academicYearId: 'year-1', handleClose: vi.fn() };
  const { rerender } = render(<BoardForm {...props} />);
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Confirm' }));
  await waitFor(() => expect(refetch).toHaveBeenCalledOnce());
  expect(props.handleClose).not.toHaveBeenCalled();

  useImpact.mockReturnValue({ currentData: [{ label: 'Payment terms', count: 1 }], refetch });
  rerender(<BoardForm {...props} />);
  expect(screen.getByText('Payment terms')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Submit' })).not.toBeInTheDocument();
});

it('saves legacy board dates as their original calendar dates at UTC midnight', async () => {
  useImpact.mockReturnValue({ currentData: [] });
  updateBoard.mockReturnValue({ unwrap: async () => ({}) });
  const handleClose = vi.fn();
  render(<BoardForm
    editData={{ ...editData, startDate: '2029-05-31T18:30:00Z', endDate: '2030-05-28T18:30:00Z' }}
    academicYearId="year-1"
    handleClose={handleClose}
  />);
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Confirm' }));
  await waitFor(() => expect(updateBoard).toHaveBeenCalledWith({
    id: editData.id,
    body: expect.objectContaining({
      startDate: '2029-06-01T00:00:00.000Z',
      endDate: '2030-05-29T00:00:00.000Z',
    }),
  }));
});
