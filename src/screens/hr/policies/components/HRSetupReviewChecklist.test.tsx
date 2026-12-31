import type { HrSetupReview } from 'src/redux/hr/hr-setup-review-api';

import dayjs from 'dayjs';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { it, vi, expect, describe, beforeEach } from 'vitest';
import { act, render, screen, waitFor, fireEvent } from '@testing-library/react';

import { HRSetupReviewChecklist } from './HRSetupReviewChecklist';

const mocks = vi.hoisted(() => ({
  query: vi.fn(),
  record: vi.fn(),
  refetch: vi.fn(),
  saving: false,
}));
vi.mock('src/redux/hr/hr-setup-review-api', () => ({
  useGetHrSetupReviewQuery: mocks.query,
  useRecordHrSetupReviewMutation: () => [mocks.record, { isLoading: mocks.saving }],
}));
vi.mock('@mui/x-date-pickers', () => ({
  DatePicker: ({
    label,
    onChange,
    value,
  }: {
    label: string;
    onChange: (date: ReturnType<typeof dayjs> | null) => void;
    value: ReturnType<typeof dayjs> | null;
  }) => (
    <input
      aria-label={label}
      value={value?.format('YYYY-MM-DD') ?? ''}
      onChange={(event) => onChange(event.target.value ? dayjs(event.target.value) : null)}
    />
  ),
}));
const snapshot: HrSetupReview = {
  academicYearId: 'year-1',
  section: 'calendar',
  configurationState: 'valid',
  reviewState: 'record_not_present',
  fingerprint: 'a'.repeat(64),
  concurrencyStamp: 'revision-1',
  canReview: true,
  starterInitialized: false,
  tenantStarterEnabled: false,
  details: ['Synthetic school calendar'],
  notices: [],
};
const schoolReviewName = 'Review School Policies Check defaults and optionally record your review.';
const navigation = [
  'HR.Policies.Calendars',
  'HR.Policies.Attendance',
  'HR.Policies.Payroll',
  'HR.Policies.PolicyAssignment',
];
const grants = ['HR.Policies.View', 'HR.LeaveManagement.Setting.LeavePolicy.View', ...navigation];
const mount = (permissions = grants, academicYearId: string | undefined = 'year-1') => {
  const store = configureStore({
    reducer: {
      auth: () => ({ permissions: permissions.map((name) => ({ name, isGranted: true })) }),
    },
  });
  const ui = (year?: string) => (
    <Provider store={store}>
      <HRSetupReviewChecklist academicYearId={year} yearStart="2026-04-01" yearEnd="2027-03-31" />
    </Provider>
  );
  const result = render(ui(academicYearId));
  return { ...result, setYear: (year: string) => result.rerender(ui(year)) };
};
const openSchoolReview = () =>
  fireEvent.click(screen.getByRole('button', { name: schoolReviewName }));
const openPolicyReview = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const openSample = () =>
  fireEvent.click(
    screen.getByRole('button', {
      name: 'Staff Policy Check See which policies apply to one staff member on a date.',
    })
  );

beforeEach(() => {
  vi.clearAllMocks();
  mocks.saving = false;
  mocks.query.mockImplementation((args) => ({
    currentData: { ...snapshot, ...args },
    isFetching: false,
    isError: false,
    refetch: mocks.refetch,
  }));
  mocks.record.mockReturnValue({ unwrap: () => Promise.resolve(snapshot) });
});

describe('optional HR policy evidence', () => {
  it('shows compact statuses and reveals settings and provenance for the selected policy', () => {
    mount();
    openSchoolReview();
    expect(screen.getAllByText('Not reviewed')).toHaveLength(4);
    expect(screen.queryByText('Synthetic school calendar')).not.toBeInTheDocument();
    expect(screen.getByText(/optionally record your review/)).toBeVisible();
    openPolicyReview('Work Calendars');
    expect(screen.getByText('Active calendars available')).toBeVisible();
    expect(screen.getByText('Synthetic school calendar')).toBeVisible();
    expect(screen.getByText(/Year setup unrecorded/)).toBeVisible();
    expect(screen.queryByText('Reviewed', { exact: true })).not.toBeInTheDocument();
  });
  it('never guesses completed review from starter provenance or zero allocation', () => {
    mocks.query.mockImplementation((args) => ({
      currentData: {
        ...snapshot,
        ...args,
        starterInitialized: true,
        notices: ['Zero leave allocation needs review. Recording does not add days.'],
      },
      refetch: mocks.refetch,
    }));
    mount();
    openSchoolReview();
    openPolicyReview('Leave Policies');
    expect(screen.getByText(/Zero leave allocation/)).toBeVisible();
    expect(screen.getByText(/Year setup recorded/)).toBeVisible();
    expect(screen.queryByText('Reviewed', { exact: true })).not.toBeInTheDocument();
  });
  it('records only the exact displayed fingerprint and revision without actor or tenant input', async () => {
    mount();
    openSchoolReview();
    openPolicyReview('Work Calendars');
    fireEvent.click(screen.getByRole('button', { name: 'Record review for Work Calendars' }));
    await waitFor(() => expect(mocks.record).toHaveBeenCalledTimes(1));
    expect(mocks.record).toHaveBeenCalledWith({
      academicYearId: 'year-1',
      section: 'calendar',
      fingerprint: snapshot.fingerprint,
      concurrencyStamp: snapshot.concurrencyStamp,
      employeeId: undefined,
      date: undefined,
    });
    await waitFor(() => expect(screen.getByText('Review recorded.')).toBeTruthy());
  });
  it('does not issue unscoped or unauthorized queries', () => {
    const view = mount([], undefined);
    expect(mocks.query).not.toHaveBeenCalled();
    view.unmount();
    mount(['HR.Policies.Edit']);
    expect(mocks.query).not.toHaveBeenCalled();
  });
  it('requires the exact leave View grant and both views for the sample', () => {
    mount(['HR.Policies.View', ...navigation]);
    openSchoolReview();
    expect(mocks.query.mock.calls.map(([arg]) => arg.section)).toEqual([
      'calendar',
      'attendance',
      'payroll',
    ]);
  });
  it('does not display a previous year result while a new scope loads', () => {
    mocks.query.mockReturnValue({
      data: snapshot,
      currentData: undefined,
      isFetching: true,
      refetch: mocks.refetch,
    });
    mount();
    openSchoolReview();
    expect(screen.getAllByRole('status')).toHaveLength(4);
    expect(screen.queryByText('Defaults available')).toBeNull();
  });
  it('presents a retryable read error without claiming missing settings', () => {
    mocks.query.mockReturnValue({ currentData: undefined, isError: true, refetch: mocks.refetch });
    mount();
    openSchoolReview();
    expect(screen.getAllByText('Unavailable')).toHaveLength(4);
    openPolicyReview('Work Calendars');
    expect(screen.getByRole('alert')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(mocks.refetch).toHaveBeenCalledOnce();
    expect(screen.queryByText('Defaults missing')).toBeNull();
  });
  it('keeps conflicts visible, refreshes for review, and never automatically acknowledges a replacement', async () => {
    mocks.record.mockReturnValue({ unwrap: () => Promise.reject(new Error('conflict')) });
    mount();
    openSchoolReview();
    openPolicyReview('Work Calendars');
    fireEvent.click(screen.getByRole('button', { name: 'Record review for Work Calendars' }));
    await waitFor(() => expect(screen.getByText(/Review was not recorded/)).toBeTruthy());
    expect(mocks.refetch).toHaveBeenCalledOnce();
    expect(mocks.record).toHaveBeenCalledOnce();
    expect(screen.queryByText('Review recorded.')).toBeNull();
  });
  it.each(['no_staff', 'deferred'] as const)(
    'keeps %s distinct from a successful sample check',
    (configurationState) => {
      mocks.query.mockImplementation((args) => ({
        currentData: { ...snapshot, ...args, configurationState, canReview: false },
        refetch: mocks.refetch,
      }));
      mount();
      openSample();
      expect(screen.queryByText('Sample resolved')).toBeNull();
      expect(screen.queryByRole('button', { name: /Record/ })).toBeNull();
    }
  );
  it('shows stale actor/time evidence separately and disables writes during a refresh', () => {
    mocks.query.mockImplementation((args) => ({
      currentData: {
        ...snapshot,
        ...args,
        reviewState: 'stale',
        reviewedBy: 'actor-1',
        reviewedByName: 'Synthetic reviewer',
        reviewedAt: '2026-06-01T10:00:00Z',
      },
      isFetching: true,
      refetch: mocks.refetch,
    }));
    mount();
    openSchoolReview();
    expect(screen.getAllByText('Review outdated')).toHaveLength(4);
    openPolicyReview('Work Calendars');
    expect(screen.getByText(/Synthetic reviewer/)).toBeVisible();
    expect(
      (
        screen.getByRole('button', {
          name: 'Record review for Work Calendars',
        }) as HTMLButtonElement
      ).disabled
    ).toBe(true);
  });
  it('loads school evidence and the staff sample only after their own first expansion', () => {
    mount();
    expect(mocks.query).not.toHaveBeenCalled();
    const schoolReview = screen.getByRole('button', { name: schoolReviewName });
    expect(schoolReview).toHaveAttribute('aria-expanded', 'false');
    expect(schoolReview).toHaveAttribute('aria-controls');

    openSchoolReview();
    expect(schoolReview).toHaveAttribute('aria-expanded', 'true');
    expect(mocks.query.mock.calls.map(([arg]) => arg.section)).toEqual([
      'calendar',
      'attendance',
      'payroll',
      'leave',
    ]);
    mocks.query.mockClear();
    openSample();
    expect(mocks.query.mock.calls.map(([arg]) => arg)).toEqual([
      { academicYearId: 'year-1', section: 'sample', newSample: undefined },
    ]);
    expect(mocks.record).not.toHaveBeenCalled();
  });

  it('never retries an old acknowledgement when switching years and returning', async () => {
    let rejectPrevious!: (reason: Error) => void;
    mocks.record.mockReturnValue({
      unwrap: () =>
        new Promise((_resolve, reject) => {
          rejectPrevious = reject;
        }),
    });
    const { setYear } = mount();
    openSchoolReview();
    openPolicyReview('Work Calendars');
    fireEvent.click(screen.getByRole('button', { name: 'Record review for Work Calendars' }));
    setYear('year-2');
    expect(screen.getByRole('button', { name: schoolReviewName })).toHaveAttribute(
      'aria-expanded',
      'false'
    );
    openSchoolReview();
    expect(mocks.query).toHaveBeenCalledWith(
      expect.objectContaining({ academicYearId: 'year-2', section: 'calendar' }),
      expect.anything()
    );
    setYear('year-1');
    openSchoolReview();
    await act(async () => rejectPrevious(new Error('conflict')));
    expect(screen.queryByText(/Review was not recorded/)).not.toBeInTheDocument();
    expect(mocks.refetch).not.toHaveBeenCalled();
    expect(mocks.record).toHaveBeenCalledOnce();
  });

  it('records the staff and date displayed by the sample only after acknowledgement', async () => {
    mocks.query.mockImplementation((args) => ({
      currentData: { ...snapshot, ...args, employeeId: 'sample-staff', date: '2026-04-01' },
      refetch: mocks.refetch,
    }));
    mount();
    openSample();
    expect(mocks.record).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Record check for staff policies' }));
    await waitFor(() =>
      expect(mocks.record).toHaveBeenCalledExactlyOnceWith({
        academicYearId: 'year-1',
        section: 'sample',
        fingerprint: snapshot.fingerprint,
        concurrencyStamp: snapshot.concurrencyStamp,
        employeeId: 'sample-staff',
        date: '2026-04-01',
      })
    );
  });

  it('rechecks the same staff member on a valid date before recording the new result', async () => {
    const newDate = '2026-07-15';
    const newFingerprint = 'b'.repeat(64);
    mocks.query.mockImplementation((args) => ({
      currentData: {
        ...snapshot,
        ...args,
        employeeId: 'sample-staff',
        date: args.date ?? '2026-04-01',
        fingerprint: args.date === newDate ? newFingerprint : snapshot.fingerprint,
      },
      refetch: mocks.refetch,
    }));
    mount();
    openSample();
    const date = screen.getByRole('textbox', { name: 'Sample date' });
    const check = screen.getByRole('button', { name: 'Check date' });
    const save = screen.getByRole('button', {
      name: 'Record check for staff policies',
    });

    fireEvent.change(date, { target: { value: '2027-04-01' } });
    expect(check).toBeDisabled();
    expect(save).toBeDisabled();
    expect(mocks.query.mock.calls.map(([args]) => args.date).filter(Boolean)).toEqual([]);

    fireEvent.change(date, { target: { value: newDate } });
    expect(save).toBeDisabled();
    fireEvent.click(check);
    expect(mocks.query).toHaveBeenLastCalledWith(
      { academicYearId: 'year-1', section: 'sample', employeeId: 'sample-staff', date: newDate },
      expect.anything()
    );
    expect(save).toBeEnabled();
    fireEvent.click(save);
    await waitFor(() =>
      expect(mocks.record).toHaveBeenCalledExactlyOnceWith({
        academicYearId: 'year-1',
        section: 'sample',
        fingerprint: newFingerprint,
        concurrencyStamp: snapshot.concurrencyStamp,
        employeeId: 'sample-staff',
        date: newDate,
      })
    );
  });

  it('retains the result of a save completed after collapse without stealing focus', async () => {
    let resolveSave!: (value: HrSetupReview) => void;
    mocks.record.mockReturnValue({
      unwrap: () =>
        new Promise((resolve) => {
          resolveSave = resolve;
        }),
    });
    mount();
    const schoolReview = screen.getByRole('button', { name: schoolReviewName });
    openSchoolReview();
    openPolicyReview('Work Calendars');
    fireEvent.click(screen.getByRole('button', { name: 'Record review for Work Calendars' }));
    schoolReview.focus();
    openSchoolReview();
    await act(async () => resolveSave(snapshot));
    expect(schoolReview).toHaveFocus();
    openSchoolReview();
    expect(screen.getByText('Review recorded.')).toBeVisible();
  });
});
