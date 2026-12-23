import type { PricingModel as PricingModelRead } from 'src/redux/transport/pricing-model-api';

import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { it, vi, expect, describe, beforeEach } from 'vitest';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { render, screen, within, waitFor, fireEvent } from '@testing-library/react';

import PricingModel from '.';

const api = vi.hoisted(() => ({
  query: vi.fn(),
  lock: vi.fn(),
  unlock: vi.fn(),
  schedule: vi.fn(),
}));
const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));
const router = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock('next/navigation', async (original) => ({
  ...(await original<typeof import('next/navigation')>()),
  useRouter: () => router,
}));

vi.mock('src/redux/transport/pricing-model-api', () => ({
  useGetPricingModelQuery: api.query,
  useLockPricingModelMutation: () => [api.lock, { isLoading: false }],
  useUnlockPricingModelMutation: () => [api.unlock, { isLoading: false }],
  useSchedulePricingModelRateMutation: () => [api.schedule, { isLoading: false }],
}));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: toast,
}));

const available: PricingModelRead = {
  canManage: true,
  isLocked: false,
  academicYearStart: '2026-04-01',
  academicYearEnd: '2027-03-31',
  today: '2026-12-12',
  current: null,
  scheduled: [],
};

function renderPricing(permissions = ['Transport.Settings.FeeConfiguration.Add']) {
  const store = configureStore({
    reducer: () => ({
      auth: { permissions: permissions.map((name) => ({ name, isGranted: true })) },
      globalState: { currentYear: { id: 'year-1', name: '2026–2027' } },
    }),
  });
  return render(
    <Provider store={store}>
      <LocalizationProvider dateAdapter={AdapterDayjs}>
        <PricingModel />
      </LocalizationProvider>
    </Provider>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  api.query.mockReturnValue({ currentData: available });
});

describe('Pricing Model', () => {
  const savedPricing = {
    ...available,
    isLocked: true,
    current: {
      id: 'version-1',
      model: 'SchoolFixed',
      feePeriod: 'Monthly',
      effectiveFrom: available.today,
      amount: 800,
      ratePerKm: null,
    },
  } satisfies PricingModelRead;

  it('returns to transport settings when the pricing form is unchanged', () => {
    renderPricing();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(router.push).toHaveBeenCalledExactlyOnceWith('/transport/settings');
  });

  it('asks before leaving an unsaved pricing change', async () => {
    renderPricing();
    const amount = screen.getByRole('textbox', { name: /fixed amount/i });
    fireEvent.change(amount, { target: { value: '800' } });
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(router.push).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole('button', { name: 'Keep editing' }));
    expect(amount).toHaveValue('800');
    expect(router.push).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Discard changes' }));
    expect(router.push).toHaveBeenCalledExactlyOnceWith('/transport/settings');
    expect(api.lock).not.toHaveBeenCalled();
  });

  it('groups model choices, details, fare preview and the final action into one setup form', () => {
    renderPricing();
    const setup = within(screen.getByRole('region', { name: 'Pricing Setup' }));
    const choices = within(setup.getByRole('region', { name: 'Pricing model selection' }));
    const details = within(setup.getByRole('region', { name: 'Model Details' }));
    const preview = within(setup.getByRole('region', { name: 'Fare Preview' }));
    expect(choices.getAllByRole('radio')).toHaveLength(3);
    fireEvent.mouseDown(details.getByRole('combobox', { name: /fee period/i }));
    fireEvent.click(screen.getByRole('option', { name: 'Monthly' }));
    fireEvent.change(details.getByRole('textbox', { name: /fixed amount/i }), {
      target: { value: '800' },
    });
    expect(preview.getByText('₹800')).toBeVisible();

    fireEvent.click(choices.getByRole('radio', { name: 'Distance-Based' }));
    fireEvent.change(details.getByRole('textbox', { name: /rate per km/i }), {
      target: { value: '40' },
    });
    expect(preview.getByText('₹200')).toBeVisible();

    fireEvent.click(choices.getByRole('radio', { name: 'Stop-Based' }));
    expect(details.queryByRole('textbox', { name: /fixed amount|rate per km/i })).toBeNull();
    expect(preview.getByText('Per stop')).toBeVisible();
    fireEvent.click(choices.getByRole('radio', { name: 'School Fixed' }));
    expect(details.getByRole('textbox', { name: /fixed amount/i })).toHaveValue('800');
    const previewRegion = setup.getByRole('region', { name: 'Fare Preview' });
    const submit = setup.getByRole('button', { name: 'Confirm & Lock' });
    expect(
      previewRegion.compareDocumentPosition(submit) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(api.lock).not.toHaveBeenCalled();
  });

  it('uses the server admin capability and confirms an in-use model before unlocking', async () => {
    api.query.mockReturnValue({
      currentData: { ...savedPricing, canUnlock: true, unlockRequiresWarning: true },
    });
    api.unlock.mockReturnValue({ unwrap: async () => ({ ...savedPricing, isLocked: false }) });
    renderPricing();

    fireEvent.click(screen.getByRole('button', { name: 'Unlock' }));
    const dialog = await screen.findByRole('dialog', { name: 'Unlock Pricing Model?' });
    expect(within(dialog).getByText(/routes or students already use/i)).toBeVisible();
    expect(api.unlock).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(api.unlock).not.toHaveBeenCalled();
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Unlock' }));
    const reopened = await screen.findByRole('dialog', { name: 'Unlock Pricing Model?' });
    fireEvent.click(await within(reopened).findByRole('button', { name: 'Unlock' }));
    await waitFor(() =>
      expect(api.unlock).toHaveBeenCalledWith({
        scope: { academicYearId: 'year-1' },
        body: { expectedVersionId: 'version-1', acknowledgeUsage: true },
      })
    );
  });

  it('asks for confirmation if usage changes since the pricing page loaded', async () => {
    api.query.mockReturnValue({ currentData: { ...savedPricing, canUnlock: true } });
    api.unlock.mockReturnValue({
      unwrap: async () => {
        throw Object.assign(new Error('In use'), {
          status: 409,
          data: { error: { code: 'TR:PricingModel:0011', message: 'In use' } },
        });
      },
    });
    renderPricing();

    fireEvent.click(screen.getByRole('button', { name: 'Unlock' }));
    expect(await screen.findByRole('dialog', { name: 'Unlock Pricing Model?' })).toBeVisible();
    expect(api.unlock).toHaveBeenCalledTimes(1);
    expect(api.unlock).toHaveBeenCalledWith({
      scope: { academicYearId: 'year-1' },
      body: { expectedVersionId: 'version-1', acknowledgeUsage: false },
    });
  });

  it('prefills unlocked pricing for the admin and keeps ordinary pricing editors read-only', () => {
    api.query.mockReturnValue({ currentData: { ...savedPricing, isLocked: false } });
    const staff = renderPricing();
    expect(screen.queryByRole('button', { name: 'Unlock' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Confirm & Lock' })).not.toBeInTheDocument();
    expect(screen.getByText('₹800')).toBeVisible();
    staff.unmount();

    api.query.mockReturnValue({
      currentData: { ...savedPricing, isLocked: false, editId: 'edit-1' },
    });
    renderPricing();
    expect(screen.getByRole('textbox', { name: /fixed amount/i })).toHaveValue('800');
    expect(screen.getByRole('button', { name: 'Confirm & Lock' })).toBeVisible();
  });

  it('uses the global academic year and keeps Stop-Based setup focused on pricing', () => {
    renderPricing();
    expect(api.query).toHaveBeenCalledWith({ academicYearId: 'year-1' }, { skip: false });
    expect(screen.queryByRole('combobox', { name: /academic year/i })).not.toBeInTheDocument();
    expect(screen.getAllByRole('radio')).toHaveLength(3);
    expect(screen.getByRole('radio', { name: 'School Fixed' })).toBeChecked();
    expect(screen.queryByRole('heading', { name: 'Academic Year' })).not.toBeInTheDocument();
    expect(api.lock).not.toHaveBeenCalled();

    const amount = screen.getByRole('textbox', { name: /fixed amount/i });
    const amountLabel = amount.closest('.MuiFormControl-root')?.querySelector('label');
    expect(amountLabel).toHaveAttribute('data-shrink', 'false');
    fireEvent.focus(amount);
    expect(amountLabel).toHaveAttribute('data-shrink', 'true');
    fireEvent.change(amount, { target: { value: '800' } });
    fireEvent.blur(amount);
    expect(amountLabel).toHaveAttribute('data-shrink', 'true');
    fireEvent.change(amount, { target: { value: '' } });
    expect(amountLabel).toHaveAttribute('data-shrink', 'false');

    fireEvent.click(screen.getByRole('radio', { name: 'Stop-Based' }));
    expect(
      screen.queryByRole('textbox', { name: /fixed amount|rate per km/i })
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^Open Stops/ })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Fare Preview' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('validates the rate before confirming and locks the exact year and fare period', async () => {
    api.lock.mockReturnValue({ unwrap: async () => ({ ...available, isLocked: true }) });
    renderPricing();
    fireEvent.click(screen.getByRole('radio', { name: 'Distance-Based' }));
    fireEvent.mouseDown(screen.getByRole('combobox', { name: /fee period/i }));
    fireEvent.click(screen.getByRole('option', { name: 'Monthly' }));
    const actions = screen.getByRole('region', { name: 'Pricing Setup' });
    fireEvent.click(within(actions).getByRole('button', { name: 'Confirm & Lock' }));
    expect(await screen.findByText('Enter a rate per km.')).toBeInTheDocument();
    expect(api.lock).not.toHaveBeenCalled();
    fireEvent.change(screen.getByRole('textbox', { name: /rate per km/i }), {
      target: { value: '40' },
    });
    expect(screen.getByText('₹200')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm & Lock' }));
    const dialog = await screen.findByRole('dialog', { name: 'Lock Pricing Model' });
    expect(within(dialog).getByText(/monthly billing for 2026–2027/i)).toBeVisible();
    expect(api.lock).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Keep Editing' }));
    expect(await screen.findByRole('textbox', { name: /rate per km/i })).toHaveValue('40');
    expect(api.lock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Confirm & Lock' }));
    const reopenedDialog = await screen.findByRole('dialog', { name: 'Lock Pricing Model' });
    fireEvent.click(within(reopenedDialog).getByRole('button', { name: 'Confirm & Lock' }));
    await waitFor(() =>
      expect(api.lock).toHaveBeenCalledWith({
        scope: { academicYearId: 'year-1' },
        body: {
          model: 'DistanceBased',
          feePeriod: 'Monthly',
          effectiveFrom: '2026-12-12',
          ratePerKm: 40,
        },
      })
    );
    expect(toast.success).toHaveBeenCalledWith({ message: 'Pricing model locked.' });
  });

  it.each([
    ['School Fixed', /fixed amount/i, 'Enter an amount greater than zero.'],
    ['Distance-Based', /rate per km/i, 'Enter a rate greater than zero.'],
  ] as const)(
    'preserves invalid %s input and blocks the lock until corrected',
    async (model, label, zeroError) => {
      renderPricing();
      fireEvent.click(screen.getByRole('radio', { name: model }));
      fireEvent.mouseDown(screen.getByRole('combobox', { name: /fee period/i }));
      fireEvent.click(screen.getByRole('option', { name: 'Monthly' }));
      const field = screen.getByRole('textbox', { name: label });
      for (const [value, message] of [
        ['-1', /Enter a valid amount/],
        ['1e2', /Enter a valid amount/],
        ['₹500', /Enter a valid amount/],
        ['0', zeroError],
        ['10000000', /or less\./],
      ] as const) {
        fireEvent.change(field, { target: { value } });
        fireEvent.click(screen.getByRole('button', { name: 'Confirm & Lock' }));
        expect(await screen.findByText(message)).toBeInTheDocument();
        expect(field).toHaveValue(value);
        expect(
          screen.queryByRole('dialog', { name: 'Lock Pricing Model' })
        ).not.toBeInTheDocument();
      }
      fireEvent.change(field, { target: { value: '0.01' } });
      fireEvent.click(screen.getByRole('button', { name: 'Confirm & Lock' }));
      expect(await screen.findByRole('dialog', { name: 'Lock Pricing Model' })).toBeVisible();
      expect(api.lock).not.toHaveBeenCalled();
    }
  );

  it('preserves the model and period when the first price is scheduled, and revises only the amount', async () => {
    const scheduled = {
      model: 'SchoolFixed',
      feePeriod: 'Quarterly',
      effectiveFrom: '2027-01-01',
      amount: 1500,
      ratePerKm: null,
    } as const;
    const locked = { ...available, isLocked: true, scheduled: [scheduled] };
    api.query.mockReturnValue({ currentData: locked });
    api.schedule.mockReturnValue({ unwrap: async () => locked });
    renderPricing();
    expect(screen.getByText('Locked')).toBeInTheDocument();
    expect(screen.getByText('No price is in effect yet.')).toBeInTheDocument();
    expect(screen.getByText('Scheduled')).toBeInTheDocument();
    expect(
      within(screen.getByRole('region', { name: 'Model Details' })).getByText('₹1,500')
    ).toBeVisible();
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Schedule Price Change' }));
    fireEvent.change(screen.getByRole('textbox', { name: /fixed amount/i }), {
      target: { value: '1600' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Schedule' }));
    await waitFor(() =>
      expect(api.schedule).toHaveBeenCalledWith({
        scope: { academicYearId: 'year-1' },
        body: { effectiveFrom: '2027-01-02', amount: 1600 },
      })
    );
    expect(toast.success).toHaveBeenCalledWith({ message: 'Price change scheduled.' });
  });

  it.each([
    ['StopBased', 'Stop-Based', null, null, null],
    ['SchoolFixed', 'School Fixed', 0, null, '₹0'],
    ['DistanceBased', 'Distance-Based', null, 12.5, '₹12.5/km'],
  ] as const)(
    'shows the saved %s model in the same Pricing Setup page without a preview',
    (model, label, amount, ratePerKm, price) => {
      api.query.mockReturnValue({
        currentData: {
          ...available,
          isLocked: true,
          current: { model, feePeriod: 'Monthly', effectiveFrom: '2026-12-12', amount, ratePerKm },
        } satisfies PricingModelRead,
      });
      renderPricing([]);

      expect(
        within(screen.getByRole('region', { name: 'Pricing Setup' })).getByText('Locked')
      ).toBeVisible();
      expect(
        within(screen.getByRole('region', { name: 'Selected Pricing Model' })).getByText(label)
      ).toBeVisible();
      const details = within(screen.getByRole('region', { name: 'Model Details' }));
      expect(details.getByText('Monthly')).toBeVisible();
      expect(details.getByText('12/12/2026')).toBeVisible();
      expect(details.getByText('In Effect')).toBeVisible();
      if (price) expect(details.getByText(price)).toBeVisible();
      expect(screen.queryByRole('heading', { name: 'Fare Preview' })).not.toBeInTheDocument();
      expect(
        screen.queryByRole('button', { name: 'Schedule Price Change' })
      ).not.toBeInTheDocument();
      expect(screen.queryByRole('radio')).not.toBeInTheDocument();
      expect(screen.queryByRole('combobox', { name: /fee period/i })).not.toBeInTheDocument();
    }
  );

  it('shows upcoming prices separately from the active details', () => {
    const current = {
      model: 'SchoolFixed',
      feePeriod: 'Monthly',
      effectiveFrom: '2026-12-12',
      amount: 500,
      ratePerKm: null,
    } as const;
    api.query.mockReturnValue({
      currentData: {
        ...available,
        isLocked: true,
        current,
        scheduled: [{ ...current, effectiveFrom: '2027-01-01', amount: 750 }],
      } satisfies PricingModelRead,
    });
    renderPricing();
    expect(
      within(screen.getByRole('region', { name: 'Model Details' })).getByText('₹500')
    ).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Scheduled Pricing' })).toBeInTheDocument();
    expect(screen.getByText('₹750 / month')).toBeVisible();
  });

  it('hides write actions with read-only permissions', () => {
    renderPricing([]);
    expect(screen.queryByRole('button', { name: 'Confirm & Lock' })).not.toBeInTheDocument();
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
  });

  it('keeps a previously cached academic year out of the new selection', () => {
    api.query.mockReturnValue({ data: available, currentData: undefined, isFetching: true });
    renderPricing();
    expect(screen.getByRole('status', { name: 'Loading pricing model' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Confirm & Lock' })).not.toBeInTheDocument();
  });
});
