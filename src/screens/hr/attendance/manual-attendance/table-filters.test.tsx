import { it, vi, expect, describe } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { act, render, screen, fireEvent } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';

import ManualAttendance from './index';

const captured = vi.hoisted(() => ({
  actions: ['View', 'Add', 'Delete'],
  params: 'date=2026-10-24',
  table: {} as any,
  query: {} as any,
  exportQuery: {} as any,
  dispatch: vi.fn(),
  day: {
    isDayLocked: false,
    captureMode: 'manual_status',
    totalCount: 101,
    items: [
      {
        employeeId: 'synthetic-1',
        fullName: 'Synthetic staff',
        employeeCode: 'SYN-1',
        status: 1,
        captureMode: 'manual_status',
      },
    ],
  },
}));
vi.mock('react-redux', () => ({
  useSelector: (selector: any) =>
    selector({
      auth: {
        permissions: captured.actions.map((action) => ({
          name: `HR.AttendanceAndLeave.MarkAttendance.${action}`,
          isGranted: true,
        })),
      },
      globalState: { currentYear: { startDate: '2026-04-01', endDate: '2027-03-31' } },
    }),
  useDispatch: () => captured.dispatch,
}));
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(captured.params),
}));
vi.mock('src/redux/customQueryAndMutation', () => ({
  default: ({ type, params }: any) => {
    if (type === 'query') {
      captured.query = params;
      return {
        currentData: captured.day,
        isLoading: false,
        isFetching: false,
        isError: false,
        refetch: vi.fn(),
      };
    }
    return [vi.fn(), { isLoading: false }];
  },
}));
vi.mock('src/screens/hr/hooks/use-hr-table-export', () => ({
  useHrTableExport: (_: string, query: any) => {
    captured.exportQuery = query;
    return vi.fn();
  },
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => <span /> }));
vi.mock('src/components/custom-breadcrumbs', () => ({ CustomBreadcrumbs: () => null }));
vi.mock('@mui/x-date-pickers', () => ({
  DatePicker: () => null,
  TimePicker: () => null,
  renderTimeViewClock: vi.fn(),
}));
vi.mock('./substitution/use-hr-substitution', () => ({
  useHrSubstitution: () => ({ allowed: false, opening: false, selected: null }),
}));
vi.mock('src/components/custom-select', () => ({
  default: ({ label, value, onChange, options, disabled }: any) => (
    <select
      aria-label={label}
      value={value}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
    >
      {options.map((option: any) => (
        <option key={option.id} value={option.id}>
          {option.name}
        </option>
      ))}
    </select>
  ),
}));
vi.mock('src/components/customizabaleTable', () => ({
  default: (props: any) => {
    captured.table = props;
    const status = props.columns.find((column: any) => column.id === 'status');
    return (
      <div>
        {props.data.map((row: any) => (
          <div key={row.id}>{status?.render?.(row.status, row)}</div>
        ))}
      </div>
    );
  },
}));
const show = () =>
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <ManualAttendance />
    </ThemeProvider>
  );

describe('manual attendance endpoint-owned table filters', () => {
  it.each([
    [['View'], false, false],
    [['View', 'Add'], true, false],
    [['View', 'Delete'], false, true],
    [['View', 'Add', 'Delete'], true, true],
  ] as const)('checks independent actions for %j', (actions, mark, lock) => {
    captured.actions = [...actions];
    try {
      show();
      expect(Boolean(screen.queryByRole('button', { name: 'Mark SYN-1 Absent' }))).toBe(mark);
      expect(Boolean(screen.queryByRole('button', { name: 'Save' }))).toBe(mark);
      expect(Boolean(screen.queryByRole('button', { name: 'Lock' }))).toBe(lock);
    } finally {
      captured.actions = ['View', 'Add', 'Delete'];
    }
  });
  it('loads the school date and permits marking at the IST day boundary', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-23T20:00:00Z'));
    captured.params = '';
    try {
      show();
      expect(captured.query.attendanceDate).toBe('2026-10-24');
      expect(screen.getByRole('button', { name: 'Mark SYN-1 Absent' })).toBeEnabled();
      expect(screen.getByRole('button', { name: 'Lock' })).toBeEnabled();
    } finally {
      captured.params = 'date=2026-10-24';
      vi.useRealTimers();
    }
  });
  it('blocks new locks for future days even when a day response is available', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-23T17:00:00Z'));
    try {
      show();
      expect(screen.getByRole('button', { name: 'Lock' })).toBeDisabled();
      expect(screen.queryByRole('button', { name: 'Mark SYN-1 Absent' })).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
  it('applies group/department before pagination and uses identical full-export predicates', () => {
    show();
    act(() => captured.table.onServerPagination(3, 50));
    expect(captured.query.skipCount).toBe(100);
    fireEvent.change(screen.getByRole('combobox', { name: 'Staff group' }), {
      target: { value: 'false' },
    });
    fireEvent.change(screen.getByRole('textbox', { name: 'Department contains' }), {
      target: { value: ' Support ' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }));
    expect(captured.query).toMatchObject({
      skipCount: 0,
      department: 'Support',
      isTeaching: false,
    });
    expect(captured.exportQuery).toMatchObject({ department: 'Support', isTeaching: false });
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(captured.query).toMatchObject({ skipCount: 0, department: '', isTeaching: undefined });
  });
  it('locks scope changes and export while an attendance draft is dirty', () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Mark SYN-1 Absent' }));
    expect(screen.getByRole('button', { name: 'Apply filters' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Clear filters' })).toBeDisabled();
    expect(screen.getByRole('combobox', { name: 'Staff group' })).toBeDisabled();
    expect(screen.getByRole('textbox', { name: 'Department contains' })).toBeDisabled();
    expect(captured.table.exportDisabled).toBe(true);
    expect(captured.table.paginationDisabled).toBe(true);
  });
  it('clears column criteria and search as well as domain filters, then accepts repeated group changes', () => {
    show();
    act(() => {
      captured.table.onServerSearch('SYN');
      captured.table.onServerFilter([
        { column: 'fullName', type: 'contains', value: 'missing', label: 'Name' },
      ]);
      captured.table.onServerSort('fullName', [{ column: 'fullName', direction: 'asc' }]);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(captured.table.filters).toEqual([]);
    expect(captured.table.sorts).toEqual([]);
    expect(captured.query.search).toBe('');
    ['true', 'false', 'all', 'true'].forEach((group) => {
      fireEvent.change(screen.getByRole('combobox', { name: 'Staff group' }), {
        target: { value: group },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }));
      expect(captured.query.isTeaching).toBe(group === 'all' ? undefined : group === 'true');
      expect(captured.query.attendanceDate).toBe('2026-10-24');
      expect(captured.exportQuery.isTeaching).toBe(captured.query.isTeaching);
    });
  });
});

// This screen test isolates its owning reader; typed criteria transport is covered by the adapter suite.
vi.mock('src/redux/hr/hrOperationalTableApi', () => ({
  useHrOperationalTableQuery: () => ({
    currentData: undefined,
    isFetching: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));
