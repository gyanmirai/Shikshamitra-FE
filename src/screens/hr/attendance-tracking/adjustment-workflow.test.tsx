import dayjs from 'dayjs';
import React from 'react';
import { it, vi, expect, afterEach, beforeEach } from 'vitest';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import { NavigationPending } from 'src/components/nav-section/navigation-pending';
import { render, screen, cleanup, waitFor, fireEvent } from '@testing-library/react';

import AttendanceTrackingScreen from './index';

dayjs.extend(customParseFormat);

const state = vi.hoisted(() => ({
  rows: [] as any[],
  details: [] as any[],
  deferExpansion: false,
  renderDialog: vi.fn(),
  adjust: vi.fn(),
  bulk: vi.fn(),
  refetch: vi.fn(),
  fetchEmployeeDays: vi.fn(),
  registerQuery: vi.fn(),
  year: { id: 'year' } as { id?: string },
  yearReady: true,
  tableCriteria: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}));

vi.mock('react-redux', () => ({
  useSelector: (read: any) =>
    read({
      globalState: { currentYear: state.year, academicYearReady: state.yearReady },
      auth: {
        permissions: [{ name: 'HR.AttendanceAndLeave.AttendanceTracking.Add', isGranted: true }],
      },
    }),
}));
vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams() }));
vi.mock('src/utils/icons', () => ({ GlobalIcons: {} }));
vi.mock('src/constants/hr-menus', () => ({
  hrPaths: { attendance: { dashboard: '/hr' } },
  hrPermissions: { attendance: { attendanceTracking: 'HR.AttendanceAndLeave.AttendanceTracking' } },
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/components/label', () => ({ Label: ({ children }: any) => <span>{children}</span> }));
vi.mock('src/components/custom-tooltip', () => ({ default: ({ children }: any) => children }));
vi.mock('src/components/shaking-text-field', () => ({ default: ({ children }: any) => children }));
vi.mock('src/components/custom-select', () => ({ default: () => null }));
vi.mock('src/components/paginated-search-select', () => ({ PaginatedSearchSelect: () => null }));
vi.mock('src/components/custom-date-range-picker', () => ({ CustomDateRangePicker: () => null }));
vi.mock('src/components/custom-breadcrumbs', () => ({
  CustomBreadcrumbs: ({ action }: any) => action,
}));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { success: state.success, error: state.error },
}));
vi.mock('src/components/customDialog', () => ({
  default: ({ open, children, handleClose }: any) => {
    state.renderDialog(open);
    return open ? (
      <div role="dialog">
        <button type="button" aria-label="Close dialog" onClick={handleClose}>
          Close
        </button>
        {children}
      </div>
    ) : null;
  },
  DialogScrollContent: ({ children }: any) => <div>{children}</div>,
}));
vi.mock('src/screens/hr/utils/table-values', () => ({ durationHours: () => 0 }));
vi.mock('src/redux/hr/employeeApi', () => ({ useLazyGetEmployeeQuery: () => [vi.fn()] }));
vi.mock('src/screens/hr/hooks/useAcademicOrganizationOptions', () => ({
  useAcademicOrganizationOptions: () => ({ options: [], isLoading: false }),
}));
vi.mock('src/screens/hr/hooks/use-hr-table-export', () => ({ useHrTableExport: () => vi.fn() }));
vi.mock('src/screens/hr/hooks/use-hr-table-query', () => ({
  useHrTableCriteria: (options: unknown) => {
    state.tableCriteria(options);
    return { active: false, tableProps: {} };
  },
}));
vi.mock('src/redux/customQueryAndMutation', () => ({
  default: ({ currentQueryAndMutation }: any) => currentQueryAndMutation(),
}));
vi.mock('src/redux/hr/attendanceApi', () => ({
  useLazyGetGroupedAttendanceRegisterQuery: () => [state.fetchEmployeeDays],
  useGetGroupedAttendanceRegisterQuery: (params: { includeDays?: boolean }, options: { skip?: boolean }) => {
    state.registerQuery(params, options);
    if (options.skip) return {};
    if (params.includeDays) return { currentData: { items: state.details } };
    return {
      currentData: { items: state.rows, totalCount: state.rows.length },
      refetch: state.refetch,
    };
  },
  useAdjustAttendanceRegisterMutation: () => [state.adjust, { isLoading: false }],
  useBulkAdjustAttendanceRegisterMutation: () => [state.bulk, { isLoading: false }],
}));
vi.mock('src/components/customizabaleTable', () => ({
  default: function Table({ columns, data, isLoading }: any) {
    const [expanded, setExpanded] = React.useState(false);
    return (
      <div data-testid="attendance-table" aria-busy={isLoading}>
        {data.map((row: any, index: number) => (
          <div key={index}>
            {columns.find((column: any) => column.id === 'actions')?.render?.(null, row)}
            {state.deferExpansion && row.days && (
              <button type="button" onClick={() => setExpanded((value) => !value)}>Expand staff</button>
            )}
            {(!state.deferExpansion || expanded) &&
              columns.find((column: any) => column.id === 'employeeName')?.children?.(row)}
          </div>
        ))}
      </div>
    );
  },
}));
vi.mock('@mui/material', () => {
  const Container = ({ children, role }: any) => <div role={role}>{children}</div>;
  const Button = ({ children, onClick, disabled, 'aria-label': label }: any) => (
    <button type="button" disabled={disabled} aria-label={label} onClick={onClick}>
      {children}
    </button>
  );
  return {
    Alert: Container,
    CircularProgress: () => null,
    Box: Container,
    Stack: Container,
    Typography: Container,
    DialogActions: Container,
    FormControl: Container,
    Button,
    IconButton: Button,
    Divider: () => null,
    Chip: () => null,
    Checkbox: () => null,
    Collapse: ({ in: open, children }: any) => (open ? children : null),
    InputLabel: () => null,
    MenuItem: ({ value, children }: any) => <option value={value}>{children}</option>,
    Select: ({ label, value, onChange, children, disabled }: any) => (
      <select disabled={disabled} aria-label={label} value={value} onChange={onChange}>
        {children}
      </select>
    ),
    TextField: ({ label, value, onChange, disabled, helperText }: any) => (
      <div>
        {helperText}
        <input disabled={disabled} aria-label={label} value={value} onChange={onChange} />
      </div>
    ),
  };
});
vi.mock('@mui/x-date-pickers', () => ({
  TimePicker: ({ label, value, onChange, slotProps }: any) => (
    <div>
      <input
        aria-label={label}
        value={value?.format('HH:mm') ?? ''}
        onChange={(event) => onChange(event.target.value ? dayjs(`2000-01-01T${event.target.value}`) : null)}
      />
      <span>{slotProps?.textField?.helperText}</span>
    </div>
  ),
  renderTimeViewClock: vi.fn(),
}));

const day = (captureMode: string, overrides = {}) => ({
  attendanceId: 'attendance-1',
  employeeId: 'employee-1',
  employeeName: 'Synthetic staff',
  employeeCode: 'SYN-1',
  attendanceDate: '2026-10-01',
  payrollMonth: '2026-10',
  status: 'Present',
  captureMode,
  canEdit: true,
  isDayLocked: false,
  isPayrollLocked: false,
  ...overrides,
});
const show = (days: any[]) => {
  state.rows = [
    {
      employeeId: 'employee-1',
      employeeName: 'Synthetic staff',
      employeeCode: 'SYN-1',
      recordedDays: days.length,
      present: days.length,
      halfDay: 0,
      absent: 0,
      editable: days.length,
      locked: 0,
      missingPunch: 0,
      hasExceptions: false,
      days,
    },
  ];
  return render(<AttendanceTrackingScreen />);
};
const openSingle = () => fireEvent.click(screen.getByRole('button', { name: 'Adjust' }));
const staleEditor = {
  employeeId: 'employee-1',
  attendanceDate: '2026-10-01',
  updated: false,
  reason: 'Refresh attendance before editing the punches or remarks.',
  reasonCode: 'attendanceEditorRefreshRequired',
};

beforeEach(() => {
  vi.clearAllMocks();
  state.year = { id: 'year' };
  state.yearReady = true;
  state.refetch.mockImplementation(() => ({
    unwrap: async () => ({ items: state.rows, totalCount: state.rows.length }),
  }));
  state.adjust.mockImplementation(() => ({
    unwrap: async () => ({ updatedCount: 1, skippedCount: 0, rows: [{ updated: true }] }),
  }));
  state.bulk.mockImplementation((payload: any) => ({
    unwrap: async () => {
      const rows = [
        ...payload.attendanceIds.map((attendanceId: string) => ({ attendanceId, updated: true })),
        ...payload.employeeDates.map((row: any) => ({
          ...row,
          attendanceId: `created-${row.employeeId}-${row.attendanceDate}`,
          updated: true,
        })),
      ];
      return { updatedCount: rows.length, skippedCount: 0, rows };
    },
  }));
});
afterEach(cleanup);

it('waits for year selection before asking for it or reading attendance', () => {
  state.year = {};
  state.yearReady = false;
  const view = render(<AttendanceTrackingScreen />);
  expect(screen.getByTestId('attendance-table')).toHaveAttribute('aria-busy', 'true');
  expect(screen.queryByText(/Select an academic year/)).toBeNull();
  expect(state.tableCriteria.mock.lastCall?.[0].skip).toBe(true);
  expect(state.registerQuery.mock.calls.every(([, options]) => options.skip)).toBe(true);
  state.yearReady = true;
  view.rerender(<AttendanceTrackingScreen />);
  expect(screen.getByText('Select an academic year')).toBeVisible();
});

it('subscribes to the current direct-entry summary without forcing a duplicate read', () => {
  render(
    <NavigationPending.Provider value>
      <AttendanceTrackingScreen />
    </NavigationPending.Provider>
  );
  expect(state.registerQuery).toHaveBeenLastCalledWith(
    expect.objectContaining({ includeDays: false, maxResultCount: 50, skipCount: 0 }),
    expect.objectContaining({ skip: false, refetchOnMountOrArgChange: false })
  );
});

it('refetches direct and filtered register reads on reopen', () => {
  show([day('manual_status')]);
  expect(state.registerQuery).toHaveBeenLastCalledWith(
    expect.anything(), expect.objectContaining({ refetchOnMountOrArgChange: true })
  );
  expect(state.tableCriteria.mock.lastCall?.[0]).not.toHaveProperty('freshnessSeconds');
});

it.each(['attendanceEditorRefreshRequired', 'HR:Attendance:AttendanceRegisterEditorRefreshRequired'])(
  'rebases a remarks-only stale single edit onto the newly marked authorized day for %s',
  async (reasonCode) => {
    state.adjust.mockImplementationOnce(() => ({
      unwrap: async () => ({ updatedCount: 0, skippedCount: 1, rows: [{ ...staleEditor, reasonCode }] }),
    }));
    show([day('manual_status', { attendanceId: null, status: 'NotMarked' })]);
    openSingle();
    fireEvent.change(screen.getByLabelText('Remarks'), { target: { value: 'Retained remarks' } });
    state.rows[0].days = [day('manual_status', { isMarked: true, requiresExplicitPunchEdit: true })];
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Review the retained draft'));
    expect(state.refetch).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(state.adjust).toHaveBeenCalledTimes(2));
    expect(state.adjust.mock.calls[1][0]).toMatchObject({
      attendanceId: 'attendance-1',
      inPunchEdit: { operation: 'keep' },
      outPunchEdit: { operation: 'keep' },
      remarks: 'Retained remarks',
    });
    expect(state.adjust.mock.calls[1][0]).not.toHaveProperty('statusWire');
  }
);

it('refreshes stale bulk targets before retrying only the skipped targets', async () => {
  const successfulDay = day('manual_status', { attendanceId: 'attendance-2', attendanceDate: '2026-10-02' });
  state.bulk.mockImplementationOnce(() => ({
    unwrap: async () => ({
      updatedCount: 1,
      skippedCount: 1,
      rows: [staleEditor, { attendanceId: 'attendance-2', updated: true }],
    }),
  }));
  show([day('manual_status', { attendanceId: null, status: 'NotMarked' }), successfulDay]);
  fireEvent.click(screen.getByRole('button', { name: 'Adjust attendance for Synthetic staff' }));
  fireEvent.change(screen.getByLabelText('Remarks'), { target: { value: 'Bulk draft' } });
  state.rows[0].days = [day('manual_status', { requiresExplicitPunchEdit: true }), successfulDay];
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Review the retained draft'));
  expect(state.refetch).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(state.bulk).toHaveBeenCalledTimes(2));
  expect(state.bulk.mock.calls[1][0]).toMatchObject({
    attendanceIds: ['attendance-1'],
    employeeDates: [],
    inPunchEdit: { operation: 'clear' },
    outPunchEdit: { operation: 'clear' },
    remarks: 'Bulk draft',
  });
});

it('keeps the draft and blocks retry if the stale target is no longer visible', async () => {
  state.adjust.mockImplementationOnce(() => ({
    unwrap: async () => ({ updatedCount: 0, skippedCount: 1, rows: [staleEditor] }),
  }));
  state.refetch.mockImplementationOnce(() => ({
    unwrap: async () => ({ items: [], totalCount: 0 }),
  }));
  show([day('manual_status')]);
  openSingle();
  fireEvent.change(screen.getByLabelText('Remarks'), { target: { value: 'Retained remarks' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('could not be refreshed'));
  expect((screen.getByLabelText('Remarks') as HTMLInputElement).value).toBe('Retained remarks');
  expect((screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement).disabled).toBe(true);
  expect(state.adjust).toHaveBeenCalledTimes(1);
});

it('opens the exact single-day Adjust action rather than the employee bulk action', () => {
  show([day('manual_status')]);
  expect(screen.getAllByRole('button', { name: /^Adjust/ })).toHaveLength(2);
  openSingle();
  expect(
    screen.getByText('Use this form to correct attendance details for the selected day.')
  ).toBeTruthy();
  expect(
    screen.queryByText(
      'Apply one adjustment across selected editable days. Any locked day remains unchanged.'
    )
  ).toBeNull();
});

it('saves a status-only single adjustment without requiring or sending punch times', async () => {
  show([day('manual_status')]);
  openSingle();
  expect(screen.queryByLabelText('In time')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() =>
    expect(state.adjust).toHaveBeenCalledWith(
      expect.objectContaining({
        attendanceId: 'attendance-1',
        statusWire: 'PRESENT',
        inTime: null,
        outTime: null,
      })
    )
  );
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(state.success).toHaveBeenCalledWith({ message: 'Attendance adjusted.' });
});

it('saves remarks with explicit Keep edits when legacy half-day hours are unresolved', async () => {
  show([day('manual_with_time', {
    isMarked: true,
    timing: { reason: 'legacyHalfDayUnresolved' },
  })]);
  openSingle();
  expect((screen.getByLabelText('Status') as HTMLSelectElement).disabled).toBe(true);
  expect(screen.queryByLabelText('In time')).toBeNull();
  fireEvent.change(screen.getByLabelText('Remarks'), { target: { value: 'Recorded explanation' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(state.adjust).toHaveBeenCalledTimes(1));
  expect(state.adjust.mock.calls[0][0]).toMatchObject({
    attendanceId: 'attendance-1',
    inPunchEdit: { operation: 'keep' },
    outPunchEdit: { operation: 'keep' },
    remarks: 'Recorded explanation',
  });
  expect(state.adjust.mock.calls[0][0]).not.toHaveProperty('statusWire');
  expect(state.adjust.mock.calls[0][0]).not.toHaveProperty('inTime');
});

it.each(['single', 'bulk'])('preserves ordinary saved punch precision during a %s remarks edit', async (mode) => {
  show([day('manual_with_time', {
    isMarked: true,
    inTime: '2026-10-01T09:00:17.123456+05:30',
    outTime: '2026-10-01T15:00:02.654321+05:30',
  })]);
  if (mode === 'single') openSingle();
  else fireEvent.click(screen.getByRole('button', { name: 'Adjust attendance for Synthetic staff' }));
  const save = mode === 'single' ? state.adjust : state.bulk;
  fireEvent.change(screen.getByLabelText('Remarks'), { target: { value: 'Ordinary remarks' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
  expect(save.mock.calls[0][0]).toMatchObject({
    inPunchEdit: { operation: 'keep' },
    outPunchEdit: { operation: 'keep' },
    remarks: 'Ordinary remarks',
  });
  expect(save.mock.calls[0][0]).not.toHaveProperty('statusWire');
  expect(save.mock.calls[0][0]).not.toHaveProperty('inTime');
});

it('submits explicitly entered bulk clocks that match rounded saved punch labels', async () => {
  show([day('manual_with_time', {
    isMarked: true,
    inTime: '2026-10-01T09:00:17.123456+05:30',
    outTime: '2026-10-01T15:00:02.654321+05:30',
  })]);
  fireEvent.click(screen.getByRole('button', { name: 'Adjust attendance for Synthetic staff' }));
  fireEvent.change(screen.getByLabelText('In time'), { target: { value: '09:00' } });
  fireEvent.change(screen.getByLabelText('Out time'), { target: { value: '15:00' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));

  await waitFor(() => expect(state.bulk).toHaveBeenCalledTimes(1));
  expect(state.bulk.mock.calls[0][0]).toMatchObject({
    statusWire: 'PRESENT',
    inTime: '09:00:00',
    outTime: '15:00:00',
  });
  expect(state.bulk.mock.calls[0][0]).not.toHaveProperty('inPunchEdit');
});

it('retains a skipped single-row draft and shows the reason, then closes after a confirmed retry', async () => {
  state.adjust.mockImplementationOnce(() => ({
    unwrap: async () => ({
      updatedCount: 0,
      skippedCount: 1,
      rows: [{ updated: false, reason: 'Payroll is locked.' }],
    }),
  }));
  show([day('manual_status')]);
  openSingle();
  fireEvent.change(screen.getByLabelText('Remarks'), { target: { value: 'Keep this correction' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Payroll is locked.'));
  expect((screen.getByLabelText('Remarks') as HTMLInputElement).value).toBe('Keep this correction');
  expect(state.success).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(state.adjust).toHaveBeenCalledTimes(2);
});

it('sends an all-unmarked status-only bulk selection using employeeDates with no times', async () => {
  show([day('manual_status', { attendanceId: null, status: 'NotMarked' })]);
  fireEvent.click(screen.getByRole('button', { name: 'Adjust attendance for Synthetic staff' }));
  expect(screen.queryByLabelText('In time')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() =>
    expect(state.bulk).toHaveBeenCalledWith(
      expect.objectContaining({
        attendanceIds: [],
        employeeDates: [{ employeeId: 'employee-1', attendanceDate: '2026-10-01' }],
        inTime: null,
        outTime: null,
      })
    )
  );
});

it('still requires punch times when a bulk selection contains an editable time-based day', () => {
  show([
    day('manual_status'),
    day('manual_with_time', { attendanceId: 'attendance-2', attendanceDate: '2026-10-02' }),
  ]);
  fireEvent.click(screen.getByRole('button', { name: 'Adjust attendance for Synthetic staff' }));
  expect(screen.getByLabelText('In time')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(screen.getByText('In time is required.')).toBeTruthy();
  expect(state.bulk).not.toHaveBeenCalled();
});

it('submits compatible mixed bulk edits and retries only a skipped timed partition', async () => {
  let timedAttempts = 0;
  state.bulk.mockImplementation((payload: { attendanceIds: string[] }) => ({
    unwrap: async () => {
      const isTimed = payload.attendanceIds.includes('timed');
      if (isTimed) timedAttempts += 1;
      const skipped = isTimed && timedAttempts === 1;
      return {
        updatedCount: skipped ? 0 : payload.attendanceIds.length,
        skippedCount: skipped ? 1 : 0,
        rows: payload.attendanceIds.map((attendanceId) => ({
          attendanceId,
          updated: !skipped,
          ...(skipped && { reason: 'Review timed attendance.' }),
        })),
      };
    },
  }));
  show([
    day('manual_status', { attendanceId: 'remarks', status: 'Absent', isMarked: true, requiresExplicitPunchEdit: true }),
    day('manual_status', { attendanceId: 'classified', attendanceDate: '2026-10-02', isMarked: true, requiresExplicitPunchEdit: true }),
    day('manual_with_time', { attendanceId: 'timed', attendanceDate: '2026-10-03', isMarked: true }),
  ]);
  fireEvent.click(screen.getByRole('button', { name: 'Adjust attendance for Synthetic staff' }));
  fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'FullDayLeave' } });
  fireEvent.change(screen.getByLabelText('Remarks'), { target: { value: 'Retain explanation' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));

  await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Confirmed 2 of 3'));
  const [metadata, classified, timed] = state.bulk.mock.calls.map(([payload]) => payload);
  expect(metadata).toMatchObject({
    attendanceIds: ['remarks'],
    inPunchEdit: { operation: 'keep' },
    outPunchEdit: { operation: 'keep' },
    remarks: 'Retain explanation',
  });
  expect(metadata).not.toHaveProperty('statusWire');
  expect(classified).toMatchObject({
    attendanceIds: ['classified'], statusWire: 'ABSENT',
    inPunchEdit: { operation: 'clear' }, outPunchEdit: { operation: 'clear' },
  });
  expect(timed).toMatchObject({
    attendanceIds: ['timed'], statusWire: 'ABSENT',
    inPunchEdit: { operation: 'keep' }, outPunchEdit: { operation: 'keep' },
  });
  expect(screen.getByRole('alert').textContent).toContain('Review timed attendance.');
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(state.bulk).toHaveBeenCalledTimes(4);
  expect(state.bulk.mock.calls[3][0]).toEqual(timed);
});

it.each([false, true])(
  'retains all-skipped bulk drafts and their specific reason (unmarked=%s)',
  async (unmarked) => {
    state.bulk.mockImplementationOnce(() => ({
      unwrap: async () => ({
        updatedCount: 0,
        skippedCount: 1,
        rows: [
          {
            attendanceId: unmarked ? null : 'attendance-1',
            employeeId: 'employee-1',
            attendanceDate: '2026-10-01',
            updated: false,
            reason: 'Attendance day is locked.',
          },
        ],
      }),
    }));
    show([day('manual_status', { attendanceId: unmarked ? null : 'attendance-1' })]);
    fireEvent.click(screen.getByRole('button', { name: 'Adjust attendance for Synthetic staff' }));
    fireEvent.change(screen.getByLabelText('Remarks'), {
      target: { value: 'Preserve these remarks' },
    });
    fireEvent.change(screen.getByLabelText('Reason'), {
      target: { value: 'Preserve this reason' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toContain(
        'Synthetic staff (2026-10-01): Attendance day is locked.'
      )
    );
    expect((screen.getByLabelText('Remarks') as HTMLInputElement).value).toBe(
      'Preserve these remarks'
    );
    expect((screen.getByLabelText('Reason') as HTMLInputElement).value).toBe(
      'Preserve this reason'
    );
    expect(state.success).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(state.bulk).toHaveBeenCalledTimes(2);
  }
);

it('retries only skipped bulk targets after query refresh removes the original rows', async () => {
  state.bulk.mockImplementationOnce(() => ({
    unwrap: async () => ({
      updatedCount: 1,
      skippedCount: 1,
      rows: [
        { attendanceId: 'attendance-1', updated: true },
        {
          employeeId: 'employee-1',
          attendanceDate: '2026-10-02',
          updated: false,
          reason: 'Payroll is locked.',
        },
      ],
    }),
  }));
  const view = show([
    day('manual_status'),
    day('manual_status', { attendanceId: null, attendanceDate: '2026-10-02', status: 'NotMarked' }),
  ]);
  fireEvent.click(screen.getByRole('button', { name: 'Adjust attendance for Synthetic staff' }));
  fireEvent.change(screen.getByLabelText('Remarks'), { target: { value: 'Correction draft' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Confirmed 1 of 2'));
  state.rows = [];
  view.rerender(<AttendanceTrackingScreen />);
  expect((screen.getByLabelText('Remarks') as HTMLInputElement).value).toBe('Correction draft');
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(state.bulk).toHaveBeenCalledTimes(2));
  expect(state.bulk.mock.calls[1][0]).toMatchObject({
    attendanceIds: [],
    employeeDates: [{ employeeId: 'employee-1', attendanceDate: '2026-10-02' }],
    remarks: 'Correction draft',
  });
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(state.success).toHaveBeenCalledTimes(1);
});

it.each(['missing acknowledgement', 'network rejection'])(
  'retains bulk draft and blocks blind retry after %s',
  async (failure) => {
    state.bulk.mockImplementationOnce(() => ({
      unwrap: async () => {
        if (failure === 'network rejection') throw new Error('Lost response');
        return {};
      },
    }));
    show([day('manual_status')]);
    fireEvent.click(screen.getByRole('button', { name: 'Adjust attendance for Synthetic staff' }));
    fireEvent.change(screen.getByLabelText('Remarks'), { target: { value: 'Keep this draft' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toContain('Close and refresh')
    );
    expect((screen.getByLabelText('Remarks') as HTMLInputElement).value).toBe('Keep this draft');
    expect((screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.bulk).toHaveBeenCalledTimes(1);
    expect(state.success).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  }
);

it('blocks repeated submission, field changes and dialog dismissal during the bulk request', async () => {
  let resolve: (value: any) => void = () => {};
  const response = new Promise((done) => {
    resolve = done;
  });
  state.bulk.mockImplementationOnce(() => ({ unwrap: () => response }));
  show([day('manual_status')]);
  fireEvent.click(screen.getByRole('button', { name: 'Adjust attendance for Synthetic staff' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect((screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement).disabled).toBe(true);
  expect((screen.getByLabelText('Remarks') as HTMLInputElement).disabled).toBe(true);
  expect((screen.getByLabelText('Status') as HTMLSelectElement).disabled).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  fireEvent.click(screen.getByRole('button', { name: 'Close dialog' }));
  expect(screen.getByRole('dialog')).toBeTruthy();
  await waitFor(() => expect(state.bulk).toHaveBeenCalledTimes(1));
  resolve({
    updatedCount: 1,
    skippedCount: 0,
    rows: [{ attendanceId: 'attendance-1', updated: true }],
  });
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});

it.each(['single', 'bulk'])('checks both text limits for a %s status-only adjustment', (mode) => {
  show([day('manual_status')]);
  if (mode === 'single') openSingle();
  else
    fireEvent.click(screen.getByRole('button', { name: 'Adjust attendance for Synthetic staff' }));
  fireEvent.change(screen.getByLabelText('Remarks'), { target: { value: 'x'.repeat(501) } });
  fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'y'.repeat(501) } });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(screen.getByText('Keep remarks to 500 characters or fewer.')).toBeVisible();
  expect(screen.getByText('Keep the reason to 500 characters or fewer.')).toBeVisible();
  expect(state.adjust).not.toHaveBeenCalled();
  expect(state.bulk).not.toHaveBeenCalled();
  expect(state.error).not.toHaveBeenCalled();
});

it('replaces diagnostics in a skipped row with safe recovery guidance', async () => {
  state.adjust.mockImplementationOnce(() => ({
    unwrap: async () => ({
      updatedCount: 0,
      skippedCount: 1,
      rows: [{ updated: false, reason: 'System.InvalidOperationException' }],
    }),
  }));
  show([day('manual_status')]);
  openSingle();
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Refresh the register');
  expect(screen.queryByText(/Exception/)).toBeNull();
});


it('requests only summaries until an employee row expands, then loads that employee', async () => {
  state.deferExpansion = true;
  const currentDay = day('manual_with_time');
  state.rows = [{ employeeId: currentDay.employeeId, employeeName: currentDay.employeeName, days: [] }];
  state.details = [{ ...state.rows[0], days: [currentDay] }];
  try {
    render(<AttendanceTrackingScreen />);
    expect(state.registerQuery.mock.calls.every(([params]) => params.includeDays === false)).toBe(true);
    expect(state.renderDialog).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Adjust attendance for Synthetic staff' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Expand staff' }));
    await waitFor(() => expect(state.registerQuery).toHaveBeenCalledWith(
      expect.objectContaining({ includeDays: true, employeeId: 'employee-1', maxResultCount: 1, skipCount: 0 }),
      expect.objectContaining({ skip: false })
    ));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Adjust attendance for Synthetic staff' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Adjust attendance for Synthetic staff' }));
    expect(screen.getByRole('dialog')).toBeVisible();
    expect(state.renderDialog).toHaveBeenCalledWith(true);
  } finally {
    state.deferExpansion = false;
  }
});
