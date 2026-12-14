import type { PricingModel as PricingModelRead } from 'src/redux/transport/pricing-model-api';

import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { it, vi, expect, describe, beforeEach } from 'vitest';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { render, screen, within, waitFor, fireEvent } from '@testing-library/react';

import PricingModel from '.';

const api = vi.hoisted(() => ({ query: vi.fn(), lock: vi.fn(), schedule: vi.fn() }));
const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));

vi.mock('src/redux/transport/pricing-model-api', () => ({
  useGetPricingModelQuery: api.query,
  useLockPricingModelMutation: () => [api.lock, { isLoading: false }],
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

function renderPricing(
  permissions = [
    'Transport.Settings.FeeConfiguration.Add',
    'ShikshaMitra.Module.Transport.RouteManagement.View',
  ]
) {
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
  it('uses the global academic year and puts Stop-Based setup in Assign Stops', async () => {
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
    const routes = await screen.findByRole('link', { name: /^Open Routes/ });
    expect(routes).toHaveAttribute('href', '/transport/routeManagement');
    expect(routes).toHaveAttribute('target', '_blank');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    const instructions = screen.getByText(
      'Enter the amount for each stop in the route’s Assign Stops step.'
    );
    expect(instructions.parentElement).toContainElement(routes);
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
