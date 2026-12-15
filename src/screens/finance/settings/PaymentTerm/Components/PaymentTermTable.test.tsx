import type { ReactNode, ComponentProps } from 'react';
import type { PaymentTermListItem } from 'src/redux/finance/paymentTerm';
import type { ICustomizableTableProps } from 'src/components/customizabaleTable/types';

import userEvent from '@testing-library/user-event';
import { vi, it, expect, describe, beforeEach } from 'vitest';
import { render, screen, within, fireEvent } from '@testing-library/react';

import PaymentTermTable, {
  canDeletePaymentTerm,
  getPaymentTermDisplayStatus,
} from './PaymentTermTable';

vi.mock('src/components/three-dots-actions', () => ({
  default: ({
    showThreeDots,
    actions,
    directActions = [],
  }: {
    showThreeDots?: boolean;
    actions?: (params: { popover: { onClose: () => void } }) => ReactNode;
    directActions?: { id: string; label: string; disabled?: boolean; onClick?: () => void }[];
  }) => (
    <>
      {directActions.map((action) => (
        <button key={action.id} disabled={action.disabled} onClick={action.onClick}>
          {action.label}
        </button>
      ))}
      {showThreeDots && actions ? actions({ popover: { onClose: vi.fn() } }) : null}
    </>
  ),
}));

vi.mock('src/components/iconify', () => ({
  Iconify: () => null,
}));

vi.mock('src/components/customizabaleTable', () => ({
  default: ({ columns, data, getRowAction }: ICustomizableTableProps) => (
    <div
      data-testid="payment-term-table"
      data-columns={columns.map((column) => column.id).join(',')}
    >
      {data.map((row) => (
        <div
          key={String(row.id)}
          data-testid={`row-${String(row.id)}`}
          onClick={() => getRowAction?.(row, 0)?.onClick()}
        >
          {columns.map((column) => (
            <div
              key={column.id}
              onClick={column.id === 'actions' ? (event) => event.stopPropagation() : undefined}
            >
              {column.render ? column.render(row[column.id], row) : String(row[column.id] ?? '')}
            </div>
          ))}
        </div>
      ))}
    </div>
  ),
}));

const createTerm = (overrides: Partial<PaymentTermListItem> = {}): PaymentTermListItem => ({
  id: 'term-draft',
  name: 'Quarterly Payment Term',
  code: 'PT-QUARTERLY',
  academicYearId: 'year-id',
  boardId: 'board-id',
  status: 'Draft',
  isDefault: false,
  currentVersionNumber: 1,
  hasDraft: true,
  hasPublishedVersion: false,
  installmentCount: 1,
  referencedStructureCount: 0,
  canDirectEdit: true,
  ...overrides,
});

const callbacks = {
  onPaginationChange: vi.fn(),
  onSearchChange: vi.fn(),
  onView: vi.fn(),
  onVersionHistory: vi.fn(),
  onEdit: vi.fn(),
  onDelete: vi.fn(),
  onPublish: vi.fn(),
  onArchive: vi.fn(),
  onRestore: vi.fn(),
};

const baseProps: ComponentProps<typeof PaymentTermTable> = {
  data: [],
  loading: false,
  totalCount: 0,
  page: 1,
  rowsPerPage: 10,
  searchTerm: '',
  canView: true,
  canEdit: true,
  canPublish: true,
  canArchive: true,
  canRestore: true,
  canDelete: true,
  actionLoading: false,
  ...callbacks,
};

describe('PaymentTermTable', () => {
  beforeEach(() => {
    Object.values(callbacks).forEach((callback) => callback.mockClear());
  });

  it('opens details from the row and keeps View out of the action buttons', () => {
    const term = createTerm();
    render(<PaymentTermTable {...baseProps} data={[term]} />);
    expect(screen.queryByRole('button', { name: /^View / })).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('row-term-draft'));
    expect(callbacks.onView).toHaveBeenCalledWith(term);
    fireEvent.click(screen.getByRole('button', { name: `Edit ${term.name}` }));
    expect(callbacks.onEdit).toHaveBeenCalledWith(term);
    expect(callbacks.onView).toHaveBeenCalledOnce();
  });

  it('does not open details from the row without View permission', () => {
    render(<PaymentTermTable {...baseProps} data={[createTerm()]} canView={false} />);
    fireEvent.click(screen.getByTestId('row-term-draft'));
    expect(callbacks.onView).not.toHaveBeenCalled();
  });

  it('renders Status immediately before Actions', () => {
    render(<PaymentTermTable {...baseProps} />);

    expect(screen.getByTestId('payment-term-table')).toHaveAttribute(
      'data-columns',
      'name,currentVersionNumber,usage,status,actions'
    );
  });

  it('shows only Draft, Active, and Archived lifecycle statuses without a toggle', () => {
    const draft = createTerm();
    const active = createTerm({
      id: 'term-active',
      name: 'Annual Payment Term',
      status: 'Active',
      hasDraft: false,
      hasPublishedVersion: true,
      isDefault: true,
    });
    const archived = createTerm({
      id: 'term-archived',
      status: 'Archived',
    });

    render(<PaymentTermTable {...baseProps} data={[draft, active, archived]} totalCount={3} />);

    const draftRow = within(screen.getByTestId('row-term-draft'));
    const activeRow = within(screen.getByTestId('row-term-active'));
    const archivedRow = within(screen.getByTestId('row-term-archived'));

    expect(draftRow.getByText('Draft')).toBeInTheDocument();
    expect(activeRow.getByText('Active')).toBeInTheDocument();
    expect(activeRow.queryByText('Default')).not.toBeInTheDocument();
    expect(activeRow.getByRole('img', { name: 'Default payment term' })).toHaveAttribute(
      'tabindex',
      '0'
    );
    expect(activeRow.getByText(active.name).parentElement).toContainElement(
      activeRow.getByRole('img', { name: 'Default payment term' })
    );
    expect(draftRow.queryByRole('img', { name: 'Default payment term' })).not.toBeInTheDocument();
    expect(
      archivedRow.queryByRole('img', { name: 'Default payment term' })
    ).not.toBeInTheDocument();
    expect(activeRow.getByText('v1')).toBeInTheDocument();
    expect(archivedRow.getByText('Archived')).toBeInTheDocument();
    expect(archivedRow.queryByText('Draft')).not.toBeInTheDocument();
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
  });

  it('shows the default tooltip on focus without opening the payment term', async () => {
    render(
      <PaymentTermTable {...baseProps} data={[createTerm({ status: 'Active', isDefault: true })]} />
    );

    const indicator = screen.getByRole('img', { name: 'Default payment term' });
    await userEvent.tab();
    expect(indicator).toHaveFocus();
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Default payment term');
    fireEvent.click(indicator);
    expect(callbacks.onView).not.toHaveBeenCalled();
  });

  it('keeps activation in row actions after removing the status toggle', () => {
    const draft = createTerm();

    render(<PaymentTermTable {...baseProps} data={[draft]} totalCount={1} />);

    fireEvent.click(within(screen.getByTestId('row-term-draft')).getByText('Activate'));
    expect(callbacks.onPublish).toHaveBeenCalledWith(draft);
  });

  it('offers Restore for archived rows alongside current rows', () => {
    const archived = createTerm({
      id: 'term-archived',
      status: 'Archived',
    });

    render(<PaymentTermTable {...baseProps} data={[createTerm(), archived]} totalCount={2} />);

    const archivedRow = within(screen.getByTestId('row-term-archived'));
    expect(archivedRow.getByText('Archived')).toBeInTheDocument();
    expect(archivedRow.getByText('Restore')).toBeInTheDocument();
    expect(archivedRow.queryByText('Activate')).not.toBeInTheDocument();
    expect(archivedRow.queryByText('Archive')).not.toBeInTheDocument();
    expect(
      archivedRow.queryByRole('button', { name: `Edit ${archived.name}` })
    ).not.toBeInTheDocument();
    expect(within(screen.getByTestId('row-term-draft')).getByText('Archive')).toBeInTheDocument();
    expect(getPaymentTermDisplayStatus({ ...archived, status: 'Draft' })).toBe('Draft');
  });

  it('opens both impact reviews for a referenced term', () => {
    const term = createTerm({ referencedStructureCount: 1 });

    render(<PaymentTermTable {...baseProps} data={[term]} totalCount={1} />);

    const row = within(screen.getByTestId('row-term-draft'));
    const archive = row.getByRole('menuitem', { name: 'Archive' });
    expect(archive).not.toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(archive);
    expect(callbacks.onArchive).toHaveBeenCalledWith(term);
    fireEvent.click(row.getByRole('menuitem', { name: 'Delete' }));
    expect(callbacks.onDelete).toHaveBeenCalledWith(term);
  });

  it('opens the archive impact review for the active board default', () => {
    const term = createTerm({ status: 'Active', hasDraft: false, isDefault: true });
    const { rerender } = render(<PaymentTermTable {...baseProps} data={[term]} totalCount={1} />);

    const archive = screen.getByRole('button', { name: 'Archive' });
    expect(archive).toBeEnabled();
    fireEvent.click(archive);
    expect(callbacks.onArchive).toHaveBeenCalledWith(term);

    const replaced = { ...term, isDefault: false };
    rerender(<PaymentTermTable {...baseProps} data={[replaced]} totalCount={1} />);
    fireEvent.click(screen.getByRole('button', { name: 'Archive' }));
    expect(callbacks.onArchive).toHaveBeenCalledWith(replaced);
  });

  it('permits deleting an unused Draft even when it is a revision', () => {
    const draft = createTerm();
    const revisionDraft = createTerm({ currentVersionNumber: 2, hasPublishedVersion: true });
    const published = createTerm({ status: 'Active', hasDraft: false, hasPublishedVersion: true });

    expect(canDeletePaymentTerm(draft)).toBe(true);
    expect(canDeletePaymentTerm(revisionDraft)).toBe(true);
    expect(canDeletePaymentTerm({ ...revisionDraft, referencedStructureCount: 1 })).toBe(false);
    expect(canDeletePaymentTerm({ ...revisionDraft, isDefault: true })).toBe(false);
    expect(canDeletePaymentTerm(published)).toBe(false);
    expect(canDeletePaymentTerm({ ...draft, status: 'Archived' })).toBe(false);
    expect(getPaymentTermDisplayStatus(draft)).toBe('Draft');
    expect(getPaymentTermDisplayStatus(published)).toBe('Active');
    expect(getPaymentTermDisplayStatus(createTerm({ status: 'Archived' }))).toBe('Archived');
  });

  it('opens the usage breakdown with the assigned class, structure, head and version', () => {
    const term = createTerm({
      usage: {
        paymentTermId: 'term-draft',
        feeHeadCount: 1,
        feeStructureCount: 1,
        classCount: 1,
        assignments: [
          {
            classId: 'class3',
            className: 'Class 3',
            feeStructureId: 'fs1',
            feeStructureName: 'Class 3 Fees',
            feeHeadId: 'head1',
            feeHeadName: 'School Fees',
            versionId: 'version1',
            versionNumber: 1,
          },
        ],
      },
    });
    render(<PaymentTermTable {...baseProps} data={[term]} totalCount={1} />);
    fireEvent.click(screen.getByRole('button', { name: '1 fee heads · 1 classes' }));
    expect(screen.getByText('Quarterly Payment Term — Used In')).toBeInTheDocument();
    expect(screen.getByText('Class 3 Fees')).toBeInTheDocument();
    expect(screen.getByText('School Fees')).toBeInTheDocument();
    expect(screen.getByText('Class 3')).toBeInTheDocument();
    expect(screen.getAllByText('v1').length).toBeGreaterThan(0);
  });
});
