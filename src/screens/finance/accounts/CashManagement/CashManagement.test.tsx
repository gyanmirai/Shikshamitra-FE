import React from 'react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { vi, it, expect, beforeEach } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { defaultSettings } from 'src/components/settings/config-settings';
import { render, screen, within, waitFor, fireEvent } from '@testing-library/react';

import CashManagement from './index';

const theme = createTheme(defaultSettings);

const state = vi.hoisted(() => ({
  canView: true,
  error: false,
  fetching: false,
  query: vi.fn(),
  retry: vi.fn(),
  table: {} as any,
  url: '',
  push: vi.fn(),
  depositProps: {} as any,
  expenseProps: {} as any,
}));
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(state.url),
  usePathname: () => '/finance/accounts/cash-management',
  useRouter: () => {
    const [, rerender] = React.useState('');
    return {
      push: state.push,
      replace: (url: string) => {
        state.url = url.split('?')[1] || '';
        rerender(url);
      },
    };
  },
}));
vi.mock('src/screens/finance/hooks/useFinancePermissions', () => ({
  useFinancePermissions: () => ({ isReady: true, canView: state.canView }),
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/components/custom-date-range-picker', async () => {
  const { default: dayjs } = await import('dayjs');
  return {
    CustomDateRangePicker: ({ label, value, onChange, onClear }: any) => (
      <>
        <button
          type="button"
          aria-label={label}
          onClick={() => onChange([dayjs('2026-06-15'), dayjs('2026-06-25')])}
        >
          {value[0]?.format('DD/MM/YYYY') ?? 'All dates'}
        </button>
        {onClear && (
          <button type="button" onClick={onClear}>
            All dates
          </button>
        )}
      </>
    ),
  };
});
vi.mock('./CashExpensesDrawer', () => ({
  default: (props: any) => {
    state.expenseProps = props;
    return <div role="dialog">Cash expenses</div>;
  },
}));
vi.mock('src/redux/finance/cashManagementApi', () => ({
  useGetCashManagementQuery: (args: any) => {
    state.query(args);
    return {
      currentData: {
        availableCash: 5329,
        yearSummary: { collected: 8429, spent: 3100, deposited: 0, remaining: 5329 },
        summary: { collected: 9999, spent: 8888, deposited: 7777, remaining: 0 },
        activitySummary:
          args.month === undefined && !args.startDate
            ? { collected: 8429, spent: 3100, deposited: 0, remaining: 5329 }
            : args.month === 6 || args.startDate === '2026-06-15'
              ? { collected: 50, spent: 10, deposited: 20, remaining: 20 }
              : { collected: 1234, spent: 200, deposited: 100, remaining: 934 },
        items: [{ id: 'cash', reference: 'CASH-001', status: 0, canApprove: true }],
        totalCount: 1,
        statusCounts: { all: 1, pending: 1, approved: 0 },
      },
      isError: state.error,
      isFetching: state.fetching,
      error: state.error ? 'failed' : undefined,
      refetch: state.retry,
    };
  },
}));
vi.mock('./CashBulkDepositDialog', () => ({
  default: (props: any) => {
    state.depositProps = props;
    const { academicYearId, amount } = props;
    return (
      <div role="dialog">
        Deposit {academicYearId}: {amount}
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
vi.mock('./CashDetails', () => ({
  default: ({ id, onClose }: any) => (
    <div role="dialog">
      Cash details {id}
      <button type="button" onClick={onClose}>
        Close details
      </button>
    </div>
  ),
}));
vi.mock('src/components/custom-breadcrumbs', () => ({
  CustomBreadcrumbs: ({ heading }: any) => <h1>{heading}</h1>,
}));
vi.mock('src/components/custom-select', () => ({
  default: ({ label, value, options, onChange, valueKey = 'value', labelKey = 'label' }: any) => (
    <label htmlFor="cash-test-status">
      {label}
      <select
        id="cash-test-status"
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {options.map((item: any) => (
          <option key={item[valueKey]} value={item[valueKey]}>
            {item[labelKey]}
          </option>
        ))}
      </select>
    </label>
  ),
}));
vi.mock('src/components/customizabaleTable', () => ({
  // Shared CustomizableTable gives supplied errorContent precedence independently of error.
  default: (props: any) => {
    state.table = props;
    const { data, getRowAction, errorContent, isLoading, columns } = props;
    return (
      <div>
        {isLoading && <span>Loading cash</span>}
        {errorContent ||
          data.map((row: any) => (
            <button type="button" key={row.id} onClick={getRowAction(row).onClick}>
              {row.reference}
            </button>
          ))}
        {!errorContent &&
          data.map((row: any) => (
            <React.Fragment key={row.id}>
              {columns.find((c: any) => c.id === 'actions')?.render(null, row)}
            </React.Fragment>
          ))}
      </div>
    );
  },
}));
function setup() {
  const store = configureStore({
    reducer: {
      globalState: () => ({
        currentYear: {
          id: 'year',
          startDate: '2026-06-01',
          endDate: '2027-05-31',
          boards: [
            { id: 'board', name: 'CBSE', educationMediums: [{ id: 'medium', name: 'English' }] },
          ],
        },
      }),
      auth: () => ({
        permissionsInitialized: true,
        loading: false,
        permissions: [{ name: 'Finance.Accounts.CashManagement.Deposit', isGranted: true }],
      }),
    },
  });
  return render(
    <Provider store={store}>
      <ThemeProvider theme={theme}>
        <CashManagement />
      </ThemeProvider>
    </Provider>
  );
}
beforeEach(() => {
  vi.clearAllMocks();
  state.canView = true;
  state.error = false;
  state.fetching = false;
  state.url = '';
});
it('opens the year-wide deposit with the bank context after loading current cash', () => {
  state.url = new URLSearchParams({
    action: 'deposit',
    bankAccountId: 'bank-1',
    academicYearId: 'year',
    returnTo: '/finance/settings/bank-account-management?bankActivity=bank-1',
    month: '2026-10',
  }).toString();
  setup();
  expect(screen.getByRole('dialog')).toHaveTextContent('Deposit year: 5329');
  expect(state.depositProps.initialBankAccountId).toBe('bank-1');
});
it('opens a linked cash source only in the matching academic year', () => {
  state.url = 'cashId=cash&academicYearId=other-year';
  const view = setup();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  view.unmount();
  state.url = 'cashId=cash&academicYearId=year';
  setup();
  expect(screen.getByRole('dialog')).toHaveTextContent('Cash details cash');
});
it('opens the cash filters from the summary and keeps receipt details accessible after closing', async () => {
  setup();
  expect(screen.getByRole('heading', { name: 'Cash Management' })).toBeInTheDocument();
  expect(screen.queryByRole('combobox', { name: 'Board' })).not.toBeInTheDocument();
  const filterButton = screen.getByRole('button', { name: 'Filter cash activity' });
  expect(filterButton).toHaveAttribute('aria-expanded', 'false');
  fireEvent.click(filterButton);
  expect(filterButton).toHaveAttribute('aria-expanded', 'true');
  const popover = within(screen.getByRole('dialog', { name: 'Cash filters' }));
  const board = popover.getByRole('combobox', { name: 'Board' });
  fireEvent.change(board, { target: { value: 'board' } });
  expect(board).toHaveValue('board');
  expect(state.url).toBe('');
  expect(popover.getByRole('combobox', { name: 'Medium' })).toBeInTheDocument();
  const dateRangeButton = popover.getByRole('button', { name: 'Date range' });
  expect(dateRangeButton).toBeInTheDocument();
  expect(popover.queryByRole('button', { name: 'Clear date range' })).not.toBeInTheDocument();
  fireEvent.keyDown(dateRangeButton, { key: 'Escape' });
  expect(filterButton).toHaveAttribute('aria-expanded', 'false');
  expect(
    state.table.columns.some((c: any) =>
      ['status', 'actions', 'spentAmount', 'depositedAmount'].includes(c.id)
    )
  ).toBe(false);
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Cash filters' })).toBeNull());
  fireEvent.click(screen.getByRole('button', { name: 'CASH-001' }));
  expect(screen.getByRole('dialog')).toHaveTextContent('cash');
  fireEvent.click(screen.getByRole('button', { name: 'Close details' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});
it('deposits the academic year balance independently of display filters', () => {
  state.url = 'boardId=board&mediumId=medium&month=2026-10&page=3';
  setup();
  expect(screen.getByText(/1,234/)).toBeInTheDocument();
  expect(state.query).toHaveBeenLastCalledWith(
    expect.objectContaining({
      academicYearId: 'year',
      boardId: 'board',
      mediumId: 'medium',
      month: 10,
      year: 2026,
      page: 3,
    })
  );
  fireEvent.click(screen.getByRole('button', { name: 'Deposit cash' }));
  expect(screen.getByRole('dialog')).toHaveTextContent('Deposit year: 5329');
  state.error = true;
  React.act(() => state.table.onServerSearch('refresh failed'));
  expect(screen.getByRole('dialog')).toHaveTextContent('Deposit year: 5329');
  expect(screen.queryByText('Cash details cash')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /reject/i })).not.toBeInTheDocument();
});
it('applies the date range on confirmation while keeping available cash cumulative', async () => {
  state.url = 'month=2026-10';
  setup();
  const metric = (label: string) => screen.getByText(label).parentElement!;
  expect(metric('Collected')).toHaveTextContent('1,234');
  expect(metric('Spent')).toHaveTextContent('200');
  expect(metric('Deposited')).toHaveTextContent('100');
  expect(metric('Academic-year cash available')).toHaveTextContent('5,329');

  const filterButton = screen.getByRole('button', { name: 'Filter cash activity' });
  fireEvent.click(filterButton);
  const popover = within(screen.getByRole('dialog', { name: 'Cash filters' }));
  fireEvent.click(popover.getByRole('button', { name: 'Date range' }));
  expect(metric('Collected')).toHaveTextContent('1,234');
  fireEvent.click(popover.getByRole('button', { name: 'Apply' }));
  expect(state.query.mock.lastCall?.[0]).toMatchObject({
    startDate: '2026-06-15',
    endDate: '2026-06-25',
    month: undefined,
    year: undefined,
    page: 1,
  });
  expect(metric('Collected')).toHaveTextContent('50');
  expect(metric('Spent')).toHaveTextContent('10');
  expect(metric('Deposited')).toHaveTextContent('20');
  expect(metric('Academic-year cash available')).toHaveTextContent('5,329');

  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Cash filters' })).toBeNull());
  fireEvent.click(filterButton);
  const reopened = within(screen.getByRole('dialog', { name: 'Cash filters' }));
  fireEvent.click(reopened.getByRole('button', { name: 'All dates' }));
  expect(metric('Collected')).toHaveTextContent('50');
  fireEvent.click(reopened.getByRole('button', { name: 'Apply' }));
  expect(metric('Collected')).toHaveTextContent('8,429');
  expect(metric('Spent')).toHaveTextContent('3,100');
  expect(metric('Deposited')).toHaveTextContent('0');
  expect(metric('Academic-year cash available')).toHaveTextContent('5,329');
});
it('clears only the popover filters and commits the reset with Apply', () => {
  const original =
    'boardId=board&mediumId=medium&month=2026-10&search=receipt&sortBy=amount&page=3';
  state.url = original;
  setup();
  fireEvent.click(screen.getByRole('button', { name: 'Filter cash activity' }));
  const popover = within(screen.getByRole('dialog', { name: 'Cash filters' }));
  fireEvent.click(popover.getByRole('button', { name: 'Clear' }));
  expect(popover.getByRole('combobox', { name: 'Board' })).toHaveValue('all');
  expect(popover.getByRole('combobox', { name: 'Medium' })).toHaveValue('all');
  expect(popover.getByRole('button', { name: 'Date range' })).toHaveTextContent('All dates');
  expect(state.url).toBe(original);
  fireEvent.click(popover.getByRole('button', { name: 'Apply' }));
  expect(state.query.mock.lastCall?.[0]).toMatchObject({
    boardId: undefined,
    mediumId: undefined,
    month: undefined,
    year: undefined,
    startDate: undefined,
    endDate: undefined,
    search: 'receipt',
    sortBy: 'amount',
    page: 1,
  });
});
it('opens the cash expenses drawer with the current activity filters', () => {
  state.url =
    'startDate=2026-10-20&endDate=2026-10-23&boardId=board&mediumId=medium&search=receipt';
  setup();
  fireEvent.click(screen.getByRole('button', { name: 'View expenses' }));
  expect(screen.getByRole('dialog')).toHaveTextContent('Cash expenses');
  expect(state.expenseProps.criteria).toMatchObject({
    academicYearId: 'year',
    startDate: '2026-10-20',
    endDate: '2026-10-23',
    boardId: 'board',
    mediumId: 'medium',
    search: 'receipt',
  });
});
it('preserves a linked page when the table hydrates the same search term', () => {
  state.url = 'page=3&search=receipt';
  setup();
  React.act(() => state.table.onServerSearch('receipt'));
  expect(state.query).toHaveBeenLastCalledWith(
    expect.objectContaining({ page: 3, search: 'receipt' })
  );
});
it('ignores retired approval and deposited criteria in old saved links', () => {
  state.url = new URLSearchParams({
    status: '0',
    sortBy: 'depositedAmount',
    filters: JSON.stringify([{ column: 'depositedAmount', type: 'greaterThan', value: 100 }]),
  }).toString();
  setup();
  React.act(() => state.table.onServerFilter([...state.table.filters, ...state.table.filters]));
  expect(state.query.mock.lastCall?.[0]).toMatchObject({
    filters: undefined,
    sortBy: undefined,
  });
  expect(state.query.mock.lastCall?.[0].status).toBeUndefined();
});
it('sends column filters and stable server sorting with a page reset', () => {
  setup();
  const filters = [
    { column: 'remainingAmount', type: 'greaterThan', value: 100, valueType: 'number' },
  ];
  React.act(() => state.table.onServerFilter([...state.table.filters, ...filters]));
  expect(state.query).toHaveBeenLastCalledWith(
    expect.objectContaining({
      page: 1,
      filters: JSON.stringify(filters.map(({ valueType, ...filter }) => filter)),
    })
  );
  React.act(() => state.table.onServerSort('amount', [{ column: 'amount', direction: 'desc' }]));
  expect(state.query).toHaveBeenLastCalledWith(
    expect.objectContaining({ sortBy: 'amount', sortOrder: 'desc' })
  );
  const actions = state.table.columns.find((column: any) => column.id === 'actions');
  expect(actions).toBeUndefined();
});
it('does not mount a cash query without View and offers Retry for a failed list', () => {
  state.canView = false;
  const view = setup();
  expect(state.query).not.toHaveBeenCalled();
  expect(screen.getByText(/do not have permission/)).toBeInTheDocument();
  view.unmount();
  state.canView = true;
  state.error = true;
  setup();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(state.retry).toHaveBeenCalledOnce();
});
