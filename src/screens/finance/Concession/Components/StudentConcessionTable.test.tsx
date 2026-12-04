import React from 'react';
import { it, vi, expect, describe, beforeEach } from 'vitest';
import { financePermissions } from 'src/constants/finance-menu';
import { ConcessionStatusType } from 'src/enums/concession-status-type';
import { render, screen, within, waitFor, fireEvent } from '@testing-library/react';

import StudentConcessionTable from './StudentConcessionTable';

const state = vi.hoisted(() => ({
  params: {} as any,
  unknown: false,
  loading: false,
  fetching: false,
  table: {} as any,
  userId: 'checker',
  role: 'staff',
  error: false,
  draft: false,
  editAllowed: false,
  confirmWithUndo: vi.fn(),
  onViewConcession: vi.fn(),
  onEditConcession: vi.fn(),
  approvalCheck: vi.fn(),
  previewApproval: vi.fn(),
  approve: vi.fn(),
  toastError: vi.fn(),
}));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { error: state.toastError, success: vi.fn() },
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('react-redux', () => ({
  useSelector: (select: any) =>
    select({
      globalState: { currentYear: { id: 'year', name: '2026-2027' } },
      auth: {
        user: { sub: state.userId, role: state.role },
        permissions: Object.values(financePermissions.fees.concessionActions).map((name) => ({
          name,
          isGranted: true,
        })),
      },
    }),
}));
vi.mock('src/screens/finance/hooks/useFinanceAcademicFilters', () => ({
  useFinanceAcademicFilters: () => ({
    isReady: true,
    filterPayload: { academicYearId: 'year', boardId: 'board', educationMediumId: 'medium' },
  }),
}));
vi.mock('src/screens/finance/components/FinanceAcademicContextFilter', () => ({
  default: () => null,
}));
vi.mock('src/screens/finance/components/FinanceClassDivisionFilter', () => ({
  default: () => null,
}));
vi.mock('src/components/confirm-dialog', () => ({
  ConfirmDialog: ({ open, title, content, action, onClose }: any) =>
    open ? (
      <div role="dialog" aria-label={title}>
        {content}
        <button type="button" onClick={onClose}>
          Cancel deletion
        </button>
        {action}
      </div>
    ) : null,
}));
vi.mock('src/components/customDialog', () => ({
  default: ({ open, title, headerContent, children }: any) =>
    open ? (
      <div role="dialog" aria-label={title}>
        {headerContent}
        {children}
      </div>
    ) : null,
  DialogScrollContent: ({ children }: any) => children,
}));
vi.mock('src/hooks/useConfirmWithUndo', () => ({
  useConfirmWithUndo: () => ({ confirmWithUndo: state.confirmWithUndo }),
}));
vi.mock('src/redux/finance/ConcessionManagement/concessionManagementApi', () => ({
  concessionManagementApi: {},
  useGetConcessionApplicationsQuery: vi.fn(),
  useDeleteConcessionApplicationMutation: vi.fn(),
  useLazyGetConcessionApprovalContextQuery: () => [
    (...args: unknown[]) => ({ unwrap: () => state.approvalCheck(...args) }),
  ],
  useApproveConcessionRequestMutation: () => [
    (args: unknown) => ({ unwrap: () => state.approve(args) }),
    {},
  ],
  usePreviewConcessionApprovalMutation: () => [
    (args: unknown) => ({ unwrap: () => state.previewApproval(args) }),
    {},
  ],
}));
vi.mock('src/redux/customQueryAndMutation', () => ({
  default: (options: any) => {
    if (options.type === 'mutation') return [vi.fn(), {}];
    state.params = options.params;
    const response = {
      isError: state.error,
      refetch: vi.fn(),
      data: {
        totalCount: 53,
        pendingCount: 53,
        items: [
          {
            id: 'request',
            studentName: 'Asha Patel',
            concessionTypeName: 'Sibling Tuition Concession',
            grNumber: '1001',
            standardName: 'Class 4',
            divisionName: 'B',
            rollNo: '0',
            status: state.draft ? ConcessionStatusType.Draft : ConcessionStatusType.Pending,
            requesterId: 'maker',
            availableActions: state.draft
              ? ['delete', 'edit', 'cancel']
              : ['approve', 'reject', 'cancel', ...(state.editAllowed ? ['edit'] : [])],
            concessionAmount: 500,
            createdAt: '2026-10-14T00:00:00Z',
          },
        ],
      },
    };
    return {
      ...response,
      data: state.unknown ? undefined : response.data,
      currentData: state.unknown ? undefined : response.data,
      isLoading: state.loading,
      isFetching: state.fetching,
    };
  },
}));
vi.mock('src/components/adaptive-three-dots-actions', () => ({
  default: ({ actions }: any) => (
    <>
      {actions.map((action: any) => (
        <button
          type="button"
          key={action.id}
          disabled={action.disabled}
          aria-label={action.ariaLabel}
          aria-busy={action.loading || undefined}
          onClick={action.onClick}
        >
          {action.label}
        </button>
      ))}
    </>
  ),
}));
vi.mock('src/components/customizabaleTable', () => ({
  default: (props: any) => {
    state.table = props;
    const row = props.data[0];
    if (!row) return <div>{props.errorContent}</div>;
    const rowAction = props.getRowAction?.(row, 0);
    return (
      <>
        <button type="button" onClick={() => props.onServerPagination(3, 10)}>
          Third page
        </button>
        <button
          type="button"
          onClick={() =>
            props.onServerFilter([
              { column: 'classDivision', type: 'contains', value: 'B', valueType: 'string' },
              { column: 'status', type: 'equals', value: 0, valueType: 'enum' },
            ])
          }
        >
          Filter rows
        </button>
        <button
          type="button"
          onClick={() =>
            props.onServerSort('concessionAmount', [
              { column: 'concessionAmount', direction: 'desc' },
            ])
          }
        >
          Sort rows
        </button>
        <button type="button" onClick={() => props.onServerFilter([])}>
          Clear filters
        </button>
        <button
          type="button"
          onClick={() =>
            props.onServerFilter([
              ...props.filters,
              { column: 'status', type: 'equals', value: 1, valueType: 'enum' },
            ])
          }
        >
          Filter approved
        </button>
        <div>{row.classDivision}</div>
        {rowAction && (
          <button type="button" disabled={rowAction.disabled} onClick={rowAction.onClick}>
            {rowAction.label}
          </button>
        )}
        {props.columns.find((column: any) => column.id === 'actions')?.render(null, row)}
        {props.errorContent}
      </>
    );
  },
}));

function setup() {
  render(
    <StudentConcessionTable
      onReject={vi.fn()}
      onAddConcession={vi.fn()}
      onViewConcession={state.onViewConcession}
      onEditConcession={state.onEditConcession}
    />
  );
}

describe('Concessions table query and actions', () => {
  beforeEach(() => {
    state.userId = 'checker';
    state.unknown = false;
    state.loading = false;
    state.fetching = false;
    state.role = 'staff';
    state.error = false;
    state.draft = false;
    state.editAllowed = false;
    state.confirmWithUndo.mockClear();
    state.onViewConcession.mockClear();
    state.onEditConcession.mockClear();
    state.approvalCheck.mockReset().mockResolvedValue({
      requestConcurrencyStamp: 'request-stamp',
      previewFingerprint: 'context-fingerprint',
    });
    state.previewApproval.mockReset().mockResolvedValue({
      requestConcurrencyStamp: 'reviewed-stamp',
      previewFingerprint: 'reviewed-fingerprint',
      totalApprovedAmount: 500,
    });
    state.approve.mockReset().mockResolvedValue({});
    state.toastError.mockClear();
  });
  it('passes server paging, filters and sort together and resets to the first page', () => {
    setup();
    fireEvent.click(screen.getByText('Third page'));
    expect(state.params).toMatchObject({ page: 3, pageSize: 10, tab: 'pending' });
    expect(state.table.page).toBe(2);
    fireEvent.click(screen.getByText('Filter rows'));
    expect(state.params.page).toBe(1);
    expect(JSON.parse(state.params.filters)).toEqual([
      { column: 'classDivision', type: 'contains', value: 'B' },
      { column: 'status', type: 'equals', value: 6 },
      { column: 'status', type: 'equals', value: 0 },
    ]);
    fireEvent.click(screen.getByText('Sort rows'));
    expect(state.params).toMatchObject({ sortBy: 'concessionAmount', sortOrder: 'desc', page: 1 });
    fireEvent.click(screen.getByText('Third page'));
    expect(state.params.filters).toBeDefined();
    expect(state.table.totalCount).toBe(53);
    fireEvent.click(screen.getByText('Clear filters'));
    expect(state.params.filters).toBeUndefined();
  });
  it('clears only status when moving between operational tabs', () => {
    setup();
    fireEvent.click(screen.getByText('Filter rows'));
    fireEvent.click(screen.getByRole('tab', { name: /Approved/ }));
    expect(state.params).toMatchObject({ tab: 'approved', page: 1 });
    expect(JSON.parse(state.params.filters)).toEqual([
      { column: 'classDivision', type: 'contains', value: 'B' },
    ]);
    expect(
      state.table.columns
        .find((column: any) => column.id === 'status')
        .enumOptions.map((option: any) => option.label)
    ).toEqual(['Pending', 'Approved', 'Rejected']);
  });
  it('switches to the selected status group and replaces a conflicting status filter', () => {
    state.draft = true;
    setup();
    const statusColumn = state.table.columns.find((column: any) => column.id === 'status');
    expect(statusColumn.enumOptions.map((option: any) => option.label)).toEqual([
      'Pending',
      'Approved',
      'Rejected',
    ]);
    render(statusColumn.render(ConcessionStatusType.Draft));
    expect(screen.getByText('Pending', { selector: 'span' })).toBeVisible();
    expect(screen.queryByText('Draft')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('Filter rows'));
    fireEvent.click(screen.getByText('Filter approved'));
    expect(state.params).toMatchObject({ tab: 'approved', page: 1 });
    expect(JSON.parse(state.params.filters)).toEqual([
      { column: 'classDivision', type: 'contains', value: 'B' },
      { column: 'status', type: 'equals', value: 1 },
      { column: 'status', type: 'equals', value: 4 },
      { column: 'status', type: 'equals', value: 5 },
    ]);
    expect(state.table.filters.filter((filter: any) => filter.column === 'status')).toHaveLength(1);
  });
  it('filters the displayed class/division and keeps status/actions at the right', () => {
    setup();
    expect(screen.getByText('Class 4 (B)')).toBeVisible();
    expect(state.table.data[0].studentIdentity).toBe('Asha Patel (1001)');
    expect(state.table.columns.find((column: any) => column.id === 'createdAt').filterType).toBe(
      'date'
    );
    expect(
      state.table.columns.slice(-2).map((column: any) => [column.id, column.stickyPosition])
    ).toEqual([
      ['status', 'right'],
      ['actions', 'right'],
    ]);
    expect(state.table.columns.at(-1)).toMatchObject({
      isFilter: false,
      isSort: false,
      excludeFromExport: true,
    });
  });
  it('retains maker-checker restrictions on row decisions', () => {
    state.userId = 'maker';
    setup();
    expect(screen.getByRole('button', { name: 'Approve Asha Patel (1001)' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Reject Asha Patel (1001)' })).toBeDisabled();
    const openRecord = screen.getByRole('button', { name: 'Open Asha Patel (1001)' });
    expect(openRecord).toBeEnabled();
    fireEvent.click(openRecord);
    expect(state.onViewConcession).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'request', requesterId: 'maker' })
    );
  });
  it.each([
    { status: 'Draft', draft: true },
    { status: 'Pending', draft: false },
  ])('omits the cancel request action for $status rows', ({ draft }) => {
    state.draft = draft;
    setup();
    expect(screen.queryByRole('button', { name: /Cancel request for Asha Patel/ })).toBeNull();
  });

  it.each([false, true])('honors the server edit action for Pending (allowed=%s)', (allowed) => {
    state.editAllowed = allowed;
    setup();
    const edit = screen.queryByRole('button', { name: /Edit Asha Patel/ });
    if (!allowed) {
      expect(edit).toBeNull();
      return;
    }
    expect(edit).toBeEnabled();
    fireEvent.click(edit!);
    expect(state.onEditConcession).toHaveBeenCalledWith(expect.objectContaining({ id: 'request' }));
  });
  it('allows administrator creator decisions in the register', () => {
    state.userId = 'maker';
    state.role = 'admin';
    setup();
    expect(screen.getByRole('button', { name: /Approve Asha Patel/ })).toBeEnabled();
    expect(screen.getByRole('button', { name: /Reject Asha Patel/ })).toBeEnabled();
  });
  it('offers decisions to an independent checker with the exact grants and server actions', () => {
    setup();
    expect(screen.getByRole('button', { name: 'Approve Asha Patel (1001)' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Reject Asha Patel (1001)' })).toBeEnabled();
  });
  it('shows an existing-benefit toast without opening the approval dialog', async () => {
    state.approvalCheck.mockResolvedValue({
      benefitBlocker: { code: 'Finance:Concession:010034', message: 'Finance:Concession:010034' },
    });
    setup();
    fireEvent.click(screen.getByRole('button', { name: 'Approve Asha Patel (1001)' }));
    await waitFor(() =>
      expect(state.toastError).toHaveBeenCalledWith({
        message: expect.stringContaining('already has an approved benefit'),
      })
    );
    expect(
      screen.queryByRole('dialog', { name: 'Approve Concession' })
    ).not.toBeInTheDocument();
  });
  it('opens approval only after a fresh successful eligibility check', async () => {
    let allow!: (context: object) => void;
    state.approvalCheck.mockReturnValue(
      new Promise((resolve) => {
        allow = resolve;
      })
    );
    setup();
    const approve = screen.getByRole('button', { name: 'Approve Asha Patel (1001)' });
    fireEvent.click(approve);
    expect(
      screen.queryByRole('dialog', { name: 'Approve Concession' })
    ).not.toBeInTheDocument();
    expect(approve).toBeDisabled();
    expect(approve).not.toHaveAttribute('aria-busy');
    fireEvent.click(approve);
    expect(state.approvalCheck).toHaveBeenCalledTimes(1);
    expect(state.approvalCheck).toHaveBeenCalledWith('request', false);
    allow({});
    expect(
      await screen.findByRole('dialog', { name: 'Approve Concession' })
    ).toBeVisible();
  });
  it('shows a query failure as an error with retry', () => {
    state.error = true;
    setup();
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load concessions');
    expect(screen.getByRole('button', { name: 'Retry' })).toBeEnabled();
  });
  it('sends the entered approval note with the reviewed fee impact only on confirmation', async () => {
    setup();
    fireEvent.click(screen.getByRole('button', { name: 'Approve Asha Patel (1001)' }));

    const dialog = within(await screen.findByRole('dialog', { name: 'Approve Concession' }));
    expect(dialog.getByText('Asha Patel')).toBeVisible();
    const studentDetails = dialog.getByText('Student Details');
    const concessionType = dialog.getByText('Sibling Tuition Concession');
    expect(studentDetails.compareDocumentPosition(concessionType) & Node.DOCUMENT_POSITION_FOLLOWING)
      .toBeTruthy();
    expect(dialog.getByText('2026-2027')).toBeVisible();
    expect(dialog.getByText('1001', { exact: true })).toBeVisible();
    expect(dialog.getByText('0', { exact: true })).toBeVisible();
    expect(dialog.getByText('Class 4 / B')).toBeVisible();
    fireEvent.change(dialog.getByRole('textbox', { name: 'Approval note (optional)' }), {
      target: { value: '  Verified supporting documents.  ' },
    });
    const approve = await dialog.findByRole('button', { name: 'Approve' });
    expect(dialog.queryByRole('button', { name: 'Review impact' })).not.toBeInTheDocument();
    expect(dialog.queryByText(/This updates the student’s fees/)).not.toBeInTheDocument();
    expect(state.previewApproval).toHaveBeenCalledWith({
      concessionRequestId: 'request',
      body: {
        requestConcurrencyStamp: 'request-stamp',
        previewFingerprint: 'context-fingerprint',
      },
    });
    expect(state.approve).not.toHaveBeenCalled();
    fireEvent.click(approve);
    await waitFor(() =>
      expect(state.approve).toHaveBeenCalledWith({
        studentConcessionTypeRequestId: 'request',
        body: {
          message: 'Verified supporting documents.',
          requestConcurrencyStamp: 'reviewed-stamp',
          previewFingerprint: 'reviewed-fingerprint',
          idempotencyKey: expect.any(String),
        },
      })
    );
  });
  it('preserves the note and waits for confirmation again when the approval amount changes', async () => {
    state.approve.mockRejectedValueOnce({
      status: 409,
      data: { error: { code: 'Finance:Concession:010020' } },
    });
    state.previewApproval.mockResolvedValueOnce({
      requestConcurrencyStamp: 'reviewed-stamp',
      previewFingerprint: 'reviewed-fingerprint',
      totalApprovedAmount: 500,
    }).mockResolvedValueOnce({
      requestConcurrencyStamp: 'updated-stamp',
      previewFingerprint: 'updated-fingerprint',
      totalApprovedAmount: 400,
    });
    setup();
    fireEvent.click(screen.getByRole('button', { name: 'Approve Asha Patel (1001)' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Approve Concession' }));
    fireEvent.change(dialog.getByRole('textbox', { name: 'Approval note (optional)' }), {
      target: { value: 'Verified evidence.' },
    });
    fireEvent.click(dialog.getByRole('button', { name: 'Approve' }));
    fireEvent.click(await dialog.findByRole('button', { name: 'Refresh amount' }));
    expect(await dialog.findByRole('button', { name: 'Approve' })).toBeEnabled();
    expect(dialog.getByRole('textbox', { name: 'Approval note (optional)' })).toHaveValue(
      'Verified evidence.'
    );
    expect(state.approve).toHaveBeenCalledOnce();

    fireEvent.click(dialog.getByRole('button', { name: 'Approve' }));
    await waitFor(() =>
      expect(state.approve).toHaveBeenLastCalledWith({
        studentConcessionTypeRequestId: 'request',
        body: {
          message: 'Verified evidence.',
          requestConcurrencyStamp: 'updated-stamp',
          previewFingerprint: 'updated-fingerprint',
          idempotencyKey: expect.any(String),
        },
      })
    );
  });
  it('requires explicit confirmation before deleting a draft and preserves it on Cancel', () => {
    state.draft = true;
    setup();
    const deleteAction = screen.getByRole('button', { name: 'Delete Asha Patel (1001)' });
    expect(deleteAction).toHaveTextContent(/^Delete$/);
    fireEvent.click(deleteAction);
    expect(screen.getByRole('dialog', { name: 'Delete Concession Draft?' })).toHaveTextContent(
      'Asha Patel'
    );
    expect(state.confirmWithUndo).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel deletion' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(state.confirmWithUndo).not.toHaveBeenCalled();
    fireEvent.click(deleteAction);
    fireEvent.click(screen.getByRole('button', { name: 'Delete draft' }));
    expect(state.confirmWithUndo).toHaveBeenCalledTimes(1);
  });

  it('shows unknown concession status counts while loading instead of zero', () => {
    state.unknown = true;
    state.loading = true;
    state.fetching = true;
    setup();
    expect(screen.getByRole('tab', { name: 'Pending -' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Approved -' })).toBeInTheDocument();
    expect(state.table.isLoading).toBe(true);
  });

  it('retains loaded concession counts when changing status tabs', () => {
    setup();
    expect(screen.getByRole('tab', { name: 'Pending 53' })).toBeInTheDocument();
    state.unknown = true;
    state.fetching = true;
    fireEvent.click(screen.getByRole('tab', { name: 'Approved 0' }));
    expect(screen.getByRole('tab', { name: 'Pending 53' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Approved 0' })).toBeInTheDocument();
    expect(state.table.isLoading).toBe(true);
  });
});
