import type { AdmissionInquiry } from 'src/redux/student/admissions/admission-inquiries-api';
import type { AdmissionInquiryManagement } from 'src/redux/student/admissions/admission-inquiry-management-api';

import dayjs from 'dayjs';
import userEvent from '@testing-library/user-event';
import { it, vi, expect, afterEach, beforeEach } from 'vitest';
import { act, render, screen, cleanup, waitFor, fireEvent } from '@testing-library/react';

import { InquiryFollowUpDialog } from './inquiry-follow-up-dialog';

type QueryState<T> = {
  currentData?: T;
  isFetching: boolean;
  isError: boolean;
  fulfilledTimeStamp?: number;
  refetch: () => void;
};
const mocks = vi.hoisted(() => ({
  record: vi.fn(),
  move: vi.fn(),
  close: vi.fn(),
  error: vi.fn(),
  refetch: vi.fn(),
  detailQuery: vi.fn(),
  detail: {} as QueryState<AdmissionInquiry>,
  management: {} as QueryState<AdmissionInquiryManagement>,
  permissions: [{ name: 'Students.Admissions.Inquiries.Add', isGranted: true }],
  shell: vi.fn(),
}));
vi.mock('react-redux', () => ({
  useSelector: (selector: (state: unknown) => unknown) =>
    selector({ auth: { permissions: mocks.permissions, user: { sub: 'counsellor-1' } } }),
}));
vi.mock('src/redux/student/admissions/admission-inquiries-api', () => ({
  useGetAdmissionInquiryQuery: (id: string, options: unknown) => {
    mocks.detailQuery(id, options);
    return mocks.detail;
  },
}));
vi.mock('src/redux/student/admissions/admission-inquiry-management-api', () => ({
  useGetAdmissionInquiryManagementQuery: () => mocks.management,
  useRecordAdmissionInquiryFollowUpNoteMutation: () => [mocks.record, { isLoading: false }],
}));
vi.mock('src/redux/student/admissions/admission-applications-api', () => ({
  useStartAdmissionApplicationMutation: () => [mocks.move, { isLoading: false }],
}));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: {
    warning: vi.fn(),
    info: vi.fn(),
    dismiss: vi.fn(),
    success: vi.fn(),
    error: mocks.error,
  },
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => <span /> }));
vi.mock('src/components/customDialog', () => ({
  default: ({
    title,
    children,
    handleClose,
    disableClose,
    guardUnsavedChanges,
    titleInfo,
  }: any) => {
    mocks.shell({ guardUnsavedChanges, titleInfo });
    return (
      <div role="dialog" aria-label={title}>
        <button type="button" aria-label="close" disabled={disableClose} onClick={handleClose}>
          Close
        </button>
        {children}
      </div>
    );
  },
  DialogScrollContent: ({ children }: any) => <div>{children}</div>,
}));
vi.mock('src/components/custom-select', () => ({
  default: ({ label, name, value, options, onChange, disabled }: any) => (
    <label htmlFor={`test-${name}`}>
      {label}
      <select
        id={`test-${name}`}
        disabled={disabled}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map((option: any) => (
          <option value={option.value} key={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  ),
}));
vi.mock('@mui/x-date-pickers', () => ({
  DatePicker: ({ label, value, onChange, disabled, slotProps }: any) => (
    <div>
      <label htmlFor="test-reminder-date">{label}</label>
      <input
        id="test-reminder-date"
        type="date"
        disabled={disabled}
        value={value?.format('YYYY-MM-DD') ?? ''}
        onChange={(event) => onChange(event.target.value ? dayjs(event.target.value) : null)}
        onBlur={slotProps.textField.onBlur}
      />
      {slotProps.textField.helperText && <span>{slotProps.textField.helperText}</span>}
    </div>
  ),
}));

const inquiry = {
  id: 'inquiry-1',
  concurrencyStamp: 'inquiry-stamp',
  status: 0,
  assignedCounsellorId: 'counsellor-1',
  applicantName: 'Aanya Patel',
} as AdmissionInquiry;
const management = {
  inquiryId: inquiry.id,
  concurrencyStamp: 'management-stamp',
  isLocked: false,
  followUps: [],
  policy: { restrictActionsToAssignedCounsellor: true },
  notes: [
    {
      id: 'note-1',
      occurredAt: '2026-10-07T10:30:00Z',
      note: 'Parent asked about campus visit.',
      status: 0,
      reminderAt: '2026-10-10T00:00:00Z',
      authorName: 'Asha Shah',
    },
  ],
} as unknown as AdmissionInquiryManagement;
const future = dayjs().add(3, 'day').startOf('day');
const changeReminder = () =>
  fireEvent.change(screen.getByLabelText('Next reminder date'), {
    target: { value: future.format('YYYY-MM-DD') },
  });

beforeEach(() => {
  mocks.record.mockReset();
  mocks.close.mockReset();
  mocks.move.mockReset();
  mocks.error.mockReset();
  mocks.refetch.mockReset();
  mocks.detailQuery.mockReset();
  mocks.shell.mockReset();
  mocks.permissions = [{ name: 'Students.Admissions.Inquiries.Add', isGranted: true }];
  const freshStamp = Date.now() + 60_000;
  mocks.detail = {
    currentData: inquiry,
    isFetching: false,
    isError: false,
    fulfilledTimeStamp: freshStamp,
    refetch: mocks.refetch,
  };
  mocks.management = {
    currentData: management,
    isFetching: false,
    isError: false,
    fulfilledTimeStamp: freshStamp,
    refetch: mocks.refetch,
  };
  mocks.record.mockReturnValue({ unwrap: () => Promise.resolve(management) });
});

it('shows notes and exactly three statuses, then saves one atomic Interested follow-up with distinct stamps', async () => {
  const user = userEvent.setup();
  const onStatusChanged = vi.fn();
  render(
    <InquiryFollowUpDialog inquiry={inquiry} onClose={mocks.close} onStatusChanged={onStatusChanged} />
  );
  expect(screen.getByText('Parent asked about campus visit.')).toBeVisible();
  expect(screen.getByText('Asha Shah')).toBeVisible();
  expect(screen.getAllByRole('option').map((item) => item.textContent)).toEqual([
    'Pending',
    'Interested',
    'Not Interested',
  ]);
  expect(screen.queryByRole('button', { name: /Move/i })).not.toBeInTheDocument();
  await user.type(screen.getByRole('textbox', { name: 'Notes' }), '  Parent wants to proceed  ');
  changeReminder();
  fireEvent.change(screen.getByRole('combobox', { name: 'Status' }), { target: { value: '2' } });
  await user.click(screen.getByRole('button', { name: 'Submit' }));
  await waitFor(() =>
    expect(mocks.record).toHaveBeenCalledExactlyOnceWith({
      inquiryId: 'inquiry-1',
      concurrencyStamp: 'management-stamp',
      inquiryConcurrencyStamp: 'inquiry-stamp',
      note: 'Parent wants to proceed',
      status: 2,
      reminderAt: future.toISOString(),
    })
  );
  await waitFor(() => expect(mocks.close).toHaveBeenCalledOnce());
  expect(onStatusChanged).toHaveBeenCalledExactlyOnceWith(inquiry.id, 2);
  expect(mocks.move).not.toHaveBeenCalled();
});

it('shows the shared empty state and applies editable templates without saving automatically', async () => {
  const user = userEvent.setup();
  mocks.management = { ...mocks.management, currentData: { ...management, notes: [] } };
  render(<InquiryFollowUpDialog inquiry={inquiry} onClose={mocks.close} />);
  expect(screen.getByText('No follow-up notes yet.')).toBeVisible();
  expect(document.querySelector('img[src$="shikshamitra-student-empty.webp"]')).toBeVisible();
  const note = screen.getByRole('textbox', { name: 'Notes' });
  await user.type(note, 'Called the parent.');
  changeReminder();
  await user.click(screen.getByRole('button', { name: 'Quick templates' }));
  await user.click(screen.getByRole('menuitem', { name: 'Interested' }));
  expect((note as HTMLTextAreaElement).value).toContain(
    'Called the parent.\n\nThe parent expressed interest in admission.'
  );
  expect(screen.getByRole('combobox', { name: 'Status' })).toHaveValue('2');
  expect(screen.getByLabelText('Next reminder date')).not.toBeDisabled();
  await user.clear(note);
  await user.click(screen.getByRole('button', { name: 'Quick templates' }));
  await user.click(screen.getByRole('menuitem', { name: 'Not interested' }));
  expect(screen.getByRole('combobox', { name: 'Status' })).toHaveValue('6');
  expect(screen.getByLabelText('Next reminder date')).toBeDisabled();
  expect(mocks.record).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Submit' }));
  await waitFor(() =>
    expect(mocks.record).toHaveBeenCalledWith(
      expect.objectContaining({
        note: expect.stringContaining('not interested'),
        status: 6,
        reminderAt: null,
      })
    )
  );
});

it('loads management before inquiry details and waits for the inquiry stamp refreshed after initialization', async () => {
  const user = userEvent.setup();
  const freshStamp = Date.now() + 60_000;
  mocks.detail = {
    ...mocks.detail,
    fulfilledTimeStamp: freshStamp - 1,
    currentData: { ...inquiry, concurrencyStamp: 'before-initialization' },
  };
  mocks.management = { ...mocks.management, isFetching: true };
  const view = render(<InquiryFollowUpDialog inquiry={inquiry} onClose={mocks.close} />);
  expect(mocks.detailQuery).toHaveBeenLastCalledWith(
    inquiry.id,
    expect.objectContaining({ skip: true })
  );
  mocks.management = { ...mocks.management, isFetching: false, fulfilledTimeStamp: freshStamp };
  view.rerender(<InquiryFollowUpDialog inquiry={inquiry} onClose={mocks.close} />);
  expect(mocks.detailQuery).toHaveBeenLastCalledWith(
    inquiry.id,
    expect.objectContaining({ skip: false })
  );
  expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
  mocks.detail = {
    ...mocks.detail,
    fulfilledTimeStamp: freshStamp + 1,
    currentData: { ...inquiry, concurrencyStamp: 'after-initialization' },
  };
  view.rerender(<InquiryFollowUpDialog inquiry={inquiry} onClose={mocks.close} />);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Submit' })).toBeEnabled());
  await user.type(screen.getByRole('textbox', { name: 'Notes' }), 'Family chose another school');
  fireEvent.change(screen.getByRole('combobox', { name: 'Status' }), { target: { value: '6' } });
  await user.click(screen.getByRole('button', { name: 'Submit' }));
  await waitFor(() =>
    expect(mocks.record).toHaveBeenCalledWith(
      expect.objectContaining({ inquiryConcurrencyStamp: 'after-initialization' })
    )
  );
});

it('prefills the active reminder when the detail response has no queue projection', async () => {
  mocks.management.currentData = {
    ...management,
    followUps: [
      { id: 'cancelled', status: 2, scheduledAt: dayjs().add(1, 'day').toISOString() },
      { id: 'active', status: 0, scheduledAt: future.toISOString() },
    ] as AdmissionInquiryManagement['followUps'],
  };
  render(<InquiryFollowUpDialog inquiry={inquiry} onClose={mocks.close} />);
  await waitFor(() =>
    expect(screen.getByLabelText('Next reminder date')).toHaveValue(future.format('YYYY-MM-DD'))
  );
});

it('uses the offset-safe reminder projection ahead of legacy scheduled timestamps', async () => {
  mocks.management.currentData = {
    ...management,
    nextReminderAt: future.toISOString(),
    followUps: [
      { id: 'active', status: 0, scheduledAt: dayjs().subtract(1, 'day').toISOString() },
    ] as AdmissionInquiryManagement['followUps'],
  };
  render(<InquiryFollowUpDialog inquiry={inquiry} onClose={mocks.close} />);
  await waitFor(() =>
    expect(screen.getByLabelText('Next reminder date')).toHaveValue(future.format('YYYY-MM-DD'))
  );
});

it('waits for both opening GETs before using defaults and preserves edits on later refreshes', async () => {
  const user = userEvent.setup();
  const cachedStamp = Date.now() - 60_000;
  const freshStamp = Date.now() + 60_000;
  const cachedReminder = dayjs().add(2, 'day').startOf('day');
  const freshReminder = dayjs().add(5, 'day').startOf('day');
  const editedReminder = dayjs().add(7, 'day').startOf('day');
  mocks.detail = { ...mocks.detail, fulfilledTimeStamp: cachedStamp };
  mocks.management = {
    ...mocks.management,
    fulfilledTimeStamp: cachedStamp,
    currentData: { ...management, nextReminderAt: cachedReminder.toISOString() },
  };
  const view = render(<InquiryFollowUpDialog inquiry={inquiry} onClose={mocks.close} />);
  expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
  expect(screen.getByLabelText('Next reminder date')).toHaveValue('');

  // Inquiry finishes first; the old management cache must not initialize the form.
  mocks.detail = {
    ...mocks.detail,
    fulfilledTimeStamp: freshStamp,
    currentData: { ...inquiry, status: 2 },
  };
  view.rerender(<InquiryFollowUpDialog inquiry={inquiry} onClose={mocks.close} />);
  expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
  expect(screen.getByLabelText('Next reminder date')).toHaveValue('');

  mocks.management = {
    ...mocks.management,
    fulfilledTimeStamp: freshStamp,
    currentData: { ...management, nextReminderAt: freshReminder.toISOString() },
  };
  view.rerender(<InquiryFollowUpDialog inquiry={inquiry} onClose={mocks.close} />);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Submit' })).toBeEnabled());
  expect(screen.getByRole('combobox', { name: 'Status' })).toHaveValue('2');
  expect(screen.getByLabelText('Next reminder date')).toHaveValue(
    freshReminder.format('YYYY-MM-DD')
  );
  expect(mocks.refetch).not.toHaveBeenCalled();

  await user.type(screen.getByRole('textbox', { name: 'Notes' }), 'Keep this draft after refresh');
  fireEvent.change(screen.getByLabelText('Next reminder date'), {
    target: { value: editedReminder.format('YYYY-MM-DD') },
  });
  mocks.detail = {
    ...mocks.detail,
    fulfilledTimeStamp: freshStamp + 1,
    currentData: { ...inquiry, status: 6 },
  };
  mocks.management = {
    ...mocks.management,
    fulfilledTimeStamp: freshStamp + 1,
    currentData: management,
  };
  view.rerender(<InquiryFollowUpDialog inquiry={inquiry} onClose={mocks.close} />);
  expect(screen.getByRole('textbox', { name: 'Notes' })).toHaveValue(
    'Keep this draft after refresh'
  );
  expect(screen.getByRole('combobox', { name: 'Status' })).toHaveValue('2');
  expect(screen.getByLabelText('Next reminder date')).toHaveValue(
    editedReminder.format('YYYY-MM-DD')
  );
});

it.each(['management', 'inquiry'])(
  'blocks writes and announces a missing %s stamp, then recovers from fresh query data',
  async (missing) => {
    const user = userEvent.setup();
    if (missing === 'management')
      mocks.management.currentData = { ...management, concurrencyStamp: '' };
    else mocks.detail.currentData = { ...inquiry, concurrencyStamp: '' };
    const view = render(<InquiryFollowUpDialog inquiry={inquiry} onClose={mocks.close} />);
    await waitFor(() =>
      expect(mocks.error).toHaveBeenCalledExactlyOnceWith({
        message: 'Follow-up notes could not be loaded.',
        alertProps: expect.any(Function),
      })
    );
    const toastProps = mocks.error.mock.calls[0][0].alertProps('load-error');
    expect(toastProps.action).toBeTruthy();
    const recovery = render(<>{toastProps.action}</>);
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(mocks.refetch).toHaveBeenCalledOnce();
    recovery.unmount();
    expect(toastProps.onClose).toEqual(expect.any(Function));
    expect(screen.queryByText('Follow-up notes could not be loaded.')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
    expect(screen.getByRole('textbox', { name: 'Notes' })).toBeDisabled();
    expect(mocks.record).not.toHaveBeenCalled();

    const reloadStamp = Date.now() + 120_000;
    mocks.management = {
      ...mocks.management,
      currentData: { ...management, concurrencyStamp: 'management-refreshed' },
      fulfilledTimeStamp: reloadStamp,
    };
    mocks.detail = {
      ...mocks.detail,
      currentData: { ...inquiry, concurrencyStamp: 'inquiry-refreshed' },
      fulfilledTimeStamp: reloadStamp + 1,
    };
    view.rerender(<InquiryFollowUpDialog inquiry={inquiry} onClose={mocks.close} />);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Submit' })).toBeEnabled());
    expect(screen.getByText('Parent asked about campus visit.')).toBeVisible();
    await user.type(screen.getByRole('textbox', { name: 'Notes' }), 'Parent wants another call');
    changeReminder();
    await user.click(screen.getByRole('button', { name: 'Submit' }));
    await waitFor(() =>
      expect(mocks.record).toHaveBeenCalledExactlyOnceWith({
        inquiryId: inquiry.id,
        concurrencyStamp: 'management-refreshed',
        inquiryConcurrencyStamp: 'inquiry-refreshed',
        note: 'Parent wants another call',
        status: 0,
        reminderAt: future.toISOString(),
      })
    );
    expect(mocks.refetch).toHaveBeenCalledOnce();
  }
);

it('blocks empty notes and requires a future reminder for Pending', async () => {
  const user = userEvent.setup();
  render(<InquiryFollowUpDialog inquiry={inquiry} onClose={mocks.close} />);
  expect(screen.getByRole('textbox', { name: 'Notes' }).closest('form')).toHaveAttribute(
    'novalidate'
  );
  await user.click(screen.getByRole('button', { name: 'Submit' }));
  expect(await screen.findByText('Notes are required')).toBeVisible();
  expect(screen.getByText('Next reminder date is required')).toBeVisible();
  await user.type(screen.getByRole('textbox', { name: 'Notes' }), 'Call again');
  fireEvent.change(screen.getByLabelText('Next reminder date'), {
    target: { value: dayjs().format('YYYY-MM-DD') },
  });
  await user.click(screen.getByRole('button', { name: 'Submit' }));
  expect(await screen.findByText('Choose a future reminder date')).toBeVisible();
  expect(mocks.record).not.toHaveBeenCalled();
});

it('saves Not interested without a reminder and clears any previously chosen date', async () => {
  const user = userEvent.setup();
  render(<InquiryFollowUpDialog inquiry={inquiry} onClose={mocks.close} />);
  await user.type(screen.getByRole('textbox', { name: 'Notes' }), 'Family chose another school');
  changeReminder();
  fireEvent.change(screen.getByRole('combobox', { name: 'Status' }), { target: { value: '6' } });
  expect(screen.getByLabelText('Next reminder date')).toBeDisabled();
  await user.click(screen.getByRole('button', { name: 'Submit' }));
  await waitFor(() =>
    expect(mocks.record).toHaveBeenCalledWith(
      expect.objectContaining({ status: 6, reminderAt: null })
    )
  );
});

it('preserves failed drafts and selected status across refetch while using fresh stamps on retry', async () => {
  const user = userEvent.setup();
  mocks.record.mockReturnValueOnce({
    unwrap: () =>
      Promise.reject(
        Object.assign(new Error('Inquiry changed'), {
          data: {
            error: {
              code: 'Admissions:Inquiry:ConcurrencyConflict',
              message: 'One or more business rules were violated.',
            },
          },
        })
      ),
  });
  const view = render(<InquiryFollowUpDialog inquiry={inquiry} onClose={mocks.close} />);
  await user.type(screen.getByRole('textbox', { name: 'Notes' }), 'Keep this parent note');
  changeReminder();
  fireEvent.change(screen.getByRole('combobox', { name: 'Status' }), { target: { value: '2' } });
  await user.click(screen.getByRole('button', { name: 'Submit' }));
  expect(
    await screen.findByText('This inquiry changed. Reload its details and submit your note again.')
  ).toBeVisible();
  expect(mocks.error).toHaveBeenCalledOnce();
  expect(mocks.close).not.toHaveBeenCalled();
  const reloadStamp = Date.now() + 120_000;
  mocks.management = {
    ...mocks.management,
    fulfilledTimeStamp: reloadStamp,
    currentData: { ...management, concurrencyStamp: 'management-new' },
  };
  view.rerender(<InquiryFollowUpDialog inquiry={inquiry} onClose={mocks.close} />);
  expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
  expect(mocks.error).toHaveBeenCalledOnce();
  expect(screen.getByRole('textbox', { name: 'Notes' })).toHaveValue('Keep this parent note');
  mocks.detail = {
    ...mocks.detail,
    fulfilledTimeStamp: reloadStamp + 1,
    currentData: { ...inquiry, concurrencyStamp: 'inquiry-new', status: 6 },
  };
  mocks.management = {
    ...mocks.management,
    currentData: { ...management, concurrencyStamp: 'management-new' },
  };
  view.rerender(<InquiryFollowUpDialog inquiry={inquiry} onClose={mocks.close} />);
  expect(screen.getByRole('textbox', { name: 'Notes' })).toHaveValue('Keep this parent note');
  expect(screen.getByRole('combobox', { name: 'Status' })).toHaveValue('2');
  await user.click(screen.getByRole('button', { name: 'Submit' }));
  await waitFor(() =>
    expect(mocks.record).toHaveBeenLastCalledWith(
      expect.objectContaining({
        inquiryConcurrencyStamp: 'inquiry-new',
        concurrencyStamp: 'management-new',
        note: 'Keep this parent note',
        status: 2,
      })
    )
  );
});

it('preserves the draft and shows a plain error for a failed network request', async () => {
  const user = userEvent.setup();
  mocks.record.mockReturnValueOnce({
    // RTK Query rejects with a structured FetchBaseQueryError rather than an Error instance.
    // eslint-disable-next-line prefer-promise-reject-errors
    unwrap: () => Promise.reject({ status: 'FETCH_ERROR', error: 'TypeError: Failed to fetch' }),
  });
  render(<InquiryFollowUpDialog inquiry={inquiry} onClose={mocks.close} />);
  await user.type(screen.getByRole('textbox', { name: 'Notes' }), 'Keep this note');
  changeReminder();
  await user.click(screen.getByRole('button', { name: 'Submit' }));
  await waitFor(() =>
    expect(mocks.error).toHaveBeenCalledWith({
      message: 'Unable to save the follow-up. Your draft is preserved; try again.',
    })
  );
  expect(mocks.error).toHaveBeenCalledOnce();
  expect(
    screen.getByText('Unable to save the follow-up. Your draft is preserved; try again.')
  ).toBeVisible();
  expect(screen.getByRole('textbox', { name: 'Notes' })).toHaveValue('Keep this note');
  expect(screen.getByLabelText('Next reminder date')).toHaveValue(future.format('YYYY-MM-DD'));
  expect(screen.getByRole('combobox', { name: 'Status' })).toHaveValue('0');
  expect(mocks.close).not.toHaveBeenCalled();
});

it('uses the shared discard dialog instead of native confirmation for unsaved notes', async () => {
  const user = userEvent.setup();
  render(<InquiryFollowUpDialog inquiry={inquiry} onClose={mocks.close} />);
  await user.type(screen.getByRole('textbox', { name: 'Notes' }), 'Draft note');
  await user.click(screen.getByRole('button', { name: /^Cancel$/ }));
  expect(screen.getByRole('dialog', { name: 'Discard Unsaved Changes?' })).toBeVisible();
  expect(mocks.shell).toHaveBeenLastCalledWith(
    expect.objectContaining({ guardUnsavedChanges: false })
  );
  expect(mocks.close).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Keep editing' }));
  expect(screen.getByRole('textbox', { name: 'Notes' })).toHaveValue('Draft note');
  await user.click(screen.getByRole('button', { name: /^Cancel$/ }));
  await user.click(screen.getByRole('button', { name: 'Discard changes' }));
  expect(mocks.close).toHaveBeenCalledOnce();
});

it('locks inputs, cancel and close while the atomic save is pending', async () => {
  const user = userEvent.setup();
  let finish!: (value: AdmissionInquiryManagement) => void;
  mocks.record.mockReturnValue({
    unwrap: () =>
      new Promise<AdmissionInquiryManagement>((resolve) => {
        finish = resolve;
      }),
  });
  render(<InquiryFollowUpDialog inquiry={inquiry} onClose={mocks.close} />);
  await user.type(screen.getByRole('textbox', { name: 'Notes' }), 'No longer interested');
  fireEvent.change(screen.getByRole('combobox', { name: 'Status' }), { target: { value: '6' } });
  await user.click(screen.getByRole('button', { name: 'Submit' }));
  await waitFor(() => expect(mocks.record).toHaveBeenCalledOnce());
  const overlay = screen.getByRole('status', { name: 'Saving Follow-Up' });
  const busyRegion = overlay.parentElement;
  expect(busyRegion).toHaveAttribute('aria-busy', 'true');
  expect(busyRegion).toContainElement(screen.getByRole('heading', { name: 'Follow-Up History' }));
  expect(busyRegion).toContainElement(screen.getByRole('button', { name: 'Submit' }));
  expect(screen.getByRole('button', { name: /^Cancel$/ })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'close' })).toBeDisabled();
  expect(screen.getByRole('textbox', { name: 'Notes' })).toBeDisabled();
  finish(management);
  await waitFor(() => expect(mocks.close).toHaveBeenCalledOnce());
});

it('blocks submit during loading and query failure, then recovers without losing the draft', async () => {
  const user = userEvent.setup();
  const view = render(<InquiryFollowUpDialog inquiry={inquiry} onClose={mocks.close} />);
  await user.type(screen.getByRole('textbox', { name: 'Notes' }), 'Keep this note during refresh');
  changeReminder();
  mocks.detail = { ...mocks.detail, isFetching: true };
  view.rerender(<InquiryFollowUpDialog inquiry={inquiry} onClose={mocks.close} />);
  expect(screen.getByRole('status', { name: 'Loading Follow-Up' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
  mocks.detail = { ...mocks.detail, isFetching: false, isError: true };
  view.rerender(<InquiryFollowUpDialog inquiry={inquiry} onClose={mocks.close} />);
  expect(screen.queryByRole('status', { name: 'Loading Follow-Up' })).not.toBeInTheDocument();
  await waitFor(() =>
    expect(mocks.error).toHaveBeenCalledExactlyOnceWith({
      message: 'Follow-up notes could not be loaded.',
      alertProps: expect.any(Function),
    })
  );
  expect(mocks.error.mock.calls[0][0].alertProps('load-error').action).toBeTruthy();
  expect(screen.queryByText('Follow-up notes could not be loaded.')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
  expect(screen.getByRole('textbox', { name: 'Notes' })).toHaveValue(
    'Keep this note during refresh'
  );
  expect(mocks.record).not.toHaveBeenCalled();
  mocks.detail = { ...mocks.detail, isError: false };
  view.rerender(<InquiryFollowUpDialog inquiry={inquiry} onClose={mocks.close} />);
  expect(screen.getByRole('textbox', { name: 'Notes' })).toHaveValue(
    'Keep this note during refresh'
  );
  expect(screen.getByLabelText('Next reminder date')).toHaveValue(future.format('YYYY-MM-DD'));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Submit' })).toBeEnabled());
  await user.click(screen.getByRole('button', { name: 'Submit' }));
  await waitFor(() =>
    expect(mocks.record).toHaveBeenCalledExactlyOnceWith({
      inquiryId: inquiry.id,
      concurrencyStamp: management.concurrencyStamp,
      inquiryConcurrencyStamp: inquiry.concurrencyStamp,
      note: 'Keep this note during refresh',
      status: 0,
      reminderAt: future.toISOString(),
    })
  );
  expect(mocks.refetch).not.toHaveBeenCalled();
});

it.each(['transferred', 'duplicate', 'permission'])(
  'keeps %s inquiries read-only while showing history',
  (reason) => {
    if (reason === 'transferred') mocks.detail.currentData = { ...inquiry, isTransferred: true };
    if (reason === 'duplicate') mocks.detail.currentData = { ...inquiry, isDuplicate: true };
    if (reason === 'permission') mocks.permissions = [];
    render(<InquiryFollowUpDialog inquiry={inquiry} onClose={mocks.close} />);
    expect(screen.getByText('Parent asked about campus visit.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
    expect(screen.getByRole('textbox', { name: 'Notes' })).toBeDisabled();
  }
);

it('allows permitted staff to follow up an inquiry assigned to another counsellor', async () => {
  const user = userEvent.setup();
  mocks.detail.currentData = { ...inquiry, assignedCounsellorId: 'other-user' };
  render(<InquiryFollowUpDialog inquiry={inquiry} onClose={mocks.close} />);
  expect(screen.getByText('Parent asked about campus visit.')).toBeVisible();
  expect(screen.getByRole('textbox', { name: 'Notes' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Submit' })).toBeEnabled();
  await user.type(screen.getByRole('textbox', { name: 'Notes' }), 'Parent confirmed interest');
  changeReminder();
  await user.click(screen.getByRole('button', { name: 'Submit' }));
  await waitFor(() =>
    expect(mocks.record).toHaveBeenCalledExactlyOnceWith({
      inquiryId: inquiry.id,
      concurrencyStamp: management.concurrencyStamp,
      inquiryConcurrencyStamp: inquiry.concurrencyStamp,
      note: 'Parent confirmed interest',
      status: 0,
      reminderAt: future.toISOString(),
    })
  );
  await waitFor(() => expect(mocks.close).toHaveBeenCalledOnce());
});

afterEach(async () => {
  cleanup();
  await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
});
it('groups follow-up history and editable details under shared title and section guidance', () => {
  render(<InquiryFollowUpDialog inquiry={inquiry} onClose={mocks.close} />);
  expect(mocks.shell).toHaveBeenLastCalledWith(
    expect.objectContaining({ titleInfo: expect.any(String) })
  );
  expect(screen.getByRole('heading', { name: 'Follow-Up History' })).toBeVisible();
  expect(screen.getByRole('heading', { name: 'Follow-Up Details' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Follow-Up Details information' })).toBeVisible();
});
