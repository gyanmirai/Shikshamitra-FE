import type { Dayjs } from 'dayjs';
import type { ReactElement } from 'react';

import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { it, vi, expect, describe, afterEach, beforeEach } from 'vitest';
import { defaultSettings } from 'src/components/settings/config-settings';
import { act, screen, cleanup, fireEvent, render as renderUI } from '@testing-library/react';

import SalaryDocumentsWorkspace from './salary-documents-workspace';

const theme = createTheme(defaultSettings);
const render = (ui: ReactElement) =>
  renderUI(ui, {
    wrapper: ({ children }) => <ThemeProvider theme={theme}>{children}</ThemeProvider>,
  });

const state = vi.hoisted(() => ({
  user: { sub: 'operator', tenantid: 'first-school' },
  preview: vi.fn(),
  staff: vi.fn(),
  layouts: {} as any,
  saveLayout: vi.fn(),
  exportHook: vi.fn(),
  export: vi.fn(),
  download: vi.fn(),
  successToast: vi.fn(),
  job: { data: undefined } as any,
  tableRead: vi.fn(),
  tableRetry: vi.fn(),
  tableResult: {} as any,
}));
vi.mock('src/screens/hr/hooks/use-hr-table-export', () => ({
  useHrTableExport: (...args: any[]) => {
    state.exportHook(...args);
    return state.export;
  },
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/components/toast', () => ({ shikshaMitraToast: { success: state.successToast } }));
vi.mock('react-redux', () => ({
  useSelector: (select: (store: any) => unknown) =>
    select({ auth: { permissions: [], user: state.user } }),
}));
vi.mock('src/redux/hr/payslip-api', () => ({
  useGetPayslipSettingsQuery: () => ({}),
  useGetPayrollRegisterLayoutsQuery: () => state.layouts,
  useSavePayrollRegisterLayoutMutation: () => [state.saveLayout],
}));
vi.mock('src/redux/hr/employeeApi', () => ({ useLazyGetEmployeeOptionsQuery: () => [state.staff] }));
vi.mock('@mui/x-date-pickers', async () => {
  const { default: dayjs } = await import('dayjs');
  return {
    DatePicker: ({ label, value, onChange }: {
      label: string;
      value: Dayjs;
      onChange: (month: Dayjs) => void;
    }) => (
      <input
        aria-label={label}
        type="month"
        value={value.format('YYYY-MM')}
        onChange={(event) => onChange(dayjs(`${event.target.value}-01`))}
      />
    ),
  };
});
vi.mock('../../reports/hooks/useHrReportPermissions', () => ({
  useHrReportPermissions: () => ({ canView: true, canExport: true }),
}));
vi.mock('../../reports/components/HrReportPreviewTable', () => ({
  HrReportPreviewTable: ({ preview, operationalProps, headerAction, onExport }: any) => (
    <div>
      {operationalProps.headerContent}
      {operationalProps.columnsControl}
      <span data-testid="preview-columns">
        {preview?.columns?.map(({ id }: { id: string }) => id).join(',')}
      </span>
      {preview?.reportType}
      {headerAction}
      {operationalProps.error && (
        <button type="button" onClick={operationalProps.onRetry}>
          Retry
        </button>
      )}
      <button
        type="button"
        onClick={() =>
          onExport({
            format: 'excel',
            columns: [{ id: 'netPay', label: 'Net pay' }],
            filters: [],
            sorts: operationalProps.sorts,
            searchTerm: '',
          })
        }
      >
        Export complete table
      </button>
      {operationalProps.onServerSort && (
        <button
          type="button"
          onClick={() =>
            operationalProps.onServerSort('netPay', [{ column: 'netPay', direction: 'desc' }])
          }
        >
          Sort net pay
        </button>
      )}
      <button
        type="button"
        onClick={() =>
          operationalProps.onServerFilter([
            {
              column: 'netPay',
              type: 'greaterThan',
              value: 0,
              valueType: 'number',
              label: 'Net pay',
            },
          ])
        }
      >
        Filter net pay
      </button>
    </div>
  ),
}));
vi.mock('src/redux/hr/hrReportsApi', () => ({
  usePreviewHrReportMutation: () => [state.preview],
  useCreateHrReportExportMutation: () => [state.export, { isLoading: false }],
  useGetHrReportExportQuery: () => state.job,
  useDownloadHrReportExportMutation: () => [state.download, { isLoading: false }],
}));
const settlePreview = () => act(async () => {});

describe('salary document previews', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    state.user = { sub: 'operator', tenantid: 'first-school' };
    state.preview.mockReset();
    state.staff.mockReset();
    state.layouts = {};
    state.saveLayout.mockReset();
    state.export.mockReset();
    state.exportHook.mockClear();
    state.download.mockReset();
    state.successToast.mockReset();
    state.job = {};
    state.tableRead.mockClear();
    state.tableRetry.mockReset();
    state.tableResult = { currentData: undefined, isFetching: false, isError: false };
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('keeps the highlighted staff result after retry while the statement workspace updates', async () => {
    const staff = [
      { id: 'first', fullName: 'Sam A' },
      { id: 'second', fullName: 'Sam B' },
    ];
    state.staff
      .mockReturnValueOnce({ unwrap: async () => ({ items: [], hasMore: false }) })
      .mockReturnValueOnce({ unwrap: async () => Promise.reject(new Error('Unavailable')) })
      .mockReturnValue({ unwrap: async () => ({ items: staff, hasMore: false }) });
    state.preview.mockReturnValue({
      abort: vi.fn(),
      unwrap: async () => ({ reportType: 'Employee salary statement' }),
    });
    const view = render(<SalaryDocumentsWorkspace kind="statement" />);
    await settlePreview();
    const input = screen.getByRole('combobox', { name: 'Staff member' });
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'Sam' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    await settlePreview();
    fireEvent.click(screen.getByRole('button', { name: 'Retry results' }));
    await settlePreview();
    const option = screen.getByRole('option', { name: 'Sam A' });
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(input).toHaveAttribute('aria-activedescendant', option.id);
    view.rerender(<SalaryDocumentsWorkspace kind="statement" />);
    expect(input).toHaveAttribute('aria-activedescendant', option.id);
    expect(state.preview).not.toHaveBeenCalled();
    fireEvent.keyDown(input, { key: 'Enter' });
    await settlePreview();
    expect(state.preview).toHaveBeenCalledTimes(1);
    expect(state.preview.mock.calls[0][0].filters.employeeIds).toEqual(['first']);

    fireEvent.change(input, { target: { value: 'Sam' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    await settlePreview();
    const second = screen.getByRole('option', { name: 'Sam B' });
    fireEvent.keyDown(input, { key: 'End' });
    expect(input).toHaveAttribute('aria-activedescendant', second.id);
    view.rerender(<SalaryDocumentsWorkspace kind="statement" />);
    fireEvent.keyDown(input, { key: 'Enter' });
    await settlePreview();
    expect(state.preview).toHaveBeenCalledTimes(2);
    expect(state.preview.mock.calls[1][0].filters.employeeIds).toEqual(['second']);
  });

  it('applies the saved layout, reorders optional columns and saves the same order', async () => {
    state.layouts = {
      currentData: {
        school: { columns: ['designation', 'grossSalary'], concurrencyStamp: 'school-revision' },
        personal: { columns: ['grossSalary', 'designation'], concurrencyStamp: 'personal-revision' },
        canManageSchool: false,
      },
      refetch: () => ({ unwrap: async () => undefined }),
    };
    state.saveLayout.mockReturnValue({ unwrap: async () => undefined });
    state.preview.mockImplementation(({ columns }) => ({
      abort: vi.fn(),
      unwrap: async () => ({
        reportType: 'Saved payroll',
        columns: [...columns, 'pf'].map((id) => ({ id })),
      }),
    }));
    render(<SalaryDocumentsWorkspace kind="register" />);
    await settlePreview();
    expect(state.preview.mock.calls[0][0].columns.slice(-2)).toEqual(['grossSalary', 'designation']);

    fireEvent.click(screen.getByRole('button', { name: 'Columns' }));
    expect(screen.queryByRole('button', { name: 'Save school layout' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Move Designation up' }));
    await settlePreview();
    expect(state.preview).toHaveBeenCalledOnce();
    const displayedColumns = state.exportHook.mock.calls.at(-1)?.[1].columns;
    expect(displayedColumns.slice(-2)).toEqual(['designation', 'grossSalary']);
    expect(screen.getByTestId('preview-columns').textContent).toBe(displayedColumns.join(','));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Save personal layout' }));
    });
    expect(state.saveLayout).toHaveBeenCalledWith({
      target: 'personal',
      layout: { columns: displayedColumns, concurrencyStamp: 'personal-revision' },
    });
  });

  it('keeps one pending preview through a reorder and refreshes in the visible order', async () => {
    const abort = vi.fn();
    let finish!: (data: unknown) => void;
    state.layouts = { currentData: { school: { columns: ['pf', 'pt'] } } };
    state.preview.mockReturnValueOnce({
      abort,
      unwrap: () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    });
    state.preview.mockReturnValue({ abort: vi.fn(), unwrap: async () => ({}) });
    render(<SalaryDocumentsWorkspace kind="register" />);
    fireEvent.click(screen.getByRole('button', { name: 'Columns' }));
    fireEvent.click(screen.getByRole('button', { name: 'Move PT up' }));
    expect(abort).not.toHaveBeenCalled();
    expect(state.preview).toHaveBeenCalledOnce();
    await act(async () => finish({ columns: [{ id: 'pf' }, { id: 'pt' }] }));
    expect(screen.getByTestId('preview-columns')).toHaveTextContent('pt,pf');
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Refresh preview' }));
    await settlePreview();
    expect(state.preview).toHaveBeenCalledTimes(2);
    expect(state.preview.mock.calls[1][0].columns.slice(-2)).toEqual(['pt', 'pf']);
    fireEvent.click(screen.getByRole('button', { name: 'Columns' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'PF' }));
    await settlePreview();
    expect(state.preview).toHaveBeenCalledTimes(3);
    expect(state.preview.mock.calls[2][0].columns).not.toContain('pf');
  });

  it('drops the visible preview on an account or school change', async () => {
    state.preview.mockReturnValueOnce({
      abort: vi.fn(),
      unwrap: async () => ({ reportType: 'Previous payroll' }),
    });
    state.preview.mockReturnValue({ abort: vi.fn(), unwrap: async () => ({}) });
    const view = render(<SalaryDocumentsWorkspace kind="register" />);
    await settlePreview();
    expect(screen.getByText('Previous payroll')).toBeVisible();
    state.user = { ...state.user, tenantid: 'another-school' };
    view.rerender(<SalaryDocumentsWorkspace kind="register" />);
    expect(screen.queryByText('Previous payroll')).not.toBeInTheDocument();
    await settlePreview();
    state.user = { ...state.user, sub: 'second-operator' };
    view.rerender(<SalaryDocumentsWorkspace kind="register" />);
    await settlePreview();
    expect(state.preview).toHaveBeenCalledTimes(3);
  });

  it('sends register sorting to the server rather than sorting only the visible page', async () => {
    state.preview.mockReturnValue({
      abort: vi.fn(),
      unwrap: async () => ({ reportType: 'Saved payroll' }),
    });
    render(<SalaryDocumentsWorkspace kind="register" />);
    await settlePreview();
    fireEvent.click(screen.getByRole('button', { name: 'Sort net pay' }));
    await settlePreview();
    expect(state.tableRead.mock.calls.at(-1)?.[0]).toMatchObject({
      table: 'hr-salary-documents',
      offset: 0,
      criteria: { sorts: [{ column: 'netPay', direction: 'desc' }] },
    });
  });

  it('keeps the same sorted query while reordering visible register and export columns', async () => {
    state.layouts = { currentData: { personal: { columns: ['pf', 'pt'] } } };
    state.preview.mockReturnValue({ abort: vi.fn(), unwrap: async () => ({}) });
    state.tableResult = {
      currentData: { columns: [{ id: 'pf' }, { id: 'pt' }] },
      isFetching: false,
    };
    render(<SalaryDocumentsWorkspace kind="register" />);
    await settlePreview();
    fireEvent.click(screen.getByRole('button', { name: 'Sort net pay' }));
    const sorted = state.tableRead.mock.calls.at(-1)?.[0];
    expect(sorted.criteria.sorts).toEqual([{ column: 'netPay', direction: 'desc' }]);
    fireEvent.click(screen.getByRole('button', { name: 'Columns' }));
    fireEvent.click(screen.getByRole('button', { name: 'Move PT up' }));
    await settlePreview();
    expect(state.tableRead.mock.calls.at(-1)?.[0]).toEqual(sorted);
    expect(screen.getByTestId('preview-columns').textContent).toBe('pt,pf');
    expect(state.exportHook.mock.calls.at(-1)?.[1].columns.slice(-2)).toEqual(['pt', 'pf']);
    fireEvent.click(screen.getByRole('checkbox', { name: 'PF' }));
    expect(state.tableRead.mock.calls.at(-1)?.[0].query.columns).not.toContain('pf');
  });

  it('does not repeat the base preview while a filtered report owns the visible rows', async () => {
    state.preview.mockReturnValue({
      abort: vi.fn(),
      unwrap: async () => ({ reportType: 'Saved payroll' }),
    });
    render(<SalaryDocumentsWorkspace kind="register" />);
    await settlePreview();
    fireEvent.click(screen.getByRole('button', { name: 'Filter net pay' }));
    fireEvent.change(screen.getByLabelText('Payroll month'), { target: { value: '2026-09' } });
    await settlePreview();
    expect(state.preview).toHaveBeenCalledTimes(1);
    expect(state.tableRead.mock.calls.at(-1)?.[0]).toMatchObject({
      query: { filters: { month: '2026-09' } },
      criteria: { filters: [{ column: 'netPay', type: 'greaterThan', value: 0 }] },
    });
  });

  it('aborts an obsolete preview and ignores its late result', async () => {
    let resolveOld!: (data: any) => void;
    const abort = vi.fn();
    state.preview.mockReturnValueOnce({
      abort,
      unwrap: () =>
        new Promise((resolve) => {
          resolveOld = resolve;
        }),
    });
    state.preview.mockReturnValue({
      abort: vi.fn(),
      unwrap: async () => ({ reportType: 'Current saved payroll' }),
    });
    render(<SalaryDocumentsWorkspace kind="register" />);
    expect(state.preview).toHaveBeenCalledTimes(1);
    fireEvent.change(screen.getByLabelText('Payroll month'), { target: { value: '2026-09' } });
    expect(state.preview).toHaveBeenCalledTimes(2);
    await act(async () => resolveOld({ reportType: 'Obsolete payroll' }));
    expect(abort).toHaveBeenCalled();
    expect(screen.queryByText('Obsolete payroll')).not.toBeInTheDocument();
    expect(screen.getByText('Current saved payroll')).toBeVisible();
  });

  it('preserves filters when inactive and pauses preview requests', async () => {
    state.preview.mockReturnValue({
      abort: vi.fn(),
      unwrap: async () => ({ reportType: 'Saved payroll' }),
    });
    const view = render(<SalaryDocumentsWorkspace kind="register" active={false} />);
    fireEvent.change(screen.getByLabelText('Payroll month'), { target: { value: '2026-06' } });
    await settlePreview();
    expect(state.preview).not.toHaveBeenCalled();
    view.rerender(<SalaryDocumentsWorkspace kind="register" />);
    await settlePreview();
    expect(state.preview.mock.calls[0][0].filters.month).toBe('2026-06');
    expect(state.preview.mock.calls[0][0].columns).toEqual(
      expect.arrayContaining(['employeeName', 'month', 'totalEarnings', 'totalDeduction', 'netPay'])
    );
  });

  it('keeps coverage and truncation notes in the standard information popover without alert banners', async () => {
    const warnings = [
      'Issued payroll only. Unavailable months are not counted as zero pay.',
      '34 matching staff have no saved payroll for this month and are unavailable. They are excluded from totals.',
      'Draft payroll is included only when explicitly selected.',
    ];
    state.preview.mockReturnValue({
      abort: vi.fn(),
      unwrap: async () => ({ reportType: 'Saved payroll', queryWarnings: warnings }),
    });
    render(<SalaryDocumentsWorkspace kind="register" />);
    await settlePreview();
    const trigger = screen.getByRole('button', { name: 'Report notes (3)' });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText(warnings[0])).not.toBeInTheDocument();
    fireEvent.click(trigger);
    const notes = screen.getByRole('dialog', { name: 'Report notes' });
    warnings.forEach((warning) => expect(notes).toHaveTextContent(warning));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close report notes' }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(250);
    });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });
  it('hides the previous payroll and its totals and notes after a rejected refresh', async () => {
    state.preview.mockReturnValue({ abort: vi.fn(), unwrap: async () => ({}) });
    state.tableResult = {
      currentData: {
        reportType: 'Previous payroll',
        queryWarnings: ['1 of 1 staff finalized across the school.'],
        rows: [{ netPay: 100 }],
        totals: { netPay: 100 },
      },
      isFetching: false,
      isError: false,
    };
    const view = render(<SalaryDocumentsWorkspace kind="register" />);
    await settlePreview();
    fireEvent.click(screen.getByText('Sort net pay'));
    expect(screen.getByText('Included finalized payroll totals')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Report notes (1)' }));
    expect(screen.getByRole('dialog', { name: 'Report notes' })).toBeVisible();
    state.tableResult.isFetching = true;
    view.rerender(<SalaryDocumentsWorkspace kind="register" />);
    expect(screen.queryByText('Included finalized payroll totals')).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'Report notes' })).not.toBeInTheDocument();
    state.tableResult = {
      ...state.tableResult,
      isFetching: false,
      isError: true,
      error: { status: 403 },
    };
    view.rerender(<SalaryDocumentsWorkspace kind="register" />);
    expect(screen.getByRole('button', { name: 'Retry' })).toBeEnabled();
    expect(screen.queryByText('Previous payroll')).not.toBeInTheDocument();
    expect(screen.queryByText(/staff finalized/)).not.toBeInTheDocument();
    expect(screen.queryByText('Included finalized payroll totals')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Report notes/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'Report notes' })).not.toBeInTheDocument();
    state.tableResult = { currentData: state.tableResult.currentData, isFetching: true };
    view.rerender(<SalaryDocumentsWorkspace kind="register" />);
    expect(screen.queryByText('Previous payroll')).not.toBeInTheDocument();
    expect(screen.queryByText(/staff finalized/)).not.toBeInTheDocument();
    state.tableResult.isFetching = false;
    view.rerender(<SalaryDocumentsWorkspace kind="register" />);
    expect(screen.getByRole('button', { name: 'Report notes (1)' })).toHaveAttribute(
      'aria-expanded',
      'false'
    );
  });

  it('retries and refreshes the active operational request while preserving its sort and filter', async () => {
    state.preview.mockReturnValue({
      abort: vi.fn(),
      unwrap: async () => ({ reportType: 'Base payroll' }),
    });
    const view = render(<SalaryDocumentsWorkspace kind="register" />);
    await settlePreview();
    state.tableResult = {
      currentData: undefined,
      isFetching: false,
      isError: true,
      error: { status: 503, data: { error: { message: 'Synthetic table query failed' } } },
    };
    fireEvent.click(screen.getByText('Sort net pay'));
    fireEvent.click(screen.getByText('Filter net pay'));
    expect(screen.getByRole('button', { name: /^Retry$/ })).toBeEnabled();
    const baseCalls = state.preview.mock.calls.length;
    state.tableRetry.mockImplementation(() => {
      state.tableResult = {
        currentData: { reportType: 'Retried filtered payroll' },
        isFetching: false,
        isError: false,
      };
    });
    fireEvent.click(screen.getByRole('button', { name: /^Retry$/ }));
    expect(state.tableRetry).toHaveBeenCalledOnce();
    view.rerender(<SalaryDocumentsWorkspace kind="register" />);
    expect(screen.getByText('Retried filtered payroll')).toBeVisible();
    expect(screen.queryByRole('button', { name: /^Retry$/ })).not.toBeInTheDocument();
    expect(state.tableRead.mock.calls.at(-1)?.[0].criteria).toMatchObject({
      sorts: [{ column: 'netPay', direction: 'desc' }],
      filters: [{ column: 'netPay', type: 'greaterThan', value: 0 }],
    });
    fireEvent.click(screen.getByRole('button', { name: 'Refresh preview' }));
    await settlePreview();
    expect(state.tableRetry).toHaveBeenCalledTimes(2);
    expect(state.preview).toHaveBeenCalledTimes(baseCalls);
  });

  it('uses the shared complete export source with the active month and sorting', async () => {
    state.preview.mockReturnValue({
      abort: vi.fn(),
      unwrap: async () => ({ reportType: 'Saved payroll', totalCount: 25001 }),
    });
    state.export.mockResolvedValue(undefined);
    render(<SalaryDocumentsWorkspace kind="register" />);
    await settlePreview();
    fireEvent.change(screen.getByLabelText('Payroll month'), { target: { value: '2026-09' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sort net pay' }));
    await settlePreview();
    fireEvent.click(screen.getByRole('button', { name: 'Export complete table' }));
    expect(state.export).toHaveBeenCalledWith(
      expect.objectContaining({ format: 'excel', sorts: [{ column: 'netPay', direction: 'desc' }] })
    );
    expect(state.exportHook.mock.calls.at(-1)).toEqual([
      'hr-salary-documents',
      expect.objectContaining({
        filters: expect.objectContaining({ month: '2026-09' }),
      }),
    ]);
    expect(screen.queryByRole('button', { name: 'Export PDF' })).not.toBeInTheDocument();
    expect(screen.queryByText('Export limits apply')).not.toBeInTheDocument();
  });
});

vi.mock('src/redux/hr/hrOperationalTableApi', () => ({
  useHrOperationalTableQuery: (body: unknown, options: unknown) => {
    state.tableRead(body, options);
    return { ...state.tableResult, refetch: state.tableRetry };
  },
}));
vi.mock('../payroll-cycle/use-payroll-month', async () => {
  const { useState } = await import('react');
  const { default: payrollDate } = await import('dayjs');
  return { usePayrollMonth: () => useState(payrollDate().startOf('month')) };
});
