import type { ReactNode } from 'react';
import type { Dayjs } from 'dayjs';

import { it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

import DiscontinueStudentTransportDialog from './discontinue-student-transport-dialog';

const mutations = vi.hoisted(() => ({
  preview: vi.fn(),
  confirm: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}));

vi.mock('src/redux/transport/student-transport-profile-api', () => ({
  usePreviewStudentTransportDiscontinuationMutation: () => [
    mutations.preview,
    { isLoading: false },
  ],
  useDiscontinueStudentTransportMutation: () => [mutations.confirm, { isLoading: false }],
}));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { success: mutations.success, error: mutations.error },
}));
vi.mock('src/components/customDialog', () => ({
  default: ({ title, children }: { title: string; children: ReactNode }) => (
    <div role="dialog" aria-label={title}>
      {children}
    </div>
  ),
  DialogScrollContent: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock('@mui/x-date-pickers/DatePicker', async () => {
  const dayjs = (await import('dayjs')).default;
  return {
    DatePicker: ({
      value,
      onChange,
      label,
      disabled,
    }: {
      value: Dayjs | null;
      onChange: (date: Dayjs | null) => void;
      label: string;
      disabled: boolean;
    }) => (
      <input
        type="date"
        aria-label={label}
        value={value?.format('YYYY-MM-DD') ?? ''}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value ? dayjs(event.target.value) : null)}
      />
    ),
  };
});

const quote = {
  assignmentId: 'assignment-1',
  lastServiceDate: '2026-12-28',
  effectiveEndDate: '2026-12-29',
  canConfirm: true,
  financeStatus: 'ReviewRequired',
  cancelledInstallmentCount: 2,
  cancelledAmount: 1600,
  retainedInstallmentCount: 1,
  retainedAmount: 800,
  reviewMessage: 'One protected installment needs Finance review.',
  previewToken: 'protected-preview-token',
};

function renderDialog() {
  const onSuccess = vi.fn();
  const onClose = vi.fn();
  render(
    <DiscontinueStudentTransportDialog
      studentId="student-1"
      academicYearId="year-1"
      assignmentId="assignment-1"
      studentName="Aarav Patel"
      minDate="2026-12-24"
      maxDate="2027-03-31"
      onSuccess={onSuccess}
      onClose={onClose}
    />
  );
  return { onSuccess, onClose };
}

function fillInputs(date = '2026-12-28') {
  fireEvent.change(screen.getByLabelText('Last service date'), { target: { value: date } });
  fireEvent.change(screen.getByRole('textbox', { name: /reason for discontinuation/i }), {
    target: { value: '  Family relocation  ' },
  });
}

function requestPreview() {
  fireEvent.click(screen.getByRole('button', { name: 'Preview discontinuation' }));
}

beforeEach(() => {
  vi.clearAllMocks();
  mutations.preview.mockReturnValue({ unwrap: async () => quote });
  mutations.confirm.mockReturnValue({
    unwrap: async () => ({ ...quote, previewToken: undefined }),
  });
});

it('previews the inclusive last service date and confirms with the same scoped request and token', async () => {
  const { onSuccess, onClose } = renderDialog();
  fillInputs();
  requestPreview();
  expect(await screen.findByText('Seat released from')).toBeVisible();
  expect(screen.getByText('29/12/2026')).toBeVisible();
  expect(screen.getByText('2 installments')).toBeVisible();
  expect(screen.getByText('1 installment')).toBeVisible();
  expect(screen.getByText('One protected installment needs Finance review.')).toBeVisible();
  expect(mutations.confirm).not.toHaveBeenCalled();
  const savedScope = mutations.preview.mock.calls[0][0];
  expect(savedScope).toEqual({
    studentId: 'student-1',
    academicYearId: 'year-1',
    assignmentId: 'assignment-1',
    lastServiceDate: '2026-12-28',
    reason: 'Family relocation',
    requestId: expect.any(String),
  });
  fireEvent.click(screen.getByRole('button', { name: 'Confirm discontinuation' }));
  await waitFor(() => expect(mutations.confirm).toHaveBeenCalledOnce());
  expect(mutations.confirm).toHaveBeenCalledWith({
    ...savedScope,
    previewToken: 'protected-preview-token',
  });
  await waitFor(() => expect(onSuccess).toHaveBeenCalledOnce());
  expect(onClose).toHaveBeenCalledOnce();
});

it('blocks dates outside the safe range and does not submit blank inputs', () => {
  renderDialog();
  requestPreview();
  expect(mutations.preview).not.toHaveBeenCalled();
  fillInputs('2026-12-23');
  requestPreview();
  expect(mutations.preview).not.toHaveBeenCalled();
});

it('renders the server blocker and disables confirmation when Finance cannot plan the cancellation', async () => {
  mutations.preview.mockReturnValue({
    unwrap: async () => ({
      ...quote,
      canConfirm: false,
      financeStatus: 'Blocked',
      blockedReason: 'Finance sync is pending.',
      previewToken: null,
    }),
  });
  renderDialog();
  fillInputs();
  requestPreview();
  expect(await screen.findByText('Finance sync is pending.')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Confirm discontinuation' })).toBeDisabled();
  expect(mutations.confirm).not.toHaveBeenCalled();
});

it('preserves the inputs and requires a fresh preview after a stale confirmation', async () => {
  mutations.confirm.mockReturnValue({
    unwrap: async () => {
      throw { status: 409, data: { errorCode: 'TR:Application:080011' } };
    },
  });
  const { onSuccess } = renderDialog();
  fillInputs();
  requestPreview();
  fireEvent.click(await screen.findByRole('button', { name: 'Confirm discontinuation' }));
  expect(
    await screen.findByText(
      'The assignment or fee preview changed. Preview the discontinuation again.'
    )
  ).toBeVisible();
  expect(screen.getByLabelText('Last service date')).toHaveValue('2026-12-28');
  expect(screen.getByRole('textbox', { name: /reason for discontinuation/i })).toHaveValue(
    '  Family relocation  '
  );
  expect(screen.getByRole('button', { name: 'Preview discontinuation' })).toBeVisible();
  expect(onSuccess).not.toHaveBeenCalled();
});
