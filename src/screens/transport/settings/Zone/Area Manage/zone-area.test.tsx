import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { it, vi, expect, describe, beforeEach } from 'vitest';
import { defaultSettings } from 'src/components/settings/config-settings';
import { render, screen, within, waitFor, fireEvent } from '@testing-library/react';

import ZoneAreaSettingScreen from '.';

const api = vi.hoisted(() => ({
  query: vi.fn(),
  add: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
  refetch: vi.fn(),
  deletionReview: vi.fn(),
}));
const router = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock('next/navigation', async (original) => ({
  ...(await original<typeof import('next/navigation')>()),
  usePathname: () => '/transport/settings/zoneAreaConfiguration',
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => router,
}));
vi.mock('src/redux/transport/vehicle-management/vehicleSettingsApi', () => ({
  vehicleSettingsApi: { util: {} },
  useGetZoneAreaOptionsQuery: api.query,
  useAddZoneAreaOptionsMutation: () => [api.add, {}],
  useUpdateZoneAreaOptionsMutation: () => [api.update, {}],
  useDeleteZoneAreaOptionsMutation: () => [api.remove, {}],
  useGetTransportSettingDeletionReviewQuery: api.deletionReview,
}));

const view = 'Transport.Settings.ZoneAreaConfiguration.View';
const add = 'Transport.Settings.ZoneAreaConfiguration.Add';
const remove = 'Transport.Settings.ZoneAreaConfiguration.Delete';
const existing = { id: 'zone-1', name: 'North Zone', zoneName: 'North Zone', isActive: false };
const eligibleReview = {
  target: {
    id: existing.id,
    kind: 'zone-area',
    name: existing.name,
    label: 'Zone/Area',
    concurrencyStamp: 'review-stamp',
  },
  canDelete: true,
  records: [],
  dependencies: [],
};
const theme = createTheme(defaultSettings);

function setup(grants = [view, add, remove]) {
  const store = configureStore({
    reducer: {
      auth: () => ({ permissions: grants.map((name) => ({ name, isGranted: true })) }),
      confirmPopup: () => ({ isChanges: false }),
      globalState: () => ({ currentYear: { id: 'year-1' } }),
    },
  });
  return render(
    <Provider store={store}>
      <ThemeProvider theme={theme}>
        <ZoneAreaSettingScreen />
      </ThemeProvider>
    </Provider>
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  api.query.mockReturnValue({ data: [existing], currentData: [existing], refetch: api.refetch });
  api.update.mockReturnValue({ unwrap: async () => ({}) });
  api.remove.mockReturnValue({ unwrap: async () => ({}) });
  api.deletionReview.mockReturnValue({ currentData: eligibleReview, refetch: vi.fn() });
});

describe('Zone/Area Configuration', () => {
  it('checks deletion eligibility before submitting a zone deletion', async () => {
    setup([view, remove]);
    fireEvent.click(screen.getByRole('button', { name: 'Delete North Zone' }));
    expect(api.deletionReview).toHaveBeenCalledWith(
      { id: existing.id, kind: 'zone-area', academicYearId: 'year-1' },
      { refetchOnMountOrArgChange: true }
    );
    expect(api.remove).not.toHaveBeenCalled();
    const dialog = screen.getByRole('dialog', { name: 'Delete Zone/Area?' });
    expect(dialog).toHaveTextContent(
      'Are you sure you want to delete North Zone? This action cannot be undone.'
    );
    const confirmation = within(dialog);
    fireEvent.click(confirmation.getByRole('button', { name: 'Delete' }));
    await waitFor(() =>
      expect(api.remove).toHaveBeenCalledExactlyOnceWith({
        zoneAreaId: existing.id,
        academicYearId: 'year-1',
        concurrencyStamp: 'review-stamp',
      })
    );
  });

  it('keeps a zone linked to a saved stop and prevents its deletion', () => {
    api.deletionReview.mockReturnValue({
      currentData: {
        ...eligibleReview,
        canDelete: false,
        blockedReason: 'This zone or area is in use.',
        records: [{ label: 'Stop', number: 'North stop' }],
      },
      refetch: vi.fn(),
    });
    setup([view, remove]);
    fireEvent.click(screen.getByRole('button', { name: 'Delete North Zone' }));
    const review = within(screen.getByRole('dialog', { name: 'Delete Zone/Area?' }));
    expect(review.getByText('This zone or area is in use.')).toBeVisible();
    expect(review.getByText('North stop')).toBeVisible();
    expect(review.getByRole('button', { name: 'Delete' })).toBeDisabled();
    expect(api.remove).not.toHaveBeenCalled();
  });

  it('keeps the sole Add Zone/Area action in the header when the table is empty', () => {
    api.query.mockReturnValue({ currentData: [], refetch: api.refetch });
    setup();
    expect(screen.getByText('No zones or areas yet.')).toBeVisible();
    const addButton = screen.getByRole('button', { name: 'Add Zone/Area' });
    expect(addButton).toHaveTextContent(/^Zone\/Area$/);
    fireEvent.click(addButton);
    expect(screen.getByRole('dialog', { name: 'Add Zone/Area' })).toBeVisible();
  });

  it('returns to transport settings with view-only permissions', () => {
    setup([view]);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(router.push).toHaveBeenCalledExactlyOnceWith('/transport/settings');
  });

  it('shows status and keeps write actions out of a view-only table', () => {
    setup([view]);
    expect(screen.getByText('Inactive')).toBeVisible();
    expect(screen.queryByRole('button', { name: /add zone\/area/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit North Zone' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete North Zone' })).not.toBeInTheDocument();
  });

  it('preserves inactive status when editing a zone', async () => {
    setup();
    fireEvent.click(screen.getByRole('button', { name: 'Edit North Zone' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit Zone/Area' });
    const description = within(dialog).getByRole('textbox', { name: /description/i });
    fireEvent.change(description, { target: { value: 'North of campus' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Update' }));
    await waitFor(() =>
      expect(api.update).toHaveBeenCalledWith({
        zoneAreaId: 'zone-1',
        academicYearId: 'year-1',
        body: { name: 'North Zone', description: 'North of campus', isActive: false },
      })
    );
  });

  it('preserves punctuation, capitalization and non-English zone names', async () => {
    setup();
    fireEvent.click(screen.getByRole('button', { name: 'Edit North Zone' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit Zone/Area' });
    const name = within(dialog).getByRole('textbox', { name: /zone\/area name/i });
    const value = '北 Zone (West) & North-East';
    fireEvent.change(name, { target: { value } });
    expect(name).toHaveValue(value);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Update' }));
    await waitFor(() =>
      expect(api.update).toHaveBeenCalledWith(
        expect.objectContaining({ body: expect.objectContaining({ name: value }) })
      )
    );
  });

  it('rejects a case or hyphen variant of an existing zone name', async () => {
    setup();
    fireEvent.click(screen.getByRole('button', { name: /add zone\/area/i }));
    const dialog = await screen.findByRole('dialog', { name: 'Add Zone/Area' });
    const name = within(dialog).getByRole('textbox', { name: /zone\/area name/i });
    fireEvent.change(name, { target: { value: 'NORTH-ZONE' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Submit' }));
    expect(
      await within(dialog).findByText('A zone or area with this name already exists.')
    ).toBeVisible();
    expect(name).toHaveValue('NORTH-ZONE');
    expect(api.add).not.toHaveBeenCalled();
  });

  it('offers Retry for a failed load', () => {
    api.query.mockReturnValue({ isError: true, error: { status: 500 }, refetch: api.refetch });
    setup();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(api.refetch).toHaveBeenCalledOnce();
  });

  it('shows a duplicate name on the field and leaves the edit draft open', async () => {
    api.update.mockReturnValue({
      unwrap: async () => {
        throw Object.assign(new Error('Duplicate zone or area.'), {
          response: { data: { error: { code: 'TR:Fee:090001' } } },
        });
      },
    });
    setup();
    fireEvent.click(screen.getByRole('button', { name: 'Edit North Zone' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit Zone/Area' });
    const name = within(dialog).getByRole('textbox', { name: /zone\/area name/i });
    fireEvent.change(name, { target: { value: 'East Zone' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Update' }));
    expect(
      await within(dialog).findByText('A zone or area with this name already exists.')
    ).toBeVisible();
    expect(name).toHaveValue('East Zone');
  });
});
