import type { ReactNode } from 'react';

import React from 'react';
import dayjs from 'dayjs';
import { it, vi, expect, describe, afterEach, beforeEach } from 'vitest';
import { render, screen, cleanup, waitFor, fireEvent } from '@testing-library/react';

import AddLeaveRequest from './leave-request-form';

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  fetchStaff: undefined as undefined | ((query: string, page: number) => Promise<{ data: { label: string; id: string }[]; hasMore: boolean }>),
  preview: {} as any,
  previewForDate: undefined as ((date: string) => any) | undefined,
  stalePreview: undefined as any,
  fetching: false,
  previewError: undefined as any,
  balance: {} as any,
  years: [] as { id: string; startDate: string; endDate: string }[],
}));

vi.mock('next-auth/react', () => ({
  useSession: () => ({ data: { profile: { role: 'teacher' } } }),
}));
vi.mock('react-redux', () => ({
  useSelector: (select: any) =>
    select({
      globalState: {
        currentYear: { id: 'year-1', startDate: '2026-01-01', endDate: '2026-12-31' },
      },
      auth: { employee: { id: 'employee-1' } },
    }),
}));
vi.mock('src/redux/year/yearApi', () => ({
  useGetYearQuery: () => ({ data: { items: mocks.years } }),
}));
vi.mock('src/redux/customQueryAndMutation', () => ({
  default: () => [mocks.create, { isLoading: false }],
}));
vi.mock('src/redux/hr/employeeApi', () => ({ useLazyGetEmployeeQuery: vi.fn() }));
vi.mock('src/redux/hr/hr-policy-api', () => ({
  useGetPolicyAssignmentPreviewQuery: ({ date }: { date: string }) =>
    mocks.previewForDate?.(date) ?? {
      currentData: mocks.preview,
      data: mocks.stalePreview ?? mocks.preview,
      isFetching: mocks.fetching,
      error: mocks.previewError,
      refetch: vi.fn(),
    },
}));
vi.mock('src/redux/hr/leaveApi', () => ({
  useGetLeaveHalfDayPreviewQuery: (
    { date, shiftHalf }: { date: string; shiftHalf: 'first' | 'second' },
    { skip }: { skip: boolean }
  ) => ({
    currentData: skip ? undefined : {
      date,
      shiftHalf,
      schoolTimeZoneId: 'Asia/Kolkata',
      shiftStart: '07:00:00',
      shiftEnd: '17:00:00',
      leaveStart: shiftHalf === 'first' ? '07:00:00' : '12:00:00',
      leaveEnd: shiftHalf === 'first' ? '12:00:00' : '17:00:00',
      expectedWorkStart: shiftHalf === 'first' ? '12:00:00' : '07:00:00',
      expectedWorkEnd: shiftHalf === 'first' ? '17:00:00' : '12:00:00',
    },
  }),
  useGetLeaveApprovalHalfDayPreviewQuery: () => ({}),
  useGetLeaveRequestByIdQuery: () => ({}),
  useGetSelfLeaveBalanceQuery: ({ academicYearId }: { academicYearId: string }) =>
    academicYearId === 'year-2'
      ? { data: mocks.balance, isFetching: false, isError: true, error: { status: 503 } }
      : { currentData: mocks.balance, data: mocks.balance, isFetching: false },
  useGetMyLeaveBalanceQuery: () => ({ data: mocks.balance, isFetching: false }),
  useCreateLeaveRequestMutation: vi.fn(),
  useCreateMyLeaveRequestMutation: vi.fn(),
  useRejectLeaveRequestMutation: vi.fn(),
  useApproveLeaveRequestMutation: vi.fn(),
}));
vi.mock('src/utils/icons', () => ({ GlobalIcons: {} }));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/components/custom-upload', () => ({ default: () => null }));
vi.mock('src/hooks/use-formik-error-focus', () => ({ useFormikErrorFocus: vi.fn() }));
vi.mock('src/components/paginated-search-select', () => ({
  PaginatedSearchSelect: ({ fetchOptions, onChange }: any) => {
    mocks.fetchStaff = fetchOptions;
    return (
      <>
        <button type="button" onClick={() => onChange(null, { id: 'employee-2', label: 'Riya' })}>
          Choose another person
        </button>
        <button type="button" onClick={() => onChange(null, { id: 'employee-1', label: 'Me' })}>
          Choose myself
        </button>
      </>
    );
  },
}));
vi.mock('src/screens/hr/recovery/hr-setup-controls', () => ({
  HrSetupLink: () => null,
  HrSetupRefresh: () => null,
}));
vi.mock('src/theme/core/palette', () => ({
  info: {},
  error: {},
  primary: {},
  success: {},
  warning: {},
  secondary: {},
}));
vi.mock('src/components/shaking-text-field', () => ({
  default: ({ children }: { children: ReactNode }) => children,
}));
vi.mock('src/components/customDialog', () => ({
  DialogScrollContent: ({ children }: { children: ReactNode }) => children,
}));
vi.mock('src/components/back-popup-check/BackPopUpCheck', () => ({
  BackPopUpChecked: ({ children }: { children: ReactNode }) => children,
}));
vi.mock('src/components/custom-select', () => ({
  default: ({ label, value, onChange, options, disabled, helperText }: any) => (
    <label htmlFor={label.replace(/\W/g, '')}>
      {label}
      <select
        id={label.replace(/\W/g, '')}
        aria-label={label}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">Choose</option>
        {options.map((option: any) => (
          <option key={option.id} value={option.id}>
            {option.name}
          </option>
        ))}
      </select>
      <span>{helperText}</span>
    </label>
  ),
}));
vi.mock('@mui/x-date-pickers', () => ({
  DatePicker: ({ label, value, onChange, minDate, disablePast, disabled, slotProps }: any) => (
    <label htmlFor={label.replace(/\W/g, '')}>
      {label}
      <input
        id={label.replace(/\W/g, '')}
        aria-label={label}
        value={value?.format('YYYY-MM-DD') || ''}
        data-min-date={minDate?.format('YYYY-MM-DD') || ''}
        data-disable-past={String(Boolean(disablePast))}
        onChange={(event) => {
          const candidate = event.target.value ? dayjs(event.target.value) : null;
          if (
            disabled ||
            (candidate && minDate && candidate.isBefore(minDate, 'day')) ||
            (candidate && disablePast && candidate.isBefore(dayjs(), 'day'))
          )
            return;
          onChange(candidate);
        }}
      />
      <span>{slotProps?.textField?.helperText}</span>
    </label>
  ),
}));
vi.mock('@mui/material', () => {
  const Container = ({ children }: any) => <div>{children}</div>;
  return {
    Box: ({ children, onSubmit }: any) => <form onSubmit={onSubmit}>{children}</form>,
    Grid: Container,
    Stack: Container,
    Typography: Container,
    DialogActions: Container,
    Chip: () => null,
    Alert: Container,
    Backdrop: () => null,
    CircularProgress: () => null,
    Button: ({ children, onClick, disabled, type }: any) => (
      <button type={type === 'submit' ? 'submit' : 'button'} disabled={disabled} onClick={onClick}>
        {children}
      </button>
    ),
    Switch: ({ checked, onChange }: any) => (
      <input aria-label="Half day" type="checkbox" checked={checked} onChange={onChange} />
    ),
    FormControlLabel: ({ control }: any) => control,
    TextField: ({ label, value, name, onChange, helperText }: any) => (
      <label htmlFor={label.replace(/\W/g, '')}>
        {label}
        <input
          id={label.replace(/\W/g, '')}
          aria-label={label}
          name={name}
          value={value}
          onChange={onChange}
        />
        {helperText}
      </label>
    ),
  };
});

function policyPreview(paid: number, unpaid = paid) {
  return {
    leavePolicy: {
      id: 'policy-1',
      allowedPaidTypes: ['Paid', 'Unpaid'],
      rules: [
        { paidType: 'Paid', minNoticeDays: paid },
        { paidType: 'Unpaid', minNoticeDays: unpaid },
      ],
    },
  };
}

function setNoticeDays(paid: number, unpaid = paid) {
  mocks.preview = policyPreview(paid, unpaid);
}

async function fillRequest(start: string, end = start, paidType = 'Paid') {
  fireEvent.change(screen.getByLabelText('Paid Type *'), { target: { value: paidType } });
  fireEvent.change(screen.getByLabelText('Start Date *'), { target: { value: start } });
  fireEvent.change(screen.getByLabelText('End Date *'), { target: { value: end } });
  fireEvent.change(screen.getByLabelText('Reason for leave *'), {
    target: { value: 'Family appointment' },
  });
  await waitFor(() => expect(screen.getByLabelText('End Date *')).toHaveValue(end));
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-08T10:00:00'));
  mocks.create.mockReset().mockResolvedValue({ data: { id: 'leave-1' } });
  mocks.fetching = false;
  mocks.previewError = undefined;
  mocks.stalePreview = undefined;
  mocks.previewForDate = undefined;
  mocks.years = [];
  mocks.balance = { items: [{ paidType: 'Paid', remainingDays: 2 }] };
  setNoticeDays(0);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('Leave request policy-aware validation', () => {
  it('includes the staff identifier in the searchable option returned for a code lookup', async () => {
    mocks.create.mockReturnValueOnce({ unwrap: () => Promise.resolve({ items: [{ id: 'riya', fullName: 'Riya Qualitytest', employeeIdentifier: 'OFF260001', status: 0 }] }) });
    render(<AddLeaveRequest mode="hr" />);
    const response = await mocks.fetchStaff!('OFF260001', 1);
    expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({ search: 'OFF260001' }));
    expect(response.data).toContainEqual(expect.objectContaining({ id: 'riya', label: 'Riya Qualitytest (OFF260001)' }));
  });
  it.each([
    ['First half', 'first', '07:00:00'],
    ['Second half', 'second', '12:00:00'],
  ])('requires a shift selection and submits %s as half-day leave', async (session, value, leaveStart) => {
    render(<AddLeaveRequest mode="self" />);
    await fillRequest('2026-11-09');
    fireEvent.click(screen.getByLabelText('Half day'));
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    expect(await screen.findByText('Select a half of the shift.')).toBeVisible();
    expect(mocks.create).not.toHaveBeenCalled();

    const field = screen.getByLabelText('Half of the shift');
    expect(field).toHaveValue('');
    expect(screen.getByRole('option', { name: session })).toHaveValue(value);
    fireEvent.change(field, { target: { value } });
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    await waitFor(() => expect(mocks.create).toHaveBeenCalledTimes(1));
    const { body }: { body: FormData } = mocks.create.mock.calls[0][0];
    expect(body.get('halfDay')).toBe('true');
    expect(body.get('shiftHalf')).toBe(value);
    expect(body.get('confirmedLeaveStart')).toBe(leaveStart);
    expect(body.has('halfDaySession')).toBe(false);
    expect(body.get('endDate')).toBe('2026-11-09');
  });

  it('checks the reason without surrounding spaces and submits the corrected reason', async () => {
    render(<AddLeaveRequest mode="self" />);
    await fillRequest('2026-11-09');
    const reason = screen.getByLabelText('Reason for leave *');
    const submit = screen.getByRole('button', { name: 'Submit' });
    fireEvent.change(reason, { target: { value: '   abc   ' } });
    fireEvent.click(submit);
    expect(await screen.findByText(/Enter at least 5 characters/)).toBeVisible();
    expect(mocks.create).not.toHaveBeenCalled();
    fireEvent.change(reason, { target: { value: '  Family appointment  ' } });
    fireEvent.click(submit);
    await waitFor(() => expect(mocks.create).toHaveBeenCalledTimes(1));
    expect(mocks.create.mock.calls[0][0].body.get('reason')).toBe('Family appointment');
  });

  it('asks before unpaid leave removes pay for a worked day and forgets the answer when dates change', async () => {
    mocks.create.mockResolvedValue({
      error: {
        status: 409,
        data: { errorCode: 'HR:Leave:WorkedDaysConfirmationRequired', data: { workedDates: ['2026-11-09'] } },
      },
    });
    render(<AddLeaveRequest mode="self" />);
    await fillRequest('2026-11-09', '2026-11-09', 'Unpaid');
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    expect(await screen.findByText(/already shows work on 09-11-2026/)).toBeVisible();
    expect(mocks.create.mock.calls[0][0].body.has('confirmedWorkedDates')).toBe(false);

    fireEvent.click(await screen.findByRole('button', { name: 'Submit anyway' }));
    await waitFor(() => expect(mocks.create).toHaveBeenCalledTimes(2));
    expect(mocks.create.mock.calls[1][0].body.getAll('confirmedWorkedDates')).toEqual(['2026-11-09']);

    await fillRequest('2026-11-10', '2026-11-10', 'Unpaid');
    expect(screen.queryByText(/already shows work/)).not.toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: 'Submit' }));
    await waitFor(() => expect(mocks.create).toHaveBeenCalledTimes(3));
    expect(mocks.create.mock.calls[2][0].body.has('confirmedWorkedDates')).toBe(false);
  });

  it('clears the shift selection when changing a request to full-day leave', async () => {
    render(<AddLeaveRequest mode="self" />);
    await fillRequest('2026-11-09');
    const halfDay = screen.getByLabelText('Half day');
    fireEvent.click(halfDay);
    fireEvent.change(screen.getByLabelText('Half of the shift'), { target: { value: 'first' } });
    fireEvent.click(halfDay);
    expect(screen.queryByLabelText('Half of the shift')).not.toBeInTheDocument();
    fireEvent.click(halfDay);
    expect(screen.getByLabelText('Half of the shift')).toHaveValue('');
    fireEvent.click(halfDay);
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    await waitFor(() => expect(mocks.create).toHaveBeenCalledTimes(1));
    const { body }: { body: FormData } = mocks.create.mock.calls[0][0];
    expect(body.get('halfDay')).toBe('false');
    expect(body.has('shiftHalf')).toBe(false);
    expect(body.has('halfDaySession')).toBe(false);
  });

  it.each([
    [0, '2026-11-08'],
    [1, '2026-11-09'],
    [5, '2026-11-13'],
  ])('submits at the configured %i-day notice boundary', async (noticeDays, date) => {
    setNoticeDays(Number(noticeDays));
    render(<AddLeaveRequest mode="self" />);
    await fillRequest(String(date));
    expect(screen.getByLabelText('Start Date *')).toHaveAttribute('data-min-date', '');
    expect(screen.getByRole('button', { name: 'Submit' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    await waitFor(() => expect(mocks.create).toHaveBeenCalledTimes(1));
    expect(mocks.create.mock.calls[0][0].body.get('startDate')).toBe(date);
  });

  it('blocks too-short notice and updates the date gate when the selected paid type changes', async () => {
    setNoticeDays(5, 1);
    render(<AddLeaveRequest mode="self" />);
    await fillRequest('2026-11-09');
    expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
    fireEvent.submit(screen.getByRole('button', { name: 'Submit' }).closest('form')!);
    expect(mocks.create).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Paid Type *'), { target: { value: 'Unpaid' } });
    expect(screen.getByLabelText('Start Date *')).toHaveAttribute('data-min-date', '');
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    await waitFor(() => expect(mocks.create).toHaveBeenCalledTimes(1));
  });

  it('lets HR enter past leave for another person but not for themselves', async () => {
    render(<AddLeaveRequest mode="hr" />);
    expect(screen.getByLabelText('Start Date *')).toHaveAttribute('data-disable-past', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'Choose another person' }));
    await waitFor(() =>
      expect(screen.getByLabelText('Start Date *')).toHaveAttribute('data-disable-past', 'false')
    );
    await fillRequest('2026-11-02', '2026-11-03');

    fireEvent.click(screen.getByRole('button', { name: 'Choose myself' }));
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    expect(
      await screen.findByText('Choose today or a later date for your own leave.')
    ).toBeVisible();
    expect(mocks.create).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Choose another person' }));
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    await waitFor(() => expect(mocks.create).toHaveBeenCalledTimes(1));
    expect(mocks.create.mock.calls[0][0].body.get('startDate')).toBe('2026-11-02');
  });

  it('selects a future zero-notice policy even when today requires five days', async () => {
    mocks.previewForDate = (date) => ({
      currentData: policyPreview(date >= '2026-11-10' ? 0 : 5),
      isFetching: false,
    });
    render(<AddLeaveRequest mode="self" />);
    await fillRequest('2026-11-10');
    expect(screen.getByLabelText('Start Date *')).toHaveValue('2026-11-10');
    expect(screen.getByLabelText('Start Date *')).toHaveAttribute('data-disable-past', 'true');
    expect(screen.getByRole('button', { name: 'Submit' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    await waitFor(() => expect(mocks.create).toHaveBeenCalledTimes(1));
    expect(mocks.create.mock.calls[0][0].body.get('startDate')).toBe('2026-11-10');
  });

  it('can move back from a stricter future policy and clears the obsolete notice error', async () => {
    mocks.previewForDate = (date) => ({
      currentData: policyPreview(date >= '2026-11-10' ? 5 : 0),
      isFetching: false,
    });
    render(<AddLeaveRequest mode="self" />);
    await fillRequest('2026-11-10');
    await waitFor(() => expect(screen.getByText(/at least 5 day\(s\)/)).toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Start Date *'), { target: { value: '2026-11-09' } });
    fireEvent.change(screen.getByLabelText('End Date *'), { target: { value: '2026-11-09' } });
    expect(screen.getByLabelText('Start Date *')).toHaveValue('2026-11-09');
    await waitFor(() => expect(screen.queryByText(/at least 5 day\(s\)/)).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    await waitFor(() => expect(mocks.create).toHaveBeenCalledTimes(1));
    expect(mocks.create.mock.calls[0][0].body.get('startDate')).toBe('2026-11-09');
  });

  it('blocks submission during a live date-preview transition, then applies the resolved rule', async () => {
    const previousPolicy = policyPreview(0);
    let resolved = false;
    mocks.previewForDate = (date) =>
      date >= '2026-11-10'
        ? {
            currentData: resolved ? policyPreview(5) : undefined,
            data: previousPolicy,
            isFetching: !resolved,
          }
        : { currentData: previousPolicy, data: previousPolicy, isFetching: false };
    const { rerender } = render(<AddLeaveRequest mode="self" />);
    await fillRequest('2026-11-09');
    fireEvent.change(screen.getByLabelText('Start Date *'), { target: { value: '2026-11-10' } });
    fireEvent.change(screen.getByLabelText('End Date *'), { target: { value: '2026-11-10' } });
    expect(screen.getByLabelText('Paid Type *')).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    await waitFor(() =>
      expect(screen.getByText('Resolving effective leave policy. Please wait.')).toBeInTheDocument()
    );
    expect(mocks.create).not.toHaveBeenCalled();
    resolved = true;
    rerender(<AddLeaveRequest mode="self" />);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled());
    expect(screen.getByText(/at least 5 day\(s\)/)).toBeInTheDocument();
    fireEvent.submit(screen.getByRole('button', { name: 'Submit' }).closest('form')!);
    expect(mocks.create).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Reason for leave *')).toHaveValue('Family appointment');
    fireEvent.change(screen.getByLabelText('Start Date *'), { target: { value: '2026-11-13' } });
    fireEvent.change(screen.getByLabelText('End Date *'), { target: { value: '2026-11-13' } });
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    await waitFor(() => expect(mocks.create).toHaveBeenCalledTimes(1));
    expect(mocks.create.mock.calls[0][0].body.get('startDate')).toBe('2026-11-13');
  });

  it('hides the previous balance when the next academic year balance fails to load', async () => {
    mocks.years = [{ id: 'year-2', startDate: '2027-01-01', endDate: '2027-12-31' }];
    render(<AddLeaveRequest mode="self" />);
    await fillRequest('2026-11-13', '2026-11-16');
    expect(screen.getByText(/leave balance is 2 day/)).toBeVisible();
    await fillRequest('2027-01-04', '2027-01-07');
    expect(screen.queryByText(/leave balance is 2 day/)).not.toBeInTheDocument();
  });

  it('reports an unmapped date when the academic year list has loaded empty', async () => {
    render(<AddLeaveRequest mode="self" />);
    await fillRequest('2027-01-04');
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Submit' })).toBeEnabled());
    expect(mocks.create).not.toHaveBeenCalled();
    expect(screen.queryByText(/Academic years are still loading/)).not.toBeInTheDocument();
    expect(screen.getByText(/Unable to resolve academic year/)).toBeVisible();
  });

  it('submits Friday-to-Monday despite the three-day estimate exceeding a two-day balance', async () => {
    render(<AddLeaveRequest mode="self" />);
    await fillRequest('2026-11-13', '2026-11-16');
    expect(screen.getByText(/Estimated requested days: 3/)).toBeInTheDocument();
    expect(screen.getByText(/effective policy and staff work calendar/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Submit' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    await waitFor(() => expect(mocks.create).toHaveBeenCalledTimes(1));
    expect(mocks.create.mock.calls[0][0].body.get('endDate')).toBe('2026-11-16');
  });

  it('keeps the server insufficient-balance error and the draft for correction', async () => {
    mocks.create.mockResolvedValue({
      error: {
        data: {
          errorCode: 'HR:Leave:020017',
          detail: 'The server found insufficient balance.',
        },
      },
    });
    const close = vi.fn();
    render(<AddLeaveRequest mode="self" handleClose={close} />);
    await fillRequest('2026-11-13', '2026-11-16');
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    await waitFor(() =>
      expect(screen.getByText('The server found insufficient balance.')).toBeInTheDocument()
    );
    expect(close).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Start Date *')).toHaveValue('2026-11-13');
    expect(screen.getByRole('button', { name: 'Submit' })).toBeEnabled();
  });
});
