import type { ReactNode } from 'react';

import { vi, it, expect, describe, beforeEach } from 'vitest';
import { render, screen, within, waitFor, fireEvent } from '@testing-library/react';

import { ChargeCategoryDialog } from './ChargeCategory';

const mocks = vi.hoisted(() => ({
  save: vi.fn(),
  close: vi.fn(),
  routing: null as Record<string, unknown> | null,
  versionImpact: {
    usageAreas: ['Student charges'],
    updatableTransportConfigurationCount: 0,
    updatableStudentChargeCount: 0,
    existingUsesToken: null as string | null,
  },
}));

vi.mock('react-redux', async (original) => ({
  ...(await original<typeof import('react-redux')>()),
  useSelector: (selector: (state: unknown) => unknown) =>
    selector({ globalState: { currentYear: { id: 'year' } } }),
}));
vi.mock('src/redux/customQueryAndMutation', () => ({
  default: ({ type, params }: { type: string; params?: { operation?: string } }) =>
    type === 'mutation'
      ? [(payload: unknown) => ({ unwrap: () => mocks.save(payload) }), { isLoading: false }]
      : params?.operation === 'charge-category' && mocks.routing
        ? mocks.routing
        : { data: { items: [] }, isLoading: false },
}));
vi.mock('src/components/back-popup-check/BackPopUpCheck', () => ({
  BackPopUpChecked: ({ children }: { children: ReactNode }) => children,
}));
vi.mock('src/components/customDialog', () => ({
  default: ({ children, title }: { children: ReactNode; title: string }) => (
    <div role="dialog" aria-label={title}>
      {children}
    </div>
  ),
  DialogScrollContent: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock('src/components/custom-select', () => ({
  default: ({ value, onChange }: { value: string; onChange: (value: string) => void }) => (
    <select
      aria-label="Income Category"
      value={value}
      onChange={(event) => onChange(event.target.value)}
    >
      <option value="">Select</option>
      <option value="income">Income</option>
    </select>
  ),
}));
vi.mock('src/components/shaking-text-field', () => ({
  default: ({ children }: { children: ReactNode }) => children,
}));
vi.mock('src/screens/finance/components/FinancePrerequisiteState', () => ({
  default: ({ requirements, onRefresh }: any) => (
    <div role="status">
      {requirements.map((item: any) => item.key).join(',')}
      <button type="button" onClick={onRefresh}>
        Refresh setup
      </button>
    </div>
  ),
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/redux/finance/chargeCategory', async (importOriginal) => ({
  ...(await importOriginal<typeof import('src/redux/finance/chargeCategory')>()),
  useGetChargeCategoryVersionImpactQuery: () => ({
    currentData: mocks.versionImpact,
  }),
}));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { success: vi.fn(), error: vi.fn() },
}));

describe('Charge category approval configuration', () => {
  beforeEach(() => {
    mocks.save.mockReset().mockResolvedValue({});
    mocks.close.mockReset();
    mocks.routing = null;
    mocks.versionImpact = {
      usageAreas: ['Student charges'],
      updatableTransportConfigurationCount: 0,
      updatableStudentChargeCount: 0,
      existingUsesToken: null,
    };
  });

  it('replaces a resolved empty routing form while retaining Cancel and disabled Submit', () => {
    const refetch = vi.fn();
    mocks.routing = { currentData: { items: [] }, data: { items: [] }, refetch };
    render(<ChargeCategoryDialog open onClose={mocks.close} />);
    expect(screen.getByRole('status')).toHaveTextContent('income-category');
    expect(screen.queryByRole('textbox', { name: 'Charge Category Name *' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Refresh setup' }));
    expect(refetch).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(mocks.close).toHaveBeenCalledWith(null, false);
    expect(mocks.save).not.toHaveBeenCalled();
  });
  it.each(['isLoading', 'isFetching', 'isError', 'isUninitialized'])(
    'does not replace the form during %s',
    (state) => {
      mocks.routing = { currentData: { items: [] }, [state]: true };
      render(<ChargeCategoryDialog open onClose={mocks.close} />);
      expect(screen.getByRole('textbox', { name: 'Charge Category Name *' })).toBeVisible();
      expect(screen.queryByRole('status')).toBeNull();
    }
  );
  it('preserves stored income mappings when no current category remains', () => {
    mocks.routing = { currentData: { items: [] } };
    render(
      <ChargeCategoryDialog
        open
        onClose={mocks.close}
        editData={{
          id: 'saved',
          name: 'Old Charge',
          incomeCategoryId: 'historical',
          isUsedInDownstream: true,
        }}
      />
    );
    expect(screen.getByRole('textbox', { name: 'Charge Category Name *' })).toHaveValue(
      'Old Charge'
    );
    expect(screen.getByRole('button', { name: 'Update' })).toBeEnabled();
  });
  it('refreshes on return and retains edited values across a setup transition', () => {
    const refetch = vi.fn();
    mocks.routing = { currentData: { items: [{ id: 'income' }] }, refetch };
    const view = render(<ChargeCategoryDialog open onClose={mocks.close} />);
    fireEvent.change(screen.getByRole('textbox', { name: 'Charge Category Name *' }), {
      target: { value: 'Unsaved' },
    });
    fireEvent(window, new Event('blur'));
    fireEvent(window, new Event('focus'));
    expect(refetch).toHaveBeenCalledOnce();
    mocks.routing = { currentData: { items: [] }, refetch };
    view.rerender(<ChargeCategoryDialog open onClose={mocks.close} />);
    expect(screen.getByRole('status')).toHaveTextContent('income-category');
    mocks.routing = { currentData: { items: [{ id: 'income' }] }, refetch };
    view.rerender(<ChargeCategoryDialog open onClose={mocks.close} />);
    expect(screen.getByRole('textbox', { name: 'Charge Category Name *' })).toHaveValue('Unsaved');
  });
  it('defaults approval on and submits the selected false value for a new category', async () => {
    render(<ChargeCategoryDialog open onClose={mocks.close} />);
    const toggle = screen.getByRole('switch', { name: 'Approval Required' });
    expect(toggle).toBeChecked();
    fireEvent.click(toggle);
    fireEvent.change(screen.getByRole('textbox', { name: 'Charge Category Name *' }), {
      target: { value: 'Test Charge' },
    });
    fireEvent.change(screen.getByRole('combobox', { name: 'Income Category' }), {
      target: { value: 'income' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    await waitFor(() =>
      expect(mocks.save).toHaveBeenCalledWith(
        expect.objectContaining({
          academicYearId: 'year',
          body: expect.objectContaining({ isApprovalRequired: false }),
        })
      )
    );
  });

  it('preserves an existing false value when editing and allows enabling approval', async () => {
    render(
      <ChargeCategoryDialog
        open
        onClose={mocks.close}
        editData={{
          id: 'category',
          name: 'Test Charge',
          incomeCategoryId: 'income',
          isApprovalRequired: false,
        }}
      />
    );
    const toggle = screen.getByRole('switch', { name: 'Approval Required' });
    expect(toggle).not.toBeChecked();
    fireEvent.click(toggle);
    fireEvent.click(screen.getByRole('button', { name: 'Update' }));
    await screen.findByRole('button', { name: 'Create version for future use' });
    expect(screen.getByText('Student charges')).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Create version and update existing uses' })
    ).toBeDisabled();
    expect(mocks.save).not.toHaveBeenCalled();

    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(toggle).toBeChecked();
    expect(mocks.save).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Update' }));
    await screen.findByRole('dialog');
    fireEvent.click(screen.getByRole('button', { name: 'Create version for future use' }));
    await waitFor(() =>
      expect(mocks.save).toHaveBeenCalledWith(
        expect.objectContaining({
          chargeCategoryId: 'category',
          body: expect.objectContaining({ isApprovalRequired: true }),
        })
      )
    );
  });

  it.each([
    {
      usage: '1 published Transport fee configuration',
      transportCount: 1,
      studentCount: 0,
      reasonTarget: 'published uses',
      copy: 'Updates 1 published Transport fee configuration for future billing.',
    },
    {
      usage: 'Student charges',
      transportCount: 0,
      studentCount: 2,
      reasonTarget: 'existing uses',
      copy: 'Shows the new category name on 2 student charges.',
    },
  ])(
    'requires a reason and submits the scoped impact for $usage',
    async ({ usage, transportCount, studentCount, reasonTarget, copy }) => {
      mocks.versionImpact = {
        usageAreas: [usage],
        updatableTransportConfigurationCount: transportCount,
        updatableStudentChargeCount: studentCount,
        existingUsesToken: 'scope-token',
      };
      render(
        <ChargeCategoryDialog
          open
          onClose={mocks.close}
          editData={{ id: 'category', name: 'Bus Fee', incomeCategoryId: 'income' }}
        />
      );
      fireEvent.click(screen.getByRole('button', { name: 'Update' }));
      const dialog = await screen.findByRole('dialog');
      expect(within(dialog).getByText(usage)).toBeVisible();
      expect(within(dialog).queryByText(copy, { exact: false })).not.toBeInTheDocument();
      const apply = within(dialog).getByRole('button', {
        name: 'Create version and update existing uses',
      });
      fireEvent.click(apply);
      expect(mocks.save).not.toHaveBeenCalled();
      fireEvent.change(
        within(dialog).getByRole('textbox', { name: `Reason for updating ${reasonTarget}` }),
        {
          target: { value: ' Apply approved revision ' },
        }
      );
      fireEvent.click(apply);
      await waitFor(() =>
        expect(mocks.save).toHaveBeenCalledWith(
          expect.objectContaining({
            chargeCategoryId: 'category',
            body: expect.objectContaining({
              updateExistingUses: true,
              expectedExistingUseCount: transportCount + studentCount,
              existingUsesToken: 'scope-token',
              changeReason: 'Apply approved revision',
            }),
          })
        )
      );
    }
  );

  it('keeps edited values while the parent decides whether to discard them', () => {
    render(<ChargeCategoryDialog open onClose={mocks.close} />);
    const name = screen.getByRole('textbox', { name: 'Charge Category Name *' });
    fireEvent.change(name, { target: { value: 'Unsaved Category' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(mocks.close).toHaveBeenCalledWith(null, false);
    expect(name).toHaveValue('Unsaved Category');
  });
});
