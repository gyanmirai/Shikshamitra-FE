import React from 'react';
import { createPortal } from 'react-dom';
import { it, vi, expect, beforeEach } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import userEvent from '@testing-library/user-event';
import { createTheme } from 'src/theme/create-theme';
import { defaultSettings } from 'src/components/settings/config-settings';
import {
  act,
  render,
  screen,
  within,
  waitFor,
  cleanup,
  fireEvent,
  waitForElementToBeRemoved,
} from '@testing-library/react';

import { structureCandidate, unchangedRevisionFeeHeadsError } from './feeStructureModel';
import FeeStructureWorkspaceCard from './Components/FeeStructureWorkspaceCard';

const state = vi.hoisted(() => ({
  lookups: {} as any,
  mutate: vi.fn(),
  policyToast: vi.fn(),
  errorToast: vi.fn(),
  mobile: false,
  publishing: false,
}));
vi.mock('react-redux', () => ({
  useSelector: (select: any) => select({ auth: { permissions: [] } }),
}));
vi.mock('src/hooks/use-responsive', () => ({
  useResponsive: (query: string, breakpoint: string) =>
    state.mobile && query === 'down' && breakpoint === 'sm',
}));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { success: state.policyToast, error: state.errorToast },
}));
vi.mock('./hooks/useFeeStructureLookups', () => ({ default: () => state.lookups }));
vi.mock('src/redux/customQueryAndMutation', () => ({
  default: ({ currentQueryAndMutation }: { currentQueryAndMutation: { name: string } }) => [
    state.mutate,
    { isLoading: currentQueryAndMutation.name === 'publishStructure' && state.publishing },
  ],
}));
vi.mock('src/redux/finance/feeStructureWorkspace', () => ({
  useGetStructureTermScheduleQuery: vi.fn(),
  useSaveStructureDraftMutation: vi.fn(),
  usePreviewStructureMutation: vi.fn(),
  usePublishStructureMutation: function publishStructure() {},
  useReviseStructureMutation: vi.fn(),
}));
vi.mock('src/redux/finance/financeFeeStructure', () => ({
  useDeleteClassWiseFeeStructureMutation: vi.fn(),
}));
vi.mock('./Components/StructureScheduleDialog', () => ({ default: () => null }));
vi.mock('src/screens/finance/policies/components/CollectionPolicyDrawer', () => ({
  default: ({ academicYearId, onClose }: { academicYearId: string; onClose: () => void }) => (
    <div role="dialog" aria-label="Create Collection Policy">
      <span>{academicYearId}</span>
      <button type="button" onClick={onClose}>Close policy form</button>
    </div>
  ),
}));
vi.mock('src/screens/finance/policies/components/RefundPolicyDrawer', () => ({
  default: ({ onClose }: { onClose: () => void }) => (
    <div role="dialog" aria-label="Create Refund Policy">
      <button type="button" onClick={onClose}>Close policy form</button>
    </div>
  ),
}));
vi.mock('src/screens/finance/policies/components/ProrationPolicyDrawer', () => ({
  default: ({ onClose }: { onClose: () => void }) => (
    <div role="dialog" aria-label="Create Proration Policy">
      <button type="button" onClick={onClose}>Close policy form</button>
    </div>
  ),
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => <svg aria-hidden="true" /> }));
vi.mock('src/components/iconify/iconify', () => ({ Iconify: () => <svg aria-hidden="true" /> }));
// Keep these tests focused on the editor's row interactions and request gating.
vi.mock('src/components/customizabaleTable', () => ({
  default: ({ data, columns }: any) => (
    <div>
      {columns.map((column: any) => (
        <div role="columnheader" key={column.id}>
          {column.label}
        </div>
      ))}
      {data.map((row: any) => (
        <div key={row._id}>
          {columns.map((column: any) => (
            <div key={column.id}>
              {column.render ? column.render(row[column.id] ?? '-', row) : row[column.id]}
            </div>
          ))}
        </div>
      ))}
    </div>
  ),
}));
vi.mock('src/components/adaptive-three-dots-actions', () => ({
  default: ({ actions }: any) => (
    <div>
      {actions.map((action: any) => (
        <button key={action.id} type="button" disabled={action.disabled} onClick={action.onClick}>
          {action.label}
        </button>
      ))}
    </div>
  ),
}));
vi.mock('src/components/customDialog', () => ({
  default: ({ title, children, handleClose, disableClose }: any) =>
    createPortal(
      <div role="dialog" aria-label={title}>
        <h2>{title}</h2>
        <button type="button" disabled={disableClose} onClick={handleClose}>
          Close
        </button>
        {children}
      </div>,
      document.body
    ),
  DialogScrollContent: ({ children }: any) => <div>{children}</div>,
}));

const term = {
  id: 'monthly',
  versionId: 'monthly-v1',
  name: 'Monthly',
  versionNumber: 1,
  isDefault: true,
  isCurrent: true,
  demandGenerationRule: '',
  installments: [],
};
// Row/editor tests do not resolve the separate policy catalog unless they supply one.
const catalog = { items: [], ready: false, loading: false, error: false, retry: vi.fn() };
const prorationDefault = {
  family: 'proration',
  id: 'school-proration',
  versionId: 'school-proration-v2',
  name: 'School Proration',
  versionNumber: 2,
  isCurrent: true,
  isDefault: true,
};
const initialData = {
  name: '',
  classId: 'class',
  feeStructureMetaDataId: 'metadata',
  feeHeads: [],
  status: 1,
};
const theme = createTheme(defaultSettings);
const ui = (
  record?: any,
  isActive = true,
  persistedStructures?: { id: string; name: string; revisionRootId?: string }[],
  onPublished?: (name: string) => void
) => (
  <ThemeProvider theme={theme}>
    <FeeStructureWorkspaceCard
      index={0}
      initialData={{ ...initialData, record }}
      isActive={isActive}
      persistedStructures={persistedStructures}
      onPublished={onPublished}
    />
  </ThemeProvider>
);

beforeEach(() => {
  cleanup();
  window.localStorage.clear();
  state.mutate.mockReset();
  state.policyToast.mockReset();
  state.errorToast.mockReset();
  state.mobile = false;
  state.publishing = false;
  state.lookups = {
    settings: {
      academicYearId: 'year',
      boardId: 'board',
      className: 'Class 1',
      academicYearName: '2026-27',
      heads: [{ id: 'tuition', name: 'Tuition' }],
      terms: [term],
      policies: [],
      permissions: { add: true, edit: true, termsRead: true, headsRead: true },
    },
    context: { isLoading: false, isFetching: false, isError: false },
    heads: { isFetching: false, isError: false },
    terms: { ...catalog },
    catalogs: { collection: catalog, refund: catalog, proration: catalog },
    termDetail: {},
  };
});

async function addHead() {
  fireEvent.click(screen.getByRole('button', { name: 'Fee Head' }));
  fireEvent.mouseDown(screen.getByRole('combobox', { name: /Fee head/ }));
  fireEvent.click(await screen.findByRole('option', { name: 'Tuition' }));
  expect(screen.queryByRole('button', { name: 'Add Head' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Edit Fee Head' })).toBeNull();
}

async function addValidHead() {
  await addHead();
  const dialog = screen.getByRole('dialog', { name: 'Add Fee Head' });
  fireEvent.change(within(dialog).getByRole('textbox', { name: /Annual amount/ }), {
    target: { value: '500' },
  });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
  await screen.findByRole('button', { name: 'Edit Tuition' });
}

it('stores a fixed monthly amount separately from the term total', async () => {
  state.lookups.settings.terms = [
    {
      ...term,
      installments: [
        { sequence: 1, coverageStartDate: '2026-04-01', coverageEndDate: '2026-04-30' },
        { sequence: 2, coverageStartDate: '2026-05-01', coverageEndDate: '2026-05-31' },
      ],
    },
  ];
  render(ui());
  await addHead();
  const dialog = within(screen.getByRole('dialog', { name: 'Add Fee Head' }));
  fireEvent.click(dialog.getByLabelText('Charge per month'));
  fireEvent.change(dialog.getByRole('textbox', { name: /Monthly amount/ }), {
    target: { value: '5000' },
  });
  fireEvent.click(dialog.getByRole('button', { name: 'Save' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Edit Tuition' }));
  expect(screen.getByRole('textbox', { name: /Monthly amount/ })).toHaveValue('₹ 5,000');
  expect(screen.getByRole('group', { name: 'Annual amount for Tuition' })).toHaveTextContent(
    '10,000'
  );
});

async function chooseCollection(name: string) {
  fireEvent.click(screen.getByRole('button', { name: /^(Select|Change) Collection Policy$/ }));
  fireEvent.click(await screen.findByRole('button', { name: `Select ${name} version 1` }));
}

it('saves the sole current proration default after the catalog loads', async () => {
  Object.assign(state.lookups.settings.permissions, { proration: true, prorationRead: true });
  state.lookups.catalogs.proration = { ...catalog, loading: true };
  const view = render(ui());
  fireEvent.change(screen.getByRole('textbox', { name: /Structure name/i }), {
    target: { value: 'Annual fees' },
  });
  await addValidHead();
  fireEvent.click(screen.getByRole('button', { name: 'Step 2: Policies' }));

  const policy = within(screen.getByRole('group', { name: 'Proration Policy' }));

  state.lookups.settings = { ...state.lookups.settings, policies: [prorationDefault] };
  state.lookups.catalogs = { ...state.lookups.catalogs, proration: { ...catalog, ready: true } };
  view.rerender(ui());
  expect(policy.getByText('School Proration')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Use academic-year default' })).toBeNull();

  state.mutate.mockImplementation(({ standardFeeStructures }) => ({
    unwrap: async () => ({ ...standardFeeStructures, id: 'saved', status: 1 }),
  }));
  fireEvent.click(screen.getByRole('button', { name: 'Draft' }));
  await waitFor(() => expect(state.mutate).toHaveBeenCalledTimes(1));
  expect(state.mutate.mock.calls[0][0].standardFeeStructures).toMatchObject({
    prorationPolicyId: 'school-proration',
    prorationPolicyVersionId: 'school-proration-v2',
  });
});

it('retains the unsaved name when suspending and resuming an editor without saving', async () => {
  const view = render(ui());
  fireEvent.change(screen.getByRole('textbox', { name: /Structure name/i }), {
    target: { value: 'Annual fees draft' },
  });
  await waitFor(() =>
    expect(screen.getByRole('textbox', { name: /Structure name/i })).toHaveValue(
      'Annual fees draft'
    )
  );
  view.rerender(ui(undefined, false));
  expect(screen.queryByRole('textbox', { name: /Structure name/i })).toBeNull();
  view.rerender(ui());
  expect(screen.getByRole('textbox', { name: /Structure name/i })).toHaveValue('Annual fees draft');
  expect(state.mutate).not.toHaveBeenCalled();
});

it('groups fee heads by non-selectable categories and searches both category and head names', async () => {
  state.lookups.settings.heads = [
    { id: 'sports', name: 'Sports', categoryName: 'Activities' },
    { id: 'bus-tuition', name: 'Tuition', categoryName: 'Transport' },
    { id: 'tuition', name: 'Tuition', categoryName: 'Academic' },
    { id: 'lab', name: 'Laboratory', categoryName: 'Academic' },
  ];
  render(ui());
  fireEvent.click(screen.getByRole('button', { name: 'Fee Head' }));
  fireEvent.mouseDown(screen.getByRole('combobox', { name: /Fee head/ }));
  const list = await screen.findByRole('listbox');
  expect(within(list).getByText('Academic')).toBeVisible();
  expect(within(list).queryByRole('option', { name: 'Academic' })).toBeNull();
  expect(within(list).getByRole('option', { name: 'Tuition · Academic' })).toBeVisible();
  expect(within(list).getByRole('option', { name: 'Tuition · Transport' })).toBeVisible();
  expect(within(list).getAllByRole('option').map((option) => option.textContent)).toEqual([
    'Tuition · Academic',
    'Laboratory',
    'Sports',
    'Tuition · Transport',
  ]);
  const search = screen.getByRole('combobox', { name: /Fee head/ });
  fireEvent.focus(search);
  fireEvent.change(search, { target: { value: 'academic' } });
  await waitFor(() => expect(within(list).getAllByRole('option')).toHaveLength(2));
  expect(within(list).queryByText('Sports')).toBeNull();
  fireEvent.change(search, { target: { value: 'laboratory' } });
  await waitFor(() => expect(within(list).getAllByRole('option')).toHaveLength(1));
  fireEvent.click(within(list).getByRole('option', { name: 'Laboratory' }));
  expect(screen.getByRole('combobox', { name: /Fee head/ })).toHaveValue('Laboratory');
});

it('requires a payment frequency for every head and has no admission collection option', async () => {
  state.lookups.settings.terms = [];
  render(ui());
  await addHead();
  const dialog = screen.getByRole('dialog', { name: 'Add Fee Head' });
  fireEvent.change(within(dialog).getByRole('textbox', { name: /Annual amount/ }), {
    target: { value: '500' },
  });
  expect(within(dialog).queryByRole('switch', { name: 'Collect at admission' })).toBeNull();
  expect(within(dialog).getByRole('combobox', { name: /Payment frequency/ })).toBeVisible();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
  expect(await within(dialog).findByText('Select a published payment frequency.')).toBeVisible();
  expect(screen.getByRole('dialog', { name: 'Add Fee Head' })).toBeVisible();
  expect(state.mutate).not.toHaveBeenCalled();
});

it('keeps Policies pending when creating a structure and first opening that step', async () => {
  render(ui());
  await addValidHead();
  const policies = screen.getByRole('button', { name: /^Step 2: Policies$/i });
  expect(policies).not.toHaveAttribute('aria-invalid', 'true');
  fireEvent.click(policies);
  expect(policies).toHaveAttribute('aria-current', 'step');
  expect(policies).not.toHaveAttribute('aria-invalid', 'true');
  expect(screen.getByRole('button', { name: 'Review & Continue' })).toBeDisabled();
  expect(state.mutate).not.toHaveBeenCalled();
});

it('keeps missing policy setup guidance visible without marking the new Policies step invalid', async () => {
  state.lookups.catalogs.collection = { ...catalog, ready: true };
  Object.assign(state.lookups.settings.permissions, { collection: true, collectionRead: true });
  render(ui());
  await addValidHead();
  fireEvent.click(screen.getByRole('button', { name: /^Step 2: Policies$/i }));
  expect(screen.getByRole('button', { name: 'Create Collection Policy' })).toBeVisible();
  expect(screen.getByRole('button', { name: /^Step 2: Policies$/i })).not.toHaveAttribute(
    'aria-invalid',
    'true'
  );
  expect(screen.getByRole('button', { name: 'Review & Continue' })).toBeDisabled();
  expect(state.mutate).not.toHaveBeenCalled();
});

it('blocks Next and direct Review when collection is missing while allowing incomplete draft saves', () => {
  render(ui(savedRecord()));
  fireEvent.click(screen.getByRole('button', { name: /^Step 2: Policies$/i }));
  expect(screen.getByText('Collection Policy is required')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Review & Continue' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Draft' })).not.toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: /^Step 3: Review & publish$/i }));
  expect(screen.getByRole('button', { name: /^Step 2: Policies$/i })).toHaveAttribute(
    'aria-current',
    'step'
  );
  expect(screen.getByRole('button', { name: /^Step 2: Policies$/i })).toHaveAttribute(
    'aria-invalid',
    'true'
  );
  expect(state.mutate).not.toHaveBeenCalled();
});

it('requires all three policies before review and does not offer to clear a required policy', async () => {
  Object.assign(state.lookups.settings.permissions, {
    collection: true,
    collectionRead: true,
    refund: true,
    refundRead: true,
    proration: true,
    prorationRead: true,
  });
  state.lookups.settings.policies = [
    {
      family: 'collection',
      id: 'collection',
      versionId: 'collection-v1',
      name: 'Collection',
      versionNumber: 1,
      isDefault: false,
    },
    {
      family: 'refund',
      id: 'refund',
      versionId: 'refund-v1',
      name: 'Refund',
      versionNumber: 1,
      feeHeadScope: 'AllFeeHeads',
      isDefault: false,
    },
    { ...prorationDefault, isDefault: false },
  ];
  render(ui());
  await addValidHead();
  fireEvent.click(screen.getByRole('button', { name: /^Step 2: Policies$/i }));
  await chooseCollection('Collection');
  expect(state.policyToast).toHaveBeenCalledTimes(1);
  expect(state.policyToast).toHaveBeenCalledWith({
    message: 'Collection Policy added to this draft.',
  });
  expect(screen.getByText('Refund Policy is required')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Review & Continue' })).toBeDisabled();
  expect(screen.queryByText('Collection Policy is required')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /^Step 3: Review & publish$/i }));
  expect(screen.getByRole('button', { name: /^Step 2: Policies$/i })).toHaveAttribute(
    'aria-current',
    'step'
  );
  expect(state.mutate).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Change Collection Policy' }));
  expect(screen.queryByRole('button', { name: 'Remove Collection Policy' })).toBeNull();
  expect(screen.queryByText(/No Policy/i)).toBeNull();
  fireEvent.click(
    within(screen.getByRole('dialog', { name: 'Choose Collection Policy' })).getByRole('button', {
      name: 'Close',
    })
  );
  fireEvent.click(screen.getByRole('button', { name: 'Select Refund Policy' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Select Refund version 1' }));
  expect(screen.queryByText('Refund Policy is required')).toBeNull();
  expect(screen.getByText('Proration Policy is required')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Review & Continue' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Select Proration Policy' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Select School Proration version 2' }));
  expect(screen.queryByText('Proration Policy is required')).toBeNull();
  expect(screen.getByRole('button', { name: 'Review & Continue' })).not.toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Change Refund Policy' }));
  expect(screen.queryByRole('button', { name: 'Remove Refund Policy' })).toBeNull();
});

it('resumes a saved structure at its scoped saved navigation step', () => {
  window.localStorage.setItem(
    'fee-structure-progress:metadata:class:saved',
    JSON.stringify('policies')
  );
  render(ui(savedRecord()));
  expect(screen.getByRole('button', { name: /^Step 2: Policies$/i })).toHaveAttribute(
    'aria-current',
    'step'
  );
  expect(screen.getByRole('button', { name: 'Select Collection Policy' })).toBeTruthy();
});

it.each([
  {},
  { collectionPolicyId: 'collection', collectionPolicyVersionId: 'collection-v1' },
  { collectionPolicyVersionId: 'collection-v1', refundPolicyVersionId: 'refund-v1' },
])(
  'returns an incomplete saved draft to Policies when its stored progress points to Review (%j)',
  (policies) => {
    window.localStorage.setItem(
      'fee-structure-progress:metadata:class:saved',
      JSON.stringify('review')
    );
    render(ui({ ...savedRecord(), ...policies }));
    expect(screen.getByText('Refund Policy is required')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Review & Continue' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: /^Step 3: Review & publish$/i }));
    expect(screen.getByRole('button', { name: /^Step 2: Policies$/i })).toHaveAttribute(
      'aria-current',
      'step'
    );
    expect(state.mutate).not.toHaveBeenCalled();
  }
);

it('ignores an outstanding preview when a newer saved structure arrives', async () => {
  Object.assign(state.lookups.settings.permissions, { publish: true });
  let resolvePreview!: (value: any) => void;
  state.mutate.mockReturnValueOnce({
    unwrap: () =>
      new Promise((resolve) => {
        resolvePreview = resolve;
      }),
  });
  const record = {
    ...savedRecord(),
    name: 'Original fees',
    collectionPolicyId: 'collection',
    collectionPolicyVersionId: 'collection-v1',
    refundPolicyId: 'refund',
    refundPolicyVersionId: 'refund-v1',
    status: 1,
    revisionNumber: 1,
    concurrencyStamp: 'old',
  };
  const view = render(ui(record));
  fireEvent.click(screen.getByRole('button', { name: /^Step 3: Review & publish$/i }));
  view.rerender(ui({ ...record, name: 'Refreshed fees', concurrencyStamp: 'new' }));
  await act(async () => {
    resolvePreview({ isReady: true, errors: [], warnings: [], coverage: [], schedules: [] });
  });
  expect(screen.queryByRole('heading', { name: 'Policy Coverage' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Publish' })).toBeDisabled();
});

it('keeps the current step and entered name when Save & next fails', async () => {
  state.mutate.mockReturnValue({
    unwrap: () =>
      Promise.reject(Object.assign(new Error('Save failed'), { data: { detail: 'Save failed' } })),
  });
  render(ui());
  await addValidHead();
  fireEvent.change(screen.getByRole('textbox', { name: /Structure name/i }), {
    target: { value: 'Annual fees' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save & Continue' }));
  await waitFor(() => expect(state.mutate).toHaveBeenCalledTimes(1));
  expect(screen.getByRole('textbox', { name: /Structure name/i })).toHaveValue('Annual fees');
  expect(screen.getByRole('button', { name: /^Step 1: Fee heads & terms$/i })).toHaveAttribute(
    'aria-current',
    'step'
  );
  expect(screen.queryByRole('combobox', { name: 'Collection Policy' })).toBeNull();
  expect(screen.getByRole('button', { name: /^Step 2: Policies$/i })).not.toHaveAttribute(
    'aria-invalid',
    'true'
  );
});

it('advances after a successful save and restores the canonical name when navigating back', async () => {
  state.mutate.mockReturnValue({
    unwrap: () =>
      Promise.resolve({
        ...savedRecord(),
        name: 'Annual fees (saved)',
        status: 1,
        revisionNumber: 1,
        concurrencyStamp: 'stamp',
      }),
  });
  render(ui());
  await addValidHead();
  fireEvent.change(screen.getByRole('textbox', { name: /Structure name/i }), {
    target: { value: 'Annual fees' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save & Continue' }));
  await screen.findByRole('button', { name: 'Select Collection Policy' });
  expect(screen.getByRole('button', { name: /^Step 2: Policies$/i })).toHaveAttribute(
    'aria-current',
    'step'
  );
  fireEvent.click(screen.getByRole('button', { name: 'Back' }));
  expect(screen.getByRole('textbox', { name: /Structure name/i })).toHaveValue(
    'Annual fees (saved)'
  );
  expect(state.mutate).toHaveBeenCalledTimes(1);
});

it('preserves unsaved input while visiting policies and returning with Back', async () => {
  render(ui());
  await addValidHead();
  fireEvent.change(screen.getByRole('textbox', { name: /Structure name/i }), {
    target: { value: 'Unsaved school fees' },
  });
  fireEvent.click(screen.getByRole('button', { name: /^Step 2: Policies$/i }));
  expect(screen.getByRole('region', { name: 'Policies' })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Back' }));
  expect(screen.getByRole('textbox', { name: /Structure name/i })).toHaveValue(
    'Unsaved school fees'
  );
  expect(state.mutate).not.toHaveBeenCalled();
});

it('saves both required policies before allowing review and publication of the saved draft', async () => {
  const onPublished = vi.fn();
  const record = {
    ...savedRecord(),
    id: 'saved',
    name: 'Annual fees',
    refundPolicyId: 'refund',
    refundPolicyVersionId: 'refund-v1',
    concurrencyStamp: 'stamp-1',
    status: 1,
    revisionNumber: 1,
  };
  const policy = {
    id: '3a23b6a9-b5c6-d770-f6b3-0a6beef1e6ad',
    versionId: '3a23b6a9-b871-f152-9cb7-077f2314db92',
    family: 'collection',
    name: 'collection prerna policy',
    versionNumber: 1,
    isCurrent: true,
  };
  state.lookups.settings.policies = [policy];
  Object.assign(state.lookups.settings.permissions, {
    publish: true,
    collection: true,
    collectionRead: true,
  });
  const saved = {
    ...record,
    collectionPolicyId: policy.id,
    collectionPolicyVersionId: policy.versionId,
    concurrencyStamp: 'stamp-2',
  };
  const ready = {
    isReady: true,
    candidate: structureCandidate(saved),
    errors: [],
    warnings: [],
    coverage: [],
    schedules: [],
  };
  const view = render(ui(record, true, undefined, onPublished));
  const publishButton = () => screen.getByRole('button', { name: 'Publish' }) as HTMLButtonElement;
  expect(screen.queryByRole('button', { name: 'Publish' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /^Step 2: Policies$/i }));
  expect(screen.getByRole('button', { name: 'Select Collection Policy' })).toBeEnabled();
  await chooseCollection('collection prerna policy');
  expect(screen.queryByRole('button', { name: 'Publish' })).toBeNull();
  // Reviewing unsaved input must not permit publishing the older server record.
  state.mutate.mockReturnValueOnce({ unwrap: () => Promise.resolve(ready) });
  fireEvent.click(screen.getByRole('button', { name: /^Step 3: Review & publish$/i }));
  await screen.findByRole('heading', { name: 'Policy Coverage' });
  expect(screen.queryByText('All configuration checks passed.')).toBeNull();
  expect(publishButton().disabled).toBe(true);
  state.mutate.mockReturnValueOnce({ unwrap: () => Promise.resolve(saved) });
  fireEvent.click(screen.getByRole('button', { name: 'Draft' }));
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Discard Changes' })).toBeNull());
  expect(screen.getByRole('button', { name: 'Draft' })).toBeEnabled();
  expect(state.mutate.mock.calls[1][0].changes).toEqual({
    policies: { collection: { policyId: policy.id, policyVersionId: policy.versionId } },
  });
  expect(publishButton().disabled).toBe(true);
  state.mutate.mockReturnValueOnce({ unwrap: () => Promise.resolve(ready) });
  fireEvent.click(screen.getByRole('button', { name: 'Check Readiness' }));
  await waitFor(() => expect(publishButton().disabled).toBe(false));
  let finishPublish!: (published: typeof saved) => void;
  const publishPending = new Promise<typeof saved>((resolve) => { finishPublish = resolve; });
  state.mutate.mockReturnValueOnce({ unwrap: () => publishPending });
  fireEvent.click(publishButton());
  expect(onPublished).not.toHaveBeenCalled();
  const publishDialog = within(await screen.findByRole('dialog', { name: 'Publish Fee Structure' }));
  expect(publishDialog.getByTestId('CheckCircleIcon')).toHaveClass('MuiSvgIcon-colorSuccess');
  fireEvent.click(publishDialog.getByRole('button', { name: 'Publish' }));
  await waitFor(() => expect(state.mutate).toHaveBeenCalledTimes(4));
  expect(state.mutate.mock.calls[3][0]).toEqual({
    structureId: record.id,
    standardId: 'class',
    concurrencyStamp: 'stamp-2',
  });
  state.publishing = true;
  view.rerender(ui(record, true, undefined, onPublished));
  const confirmation = within(screen.getByRole('dialog', { name: 'Publish Fee Structure' }));
  expect(confirmation.getByRole('button', { name: 'Publish' })).toBeDisabled();
  expect(confirmation.getByRole('progressbar')).toBeVisible();
  expect(screen.queryByText('Saving...')).toBeNull();
  state.publishing = false;
  await act(async () => finishPublish({ ...saved, status: 0 }));
  await waitFor(() => expect(onPublished).toHaveBeenCalledExactlyOnceWith(saved.name));
  expect(state.policyToast).toHaveBeenCalledWith({
    message: 'Fee Structure published. Its configuration is now protected.',
  });
});

it.each(['collection', 'collectionRead'])(
  'prevents policy selection without %s permission',
  (permission) => {
    Object.assign(state.lookups.settings.permissions, { collection: true, collectionRead: true });
    state.lookups.settings.permissions[permission] = false;
    render(ui(savedRecord()));
    fireEvent.click(screen.getByRole('button', { name: /^Step 2: Policies$/i }));
    expect(screen.getByRole('button', { name: 'Select Collection Policy' })).toBeDisabled();
  }
);

it('offers only structure policies and preserves a legacy concession attachment when saving', async () => {
  const record = {
    ...savedRecord(),
    concessionPolicyId: 'legacy',
    concessionPolicyVersionId: 'legacy-v1',
    concessionFeeHeadScope: 'SelectedFeeHeads',
    concessionApplicableFeeHeadIds: ['old-head'],
  };
  state.mutate.mockReturnValue({
    unwrap: () => Promise.resolve({ ...record, name: 'Renamed fees' }),
  });
  render(ui(record));
  fireEvent.change(screen.getByRole('textbox', { name: /Structure name/i }), {
    target: { value: 'Renamed fees' },
  });
  fireEvent.click(screen.getByRole('button', { name: /^Step 2: Policies$/i }));
  expect(screen.getByRole('button', { name: 'Select Collection Policy' })).toBeTruthy();
  expect(screen.queryByRole('combobox', { name: 'Proration Policy' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Select Refund Policy' })).toBeTruthy();
  expect(
    screen.queryByText(/Concession Policy|Concession eligibility|Concession Fee Heads/)
  ).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Draft' }));
  await waitFor(() => expect(state.mutate).toHaveBeenCalled());
  expect(state.mutate.mock.calls[0][0].changes).toEqual({ name: 'Renamed fees' });
  expect(state.mutate.mock.calls[0][0].standardFeeStructures.concessionPolicyVersionId).toBe(
    'legacy-v1'
  );
});

it('keeps a new fee head local until its required fields are valid', async () => {
  render(ui());
  await addHead();
  const dialog = screen.getByRole('dialog', { name: 'Add Fee Head' });
  expect(within(dialog).getByRole('combobox', { name: /Payment frequency/ }).textContent).toContain(
    'Monthly'
  );
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
  expect(await screen.findByText('Enter the total fee for this Fee Head.')).toBeTruthy();
  expect(state.mutate).not.toHaveBeenCalled();
  expect(screen.queryByRole('button', { name: 'Edit Tuition' })).toBeNull();
  fireEvent.change(within(dialog).getByRole('textbox', { name: /Annual amount/ }), {
    target: { value: '1200' },
  });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
  await screen.findByRole('button', { name: 'Edit Tuition' });
  expect(screen.queryByRole('dialog', { name: 'Add Fee Head' })).toBeNull();
  expect(screen.getByText('Total annual amount')).toBeTruthy();
  expect(state.mutate).not.toHaveBeenCalled();
});

it('explains a resolved empty payment-term catalog and defaults a term after setup completes', async () => {
  state.lookups.settings.terms = [];
  state.lookups.terms = { ...catalog, ready: true, loading: false };
  const view = render(ui());
  expect(screen.getByRole('heading', { name: 'Set up payment terms first' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Fee Head' })).toBeDisabled();
  expect(state.mutate).not.toHaveBeenCalled();
  state.lookups.settings = { ...state.lookups.settings, terms: [term] };
  view.rerender(ui());
  await addHead();
  fireEvent.change(screen.getByRole('textbox', { name: /Annual amount/ }), {
    target: { value: '90' },
  });
  expect(screen.queryByRole('button', { name: 'Edit Tuition' })).toBeNull();
  await waitFor(() =>
    expect(screen.getByRole('combobox', { name: /Payment frequency/ }).textContent).toContain(
      'Monthly'
    )
  );
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await screen.findByRole('button', { name: 'Edit Tuition' });
});

const savedHead = (overrides = {}) => ({
  id: 'line',
  feeHeadId: 'tuition',
  feeHeadName: 'Tuition',
  amount: 100,
  isOneTime: true,
  isOptional: false,
  payableMonth: 0,
  payableYear: 0,
  paymentTermId: 'monthly',
  paymentTermVersionId: 'old-v1',
  paymentTermName: 'Old monthly',
  paymentTermVersionNumber: 1,
  scheduleMode: 'Inherited' as const,
  installmentOverrides: [],
  ...overrides,
});
const savedRecord = (head = savedHead()) => ({
  ...structureCandidate(),
  id: 'saved',
  revisionRootId: 'saved',
  creationTime: '2026-10-01T00:00:00Z',
  name: 'Saved fees',
  status: 1,
  revisionNumber: 1,
  prorationPolicyId: 'school-proration',
  prorationPolicyVersionId: 'school-proration-v2',
  feeHeads: [head],
});

it.each([1, 0])(
  'hands the returned revision (status %s) to the workspace without replacing its publication',
  async (status) => {
    const published = { ...savedRecord(), status: 0 };
    const revision = {
      ...savedRecord(),
      id: 'revision',
      revisionNumber: 3,
      previousRevisionId: published.id,
      status,
    };
    const onRevisionReady = vi.fn();
    const onSaved = vi.fn();
    state.mutate.mockReturnValue({ unwrap: async () => revision });
    render(
      <ThemeProvider theme={theme}>
        <FeeStructureWorkspaceCard
          index={0}
          initialData={{ ...initialData, record: published }}
          onRevisionReady={onRevisionReady}
          onSaved={onSaved}
        />
      </ThemeProvider>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Create Revision' }));
    await act(async () => {
      fireEvent.click(
        within(screen.getByRole('dialog')).getByRole('button', { name: 'Create Revision' })
      );
    });
    expect(onRevisionReady).toHaveBeenCalledWith(revision);
    expect(onSaved).not.toHaveBeenCalled();
    expect(state.policyToast).toHaveBeenCalledWith({
      message:
        status === 0 ? 'This revision is already published.' : 'Draft revision ready for editing.',
    });
    expect(await screen.findByRole('button', { name: 'Create Revision' })).toBeVisible();
  }
);

it('keeps revision confirmation open with refresh guidance when the source stamp is stale', async () => {
  const onRevisionReady = vi.fn();
  state.mutate.mockReturnValue({
    unwrap: async () => {
      throw { data: { errorCode: 'Finance:FeeStructure:ConcurrencyConflict' } };
    },
  });
  render(
    <ThemeProvider theme={theme}>
      <FeeStructureWorkspaceCard
        index={0}
        initialData={{ ...initialData, record: { ...savedRecord(), status: 0 } }}
        onRevisionReady={onRevisionReady}
      />
    </ThemeProvider>
  );
  fireEvent.click(screen.getByRole('button', { name: 'Create Revision' }));
  await act(async () => {
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Create Revision' })
    );
  });
  expect(onRevisionReady).not.toHaveBeenCalled();
  expect(state.policyToast).not.toHaveBeenCalled();
  expect(within(screen.getByRole('dialog')).getByText(/Refresh and review/)).toBeVisible();
});

it('reuses the revision request ID after failure and changes it for the next separate revision', async () => {
  const revision = {
    ...savedRecord(),
    id: 'revision',
    previousRevisionId: 'saved',
    revisionNumber: 2,
  };
  state.mutate
    .mockReturnValueOnce({
      unwrap: async () => {
        throw new Error('Connection lost');
      },
    })
    .mockReturnValue({ unwrap: async () => revision });
  render(ui({ ...savedRecord(), status: 0 }));
  fireEvent.click(screen.getByRole('button', { name: 'Create Revision' }));
  const confirmRevision = async () => {
    await act(async () => {
      fireEvent.click(
        within(screen.getByRole('dialog')).getByRole('button', { name: 'Create Revision' })
      );
    });
  };
  await confirmRevision();
  const first = state.mutate.mock.calls[0][0];
  expect(first.requestId).toEqual(expect.any(String));
  await confirmRevision();
  expect(state.mutate.mock.calls[1][0].requestId).toBe(first.requestId);
  fireEvent.click(screen.getByRole('button', { name: 'Create Revision' }));
  await confirmRevision();
  expect(state.mutate.mock.calls[2][0].requestId).not.toBe(first.requestId);
});

it('acknowledges an unchanged draft on Review without sending a write or clearing readiness', async () => {
  state.lookups.settings.permissions.publish = true;
  const record = {
    ...savedRecord(),
    collectionPolicyId: 'collection',
    collectionPolicyVersionId: 'collection-v1',
    refundPolicyId: 'refund',
    refundPolicyVersionId: 'refund-v1',
  };
  state.mutate.mockReturnValue({
    unwrap: async () => ({
      isReady: true,
      errors: [],
      warnings: [],
      coverage: [],
      schedules: [],
      candidate: structureCandidate(record),
    }),
  });
  render(ui(record));
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Step 3: Review & publish' }));
  });
  expect(screen.getByRole('button', { name: 'Publish' })).toBeEnabled();
  state.mutate.mockClear();
  state.policyToast.mockClear();
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Draft' }));
  });
  expect(state.policyToast).toHaveBeenCalledWith({ message: 'Draft is already up to date.' });
  expect(state.mutate).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Publish' })).toBeEnabled();
});

it('returns to Fee heads & terms when Draft finds an invalid field on another step', async () => {
  render(ui(savedRecord(savedHead({ amount: null }))));
  fireEvent.click(screen.getByRole('button', { name: 'Step 2: Policies' }));
  expect(screen.getByRole('region', { name: 'Policies' })).toBeVisible();
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Draft' }));
  });
  expect(screen.getByRole('region', { name: 'Fee heads & terms' })).toBeVisible();
  expect(screen.getByRole('alert')).toHaveTextContent(
    'Check the highlighted fields before saving or reviewing.'
  );
  expect(screen.getByRole('group', { name: 'Annual amount for Tuition' })).toHaveAttribute(
    'data-invalid',
    'true'
  );
  expect(state.mutate).not.toHaveBeenCalled();
});

it.each(['Draft', 'Save & Continue', 'Step 2: Policies', 'Step 3: Review & publish'])(
  'requires a fee head before using %s',
  async (action) => {
    render(ui({ ...savedRecord(), feeHeads: [] }));
    fireEvent.change(screen.getByRole('textbox', { name: /Structure name/i }), {
      target: { value: 'Annual fees' },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: action }));
    });

    const error = await screen.findByRole('alert');
    expect(error).toHaveTextContent('Add at least one fee head.');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Fee Head' })).toHaveFocus());
    expect(screen.getByRole('button', { name: 'Step 1: Fee heads & terms' })).toHaveAttribute(
      'aria-current',
      'step'
    );
    expect(state.mutate).not.toHaveBeenCalled();

    await addValidHead();
    expect(error).not.toBeInTheDocument();
  }
);

it.each(['Save & Continue', 'Step 2: Policies', 'Step 3: Review & publish'])(
  'requires a non-optional fee head before using %s',
  async (action) => {
    render(ui(savedRecord(savedHead({ isOptional: true }))));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: action }));
    });

    expect(screen.getByText(/Add a required fee head/)).toBeVisible();
    expect(screen.getByRole('region', { name: 'Fee heads & terms' })).toBeVisible();
    expect(state.mutate).not.toHaveBeenCalled();
  }
);

it('saves an optional-only draft and continues after a fee head is made required', async () => {
  const optionalDraft = savedRecord(savedHead({ isOptional: true }));
  const renamed = { ...optionalDraft, name: 'Optional draft' };
  const ready = { ...renamed, feeHeads: [savedHead()] };
  state.mutate.mockImplementation(({ changes }) => ({
    unwrap: async () => (changes?.feeHeads ? ready : renamed),
  }));
  render(ui(optionalDraft));

  fireEvent.change(screen.getByRole('textbox', { name: 'Structure name' }), {
    target: { value: renamed.name },
  });
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Draft' }));
  });
  expect(state.mutate).toHaveBeenCalledWith(
    expect.objectContaining({ changes: { name: renamed.name } })
  );
  expect(screen.queryByText(/Add a required fee head/)).toBeNull();

  fireEvent.click(screen.getByRole('button', { name: 'Edit Tuition' }));
  const dialog = within(screen.getByRole('dialog', { name: 'Edit Fee Head' }));
  fireEvent.click(dialog.getByRole('switch', { name: 'Optional fee' }));
  fireEvent.click(dialog.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Edit Fee Head' })).toBeNull());
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Save & Continue' }));
  });
  expect(screen.queryByRole('alert')).toBeNull();
  expect(await screen.findByRole('region', { name: 'Policies' })).toBeVisible();
});

it('saves an editable revision name as a name-only change', async () => {
  const revision = { ...savedRecord(), revisionNumber: 2, previousRevisionId: 'published' };
  state.mutate.mockReturnValue({
    unwrap: async () => ({ ...revision, name: 'Annual FEE revision' }),
  });
  render(ui(revision));
  const name = screen.getByRole('textbox', { name: /Structure name/i });
  expect(name).toBeEnabled();
  fireEvent.change(name, { target: { value: 'annual FEE revision' } });
  expect(name).toHaveValue('Annual FEE revision');
  fireEvent.click(screen.getByRole('button', { name: /^Draft$/i }));
  await waitFor(() =>
    expect(state.mutate).toHaveBeenCalledWith(
      expect.objectContaining({
        structureId: revision.id,
        changes: { name: 'Annual FEE revision' },
      })
    )
  );
});

it.each([
  { entry: 'Continue', hasRefund: true },
  { entry: 'Step 2: Policies', hasRefund: false },
])('lets a revision adopt a newer policy through $entry before saving', async ({ entry, hasRefund }) => {
  const policy = {
    id: 'school-collection',
    versionId: 'collection-v2',
    family: 'collection',
    name: 'School Collection',
    versionNumber: 2,
  };
  const revision = {
    ...savedRecord(),
    revisionNumber: 2,
    previousRevisionId: 'published',
    collectionPolicyId: policy.id,
    collectionPolicyVersionId: 'collection-v1',
    ...(hasRefund && { refundPolicyId: 'refund', refundPolicyVersionId: 'refund-v1' }),
  };
  const saved = {
    ...revision,
    name: 'Updated school fees',
    collectionPolicyVersionId: policy.versionId,
    concurrencyStamp: 'revision-saved',
  };
  state.lookups.settings.policies = [policy];
  Object.assign(state.lookups.settings.permissions, { collection: true, collectionRead: true });
  state.mutate.mockReturnValueOnce({ unwrap: async () => saved });
  render(ui(revision, true, [{ id: 'published', name: revision.name }]));
  fireEvent.change(screen.getByRole('textbox', { name: 'Structure name' }), {
    target: { value: saved.name },
  });

  fireEvent.click(screen.getByRole('button', { name: entry }));
  expect(await screen.findByRole('region', { name: 'Policies' })).toBeVisible();
  expect(state.mutate).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Back' }));
  expect(screen.getByRole('textbox', { name: 'Structure name' })).toHaveValue(saved.name);
  fireEvent.click(screen.getByRole('button', { name: entry }));

  fireEvent.click(await screen.findByRole('button', { name: 'Change Collection Policy' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Select School Collection version 2' }));
  fireEvent.click(screen.getByRole('button', { name: 'Review & Continue' }));
  await waitFor(() =>
    expect(state.mutate).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        structureId: revision.id,
        changes: {
          name: saved.name,
          policies: { collection: { policyId: policy.id, policyVersionId: policy.versionId } },
        },
      })
    )
  );
  expect(await screen.findByRole('region', { name: 'Review & publish' })).toBeVisible();
});

it('allows saving a draft with the name shared by its revision history', async () => {
  const revision = {
    ...savedRecord(),
    revisionRootId: 'root',
    revisionNumber: 3,
    previousRevisionId: 'published',
  };
  state.mutate.mockReturnValue({ unwrap: async () => revision });
  render(
    ui(revision, true, [
      { id: 'root', name: 'Saved fees', revisionRootId: 'root' },
      { id: 'published', name: 'SAVED FEES', revisionRootId: 'root' },
      { id: revision.id, name: revision.name, revisionRootId: 'root' },
    ])
  );
  expect(screen.getByRole('textbox', { name: /Structure name/i })).not.toHaveAccessibleDescription(
    /already exists in this class/i
  );
  fireEvent.click(screen.getByRole('button', { name: 'Draft' }));
  await waitFor(() =>
    expect(state.mutate).toHaveBeenCalledWith(
      expect.objectContaining({ structureId: revision.id, changes: {} })
    )
  );
});

it('shows the unchanged revision error once in a toast and preserves the revision editor', async () => {
  state.mutate.mockReturnValue({
    unwrap: vi
      .fn()
      .mockRejectedValue({ data: { error: { code: 'FeeStructure:UnchangedRevisionFeeHeads' } } }),
  });
  render(ui({ ...savedRecord(), revisionNumber: 2, previousRevisionId: 'published' }));
  fireEvent.click(screen.getByRole('button', { name: 'Draft' }));
  await waitFor(() =>
    expect(state.errorToast).toHaveBeenCalledExactlyOnceWith({
      message: unchangedRevisionFeeHeadsError,
    })
  );
  expect(screen.queryByText(unchangedRevisionFeeHeadsError)).toBeNull();
  expect(screen.getByRole('textbox', { name: /Structure name/i })).toHaveValue('Saved fees');
});

it('checks an unchanged revision name with the server when the class list missed a duplicate', async () => {
  state.mutate.mockReturnValue({
    unwrap: vi.fn().mockRejectedValue({ data: { error: { code: 'FeeStructure:DuplicateName' } } }),
  });
  render(ui({ ...savedRecord(), revisionNumber: 2, previousRevisionId: 'published' }));
  const name = screen.getByRole('textbox', { name: /Structure name/i });
  fireEvent.click(screen.getByRole('button', { name: 'Draft' }));
  await waitFor(() => expect(name).toHaveAccessibleDescription(/already exists in this class/i));
  expect(state.mutate).toHaveBeenCalledWith(
    expect.objectContaining({ structureId: 'saved', changes: {} })
  );
});

it('shows a duplicate revision name as a focused field error', async () => {
  state.mutate.mockReturnValue({
    unwrap: vi.fn().mockRejectedValue({ data: { error: { code: 'FeeStructure:DuplicateName' } } }),
  });
  render(ui({ ...savedRecord(), revisionNumber: 2, previousRevisionId: 'published' }));
  const name = screen.getByRole('textbox', { name: /Structure name/i });
  fireEvent.change(name, { target: { value: 'Other fees' } });
  fireEvent.click(screen.getByRole('button', { name: /^Draft$/i }));
  await waitFor(() => {
    expect(name).toHaveAccessibleDescription(/already exists in this class/i);
    expect(name).toHaveFocus();
  });
  expect(name).toHaveValue('Other fees');
});

it('creates each missing policy in place without losing the draft or active step', () => {
  state.lookups.catalogs.collection = { ...catalog, ready: true };
  state.lookups.catalogs.refund = { ...catalog, ready: true };
  state.lookups.catalogs.proration = { ...catalog, ready: true };
  Object.assign(state.lookups.settings.permissions, {
    collection: true,
    collectionRead: true,
    refund: true,
    refundRead: true,
    proration: true,
    prorationRead: true,
  });
  const record = {
    ...savedRecord(),
    prorationPolicyId: null,
    prorationPolicyVersionId: null,
  };
  const view = render(ui(record));
  fireEvent.change(screen.getByRole('textbox', { name: /Structure name/i }), {
    target: { value: 'Preserved draft name' },
  });
  fireEvent.click(screen.getByRole('button', { name: /^Step 2: Policies$/i }));
  for (const family of ['Collection', 'Refund', 'Proration']) {
    const name = `Create ${family} Policy`;
    fireEvent.click(screen.getByRole('button', { name }));
    const drawer = within(screen.getByRole('dialog', { name }));
    if (family === 'Collection') expect(drawer.getByText('year')).toBeVisible();
    fireEvent.click(drawer.getByRole('button', { name: 'Close policy form' }));
    expect(screen.getByRole('button', { name: 'Step 2: Policies' })).toHaveAttribute(
      'aria-current', 'step'
    );
  }
  expect(screen.queryByRole('button', { name: 'Select Collection Policy' })).toBeNull();
  expect(state.mutate).not.toHaveBeenCalled();
  state.lookups.settings.policies = [
    {
      family: 'collection',
      id: 'collection',
      name: 'Standard collection',
      versionId: 'collection-v1',
      versionNumber: 1,
    },
  ];
  view.rerender(ui(record));
  expect(screen.getByRole('button', { name: 'Select Collection Policy' })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Back' }));
  expect(screen.getByRole('textbox', { name: /Structure name/i })).toHaveValue(
    'Preserved draft name'
  );
});

it('opens saved drafts with direct fee-head actions and keeps them available after saving and discarding', async () => {
  const record = savedRecord();
  state.mutate.mockReturnValue({ unwrap: () => Promise.resolve(record) });
  render(ui(record));
  expect(screen.queryByRole('button', { name: 'Edit Draft' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Edit Tuition' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Delete Tuition' })).toBeTruthy();
  expect(screen.getByRole('columnheader', { name: 'Actions' })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Draft' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Edit Tuition' })).toBeTruthy());
  fireEvent.change(screen.getByRole('textbox', { name: 'Structure name' }), {
    target: { value: 'Changed fees' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Draft' }));
  await waitFor(() => expect(state.mutate).toHaveBeenCalledOnce());
  await waitFor(() =>
    expect(screen.getByRole('textbox', { name: 'Structure name' })).toHaveValue(record.name)
  );
  expect(screen.getByRole('button', { name: 'Edit Tuition' })).toBeTruthy();
  fireEvent.change(screen.getByRole('textbox', { name: 'Structure name' }), {
    target: { value: 'Discard this name' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Discard Changes' }));
  const confirmation = await screen.findByRole('dialog', { name: 'Discard unsaved changes' });
  fireEvent.click(within(confirmation).getByRole('button', { name: 'Discard Changes' }));
  await waitForElementToBeRemoved(confirmation, { timeout: 5000 });
  await waitFor(() =>
    expect(screen.getByRole('textbox', { name: 'Structure name' })).toHaveValue(record.name)
  );
  expect(screen.getByRole('button', { name: 'Edit Tuition' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Delete Tuition' })).toBeTruthy();
});

it.each(['published', 'view-only', 'view-only-without-edit', 'no-edit-permission'])(
  'hides fee-head write actions for %s structures',
  (mode) => {
    if (mode === 'no-edit-permission' || mode === 'view-only-without-edit')
      state.lookups.settings.permissions.edit = false;
    const viewOnly = mode.startsWith('view-only');
    state.lookups.settings.permissions.delete = true;
    render(
      <ThemeProvider theme={theme}>
        <FeeStructureWorkspaceCard
          index={0}
          viewOnly={viewOnly}
          initialData={{
            ...initialData,
            record: { ...savedRecord(), status: mode === 'published' ? 0 : 1 },
          }}
        />
      </ThemeProvider>
    );
    expect(screen.queryByRole('button', { name: 'Edit Draft' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Edit$/ })).toBeNull();
    if (viewOnly) {
      const details = within(screen.getByRole('region', { name: 'Fee heads & terms' }));
      expect(details.getByText('Structure name')).toBeVisible();
      expect(details.getByText('Saved fees')).toBeVisible();
      expect(details.queryByRole('textbox', { name: 'Structure name' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Delete Draft' })).toBeNull();
    }
    expect(screen.queryByRole('button', { name: 'Edit Tuition' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Delete Tuition' })).toBeNull();
    expect(screen.queryByRole('columnheader', { name: 'Actions' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Fee Head' })).toBeNull();
  }
);

it('shows field-specific row errors after validation and carries them into Edit until corrected', async () => {
  state.lookups.settings.heads.push({ id: 'transport', name: 'Transport' });
  const record = savedRecord(
    savedHead({ amount: null, paymentTermId: null, paymentTermVersionId: 'monthly-v1' })
  );
  record.feeHeads.push(
    savedHead({
      id: 'transport-line',
      feeHeadId: 'transport',
      feeHeadName: 'Transport',
      paymentTermId: null,
      paymentTermVersionId: null,
      paymentTermName: null,
    })
  );
  render(ui(record));
  const amount = screen.getByRole('group', { name: 'Annual amount for Tuition' });
  const frequency = screen.getByRole('group', { name: 'Payment frequency for Tuition' });
  const transportFrequency = screen.getByRole('group', { name: 'Payment frequency for Transport' });
  expect(amount).toHaveAttribute('data-invalid', 'false');
  expect(frequency).toHaveAttribute('data-invalid', 'false');
  fireEvent.click(screen.getByRole('button', { name: 'Save & Continue' }));
  await waitFor(() => expect(amount).toHaveAttribute('data-invalid', 'true'));
  expect(amount).toHaveAccessibleDescription('Enter the total fee for this Fee Head.');
  expect(frequency).toHaveAccessibleDescription(
    'Select a published Payment Term for this Fee Head.'
  );
  expect(transportFrequency).toHaveAccessibleDescription(
    'Select a published Payment Term for this Fee Head.'
  );
  expect(screen.getByRole('group', { name: 'Annual amount for Transport' })).toHaveAttribute(
    'data-invalid',
    'false'
  );
  await waitFor(() => expect(document.activeElement).toBe(amount));
  expect(state.mutate).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Edit Tuition' }));
  const dialog = within(screen.getByRole('dialog', { name: 'Edit Fee Head' }));
  expect(await dialog.findByText('Enter the total fee for this Fee Head.')).toBeTruthy();
  expect(dialog.getByText('Select a published payment frequency.')).toBeTruthy();
  fireEvent.change(dialog.getByRole('textbox', { name: /Annual amount/ }), {
    target: { value: '2500' },
  });
  fireEvent.mouseDown(dialog.getByRole('combobox', { name: /Payment frequency/ }));
  fireEvent.click(await screen.findByRole('option', { name: /Monthly.*Default.*v1/ }));
  fireEvent.click(dialog.getByRole('button', { name: /^Save$/ }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Edit Fee Head' })).toBeNull());
  expect(amount).toHaveAttribute('data-invalid', 'false');
  expect(frequency).toHaveAttribute('data-invalid', 'false');
  expect(transportFrequency).toHaveAttribute('data-invalid', 'true');
  expect(screen.getByText('Monthly')).toBeTruthy();
  expect(state.mutate).not.toHaveBeenCalled();
});

it('keeps labelled row errors visible under the fee-head name on mobile', async () => {
  state.mobile = true;
  render(ui(savedRecord(savedHead({ paymentTermId: null, paymentTermVersionId: null }))));
  fireEvent.click(screen.getByRole('button', { name: 'Draft' }));
  const errors = await screen.findByRole('group', { name: 'Errors for Tuition' });
  expect(
    within(errors).getByText(
      'Payment frequency: Select a published Payment Term for this Fee Head.'
    )
  ).toBeVisible();
  await waitFor(() => expect(document.activeElement).toBe(errors));
  expect(state.mutate).not.toHaveBeenCalled();
});

it('shows the structure name error alongside row errors without sending an invalid draft', async () => {
  render(ui({ ...savedRecord(savedHead({ paymentTermId: null })), name: '' }));
  fireEvent.click(screen.getByRole('button', { name: 'Draft' }));
  expect(await screen.findByText('Enter a name for this Fee Structure.')).toBeTruthy();
  expect(screen.getByRole('textbox', { name: /Structure name/ })).toHaveAttribute(
    'aria-invalid',
    'true'
  );
  expect(screen.getByRole('group', { name: 'Payment frequency for Tuition' })).toHaveAttribute(
    'data-invalid',
    'true'
  );
  expect(state.mutate).not.toHaveBeenCalled();
});

it('edits a retained payment-term pin and permits cached terms after refresh failure', async () => {
  state.lookups.terms = { ...catalog, error: true, ready: false };
  render(ui(savedRecord()));
  fireEvent.click(screen.getByRole('button', { name: 'Edit Tuition' }));
  const select = screen.getByRole('combobox', { name: /Payment frequency/ });
  expect(select.textContent).toContain('Old monthly');
  expect(select.getAttribute('aria-disabled')).not.toBe('true');
  fireEvent.mouseDown(select);
  fireEvent.click(await screen.findByRole('option', { name: /Monthly.*Default.*v1/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Edit Fee Head' })).toBeNull());
  expect(screen.getByText('Monthly')).toBeTruthy();
});

it('explains both fee options without changing their switch values', async () => {
  render(ui());
  await addHead();
  const options = within(screen.getByRole('group', { name: 'Fee options' }));

  const variableHelp = options.getByRole('button', { name: 'Variable amount information' });
  fireEvent.mouseOver(variableHelp);
  expect(
    await screen.findByText('Enter the amount when assigning the fee structure to a student.')
  ).toBeVisible();
  fireEvent.click(variableHelp);
  expect(options.getByRole('switch', { name: 'Variable amount' })).not.toBeChecked();
  fireEvent.mouseOut(variableHelp);

  const optionalHelp = options.getByRole('button', { name: 'Optional fee information' });
  fireEvent.mouseOver(optionalHelp);
  expect(
    await screen.findByText('The fee is charged only if selected during student assignment.')
  ).toBeVisible();
  fireEvent.click(optionalHelp);
  expect(options.getByRole('switch', { name: 'Optional fee' })).not.toBeChecked();
});

it('saves variable pricing with null amount while retaining frequency and optionality', async () => {
  render(ui());
  fireEvent.change(screen.getByRole('textbox', { name: /Structure name/i }), {
    target: { value: 'Variable fees' },
  });
  await addHead();
  const options = screen.getByRole('group', { name: 'Fee options' });
  const optionalFee = within(options).getByRole('switch', { name: 'Optional fee' });
  const variableAmount = within(options).getByRole('switch', { name: 'Variable amount' });
  expect(optionalFee).not.toBeChecked();
  expect(variableAmount).not.toBeChecked();
  fireEvent.click(optionalFee);
  expect(screen.getByRole('textbox', { name: /Annual amount/ })).toBeVisible();
  fireEvent.click(variableAmount);
  expect(screen.queryByRole('textbox', { name: /Annual amount/ })).not.toBeInTheDocument();
  expect(optionalFee).toBeChecked();
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await screen.findByRole('button', { name: 'Edit Tuition' });
  expect(screen.getByRole('columnheader', { name: 'Required' })).toBeVisible();
  expect(screen.getByRole('columnheader', { name: 'Amount type' })).toBeVisible();
  expect(screen.getByText('Optional', { exact: true })).toBeVisible();
  expect(screen.getByText('Variable', { exact: true })).toBeVisible();
  expect(screen.getByText('Set during assignment', { exact: true })).toBeVisible();
  state.mutate.mockReturnValue({
    unwrap: () => Promise.resolve({ id: 'saved', name: 'Variable fees', status: 1, feeHeads: [] }),
  });
  fireEvent.click(screen.getByRole('button', { name: 'Draft' }));
  await waitFor(() => expect(state.mutate).toHaveBeenCalledTimes(1));
  expect(state.mutate.mock.calls[0][0].standardFeeStructures.feeHeads[0]).toMatchObject({
    isVariable: true,
    amount: null,
    isOptional: true,
    paymentTermId: 'monthly',
    paymentTermVersionId: 'monthly-v1',
  });
});

it('requires a new fixed price after switching variable pricing off', async () => {
  render(ui());
  await addHead();
  fireEvent.change(screen.getByRole('textbox', { name: /Annual amount/ }), {
    target: { value: '999' },
  });
  const variableAmount = screen.getByRole('switch', { name: 'Variable amount' });
  fireEvent.click(variableAmount);
  fireEvent.click(variableAmount);
  expect(screen.getByRole('textbox', { name: /Annual amount/ })).toHaveValue('');
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(await screen.findByText('Enter the total fee for this Fee Head.')).toBeTruthy();
});

it.each(['0', '12.25'])(
  'preserves a configured amount of %s through row and draft saves',
  async (amount) => {
    render(ui());
    fireEvent.change(screen.getByRole('textbox', { name: /Structure name/i }), {
      target: { value: 'Annual fees' },
    });
    await addHead();
    fireEvent.change(screen.getByRole('textbox', { name: /Annual amount/ }), {
      target: { value: amount },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await screen.findByRole('button', { name: 'Edit Tuition' });
    state.mutate.mockReturnValue({
      unwrap: () =>
        Promise.resolve({ ...structureCandidate(), id: 'saved', name: 'Annual fees', status: 1 }),
    });
    fireEvent.click(screen.getByRole('button', { name: 'Draft' }));
    await waitFor(() => expect(state.mutate).toHaveBeenCalledTimes(1));
    expect(state.mutate.mock.calls[0][0].standardFeeStructures.feeHeads[0].amount).toBe(
      Number(amount)
    );
  }
);

it('excludes fee heads already configured from the Add dropdown', async () => {
  render(ui(savedRecord()));
  fireEvent.click(screen.getByRole('button', { name: 'Fee Head' }));
  fireEvent.mouseDown(screen.getByRole('combobox', { name: /Fee head/ }));
  expect(screen.queryByRole('option', { name: 'Tuition' })).toBeNull();
  expect(await screen.findByText('All available fee heads have been added.')).toBeTruthy();
});

it('shows all available fee heads for a blank search and distinguishes a search miss', async () => {
  const user = userEvent.setup();
  render(ui());
  await user.click(screen.getByRole('button', { name: 'Fee Head' }));
  const feeHeadDialog = within(screen.getByRole('dialog', { name: 'Add Fee Head' }));
  const field = feeHeadDialog.getByRole('combobox', { name: /Fee head/ });
  await user.click(field);
  await user.paste('   ');
  expect(field).toHaveValue('   ');
  expect(await screen.findByRole('option', { name: 'Tuition' })).toBeVisible();
  await user.paste('no matching fee head');
  expect(await screen.findByText('No results found')).toBeVisible();
  expect(screen.queryByText('All available fee heads have been added.')).toBeNull();
});

it('limits new structure names to 60 characters and exposes the limit to the user', () => {
  render(ui());
  const field = screen.getByRole('textbox', { name: /Structure name/i });
  expect(field).toHaveAttribute('maxlength', '60');
  expect(field).toHaveAccessibleDescription('0 / 60 characters');
});

it('cancels an edited row without modifying the parent draft and confirms deletion', async () => {
  render(ui(savedRecord()));
  fireEvent.click(screen.getByRole('button', { name: 'Edit Tuition' }));
  fireEvent.change(screen.getByRole('textbox', { name: /Annual amount/ }), {
    target: { value: '999' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  const discard = await screen.findByRole('dialog', { name: 'Discard unsaved changes?' });
  fireEvent.click(within(discard).getByRole('button', { name: 'Keep Editing' }));
  expect(screen.getByRole('textbox', { name: /Annual amount/ }).getAttribute('value')).not.toBe(
    '100'
  );
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  fireEvent.click(
    within(await screen.findByRole('dialog', { name: 'Discard unsaved changes?' })).getByRole(
      'button',
      { name: 'Discard Changes' }
    )
  );
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Edit Fee Head' })).toBeNull());
  expect(screen.getAllByText(/100/).length).toBeGreaterThan(0);
  fireEvent.click(screen.getByRole('button', { name: 'Delete Tuition' }));
  expect(screen.getByRole('button', { name: 'Edit Tuition', hidden: true })).toBeTruthy();
  fireEvent.click(
    within(await screen.findByRole('dialog', { name: 'Delete Fee Head?' })).getByRole('button', {
      name: 'Delete',
    })
  );
  expect(screen.queryByRole('button', { name: 'Edit Tuition' })).toBeNull();
  expect(state.mutate).not.toHaveBeenCalled();
});

it('confirms replacing customized installments only when a new payment frequency is saved', async () => {
  render(
    ui(
      savedRecord(
        savedHead({ scheduleMode: 'Customized', installmentOverrides: [{ name: 'custom' }] })
      )
    )
  );
  fireEvent.click(screen.getByRole('button', { name: 'Edit Tuition' }));
  fireEvent.mouseDown(screen.getByRole('combobox', { name: /Payment frequency/ }));
  fireEvent.click(await screen.findByRole('option', { name: /Monthly.*Default.*v1/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  const replace = await screen.findByRole('dialog', { name: 'Replace Customized Schedule?' });
  expect(screen.getByText('Edit Fee Head', { exact: true })).toBeTruthy();
  fireEvent.click(within(replace).getByRole('button', { name: 'Replace Schedule' }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Edit Fee Head' })).toBeNull());
  expect(screen.queryByText('Version 1 · Customized installments')).toBeNull();
});

it('shows unpriced variable installments as entered at assignment even when the table supplies its null placeholder', async () => {
  Object.assign(state.lookups.settings.permissions, {
    collection: true,
    collectionRead: true,
    refund: true,
    refundRead: true,
  });
  state.lookups.settings.policies = [
    {
      family: 'collection',
      id: 'collection',
      versionId: 'collection-v1',
      name: 'Collection',
      versionNumber: 1,
      isDefault: false,
    },
    {
      family: 'refund',
      id: 'refund',
      versionId: 'refund-v1',
      name: 'Refund',
      versionNumber: 1,
      feeHeadScope: 'AllFeeHeads',
    },
  ];
  render(
    ui({ ...savedRecord(savedHead({ isVariable: true, amount: null })), name: 'Variable fees' })
  );
  fireEvent.click(screen.getByRole('button', { name: /^Step 2: Policies$/i }));
  await chooseCollection('Collection');
  fireEvent.click(screen.getByRole('button', { name: 'Select Refund Policy' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Select Refund version 1' }));
  state.mutate.mockReturnValueOnce({
    unwrap: () =>
      Promise.resolve({
        isReady: true,
        candidate: { collectionPolicyVersionId: 'collection-v1' },
        errors: [],
        warnings: [],
        coverage: [],
        schedules: [
          {
            feeHeadId: 'tuition',
            feeHeadName: 'Tuition',
            paymentTermName: 'Monthly',
            versionNumber: 1,
            installments: [
              {
                sequence: 1,
                name: 'First',
                calculatedAmount: null,
                coverageStartDate: '2026-04-01',
                coverageEndDate: '2026-04-30',
                demandDate: '2026-04-01',
                dueDate: '2026-04-10',
              },
            ],
          },
        ],
      }),
  });
  fireEvent.click(screen.getByRole('button', { name: /^Step 3: Review & publish$/i }));
  expect(await screen.findByText('Calculated during assignment')).toBeTruthy();
  expect(screen.queryByText(/NaN/)).toBeNull();
});

it('keeps published policy and payment-term names from the saved snapshot after catalog renames', () => {
  state.lookups.settings.policies = [
    {
      family: 'collection',
      id: 'collection',
      versionId: 'collection-v1',
      name: 'Renamed Collection',
      versionNumber: 1,
    },
  ];
  const candidate = {
    ...structureCandidate(),
    name: 'Published fees',
    collectionPolicyId: 'collection',
    collectionPolicyVersionId: 'collection-v1',
    feeHeads: [
      {
        feeHeadId: 'tuition',
        feeHeadName: 'Tuition',
        amount: 100,
        isVariable: false,
        isOptional: false,
        isOneTime: false,
        payableMonth: 0,
        payableYear: 0,
        paymentTermId: 'monthly',
        paymentTermVersionId: 'monthly-v1',
        paymentTermName: 'Original monthly',
        paymentTermVersionNumber: 1,
        scheduleMode: 'Inherited',
        installmentOverrides: [],
      },
    ],
  };
  render(
    ui({
      ...candidate,
      id: 'published',
      status: 0,
      revisionNumber: 1,
      publicationReview: {
        candidate,
        policyLabels: { collection: 'Original Collection · v1' },
        isReady: true,
        errors: [],
        warnings: [],
        coverage: [
          {
            feeHeadId: 'tuition',
            name: 'Tuition',
            collection: 'No late fee',
            refund: 'Not attached',
            accounting: 'Ready',
          },
        ],
        schedules: [],
      },
    })
  );
  fireEvent.click(screen.getByRole('button', { name: /^Step 3: Review & publish$/i }));
  const summary = within(
    screen.getByRole('heading', { name: 'Structure Summary' }).closest('section')!
  );
  expect(summary.getByText('Original Collection')).toBeVisible();
  expect(summary.getByText('Not attached')).toBeVisible();
  expect(summary.queryByText('Renamed Collection')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /^Step 2: Policies$/i }));
  expect(screen.getByText('Original Collection')).toBeTruthy();
  expect(screen.queryByText('Renamed Collection')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Back' }));
  expect(screen.queryByRole('button', { name: 'View Fee Head' })).toBeNull();
  expect(screen.getByText('Original monthly')).toBeTruthy();
  expect(screen.getByText('Required', { selector: 'div:not([role])' })).toBeVisible();
  expect(screen.getByText('Static', { exact: true })).toBeVisible();
  expect(screen.queryByRole('combobox', { name: /Payment term/ })).toBeNull();
  expect(screen.queryByText('Renamed monthly')).toBeNull();
});

const checklistCollection = {
  family: 'collection',
  id: 'collection',
  versionId: 'collection-v1',
  name: 'School Collection Policy',
  versionNumber: 1,
  isCurrent: true,
  isDefault: false,
};

function checklistSetup() {
  Object.assign(state.lookups.settings.permissions, {
    collection: true,
    collectionRead: true,
    refund: true,
    refundRead: true,
  });
  state.lookups.settings.policies = [checklistCollection];
  state.lookups.catalogs.collection = {
    ...catalog,
    items: [
      {
        id: 'collection',
        currentVersionId: 'collection-v1',
        enableLateFee: true,
        lateFeeApplyOnFeeHeads: ['tuition'],
      },
    ],
  };
  return {
    ...savedRecord(),
    collectionPolicyId: 'collection',
    collectionPolicyVersionId: 'collection-v1',
  };
}

it('shows the policy checklist with exact-version coverage and opens its coverage view', async () => {
  render(ui(checklistSetup()));
  fireEvent.click(screen.getByRole('button', { name: /^Step 2: Policies$/i }));
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.getByText('School Collection Policy')).toBeTruthy();
  expect(screen.queryByText('1 of 1 fee head has late fees')).toBeNull();
  expect(screen.getByRole('group', { name: 'Refund Policy' })).toHaveAccessibleDescription(
    'Refund Policy is required'
  );
  expect(screen.getByRole('button', { name: 'Review & Continue' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Change Collection Policy' })).toBeEnabled();
  fireEvent.click(screen.getByRole('button', { name: 'View Collection Policy fee head impact' }));
  const details = await screen.findByRole('dialog', { name: 'School Collection Policy · v1' });
  expect(within(details).getByText('Late fee applies')).toBeTruthy();
  expect(
    within(details).queryByText('This fee head is in scope for late fees under the attached policy.')
  ).toBeNull();
});

it('shows a coverage error when the selected refund policy has no matching heads', () => {
  const record = checklistSetup();
  state.lookups.settings.policies.push({
    family: 'refund',
    id: 'refund',
    versionId: 'refund-v1',
    name: 'Transport refund',
    versionNumber: 1,
    isCurrent: true,
  });
  state.lookups.catalogs.refund = {
    ...catalog,
    items: [
      {
        id: 'refund',
        currentVersionId: 'refund-v1',
        feeHeadScope: 'SelectedFeeHeads',
        applicableFeeHeadIds: ['transport'],
      },
    ],
  };
  render(ui({ ...record, refundPolicyId: 'refund', refundPolicyVersionId: 'refund-v1' }));
  fireEvent.click(screen.getByRole('button', { name: /^Step 2: Policies$/i }));
  expect(
    screen.getByText('No matching fee heads. Choose another refund policy before continuing.')
  ).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Review & Continue' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'View Refund Policy fee head impact' })).toBeTruthy();
});

it('keeps retained policy pins visible without inventing coverage when their exact version is unavailable', () => {
  const record = checklistSetup();
  state.lookups.catalogs.collection = {
    ...catalog,
    items: [
      {
        id: 'collection',
        currentVersionId: 'collection-v2',
        enableLateFee: true,
        lateFeeApplyOnFeeHeads: ['tuition'],
      },
    ],
  };
  render(ui(record));
  fireEvent.click(screen.getByRole('button', { name: /^Step 2: Policies$/i }));
  expect(screen.getByText('School Collection Policy')).toBeTruthy();
  expect(screen.queryByText('Coverage details unavailable')).toBeNull();
  expect(screen.queryByText('1 of 1 fee head has late fees')).toBeNull();
  expect(state.mutate).not.toHaveBeenCalled();
});

it('retains a required policy when replacements cannot be browsed', () => {
  const record = checklistSetup();
  state.lookups.settings.permissions.collectionRead = false;
  render(ui(record));
  fireEvent.click(screen.getByRole('button', { name: /^Step 2: Policies$/i }));
  expect(screen.getByRole('button', { name: 'Change Collection Policy' })).toBeDisabled();
  expect(screen.queryByRole('button', { name: 'Remove Collection Policy' })).toBeNull();
  expect(screen.getByText('School Collection Policy')).toBeVisible();
  expect(screen.queryByText('Collection Policy is required')).toBeNull();
  expect(state.mutate).not.toHaveBeenCalled();
});
