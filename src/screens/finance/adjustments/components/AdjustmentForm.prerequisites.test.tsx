import { it, vi, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { shikshaMitraToast } from 'src/components/toast';

import AdjustmentForm from './AdjustmentForm';

const state = vi.hoisted(() => ({ year: { id: 'year' }, eligibility: {} as any }));
vi.mock('react-redux', () => ({
  useSelector: () => ({ currentYear: state.year, isChanges: true }),
  useDispatch: () => vi.fn(),
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/components/scrollbar', () => ({ Scrollbar: ({ children }: any) => children }));
vi.mock('src/components/back-popup-check/BackPopUpCheck', () => ({
  BackPopUpChecked: ({ children }: any) => children,
}));
vi.mock('src/redux/finance/adjustments/adjustmentApi', () => ({
  useGetAdjustmentEligibilityQuery: () => state.eligibility,
}));
vi.mock('./AdjustmentGeneralInfoCard', () => ({ default: () => null }));
vi.mock('src/components/toast', () => ({ shikshaMitraToast: { error: vi.fn() } }));
vi.mock('../../feeRefund/NewRefundForm/FeeHeadRefundTable', () => ({
  default: () => <div>Paid source selection</div>,
}));

beforeEach(() => {
  state.eligibility = { currentData: { totalAdjustable: 0, feeHeads: [] } };
});

it('uses inline Formik validation for missing required remarks', async () => {
  state.eligibility = {
    currentData: { totalAdjustable: 100, feeHeads: [{ months: [{ adjustable: 100 }] }] },
  };
  const onSubmit = vi.fn();
  render(<AdjustmentForm hideStudentInfoForm initialData={{
    studentId: 'student',
    feeHeadRefunds: [{ feeHeadId: 'head', months: [{ month: 'June 2026', dueFeeId: 'source', amount: '1' }] }],
  }} onSubmit={onSubmit} onCancel={vi.fn()} />);
  const remarks = screen.getByRole('textbox', { name: /remarks/i });
  expect(remarks.closest('form')).toHaveAttribute('novalidate');
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
  expect(await screen.findByText('Remarks is required')).toBeVisible();
  expect(onSubmit).not.toHaveBeenCalled();
});

it('blocks an adjustment without an eligible paid source while retaining source selection and Cancel', () => {
  render(
    <AdjustmentForm
      hideStudentInfoForm
      initialData={{ studentId: 'student' }}
      onSubmit={vi.fn()}
      onCancel={vi.fn()}
    />
  );
  expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Cancel' })).toBeEnabled();
  expect(screen.getByText('Paid source selection')).toBeInTheDocument();
});

it('does not reuse a paid source from the previous student during a scope transition', () => {
  state.eligibility = { data: { totalAdjustable: 100 }, currentData: undefined, isFetching: true };
  render(
    <AdjustmentForm
      hideStudentInfoForm
      initialData={{ studentId: 'student' }}
      onSubmit={vi.fn()}
      onCancel={vi.fn()}
    />
  );
  expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
  expect(screen.queryByText(/total adjustable/i)).not.toBeInTheDocument();
});

it('shows the current student’s total adjustable balance before selecting installments', () => {
  state.eligibility = { currentData: { totalAdjustable: 1250.75, feeHeads: [] } };
  render(
    <AdjustmentForm
      hideStudentInfoForm
      initialData={{ studentId: 'student' }}
      onSubmit={vi.fn()}
      onCancel={vi.fn()}
    />
  );
  expect(screen.getByText(/total adjustable/i)).toHaveTextContent('₹ 1,250.75');
  expect(screen.getByText('No installments selected')).toBeInTheDocument();
});

it('permits every outstanding installment to be selected even on legacy eligibility responses', () => {
  state.eligibility = {
    currentData: { totalAdjustable: 200, feeHeads: [{ months: [
      { dueFeeId: 'june', kind: 1, adjustable: 100 },
      { dueFeeId: 'july', kind: 1, adjustable: 100 },
    ] }] },
  };
  render(
    <AdjustmentForm hideStudentInfoForm initialData={{
      studentId: 'student', remarks: 'Reduce pending fees',
      feeHeadRefunds: [{ feeHeadId: 'head', months: [
        { month: 'June 2026', dueFeeId: 'june', amount: '100' },
        { month: 'July 2026', dueFeeId: 'july', amount: '100' },
      ] }],
    }} onSubmit={vi.fn()} onCancel={vi.fn()} />
  );
  expect(screen.getByRole('button', { name: 'Submit' })).toBeEnabled();
});

it('waits for a successful save before resetting or closing and locks Cancel while saving', async () => {
  state.eligibility = {
    currentData: { totalAdjustable: 100, feeHeads: [{ months: [{ adjustable: 100 }] }] },
  };
  let finish!: () => void;
  const onSubmit = vi.fn(
    () =>
      new Promise<void>((resolve) => {
        finish = resolve;
      })
  );
  const onCancel = vi.fn();
  render(
    <AdjustmentForm
      hideStudentInfoForm
      initialData={{
        studentId: 'student',
        remarks: 'QA adjustment',
        feeHeadRefunds: [
          { feeHeadId: 'head', months: [{ month: 'June 2026', dueFeeId: 'source', amount: '1' }] },
        ],
      }}
      onSubmit={onSubmit}
      onCancel={onCancel}
    />
  );
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
  await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
  expect(onCancel).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
  const submitButton = screen.getByRole('button', { name: 'Submit' });
  expect(submitButton).toBeDisabled();
  expect(submitButton.querySelector('[role="progressbar"]')).not.toBeNull();
  expect(screen.getByRole('status', { name: 'Submitting adjustment…' })).toHaveStyle({
    width: '1px',
    height: '1px',
  });
  await act(async () => finish());
  await waitFor(() => expect(onCancel).toHaveBeenCalledTimes(1));
});

it('reviews a new adjustment before submitting and keeps the draft when dismissed', async () => {
  state.eligibility = {
    currentData: { totalAdjustable: 100, feeHeads: [{ feeHeadId: 'head', months: [{ dueFeeId: 'june', adjustable: 100, kind: 2, outstandingAmount: 100 }] }] },
  };
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  render(
    <AdjustmentForm
      requireConfirmation
      hideStudentInfoForm
      initialData={{
        studentId: 'student',
        studentName: 'Example Student',
        remarks: 'QA adjustment',
        feeHeadRefunds: [{ feeHeadId: 'head', months: [{ month: 'June 2026', dueFeeId: 'june', amount: '25' }] }],
      }}
      onSubmit={onSubmit}
      onCancel={vi.fn()}
    />
  );
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
  expect(await screen.findByRole('dialog', { name: 'Submit Adjustment?' })).toBeVisible();
  expect(screen.getByText('Example Student')).toBeVisible();
  const installment = screen.getByRole('listitem');
  expect(installment).toHaveTextContent('June 2026');
  expect(installment).toHaveTextContent(/25\.00.*75\.00 pending after approval/);
  expect(onSubmit).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }));
  expect(screen.getByRole('textbox', { name: /remarks/i })).toHaveValue('QA adjustment');
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
  await screen.findByRole('dialog', { name: 'Submit Adjustment?' });
  fireEvent.click(screen.getByRole('button', { name: 'Confirm adjustment' }));
  await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
});

it('reports a failed confirmation through the shared toast, keeps the review open and supports retry', async () => {
  state.eligibility = {
    currentData: { totalAdjustable: 100, feeHeads: [{ feeHeadId: 'head', months: [{ dueFeeId: 'june', adjustable: 100 }] }] },
  };
  vi.mocked(shikshaMitraToast.error).mockClear();
  const onSubmit = vi.fn().mockRejectedValueOnce(new Error('Save failed')).mockResolvedValueOnce(undefined);
  render(<AdjustmentForm requireConfirmation hideStudentInfoForm initialData={{
    studentId: 'student', studentName: 'Example Student', remarks: 'QA adjustment',
    feeHeadRefunds: [{ feeHeadId: 'head', months: [{ month: 'June 2026', dueFeeId: 'june', amount: '25' }] }],
  }} onSubmit={onSubmit} onCancel={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
  await screen.findByRole('dialog', { name: 'Submit Adjustment?' });
  fireEvent.click(screen.getByRole('button', { name: 'Confirm adjustment' }));
  await waitFor(() => expect(shikshaMitraToast.error).toHaveBeenCalledTimes(1));
  expect(screen.getByRole('dialog', { name: 'Submit Adjustment?' })).toBeVisible();
  expect(screen.queryByText('Save failed')).not.toBeInTheDocument();
  await waitFor(() => expect(screen.getByRole('button', { name: 'Confirm adjustment' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Confirm adjustment' }));
  await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(2));
});

it('keeps the entered source and remarks after a rejected save so the user can retry', async () => {
  state.eligibility = {
    currentData: { totalAdjustable: 100, feeHeads: [{ months: [{ adjustable: 100 }] }] },
  };
  const onSubmit = vi
    .fn()
    .mockRejectedValueOnce(new Error('Save failed'))
    .mockResolvedValueOnce(undefined);
  const onCancel = vi.fn();
  render(
    <AdjustmentForm
      hideStudentInfoForm
      initialData={{
        studentId: 'student',
        remarks: 'QA adjustment',
        feeHeadRefunds: [
          { feeHeadId: 'head', months: [{ month: 'June 2026', dueFeeId: 'source', amount: '1' }] },
        ],
      }}
      onSubmit={onSubmit}
      onCancel={onCancel}
    />
  );
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
  await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
  expect(onCancel).not.toHaveBeenCalled();
  await waitFor(() => expect(screen.getByRole('button', { name: 'Submit' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
  await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(2));
  expect(onSubmit.mock.calls[1][0]).toMatchObject({
    remarks: 'QA adjustment',
    feeHeadRefunds: [{ months: [{ amount: '1', dueFeeId: 'source' }] }],
  });
});
