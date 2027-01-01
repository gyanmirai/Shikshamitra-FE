import type { PropsWithChildren } from 'react';
import type { DeletionReview } from 'src/types/deletion-review';
import type { TransportSettingDeletionTarget } from 'src/redux/transport/vehicle-management/vehicleSettingsApi';

import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { mockViewport } from 'src/test/mock-viewport';
import { shikshaMitraToast } from 'src/components/toast';
import { it, vi, expect, describe, afterEach, beforeEach } from 'vitest';
import { defaultSettings } from 'src/components/settings/config-settings';
import { guardAcademicContextChange } from 'src/hooks/academic-context-change';
import { act, render, screen, within, waitFor, fireEvent } from '@testing-library/react';

import TransportSettings from './transport-setting-screen';
import VehicleSettingsWorkspace from './vehicle-settings-workspace';

const api = vi.hoisted(() => ({
  vehicleTypes: vi.fn(),
  documents: vi.fn(),
  servicingTypes: vi.fn(),
  add: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
  deletionReview: vi.fn(),
  refetchReview: vi.fn(),
  refetch: vi.fn(),
  seatLayouts: vi.fn(),
  saveLayout: vi.fn(),
}));
const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));

vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));

vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  usePathname: () => '/transport/settings',
  useRouter: () => router,
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

vi.mock('src/redux/transport/vehicle-management/vehicleSettingsApi', () => ({
  useGetVehicleTypesQuery: api.vehicleTypes,
  useGetRequiredVehicleDocumentsQuery: api.documents,
  useGetServiceTypesQuery: api.servicingTypes,
  useAddVehicleTypeMutation: () => [api.add, {}],
  useAddRequiredVehicleDocumentMutation: () => [api.add, {}],
  useAddServiceTypeMutation: () => [api.add, {}],
  useUpdateVehicleTypeMutation: () => [api.update, {}],
  useUpdateRequiredVehicleDocumentMutation: () => [api.update, {}],
  useUpdateServiceTypeMutation: () => [api.update, {}],
  useDeleteVehicleTypeMutation: () => [api.remove, {}],
  useDeleteRequiredVehicleDocumentMutation: () => [api.remove, {}],
  useDeleteServiceTypeMutation: () => [api.remove, {}],
  useGetTransportSettingDeletionReviewQuery: api.deletionReview,
}));
vi.mock('src/redux/transport/seat-layout-api', () => ({
  useGetSeatLayoutsQuery: api.seatLayouts,
  useSaveSeatLayoutMutation: () => [api.saveLayout, {}],
}));

const permissions = [
  'Transport.Settings.VehicleType.View',
  'Transport.Settings.VehicleType.Add',
  'Transport.Settings.VehicleDocument.View',
  'Transport.Settings.VehicleDocument.Add',
  'Transport.Settings.ServicingType.View',
  'Transport.Settings.ServicingType.Add',
];

const oldVehicle = {
  id: 'vehicle-1',
  name: 'Minibus',
  typeName: 'Minibus',
  description: 'School vehicle',
  approxSittingRange: '12-125',
  isActive: false,
  concurrencyStamp: 'version-one',
};

const servicingType = {
  id: 'servicing-1',
  name: 'Regular',
  typeName: 'Regular',
  description: '',
  isActive: false,
};

const vehicleDocument = {
  id: 'document-1',
  name: 'Insurance certificate',
  isActive: true,
  isRequired: false,
};

const theme = createTheme(defaultSettings);

const deletionTargets = {
  'vehicle-type': { name: oldVehicle.name, label: 'Vehicle Type' },
  'vehicle-document': { name: vehicleDocument.name, label: 'Vehicle Document' },
  'servicing-type': { name: servicingType.name, label: 'Servicing Type' },
};

function eligibleDeletion({ id, kind }: TransportSettingDeletionTarget): DeletionReview {
  const metadata = deletionTargets[kind as keyof typeof deletionTargets];
  return {
    target: { id, kind, ...metadata, concurrencyStamp: 'review-stamp' },
    canDelete: true,
    dependencies: [],
    records: [],
  };
}

function setup(ui: React.ReactElement, grants = permissions) {
  const store = configureStore({
    reducer: {
      auth: () => ({
        permissions: grants.map((name) => ({ name, isGranted: true })),
        loading: false,
        permissionsInitialized: true,
      }),
      confirmPopup: () => ({ isChanges: false }),
      globalState: (
        state: { currentYear: { id: string; name: string } } | undefined,
        action: { type: string }
      ) =>
        action.type === 'change-year'
          ? { currentYear: { id: 'year-2', name: '2027-28' } }
          : (state ?? { currentYear: { id: 'year-1', name: '2026-27' } }),
    },
  });
  const wrapper = ({ children }: PropsWithChildren) => (
    <Provider store={store}>
      <ThemeProvider theme={theme}>{children}</ThemeProvider>
    </Provider>
  );
  return { ...render(ui, { wrapper }), store };
}

function setupCatalog(
  kind: 'vehicle' | 'documents' | 'servicing' | 'layouts',
  grants = permissions
) {
  const url = new URL(window.location.href);
  url.searchParams.set('tab', kind);
  window.history.replaceState(null, '', url);
  return setup(<VehicleSettingsWorkspace />, grants);
}

const result = (currentData?: unknown[], overrides = {}) => ({
  data: currentData,
  currentData,
  isFetching: false,
  isError: false,
  refetch: api.refetch,
  ...overrides,
});

function change(label: RegExp, value: string) {
  fireEvent.change(screen.getByRole('textbox', { name: label }), { target: { value } });
}

function submit() {
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
}

beforeEach(() => {
  window.history.replaceState(null, '', '/');
  vi.resetAllMocks();
  api.vehicleTypes.mockReturnValue(result([oldVehicle]));
  api.documents.mockReturnValue(result([vehicleDocument]));
  api.servicingTypes.mockReturnValue(result([]));
  api.add.mockImplementation(() => ({ unwrap: () => Promise.resolve({}) }));
  api.update.mockImplementation(() => ({ unwrap: () => Promise.resolve({}) }));
  api.remove.mockImplementation(() => ({ unwrap: () => Promise.resolve() }));
  api.refetchReview.mockReturnValue({ unwrap: async () => ({}) });
  api.deletionReview.mockImplementation((target: TransportSettingDeletionTarget) => ({
    currentData: eligibleDeletion(target),
    isFetching: false,
    isLoading: false,
    refetch: api.refetchReview,
  }));
  api.seatLayouts.mockReturnValue(result([]));
  api.saveLayout.mockImplementation(() => ({ unwrap: () => Promise.resolve({}) }));
});

afterEach(() => vi.unstubAllGlobals());

describe('Transport Vehicle Settings', () => {
  it.each(['vehicle', 'documents', 'servicing', 'layouts'] as const)(
    'returns to the setup guide from the %s tab',
    (tab) => {
      setupCatalog(tab);
      fireEvent.click(screen.getByRole('button', { name: 'Back' }));
      expect(router.push).toHaveBeenCalledExactlyOnceWith('/transport/setup');
    }
  );

  it('creates a reusable seat layout with a full-width final row and custom seat type', async () => {
    api.vehicleTypes.mockReturnValue(result([{ ...oldVehicle, isActive: true }]));
    setupCatalog('layouts');
    fireEvent.click(screen.getByRole('button', { name: 'Add Seat Layout' }));
    const drawer = screen.getByRole('dialog', { name: 'Add Seat Layout' });
    fireEvent.change(within(drawer).getByRole('textbox', { name: /Layout name/i }), {
      target: { value: 'Mini Bus 25' },
    });
    fireEvent.mouseDown(within(drawer).getByRole('combobox', { name: /Vehicle type/i }));
    fireEvent.click(await screen.findByRole('option', { name: 'Minibus' }));
    fireEvent.click(within(drawer).getByRole('checkbox', { name: 'Full-width last row' }));
    expect(within(drawer).getByRole('spinbutton', { name: /Last row seats/i })).toHaveValue(5);
    expect(await within(drawer).findByText('25 physical seats')).toBeInTheDocument();
    fireEvent.mouseDown(within(drawer).getByRole('combobox', { name: 'Seat type' }));
    fireEvent.click(await screen.findByRole('option', { name: 'Unavailable' }));
    fireEvent.click(within(drawer).getByRole('button', { name: 'Seat 6E, Student seat' }));
    expect(within(drawer).getByText('24 usable')).toBeInTheDocument();
    fireEvent.click(within(drawer).getByRole('button', { name: 'Submit' }));
    await waitFor(() =>
      expect(api.saveLayout).toHaveBeenCalledWith(
        expect.objectContaining({
          academicYearId: 'year-1',
          body: expect.objectContaining({
            name: 'Mini Bus 25',
            vehicleTypeId: oldVehicle.id,
            definition: expect.objectContaining({
              lastRowSeats: 5,
              overrides: [{ row: 6, position: 5, type: 'Unavailable' }],
            }),
          }),
        })
      )
    );
  });
  it.each([
    ['vehicle', 'VehicleType', 'Minibus', 'vehicleTypeId'],
    ['documents', 'VehicleDocument', 'Insurance certificate', 'documentId'],
    ['servicing', 'ServicingType', 'Regular', 'servicingTypeId'],
  ] as const)(
    'submits a confirmed deletion from the %s tab with the Delete grant',
    async (kind, grant, name, idField) => {
      api.servicingTypes.mockReturnValue(result([servicingType]));
      setupCatalog(kind, [
        `Transport.Settings.${grant}.View`,
        `Transport.Settings.${grant}.Delete`,
      ]);
      fireEvent.click(screen.getByRole('button', { name: `Delete ${name}` }));
      expect(api.remove).not.toHaveBeenCalled();
      expect(api.deletionReview).toHaveBeenCalledWith(
        expect.objectContaining({ academicYearId: 'year-1' }),
        { refetchOnMountOrArgChange: true }
      );
      const dialog = screen.getByRole('dialog', { name: /delete/i });
      expect(dialog).toHaveTextContent(
        `Are you sure you want to delete ${name}? This action cannot be undone.`
      );
      fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
      await waitFor(() => expect(dialog).not.toBeInTheDocument());
      expect(api.remove).toHaveBeenCalledWith({
        academicYearId: 'year-1',
        concurrencyStamp: 'review-stamp',
        [idField]: {
          vehicle: oldVehicle.id,
          documents: vehicleDocument.id,
          servicing: servicingType.id,
        }[kind],
      });
    }
  );

  it.each([1280, 390])('keeps all three permitted actions direct at %ipx', (viewport) => {
    mockViewport(viewport);
    const variants = [
      ['vehicle', 'VehicleType', oldVehicle],
      ['servicing', 'ServicingType', servicingType],
    ] as const;
    api.servicingTypes.mockReturnValue(result([servicingType]));
    const { unmount } = setupCatalog(variants[0][0], [
      ...permissions,
      'Transport.Settings.VehicleType.Delete',
    ]);
    const assertActions = (name: string) => {
      const row = screen.getByRole('row', { name: new RegExp(name) });
      expect(
        within(row)
          .getAllByRole('button')
          .map((button) => button.getAttribute('aria-label'))
      ).toEqual([`Edit ${name}`, `Activate ${name}`, `Delete ${name}`]);
    };
    assertActions(oldVehicle.name);
    unmount();
    variants.slice(1).forEach(([kind, grant, row]) => {
      const workspace = setupCatalog(kind, [...permissions, `Transport.Settings.${grant}.Delete`]);
      assertActions(row.name);
      workspace.unmount();
    });
  });

  it.each([
    ['vehicle', 'VehicleType', 'vehicle-type', 'Minibus', 'Vehicle Type'],
    [
      'documents',
      'VehicleDocument',
      'vehicle-document',
      'Insurance certificate',
      'Vehicle Document',
    ],
    ['servicing', 'ServicingType', 'servicing-type', 'Regular', 'Servicing Type'],
  ] as const)(
    'blocks linked %s records before confirmation',
    async (tab, grant, kind, name, label) => {
      const reason = `This ${label.toLowerCase()} is in use.`;
      api.servicingTypes.mockReturnValue(result([servicingType]));
      api.deletionReview.mockImplementation((target: TransportSettingDeletionTarget) => ({
        currentData: {
          ...eligibleDeletion(target),
          canDelete: false,
          blockedReason: reason,
          records: [{ label: 'Vehicle', number: 'BUS-001' }],
        },
        isFetching: false,
        isLoading: false,
        refetch: api.refetchReview,
      }));
      setupCatalog(tab, [...permissions, `Transport.Settings.${grant}.Delete`]);
      fireEvent.click(screen.getByRole('button', { name: `Delete ${name}` }));
      const dialog = screen.getByRole('dialog', { name: `Delete ${label}?` });
      expect(dialog).toHaveTextContent(name);
      expect(dialog).toHaveTextContent(reason);
      expect(within(dialog).getByText('BUS-001')).toBeVisible();
      expect(within(dialog).getByRole('button', { name: 'Delete' })).toBeDisabled();
      expect(api.deletionReview).toHaveBeenCalledWith(
        expect.objectContaining({ kind, academicYearId: 'year-1' }),
        { refetchOnMountOrArgChange: true }
      );
      expect(api.remove).not.toHaveBeenCalled();
      await waitFor(() =>
        expect(shikshaMitraToast.warning).toHaveBeenCalledWith(
          expect.objectContaining({ message: reason })
        )
      );
    }
  );

  it('shows the vehicle type blocker even when the review has no linked record details', () => {
    const reason = 'This vehicle type cannot be deleted because a vehicle or seat layout uses it.';
    api.deletionReview.mockImplementation((target: TransportSettingDeletionTarget) => ({
      currentData: {
        ...eligibleDeletion(target),
        canDelete: false,
        blockedReason: reason,
      },
      isFetching: false,
      isLoading: false,
      refetch: api.refetchReview,
    }));
    setupCatalog('vehicle', [...permissions, 'Transport.Settings.VehicleType.Delete']);
    fireEvent.click(screen.getByRole('button', { name: 'Delete Minibus' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Delete Vehicle Type?' }));
    expect(dialog.getByText(reason)).toBeVisible();
    expect(dialog.getByRole('button', { name: 'Delete' })).toBeDisabled();
    expect(dialog.getByRole('button', { name: 'Cancel' })).toBeEnabled();
    expect(api.remove).not.toHaveBeenCalled();
  });

  it('refreshes the review and retains a vehicle type linked after confirmation was opened', async () => {
    api.remove.mockReturnValue({
      unwrap: () =>
        Promise.reject(
          Object.assign(new Error('Delete rejected'), {
            data: { detail: 'This vehicle type is in use.' },
          })
        ),
    });
    setupCatalog('vehicle', [...permissions, 'Transport.Settings.VehicleType.Delete']);
    fireEvent.click(screen.getByRole('button', { name: 'Delete Minibus' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete Vehicle Type?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
    await waitFor(() =>
      expect(shikshaMitraToast.error).toHaveBeenCalledWith({
        message: 'This vehicle type is in use.',
      })
    );
    expect(api.refetchReview).toHaveBeenCalled();
    const review = await screen.findByRole('dialog', { name: 'Delete Vehicle Type?' });
    fireEvent.click(within(review).getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByRole('row', { name: /Minibus/ })).toBeInTheDocument();
  });
  it('opens the first task with a View grant', async () => {
    setup(<TransportSettings />, ['Transport.Settings.VehicleDocument.View']);
    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith('/transport/settings/vehicle?tab=documents')
    );
  });

  it('shows the four Vehicle Setup tabs and keeps Status filtering in the table', () => {
    setup(<VehicleSettingsWorkspace />);
    expect(screen.getByRole('heading', { name: 'Vehicle Setup' })).toBeInTheDocument();
    const tabs = screen.getByRole('tablist', { name: 'Vehicle setup tasks' });
    expect(within(tabs).getByRole('tab', { name: 'Vehicle Types' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    expect(within(tabs).getByRole('tab', { name: 'Vehicle Documents' })).toHaveAttribute(
      'href',
      '/transport/settings/vehicle?tab=documents'
    );
    expect(
      within(tabs)
        .getAllByRole('tab')
        .map((tab) => tab.textContent)
    ).toEqual(['Vehicle Types', 'Vehicle Documents', 'Servicing Types', 'Seat Layouts']);
    const table = screen
      .getByRole('table', { name: 'Vehicle Types table' })
      .closest<HTMLElement>('#customizable-table-card-transport-settings-vehicle')!;
    const controls = screen.getByRole('group', { name: 'Vehicle Types controls' });
    expect(within(controls).queryByRole('combobox', { name: 'Status' })).not.toBeInTheDocument();
    expect(within(table).getByRole('button', { name: 'Filter Status' })).toBeInTheDocument();
    const createButton = within(controls).getByRole('button', { name: 'Add Vehicle Type' });
    expect(createButton).toHaveTextContent('Vehicle Type');
    expect(createButton).not.toHaveTextContent('Add Vehicle Type');
    expect(controls.closest('.MuiPaper-root')).toContainElement(tabs);
    expect(table).not.toContainElement(controls);
    expect(within(table).getByRole('button', { name: 'Columns' })).toBeInTheDocument();
    expect(within(table).getByRole('button', { name: 'Export' })).toBeInTheDocument();
    expect(within(table).getByRole('button', { name: 'Full screen' })).toBeInTheDocument();
  });

  it('only shows tabs with an exact View grant', () => {
    window.history.replaceState(null, '', '/transport/settings/vehicle?tab=vehicle');
    setup(<VehicleSettingsWorkspace />, [
      'Transport.Settings.VehicleDocument.View',
      'Transport.Settings.VehicleType.Add',
    ]);
    const tabs = screen.getByRole('tablist', { name: 'Vehicle setup tasks' });
    expect(within(tabs).getByRole('tab', { name: 'Vehicle Documents' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    expect(within(tabs).queryByRole('tab', { name: 'Vehicle Types' })).not.toBeInTheDocument();
    expect(api.vehicleTypes).not.toHaveBeenCalled();
  });

  it('floats a field label on focus and keeps it floated when filled', () => {
    setupCatalog('vehicle');
    fireEvent.click(screen.getByRole('button', { name: /add vehicle type/i }));
    const name = screen.getByRole('textbox', { name: /vehicle type name/i });
    expect(screen.getByRole('heading', { name: 'Vehicle Type Details' })).toBeInTheDocument();
    const label = document.querySelector(`label[for="${name.id}"]`);
    expect(label).toHaveAttribute('data-shrink', 'false');
    fireEvent.focus(name);
    expect(label).toHaveAttribute('data-shrink', 'true');
    change(/vehicle type name/i, 'School bus');
    fireEvent.blur(name);
    expect(label).toHaveAttribute('data-shrink', 'true');
  });

  it('keeps Pricing Model reachable when Vehicle Setup permissions are absent', () => {
    setup(<TransportSettings />, ['Transport.Settings.FeeConfiguration.View']);
    expect(screen.getByRole('link', { name: 'Pricing Model' })).toHaveAttribute(
      'href',
      '/transport/settings/feeConfiguration'
    );
    expect(screen.queryByRole('link', { name: 'Fare Rules' })).not.toBeInTheDocument();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('rejects Vehicle Documents with only the catalogue parent or Add grant', () => {
    setupCatalog('documents', [
      'Transport.Settings.VehicleDocument',
      'Transport.Settings.VehicleDocument.Add',
      'Transport.Settings.FuelType.View',
    ]);
    expect(screen.getByRole('heading', { name: 'No permission' })).toBeInTheDocument();
    expect(api.documents).not.toHaveBeenCalled();
  });

  it('keeps the Vehicle Documents tab read-only for a View grant', () => {
    setupCatalog('documents', ['Transport.Settings.VehicleDocument.View']);
    expect(screen.getByText('Insurance certificate')).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Vehicle documents table' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /add vehicle document/i })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /edit insurance certificate/i })
    ).not.toBeInTheDocument();
  });

  it('creates an optional vehicle document from the shared tab card', async () => {
    setupCatalog('documents');
    const controls = screen.getByRole('group', { name: 'Vehicle Documents controls' });
    fireEvent.click(within(controls).getByRole('button', { name: 'Add Vehicle Document' }));
    const form = screen.getByRole('dialog', { name: 'Add Vehicle Document' });
    expect(
      within(form).queryByRole('switch', { name: 'Required document' })
    ).not.toBeInTheDocument();
    await act(async () => {
      fireEvent.change(within(form).getByRole('textbox', { name: /Document name/i }), {
        target: { value: 'Vehicle permit' },
      });
    });
    fireEvent.mouseDown(within(form).getByRole('combobox', { name: /Accepted file formats/i }));
    const pdf = await screen.findByRole('option', { name: 'PDF' });
    await act(async () => {
      fireEvent.click(pdf);
      fireEvent.keyDown(screen.getByRole('listbox'), { key: 'Escape' });
    });
    fireEvent.click(await within(form).findByRole('button', { name: 'Submit' }));
    await waitFor(() =>
      expect(api.add).toHaveBeenCalledWith({
        academicYearId: 'year-1',
        body: {
          name: 'Vehicle permit',
          maxSizeMb: 5,
          acceptedFormats: [4],
          isRequired: false,
          isActive: true,
        },
      })
    );
  });

  it.each(['vehicle', 'documents', 'servicing'] as const)(
    'applies, replaces and clears the Status column filter on the %s tab',
    async (kind) => {
      const catalogs = {
        vehicle: api.vehicleTypes,
        documents: api.documents,
        servicing: api.servicingTypes,
      };
      catalogs[kind].mockReturnValue(
        result([
          { id: 'first', name: 'Available example', isActive: true },
          { id: 'second', name: 'Retired example', isActive: false },
        ])
      );
      setupCatalog(kind);

      const applyStatus = async (label: string) => {
        fireEvent.click(screen.getByRole('button', { name: 'Filter Status' }));
        const filter = screen.getByRole('dialog', { name: 'Filter Status' });
        fireEvent.mouseDown(within(filter).getByRole('combobox', { name: 'Status *' }));
        fireEvent.click(screen.getByRole('option', { name: label }));
        fireEvent.click(within(filter).getByRole('button', { name: 'Apply' }));
      };

      await applyStatus('Active');
      await waitFor(() =>
        expect(screen.queryByRole('rowheader', { name: 'Retired example' })).not.toBeInTheDocument()
      );
      expect(screen.getByRole('rowheader', { name: 'Available example' })).toBeInTheDocument();
      expect(window.location.search).toContain('status=active');

      await applyStatus('Inactive');
      await waitFor(() =>
        expect(
          screen.queryByRole('rowheader', { name: 'Available example' })
        ).not.toBeInTheDocument()
      );
      expect(screen.getByRole('rowheader', { name: 'Retired example' })).toBeInTheDocument();
      expect(window.location.search).toContain('status=inactive');

      fireEvent.click(screen.getByRole('button', { name: 'Clear (1)' }));
      expect(
        await screen.findByRole('rowheader', { name: 'Available example' })
      ).toBeInTheDocument();
      expect(screen.getByRole('rowheader', { name: 'Retired example' })).toBeInTheDocument();
      expect(window.location.search).not.toContain('status=');
    }
  );

  it('focuses a blank required name without sending a save', async () => {
    setupCatalog('vehicle');
    fireEvent.click(screen.getByRole('button', { name: /add vehicle type/i }));
    submit();
    expect(await screen.findByText('Vehicle type name is required.')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('textbox', { name: /vehicle type name/i })).toHaveFocus()
    );
    expect(api.add).not.toHaveBeenCalled();
  });

  it('detects an inactive servicing type as a duplicate regardless of case and outer spaces', async () => {
    api.servicingTypes.mockReturnValue(result([servicingType]));
    setupCatalog('servicing');
    fireEvent.click(screen.getByRole('button', { name: /add servicing type/i }));
    change(/servicing type name/i, ' regular ');
    submit();
    expect(await screen.findByText('Servicing type name already exists.')).toBeInTheDocument();
    expect(api.add).not.toHaveBeenCalled();
  });

  it('retains the legacy seat range and inactive status when editing the description', async () => {
    setupCatalog('vehicle');
    fireEvent.click(screen.getByRole('button', { name: 'Edit Minibus' }));
    change(/description/i, 'Updated description');
    submit();
    await waitFor(() =>
      expect(api.update).toHaveBeenCalledWith({
        vehicleTypeId: 'vehicle-1',
        academicYearId: 'year-1',
        body: {
          name: 'Minibus',
          description: 'Updated description',
          approxSittingRange: '12-125',
          isActive: false,
          concurrencyStamp: 'version-one',
        },
      })
    );
  });

  it('omits the approximate seat range from the vehicle type table and editor', async () => {
    setupCatalog('vehicle');
    expect(screen.queryByText('Approximate seat range')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /add vehicle type/i }));
    expect(screen.queryByLabelText(/min seats/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/max seats/i)).not.toBeInTheDocument();
    change(/vehicle type name/i, 'School van');
    submit();
    await waitFor(() =>
      expect(api.add).toHaveBeenCalledWith(
        expect.objectContaining({
          body: expect.objectContaining({ name: 'School van', approxSittingRange: null }),
        })
      )
    );
  });

  it('keeps entered values when a server duplicate arrives after the list was loaded', async () => {
    api.add.mockImplementation(() => ({
      unwrap: () =>
        Promise.reject(
          Object.assign(new Error('Duplicate name'), {
            status: 403,
            data: { error: { code: 'TR:Setting:030003' } },
          })
        ),
    }));
    setupCatalog('servicing');
    fireEvent.click(screen.getByRole('button', { name: /add servicing type/i }));
    change(/servicing type name/i, 'Major');
    change(/description/i, 'Garage service');
    submit();
    expect(await screen.findByText('Servicing type name already exists.')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: /description/i })).toHaveValue('Garage service');
    expect(api.add).toHaveBeenCalledTimes(1);
  });

  it('requires the latest record before retrying a concurrent edit', async () => {
    api.update.mockImplementationOnce(() => ({
      unwrap: () => Promise.reject(Object.assign(new Error('Conflict'), { status: 409 })),
    }));
    api.refetch.mockResolvedValue({
      data: [
        {
          ...oldVehicle,
          description: 'Their changes',
          isActive: true,
          concurrencyStamp: 'version-two',
        },
      ],
    });
    setupCatalog('vehicle');
    fireEvent.click(screen.getByRole('button', { name: 'Edit Minibus' }));
    change(/description/i, 'My changes');
    submit();
    const reload = await screen.findByRole('button', { name: 'Reload record' });
    expect(screen.getByRole('textbox', { name: /description/i })).toHaveValue('My changes');
    expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
    fireEvent.click(reload);
    await waitFor(() =>
      expect(screen.getByRole('textbox', { name: /description/i })).toHaveValue('Their changes')
    );
    change(/description/i, 'Reviewed changes');
    submit();
    await waitFor(() =>
      expect(api.update).toHaveBeenLastCalledWith(
        expect.objectContaining({
          body: expect.objectContaining({ isActive: true, concurrencyStamp: 'version-two' }),
        })
      )
    );
  });

  it('validates a positive servicing interval and ignores a repeated pending submit', async () => {
    let complete: (value: unknown) => void = () => {};
    api.add.mockImplementation(() => ({
      unwrap: () =>
        new Promise((resolve) => {
          complete = resolve;
        }),
    }));
    setupCatalog('servicing');
    fireEvent.click(screen.getAllByRole('button', { name: /add servicing type/i })[0]);
    change(/servicing type name/i, 'Oil change');
    change(/service interval/i, '1e2');
    submit();
    expect(await screen.findByText('Enter a whole number greater than 0.')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: /service interval/i })).toHaveValue('1e2');
    expect(api.add).not.toHaveBeenCalled();
    change(/service interval/i, '0');
    submit();
    expect(await screen.findByText('Enter a whole number greater than 0.')).toBeInTheDocument();
    change(/service interval/i, '30');
    submit();
    await waitFor(() => expect(api.add).toHaveBeenCalledTimes(1));
    submit();
    expect(api.add).toHaveBeenCalledWith({
      academicYearId: 'year-1',
      body: {
        name: 'Oil change',
        description: null,
        isActive: true,
        defaultServiceIntervalDays: 30,
      },
    });
    expect(api.add).toHaveBeenCalledTimes(1);
    await act(async () => complete({}));
  });

  it('shows a failed servicing type save in a toast and keeps the draft available', async () => {
    api.add.mockImplementationOnce(() => ({
      unwrap: () =>
        Promise.reject(
          Object.assign(new Error('Request failed'), {
            status: 500,
            data: { detail: 'The request failed.' },
          })
        ),
    }));
    setupCatalog('servicing');
    fireEvent.click(screen.getAllByRole('button', { name: /add servicing type/i })[0]);
    change(/servicing type name/i, 'Oil service');
    change(/service interval/i, '30');
    submit();

    await waitFor(() =>
      expect(shikshaMitraToast.error).toHaveBeenCalledWith({ message: 'The request failed.' })
    );
    expect(shikshaMitraToast.error).toHaveBeenCalledTimes(1);
    const dialog = screen.getByRole('dialog', { name: /add servicing type/i });
    expect(within(dialog).queryByText('The request failed.')).not.toBeInTheDocument();
    expect(within(dialog).getByRole('textbox', { name: /servicing type name/i })).toHaveValue(
      'Oil service'
    );
    expect(within(dialog).getByRole('textbox', { name: /service interval/i })).toHaveValue('30');
    expect(within(dialog).getByRole('button', { name: 'Submit' })).toBeEnabled();
  });

  it('puts servicing interval validation from Problem Details beside the field', async () => {
    api.add.mockImplementationOnce(() => ({
      unwrap: () =>
        Promise.reject(
          Object.assign(new Error('Validation failed'), {
            status: 400,
            data: {
              errorCode: 'AbpValidationError',
              errors: {
                'input.DefaultServiceIntervalDays': ['The interval exceeds the supported length.'],
              },
            },
          })
        ),
    }));
    setupCatalog('servicing');
    fireEvent.click(screen.getAllByRole('button', { name: /add servicing type/i })[0]);
    change(/servicing type name/i, 'Oil change');
    change(/service interval/i, '30');
    submit();
    const interval = screen.getByRole('textbox', { name: /service interval/i });
    await waitFor(() => expect(interval).toHaveAttribute('aria-invalid', 'true'));
    expect(interval).toHaveAccessibleDescription(/interval exceeds the supported length/i);
    expect(interval).toHaveValue('30');
  });

  it('confirms a named status change before sending a scoped update', async () => {
    setupCatalog('vehicle');
    fireEvent.click(screen.getByRole('button', { name: 'Activate Minibus' }));
    const dialog = await screen.findByRole('dialog', { name: /activate minibus/i });
    expect(api.update).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Activate' }));
    await waitFor(() =>
      expect(api.update).toHaveBeenCalledWith(
        expect.objectContaining({
          academicYearId: 'year-1',
          body: expect.objectContaining({ isActive: true, concurrencyStamp: 'version-one' }),
        })
      )
    );
  });

  it('removes the previous year rows and offers retry for a current-year failure', async () => {
    api.vehicleTypes.mockImplementation(({ academicYearId }) =>
      academicYearId === 'year-1'
        ? result([oldVehicle])
        : result(undefined, { data: [oldVehicle], isError: true, error: { status: 500 } })
    );
    const { store } = setupCatalog('vehicle');
    expect(screen.getByText('Minibus')).toBeInTheDocument();
    act(() => {
      store.dispatch({ type: 'change-year' });
    });
    expect(screen.queryByText('Minibus')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(api.refetch).toHaveBeenCalledTimes(1);
  });

  it('clamps a deep link to the last matching page using the requested page size', async () => {
    window.history.replaceState(null, '', '/?search=Minibus&page=99&rows=25');
    api.vehicleTypes.mockReturnValue(
      result([
        ...Array.from({ length: 26 }, (_, index) => ({
          ...oldVehicle,
          id: `minibus-${index + 1}`,
          name: `Minibus ${index + 1}`,
        })),
        { ...oldVehicle, id: 'bus', name: 'School coach' },
      ])
    );
    setupCatalog('vehicle');
    expect(await screen.findByRole('rowheader', { name: 'Minibus 26' })).toBeInTheDocument();
    expect(screen.queryByRole('rowheader', { name: 'Minibus 25' })).not.toBeInTheDocument();
    expect(new URLSearchParams(window.location.search).get('page')).toBe('2');
  });

  it('guards an academic-year change while a draft is open', async () => {
    api.servicingTypes.mockImplementation(({ academicYearId }) =>
      result(academicYearId === 'year-1' ? [servicingType] : [])
    );
    const { store } = setupCatalog('servicing');
    fireEvent.click(screen.getByRole('button', { name: /add servicing type/i }));
    change(/servicing type name/i, 'Unsubmitted service');
    const changeYear = () => {
      store.dispatch({ type: 'change-year' });
    };
    act(() => {
      expect(guardAcademicContextChange(changeYear)).toBe(true);
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Keep editing' }));
    expect(await screen.findByRole('textbox', { name: /servicing type name/i })).toHaveValue(
      'Unsubmitted service'
    );
    act(() => {
      expect(guardAcademicContextChange(changeYear)).toBe(true);
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Discard changes' }));
    expect(screen.queryByRole('textbox', { name: /servicing type name/i })).not.toBeInTheDocument();
    expect(screen.queryByText('Regular')).not.toBeInTheDocument();
    expect(api.add).not.toHaveBeenCalled();
  });
});
