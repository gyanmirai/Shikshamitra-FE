import { vi, it, expect, describe, beforeEach } from 'vitest';
import { act, render, screen, within, waitFor, fireEvent } from '@testing-library/react';

import FinanceChargeCategory, { ChargeCategoryDialog } from './ChargeCategory';

const mocks = vi.hoisted(() => ({
  usage: vi.fn(),
  remove: vi.fn(),
  categoryDescription: 'Charges for extra activities',
}));

it('filters charge category names and preserves description punctuation', async () => {
  render(<ChargeCategoryDialog open onClose={vi.fn()} />);
  const name = screen.getByRole('textbox', { name: 'Charge Category Name *' });
  fireEvent.change(name, { target: { value: 'Bus @Charges_% 2' } });
  await waitFor(() => expect(name).toHaveValue('Bus Charges 2'));
  fireEvent.change(name, { target: { value: 'बस शुल्क २#' } });
  await waitFor(() => expect(name).toHaveValue('बस शुल्क २'));
  fireEvent.change(screen.getByRole('textbox', { name: 'Description' }), {
    target: { value: 'Bus charges (2026): 50% concession.' },
  });
  expect(screen.getByRole('textbox', { name: 'Description' })).toHaveValue(
    'Bus charges (2026): 50% concession.'
  );
  fireEvent.change(name, { target: { value: '@#$' } });
  fireEvent.blur(name);
  expect(await screen.findByText('Charge Category Name is required')).toBeVisible();
});

it('validates an existing charge category name before saving', async () => {
  render(
    <ChargeCategoryDialog
      open
      onClose={vi.fn()}
      editData={{
        id: 'existing',
        name: 'Old@Category',
        incomeCategoryId: 'category',
      }}
    />
  );
  fireEvent.blur(screen.getByRole('textbox', { name: 'Charge Category Name *' }));
  expect(
    await screen.findByText('Charge Category Name can only contain letters, numbers, and spaces')
  ).toBeVisible();
});
vi.mock('react-redux', () => ({
  useDispatch: () => vi.fn(),
  useSelector: (selector: (state: unknown) => unknown) =>
    selector({
      confirmPopup: { isChanges: false },
      globalState: { currentYear: { id: 'year' } },
      auth: {
        permissions: [
          { name: 'Finance.Settings.ChargeCategory.View', isGranted: true },
          { name: 'Finance.Settings.ChargeCategory.Delete', isGranted: true },
          { name: 'Finance.Fees.Charges.View', isGranted: true },
        ],
      },
    }),
}));
vi.mock('src/redux/finance/chargeCategory', () => ({
  useGetChargeCategoriesQuery: () => ({ data: { items: [] } }),
  usePatchChargeCategoryStatusMutation: vi.fn(),
  usePutChargeCategoryMutation: vi.fn(),
  usePostChargeCategoryMutation: vi.fn(),
  useDeleteChargeCategoryMutation: () => [
    (payload: unknown) => ({ unwrap: () => mocks.remove(payload) }),
    { isLoading: false },
  ],
  useLazyGetChargeCategoryUsageQuery: () => [(id: string) => ({ unwrap: () => mocks.usage(id) })],
}));
vi.mock('src/redux/customQueryAndMutation', () => ({
  default: ({ type }: { type: string }) =>
    type === 'mutation'
      ? [vi.fn(), { isLoading: false }]
      : {
          data: {
            items: [
              {
                id: 'category',
                name: '8th Charge Category',
                isActive: true,
                isAccountingReady: true,
                isApprovalRequired: false,
                incomeCategoryName: 'School income',
                versionNumber: 1,
                description: mocks.categoryDescription,
              },
            ],
          },
          isLoading: false,
        },
}));
vi.mock('src/hooks/use-finance-form-close', () => ({
  useFinanceFormClose: () => ({ handleClose: vi.fn(), confirmation: null }),
}));
vi.mock('src/components/custom-breadcrumbs', () => ({ CustomBreadcrumbs: () => null }));
vi.mock('src/components/customizabaleTable', () => ({
  default: ({ columns, data, getRowAction }: any) => (
    <div>
      {data.map((row: any) => (
        <div key={row.id}>
          <button type="button" onClick={getRowAction?.(row)?.onClick}>
            {row.name}
          </button>
          {columns.find((column: any) => column.id === 'actions').render(null, row)}
        </div>
      ))}
    </div>
  ),
}));
vi.mock('src/components/adaptive-three-dots-actions', () => ({
  default: ({ actions }: any) => (
    <>
      {actions.map((action: any) => (
        <button type="button" key={action.id} onClick={action.onClick}>
          {action.label}
        </button>
      ))}
    </>
  ),
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { success: vi.fn(), error: vi.fn() },
}));

const unused = {
  categoryId: 'category',
  categoryName: '8th Charge Category',
  chargeCount: 0,
  studentAssignmentCount: 0,
  chargeNames: [],
  canDelete: true,
};
const used = {
  ...unused,
  chargeCount: 1,
  studentAssignmentCount: 3,
  chargeNames: ['Test Charge One'],
  canDelete: false,
};

describe('Charge category deletion dependencies', () => {
  beforeEach(() => {
    mocks.usage.mockReset().mockResolvedValue(unused);
    mocks.remove.mockReset().mockResolvedValue({});
    mocks.categoryDescription = 'Charges for extra activities';
  });

  it('opens read-only category details from the row', async () => {
    render(<FinanceChargeCategory />);

    fireEvent.click(screen.getByRole('button', { name: '8th Charge Category' }));

    const dialog = await screen.findByRole('dialog', { name: '8th Charge Category' });
    const rows = Array.from(dialog.querySelectorAll('dl > div'), (row) => [
      row.querySelector('dt')?.textContent,
      row.querySelector('dd')?.textContent,
    ]);
    expect(rows).toEqual([
      ['Status', 'Active'],
      ['Income category', 'School income'],
      ['Approval required', 'No'],
      ['Version', '1'],
      ['Description', 'Charges for extra activities'],
    ]);
    expect(
      within(dialog).getByRole('button', { name: '8th Charge Category information' })
    ).toBeVisible();
    expect(within(dialog).queryByRole('button', { name: 'Delete' })).toBeNull();
    expect(mocks.usage).not.toHaveBeenCalled();
  });

  it('omits a blank description from read-only details', async () => {
    mocks.categoryDescription = '   ';
    render(<FinanceChargeCategory />);
    fireEvent.click(screen.getByRole('button', { name: '8th Charge Category' }));

    const dialog = await screen.findByRole('dialog', { name: '8th Charge Category' });
    expect(within(dialog).queryByText('Description', { exact: true })).not.toBeInTheDocument();
  });

  it('shows archive guidance and charge dependencies in a blocked delete dialog', async () => {
    mocks.usage.mockResolvedValue(used);
    render(<FinanceChargeCategory />);
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete Charge Category?' });
    const relatedCharges = await within(dialog).findByRole('list', { name: 'Related charges' });
    expect(within(relatedCharges).getByRole('listitem')).toHaveTextContent('Test Charge One');
    expect(within(dialog).getByRole('note')).toHaveTextContent(/archiving.*preserves/i);
    const usage = within(dialog).getByRole('list', { name: 'Used in' });
    const [charges, assignments] = within(usage).getAllByRole('listitem');
    expect(within(charges).getByText('Charges')).toBeVisible();
    expect(within(charges).getByText('1')).toBeVisible();
    expect(within(assignments).getByText('Student assignments')).toBeVisible();
    expect(within(assignments).getByText('3')).toBeVisible();
    expect(within(dialog).queryByRole('link', { name: 'Review charges' })).not.toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Delete' })).toBeDisabled();
    expect(mocks.remove).not.toHaveBeenCalled();
    expect(dialog).not.toHaveTextContent('This action cannot be undone');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close dialog' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(mocks.remove).not.toHaveBeenCalled();
  });

  it('shows archive guidance when protected references block deletion without charge records', async () => {
    mocks.usage.mockResolvedValue({ ...unused, canDelete: false, hasProtectedReferences: true });
    render(<FinanceChargeCategory />);
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

    const dialog = await screen.findByRole('dialog', { name: 'Delete Charge Category?' });
    expect(await within(dialog).findByText(/version history or Transport billing/)).toBeVisible();
    expect(within(dialog).getByRole('note')).toHaveTextContent(/archiving.*preserves/i);
    expect(within(dialog).queryByRole('list')).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('link', { name: 'Review charges' })).not.toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Delete' })).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: 'Close dialog' })).toBeEnabled();
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeEnabled();
    expect(mocks.remove).not.toHaveBeenCalled();
  });

  it('requires confirmation and keeps cancellation free of mutations', async () => {
    render(<FinanceChargeCategory />);
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText(/This action cannot be undone/)).toBeVisible();
    expect(mocks.remove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(mocks.remove).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    await screen.findByText(/This action cannot be undone/);
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));
    await waitFor(() =>
      expect(mocks.remove).toHaveBeenCalledExactlyOnceWith({ chargeCategoryId: 'category' })
    );
  });

  it('keeps the same confirmation and disabled Delete while loading and ignores a cancelled check', async () => {
    let resolveFirst!: (value: typeof used) => void;
    const first = new Promise<typeof used>((resolve) => { resolveFirst = resolve; });
    let resolveSecond!: (value: typeof unused) => void;
    const second = new Promise<typeof unused>((resolve) => { resolveSecond = resolve; });
    mocks.usage.mockReturnValueOnce(first).mockReturnValueOnce(second);
    render(<FinanceChargeCategory />);
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    const pending = screen.getByRole('dialog', { name: 'Delete Charge Category?' });
    expect(within(pending).getByRole('status')).toHaveTextContent('Checking charge dependencies');
    expect(within(pending).getByRole('button', { name: 'Delete' })).toBeDisabled();
    fireEvent.click(within(pending).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete Charge Category?' });
    const button = within(dialog).getByRole('button', { name: 'Delete' });
    await act(async () => { resolveSecond(unused); });
    expect(screen.getByRole('dialog', { name: 'Delete Charge Category?' })).toBe(dialog);
    expect(within(dialog).getByText(/This action cannot be undone/)).toBeVisible();
    expect(button).toBeEnabled();
    await act(async () => { resolveFirst(used); });
    expect(button).toBeEnabled();
    expect(dialog).not.toHaveTextContent('Test Charge One');
    expect(mocks.remove).not.toHaveBeenCalled();
  });

  it('blocks deletion while dependency lookup fails and permits retry', async () => {
    mocks.usage.mockRejectedValueOnce({ data: { detail: 'Service unavailable' } });
    render(<FinanceChargeCategory />);
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Unable to check charge dependencies'
    );
    expect(mocks.remove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText(/This action cannot be undone/)).toBeVisible();
  });

  it('rechecks and explains a dependency created after preflight', async () => {
    mocks.usage.mockResolvedValueOnce(unused).mockResolvedValueOnce(used);
    mocks.remove.mockRejectedValue({ data: { error: { code: 'Finance:Charge:010028' } } });
    render(<FinanceChargeCategory />);
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    await screen.findByText(/This action cannot be undone/);
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('Test Charge One')).toBeVisible();
    expect(mocks.usage).toHaveBeenCalledTimes(2);
    expect(mocks.remove).toHaveBeenCalledTimes(1);
  });
});
