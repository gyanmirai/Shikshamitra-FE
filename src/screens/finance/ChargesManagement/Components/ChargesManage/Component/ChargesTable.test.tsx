import dayjs from 'dayjs';
import { it, vi, expect, describe, beforeEach } from 'vitest';
import { act, render, screen, within, waitFor, fireEvent } from '@testing-library/react';

import ChargesTable from './ChargesTable';

const mocks = vi.hoisted(() => ({ query: vi.fn(), table: vi.fn(), categoryQuery: vi.fn(), academicYearId: 'year', ready: true }));

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/redux/customQueryAndMutation', () => ({
  default: (...args: any[]) => {
    const result = mocks.query(...args);
    return { ...result, currentData: 'currentData' in result ? result.currentData : result.data };
  },
}));
vi.mock('src/redux/finance/ChargeManagement/chargeApi', () => ({
  useGetChargesQuery: vi.fn(),
  useGetChargeCategoryOptionsQuery: (year: unknown) => {
    mocks.categoryQuery(year);
    return { currentData: [{ id: 'trip', name: 'Trips' }] };
  },
}));
vi.mock('src/components/custom-date-range-picker', () => ({
  CustomDateRangePicker: ({ onChange }: { onChange: (value: [dayjs.Dayjs, dayjs.Dayjs]) => void }) => (
    <button type="button" onClick={() => onChange([dayjs('2026-12-10'), dayjs('2026-12-10')])}>
      Apply due date
    </button>
  ),
}));
vi.mock('src/screens/finance/ChargesManagement/useChargePermissions', () => ({
  useChargePermissions: () => ({
    canAdd: true,
    canEdit: true,
    canDelete: true,
    canApprove: true,
    canReject: true,
    canVoid: true,
  }),
}));
vi.mock('src/screens/finance/hooks/useFinanceAcademicFilters', () => ({
  useFinanceAcademicFilters: () => ({
    boards: [],
    mediums: [],
    classOptions: [],
    divisionOptions: [],
    selectedBoard: 'board',
    selectedMedium: 'medium',
    isReady: mocks.ready,
    academicYearId: mocks.academicYearId,
    filterPayload: mocks.ready ? { academicYearId: mocks.academicYearId } : null,
    setSelectedBoard: vi.fn(),
    setSelectedMedium: vi.fn(),
    setSelectedStandardId: vi.fn(),
    setSelectedDivisionId: vi.fn(),
  }),
}));
vi.mock('src/screens/finance/components/FinanceClassDivisionFilter', () => ({
  default: () => null,
}));
vi.mock('src/screens/finance/components/FinanceAcademicContextFilter', () => ({
  default: () => null,
}));
vi.mock('src/components/customizabaleTable', () => ({
  default: (props: any) => {
    mocks.table(props);
    return (
      <div>
        {props.data.length === 0 && props.noDataText}
        {props.data.map((row: any) => (
          <div key={row.chargeId}>
            {props.columns
              .find((column: any) => column.id === 'workflowStatus')
              .render(row.workflowStatus)}
            {props.columns.find((column: any) => column.id === 'actions').render(null, row)}
          </div>
        ))}
      </div>
    );
  },
}));
vi.mock('src/components/adaptive-three-dots-actions', () => ({
  default: ({ actions }: any) => (
    <>
      {actions.map((action: any) => (
        <button key={action.id} type="button" disabled={action.disabled} onClick={action.onClick}>
          {action.label}
        </button>
      ))}
    </>
  ),
}));

const props = {
  onView: vi.fn(),
  onEdit: vi.fn(),
  onApprove: vi.fn(),
  onReject: vi.fn(),
  onVoid: vi.fn(),
  onRemove: vi.fn(),
  setSelectedTab: vi.fn(),
};

describe('Charge lifecycle inbox', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.academicYearId = 'year';
    mocks.ready = true;
    mocks.query.mockImplementation(({ params }) => ({
      data: {
        items: [
          {
            chargeId: 'charge',
            chargeName: 'School trip',
            dueDate: '2026-10-14T00:00:00+05:30',
            amount: 500,
            studentCount: 2,
            processedCount: 2,
            paidStudentCount: 1,
            outstandingStudentCount: 1,
            waivedStudentCount: 1,
            workflowStatus: params.status,
            displayStatus: params.status,
            availableActions: params.status === 0 ? ['View', 'Approve', 'Reject'] : ['View'],
          },
        ],
        pendingCount: 4,
        inProcessCount: 3,
        completedCount: 2,
        rejectedCount: 1,
        totalCount: 1,
      },
      isLoading: false,
      isFetching: false,
    }));
  });

  it('starts the independent category lookup while academic scope is loading', () => {
    mocks.ready = false;
    render(<ChargesTable {...props} selectedTab={0} />);

    expect(mocks.categoryQuery).toHaveBeenCalledWith('year');
    expect(mocks.query.mock.calls.some(([request]) => request.options?.skip === true)).toBe(true);
  });

  it('places the page Add Charge action with the tabs and repeats it below the empty message', () => {
    mocks.query.mockReturnValue({ data: { items: [], totalCount: 0 } });
    const openCharge = vi.fn();
    render(
      <ChargesTable
        {...props}
        selectedTab={0}
        primaryAction={
          <button type="button" onClick={openCharge}>
            Add Charge
          </button>
        }
      />
    );

    const statusCard = screen.getByRole('tablist').closest<HTMLElement>('.MuiCard-root')!;
    expect(within(statusCard).getByRole('button', { name: 'Add Charge' })).toBeVisible();
    expect(
      within(screen.getByRole('region', { name: 'Fee filters' })).queryByRole('button', {
        name: 'Add Charge',
      })
    ).not.toBeInTheDocument();

    const emptyMessage = screen.getByText('No charges found.');
    const emptyAction = within(emptyMessage.parentElement!).getByRole('button', {
      name: 'Add Charge',
    });
    fireEvent.click(emptyAction);
    expect(openCharge).toHaveBeenCalledOnce();
  });

  it('shows all four server counts and queries the selected lifecycle', async () => {
    render(<ChargesTable {...props} selectedTab={0} />);
    ['Pending 4', 'In Process 3', 'Completed 2', 'Rejected 1'].forEach((label) => {
      expect(screen.getByRole('tab', { name: label })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('tab', { name: 'Completed 2' }));
    await waitFor(() =>
      expect(mocks.query.mock.lastCall?.[0].params).toMatchObject({
        status: 2,
        page: 1,
        academicYearId: 'year',
      })
    );
    expect(screen.getByText('Completed', { selector: 'span' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Rejected 1' }));
    await waitFor(() => expect(mocks.query.mock.lastCall?.[0].params.status).toBe(3));
  });

  it('requests only page one when the academic year changes from a later page', () => {
    const { rerender } = render(<ChargesTable {...props} selectedTab={0} />);
    act(() => mocks.table.mock.lastCall?.[0].onServerPagination(3, 20));
    expect(mocks.query.mock.lastCall?.[0].params.page).toBe(3);

    mocks.query.mockClear();
    mocks.academicYearId = 'next-year';
    rerender(<ChargesTable {...props} selectedTab={0} />);

    expect(mocks.query.mock.calls.length).toBeGreaterThan(0);
    expect(
      mocks.query.mock.calls.every(([request]) =>
        request.params.academicYearId === 'next-year' && request.params.page === 1
      )
    ).toBe(true);
  });

  it('combines charge filters with search and tabs and clears them without clearing search', () => {
    render(<ChargesTable {...props} selectedTab={0} />);
    const request = () => mocks.query.mock.lastCall?.[0].params;
    const category = screen.getByRole('combobox', { name: /Charge Category/ });
    expect(category).toHaveTextContent('All Categories');
    act(() => {
      mocks.table.mock.lastCall?.[0].onServerSearch('school');
      mocks.table.mock.lastCall?.[0].onServerPagination(3, 20);
    });

    fireEvent.mouseDown(category);
    fireEvent.click(screen.getByRole('option', { name: 'Trips' }));
    expect(request()).toMatchObject({ search: 'school', chargeCategoryId: 'trip', page: 1 });
    fireEvent.click(screen.getByRole('button', { name: 'Apply due date' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Completed 2' }));
    expect(request()).toMatchObject({
      status: 2,
      search: 'school',
      chargeCategoryId: 'trip',
      dueDateFrom: dayjs('2026-12-10').toISOString(),
      dueDateBefore: dayjs('2026-12-11').toISOString(),
      page: 1,
    });

    fireEvent.click(screen.getByRole('button', { name: 'Clear charge filters' }));
    expect(category).toHaveTextContent('All Categories');
    expect(request()).toMatchObject({
      status: 2,
      search: 'school',
      chargeCategoryId: undefined,
      dueDateFrom: undefined,
      dueDateBefore: undefined,
    });
  });

  it('permits approval and rejection only for pending rows with server actions', () => {
    render(<ChargesTable {...props} selectedTab={0} />);
    fireEvent.click(screen.getByRole('button', { name: 'Approve School trip' }));
    fireEvent.click(screen.getByRole('button', { name: 'Reject School trip' }));
    expect(props.onApprove).toHaveBeenCalledOnce();
    expect(props.onReject).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('tab', { name: 'In Process 3' }));
    expect(screen.queryByRole('button', { name: 'Approve School trip' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reject School trip' })).not.toBeInTheDocument();
  });

  it('disables cancellation when the server says a collected batch cannot be cancelled', () => {
    render(<ChargesTable {...props} selectedTab={1} />);
    const cancel = screen.getByRole('button', { name: 'Cancel Charge' });
    expect(cancel).toBeDisabled();
    fireEvent.click(cancel);
    expect(props.onVoid).not.toHaveBeenCalled();
  });

  it('permits cancellation when the server confirms the uncollected batch is eligible', () => {
    const implementation = mocks.query.getMockImplementation()!;
    mocks.query.mockImplementation((args) => {
      const result = implementation(args);
      result.data.items[0].availableActions = ['View', 'Void'];
      return result;
    });
    render(<ChargesTable {...props} selectedTab={1} />);
    const cancel = screen.getByRole('button', { name: 'Cancel Charge' });
    expect(cancel).toBeEnabled();
    fireEvent.click(cancel);
    expect(props.onVoid).toHaveBeenCalledOnce();
  });

  it('keeps cancellation disabled for collected students while other students await approval', () => {
    render(<ChargesTable {...props} selectedTab={0} />);
    expect(screen.getByRole('button', { name: 'Cancel Charge' })).toBeDisabled();
  });

  it('does not turn an unavailable payment summary into zero paid and zero outstanding', () => {
    render(<ChargesTable {...props} selectedTab={1} />);
    const column = mocks.table.mock.lastCall?.[0].columns.find(
      (item: any) => item.id === 'paidStudentCount'
    );
    render(column.render(undefined, {}));
    expect(screen.getByText('Payment progress unavailable')).toBeInTheDocument();
    expect(column.exportValue(undefined, {})).toBe('Payment progress unavailable');
  });

  it('shows sortable payment progress and exports every payment count', () => {
    render(<ChargesTable {...props} selectedTab={1} />);
    const table = mocks.table.mock.lastCall?.[0];
    const column = table.columns.find((item: any) => item.id === 'paidStudentCount');
    expect(column).toMatchObject({ label: 'Student Payment Status', isSort: true });
    expect(column.excludeFromExport).not.toBe(true);
    expect(column.exportValue(undefined, table.data[0])).toBe(
      '1 paid · 1 outstanding · 1 with waiver'
    );
    render(column.render(undefined, table.data[0]));
    expect(screen.getByText('1 paid · 1 outstanding')).toBeInTheDocument();
    expect(screen.getByText('1 with waiver')).toBeInTheDocument();
    act(() =>
      table.onServerSort('paidStudentCount', [{ column: 'paidStudentCount', direction: 'desc' }])
    );
    expect(mocks.query.mock.lastCall?.[0].params).toMatchObject({
      sortBy: 'paidStudentCount',
      sortOrder: 'desc',
    });
  });

  it('uses one-based API pages and preserves filters and sorting while paging', () => {
    render(<ChargesTable {...props} selectedTab={0} />);
    const filter = {
      column: 'studentCount',
      type: 'between',
      value: { min: 2, max: 5 },
      valueType: 'number',
    };
    act(() => mocks.table.mock.lastCall?.[0].onServerPagination(2, 20));
    expect(mocks.query.mock.lastCall?.[0].params.page).toBe(2);
    act(() => mocks.table.mock.lastCall?.[0].onServerFilter([filter]));
    expect(mocks.query.mock.lastCall?.[0].params.page).toBe(1);
    expect(JSON.parse(mocks.query.mock.lastCall?.[0].params.filters)).toEqual([
      { column: 'studentCount', type: 'between', value: { min: 2, max: 5 } },
    ]);
    act(() =>
      mocks.table.mock.lastCall?.[0].onServerSort('amount', [
        { column: 'amount', direction: 'desc' },
      ])
    );
    act(() => mocks.table.mock.lastCall?.[0].onServerPagination(3, 10));
    expect(mocks.query.mock.lastCall?.[0].params).toMatchObject({
      page: 3,
      pageSize: 10,
      sortBy: 'amount',
      sortOrder: 'desc',
    });
    expect(mocks.table.mock.lastCall?.[0].filters).toEqual([filter]);
    act(() => mocks.table.mock.lastCall?.[0].onServerFilter([]));
    expect(mocks.query.mock.lastCall?.[0].params.filters).toBeUndefined();
    expect(mocks.query.mock.lastCall?.[0].params.page).toBe(1);
  });

  it('keeps ordinary filters but clears the status filter when changing tabs', () => {
    render(<ChargesTable {...props} selectedTab={0} />);
    const filters = [
      { column: 'chargeName', type: 'contains', value: 'Trip', valueType: 'string' },
      { column: 'workflowStatus', type: 'equals', value: 0, valueType: 'enum' },
    ];
    act(() => mocks.table.mock.lastCall?.[0].onServerFilter(filters));
    fireEvent.click(screen.getByRole('tab', { name: 'Completed 2' }));
    expect(mocks.table.mock.lastCall?.[0].filters).toEqual([filters[0]]);
    expect(mocks.query.mock.lastCall?.[0].params.status).toBe(2);
  });

  it('sends local calendar dates and pins filterable Status before unfiltered Actions', () => {
    render(<ChargesTable {...props} selectedTab={0} />);
    act(() =>
      mocks.table.mock.lastCall?.[0].onServerFilter([
        { column: 'dueDate', type: 'equals', value: '14-10-2026', valueType: 'date' },
      ])
    );
    const params = mocks.query.mock.lastCall?.[0].params;
    expect(JSON.parse(params.filters)[0].value).toMatch(/^2026-10-14T00:00:00[+-]\d{2}:\d{2}$/);
    const table = mocks.table.mock.lastCall?.[0];
    expect(table.serverSideFilter).toBe(true);
    expect(table.isFilter).not.toBe(false);
    expect(table.columns.slice(-2).map((col: any) => col.id)).toEqual([
      'workflowStatus',
      'actions',
    ]);
    expect(table.columns.at(-2)).toMatchObject({ filterType: 'enum', stickyPosition: 'right' });
    expect(table.columns.at(-1)).toMatchObject({
      isFilter: false,
      isSort: false,
      excludeFromExport: true,
      stickyPosition: 'right',
    });
  });

  it('shows unknown charge status counts until the first response', () => {
    mocks.query.mockReturnValue({ isLoading: true, isFetching: true });
    render(<ChargesTable {...props} selectedTab={0} />);
    expect(screen.getByRole('tab', { name: 'Pending -' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'In Process -' })).toBeInTheDocument();
  });

  it('retains charge status counts during tab loading and clears them on a year change', () => {
    const view = render(<ChargesTable {...props} selectedTab={0} />);
    mocks.query.mockReturnValue({ currentData: undefined, isLoading: false, isFetching: true });
    fireEvent.click(screen.getByRole('tab', { name: 'Completed 2' }));
    expect(screen.getByRole('tab', { name: 'Pending 4' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Completed 2' })).toBeInTheDocument();
    expect(mocks.table.mock.lastCall?.[0].isLoading).toBe(true);
    view.rerender(
      <ChargesTable
        {...props}
        selectedTab={0}
        academicFilters={
          {
            isReady: true,
            filterPayload: { academicYearId: 'next-year' },
            selectedBoard: 'board',
            selectedMedium: 'medium',
          } as any
        }
      />
    );
    expect(screen.getByRole('tab', { name: 'Pending -' })).toBeInTheDocument();
  });
});
