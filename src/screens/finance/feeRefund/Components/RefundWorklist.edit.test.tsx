import { it, vi, expect, describe, beforeEach } from 'vitest';
import { financePermissions } from 'src/constants/finance-menu';
import { render, screen, within, fireEvent } from '@testing-library/react';

import RefundWorklist from './RefundWorklist';

const mocks = vi.hoisted(() => ({
  actions: ['edit'],
  grants: true,
  unknown: false,
  loading: false,
  fetching: false,
  requestOrigin: 'Staff',
  refundMethod: 'Cash' as string | null,
  search: '',
  edit: vi.fn(),
  view: vi.fn(),
  list: vi.fn(),
}));
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(mocks.search),
}));
vi.mock('react-redux', () => ({
  useSelector: (select: any) =>
    select({
      globalState: { currentYear: { id: 'year' } },
      auth: {
        permissions: Object.values(financePermissions.fees.refundActions).map((name) => ({
          name,
          isGranted: mocks.grants,
        })),
      },
    }),
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/components/label', () => ({ Label: ({ children }: any) => <span>{children}</span> }));
vi.mock('src/screens/finance/components/FinanceAcademicContextFilter', () => ({
  default: () => <span>Board</span>,
}));
vi.mock('src/screens/finance/components/FinanceClassDivisionFilter', () => ({
  default: () => null,
}));
vi.mock('src/components/adaptive-three-dots-actions', () => ({
  default: ({ actions }: any) =>
    actions.map((action: any) => (
      <button type="button" key={action.id} onClick={action.onClick} data-color={action.color}>
        {action.label}
      </button>
    )),
}));
vi.mock('src/components/customizabaleTable', () => ({
  default: ({ columns, data, getRowAction, isLoading, onServerPagination }: any) => (
    <table aria-busy={isLoading}>
      <caption>
        <button type="button" onClick={() => onServerPagination(2, 20)}>Next page</button>
      </caption>
      <thead>
        <tr>
          {columns.map((column: any) => (
            <th key={column.id}>{column.label}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {data.map((row: any) => (
          <tr key={row.id}>
            {columns.map((column: any) => (
              <td key={column.id}>
                {column.render ? column.render(row[column.id], row) : row[column.id]}
              </td>
            ))}
            <td>
              <button type="button" onClick={getRowAction(row).onClick}>
                Open refund
              </button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  ),
}));
vi.mock('src/redux/finance/RefundManagement/feeRefundManage', () => ({
  useGetFeeRefundsQuery: (params: any) => {
    mocks.list(params);
    const { status } = params;
    const result = {
      totalCount: 1,
      statusCounts: { 0: 2, 2: 1, 7: 12 },
      items: [
        {
          id: 'refund',
          studentId: 'student',
          studentName: 'Synthetic student',
          status,
          workflowVersion: 1,
          availableActions: mocks.actions,
          settlements: [],
          approvedAmount: 0,
          calculatedAmount: 250,
          refundMethod: mocks.refundMethod,
          requestOrigin: mocks.requestOrigin,
          creationTime: '2026-10-30T00:00:00Z',
        },
      ],
    };
    return {
      data: mocks.unknown ? undefined : result,
      currentData: mocks.unknown ? undefined : result,
      isLoading: mocks.loading,
      isFetching: mocks.fetching,
    };
  },
}));

function Worklist({ board = 'board', onAdd }: { board?: string; onAdd?: () => void }) {
  return (
    <RefundWorklist
      filters={{ isReady: true, filterPayload: { boardId: board } } as any}
      primaryAction={
        onAdd && (
          <button type="button" onClick={onAdd}>
            Add Refund
          </button>
        )
      }
      onEdit={mocks.edit}
      onView={mocks.view}
      onApprove={vi.fn()}
      onReject={vi.fn()}
      onRecord={vi.fn()}
      onReplace={vi.fn()}
      onReturn={vi.fn()}
    />
  );
}

describe('refund worklist editing', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.actions = ['edit'];
    mocks.grants = true;
    mocks.unknown = false;
    mocks.loading = false;
    mocks.fetching = false;
    mocks.requestOrigin = 'Staff';
    mocks.refundMethod = 'Cash';
    mocks.search = '';
  });

  it('distinguishes a parent request from its lifecycle status and unset method', () => {
    mocks.requestOrigin = 'Parent';
    mocks.refundMethod = null;
    render(<Worklist />);
    expect(screen.getByRole('columnheader', { name: 'Requested by' })).toBeVisible();
    expect(screen.getByRole('cell', { name: 'Parent' })).toBeVisible();
    expect(screen.getByRole('cell', { name: 'To be assigned' })).toBeVisible();
    expect(screen.getByRole('cell', { name: 'Pending' })).toBeVisible();
  });

  it.each([
    ['approved', 2, 'Approved'],
    ['completed', 7, 'Completed'],
    ['failed', 8, 'Failed'],
  ])('opens the %s dashboard link in its matching refund queue', (linkStatus, status, tab) => {
    mocks.search = `status=${linkStatus}`;
    render(<Worklist />);

    expect(mocks.list).toHaveBeenLastCalledWith(expect.objectContaining({ status }));
    expect(screen.getByRole('tab', { name: new RegExp(`^${tab}`) })).toHaveAttribute('aria-selected', 'true');
  });

  it('keeps the add refund action with the academic filters', () => {
    const add = vi.fn();
    render(<Worklist onAdd={add} />);

    const filters = within(screen.getByRole('region', { name: 'Fee filters' }));
    expect(filters.getByText('Board')).toBeVisible();
    fireEvent.click(filters.getByRole('button', { name: 'Add Refund' }));
    expect(add).toHaveBeenCalledOnce();
  });

  it('uses the Fees approval and rejection colors for pending refunds', () => {
    mocks.actions = ['approve', 'reject'];
    render(<Worklist />);
    expect(screen.getByRole('button', { name: 'Approve for Synthetic student' })).toHaveAttribute(
      'data-color',
      'success.main'
    );
    expect(screen.getByRole('button', { name: 'Reject for Synthetic student' })).toHaveAttribute(
      'data-color',
      'error.main'
    );
  });

  it('shows status totals from the current page response', () => {
    render(<Worklist />);
    expect(mocks.list).toHaveBeenCalledWith(expect.objectContaining({ summaryOnly: true }));
    expect(screen.getByRole('tab', { name: /Completed.*12/ })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Pending.*2/ })).toBeInTheDocument();
  });

  it('scopes the worklist to the selected academic board', () => {
    render(
      <RefundWorklist
        filters={
          {
            isReady: true,
            filterPayload: { boardId: 'board-1', educationMediumId: 'medium-1' },
          } as any
        }
        onEdit={mocks.edit}
        onView={mocks.view}
        onApprove={vi.fn()}
        onReject={vi.fn()}
        onRecord={vi.fn()}
        onReplace={vi.fn()}
        onReturn={vi.fn()}
      />
    );
    expect(mocks.list).toHaveBeenCalledWith(expect.objectContaining({ boardId: 'board-1' }));
  });

  it('requests only the first page when the academic board changes on a later page', () => {
    const { rerender } = render(<Worklist board="board-1" />);
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(mocks.list).toHaveBeenLastCalledWith(expect.objectContaining({ skipCount: 20 }));

    mocks.list.mockClear();
    rerender(<Worklist board="board-2" />);

    expect(mocks.list).toHaveBeenCalledWith(expect.objectContaining({ boardId: 'board-2', skipCount: 0 }));
    expect(mocks.list).not.toHaveBeenCalledWith(expect.objectContaining({ boardId: 'board-2', skipCount: 20 }));
  });

  it('opens the selected saved refund through the server-authorized Edit action', () => {
    render(<Worklist />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit for Synthetic student' }));
    expect(mocks.edit).toHaveBeenCalledWith(
      expect.objectContaining({
        _refundRequestId: 'refund',
        _studentId: 'student',
        status: 0,
      })
    );
    expect(mocks.view).not.toHaveBeenCalled();
  });

  it('does not offer Edit when the server has not authorized it', () => {
    mocks.actions = [];
    render(<Worklist />);
    expect(
      screen.queryByRole('button', { name: 'Edit for Synthetic student' })
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Open refund' }));
    expect(mocks.view).toHaveBeenCalledOnce();
  });

  it('does not offer Edit without the exact grant even when the server action is present', () => {
    mocks.grants = false;
    render(<Worklist />);
    expect(
      screen.queryByRole('button', { name: 'Edit for Synthetic student' })
    ).not.toBeInTheDocument();
  });

  it.each(['Completed', 'Rejected', 'Failed'])('keeps the Actions column absent from %s', (tab) => {
    render(<Worklist />);
    fireEvent.click(screen.getByRole('tab', { name: new RegExp(tab) }));
    expect(screen.queryByRole('columnheader', { name: 'Actions' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Open refund' }));
    expect(mocks.view).toHaveBeenCalledOnce();
  });

  it('offers Reject while Pending and removes it from Approved even with an old server hint', () => {
    mocks.actions = ['reject', 'recordPayout'];
    render(<Worklist />);
    expect(screen.getByRole('button', { name: 'Reject for Synthetic student' })).toBeEnabled();
    fireEvent.click(screen.getByRole('tab', { name: /Approved/ }));
    expect(
      screen.queryByRole('button', { name: 'Reject for Synthetic student' })
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Record payment for Synthetic student' })
    ).toBeEnabled();
  });

  it('uses unknown counts and table skeletons until the current refund tab resolves', () => {
    mocks.unknown = true;
    mocks.loading = true;
    mocks.fetching = true;
    render(<Worklist />);
    expect(screen.getByRole('tab', { name: 'Pending -' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Completed -' })).toBeInTheDocument();
    expect(screen.getByRole('table')).toHaveAttribute('aria-busy', 'true');
  });

  it('retains refund counts across tabs but clears them for a different board', () => {
    const view = render(<Worklist />);
    expect(screen.getByRole('tab', { name: 'Pending 2' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Failed 0' })).toBeInTheDocument();
    mocks.unknown = true;
    mocks.fetching = true;
    fireEvent.click(screen.getByRole('tab', { name: 'Completed 12' }));
    expect(screen.getByRole('table')).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('tab', { name: 'Pending 2' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Completed 12' })).toBeInTheDocument();
    view.rerender(<Worklist board="other-board" />);
    expect(screen.getByRole('tab', { name: 'Pending -' })).toBeInTheDocument();
  });
});
