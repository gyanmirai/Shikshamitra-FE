import { vi, it, expect } from 'vitest';
import { render, screen, within, waitFor, fireEvent } from '@testing-library/react';

import { ThemeProvider } from '@mui/material/styles';

import { createTheme } from 'src/theme/create-theme';
import { useBoolean } from 'src/hooks/use-boolean';
import { financePermissions } from 'src/constants/finance-menu';
import { defaultSettings } from 'src/components/settings';

import FeeCategoryTable from './FeeCategoryTable';

const query = vi.hoisted(() => ({
  currentData: {
    totalCount: 1,
    items: [
      { id: 'category-1', name: 'Academic fees', isActive: true, isUsedInDownstream: true, feeHeads: [], totalFeeHeads: 0 },
    ],
  },
  isLoading: false,
  isFetching: false,
}));
const { patchCategory } = vi.hoisted(() => ({
  patchCategory: vi.fn(() => ({ unwrap: async () => ({}) })),
}));

vi.mock('react-redux', () => ({
  useDispatch: () => vi.fn(),
  useSelector: (select: (state: unknown) => unknown) =>
    select({
      globalState: { currentYear: { id: 'year-1' } },
      confirmPopup: { isChanges: false },
      auth: {
        permissions: Object.values(financePermissions.fees.settings.feeCategoryActions).map(
          (name) => ({ name, isGranted: true })
        ),
      },
    }),
}));

vi.mock('src/redux/customQueryAndMutation', () => ({
  default: ({ type }: { type: string }) => (type === 'query' ? query : [patchCategory, {}]),
}));

vi.mock('src/redux/feeCategory/feeCategoryApi', () => ({
  feeCategoryApi: {},
  useGetFeeCategoriesQuery: vi.fn(),
  useGetFeeCategoryByIdQuery: () => ({}),
  useDeleteFeeCategoryMutation: () => [vi.fn()],
  usePatchFeeCategoryStatusMutation: vi.fn(),
}));

const theme = createTheme(defaultSettings);
const headers = () =>
  within(screen.getByRole('table', { name: 'Fee categories table' }))
    .getAllByRole('columnheader')
    .map((header) => header.textContent?.trim());

function FeeCategoriesFixture() {
  const onAddFeeCategory = useBoolean();

  return (
    <ThemeProvider theme={theme}>
      <FeeCategoryTable
        onAddFeeCategory={onAddFeeCategory}
        setEditData={vi.fn()}
        onView={vi.fn()}
      />
    </ThemeProvider>
  );
}

it('can archive a referenced fee category with the future-use confirmation', async () => {
  render(<FeeCategoriesFixture />);
  fireEvent.click(screen.getByRole('button', { name: 'Archive' }));

  const dialog = within(screen.getByRole('dialog', { name: 'Archive Fee Category?' }));
  expect(dialog.getByRole('region', { name: 'scrollable content' })).toHaveTextContent(
    /^Academic fees will be unavailable for future use\.$/
  );
  expect(dialog.queryByRole('textbox')).not.toBeInTheDocument();
  fireEvent.click(dialog.getByRole('button', { name: 'Archive' }));

  await waitFor(() =>
    expect(patchCategory).toHaveBeenCalledExactlyOnceWith({
      id: 'category-1',
      body: {
        isActive: false,
        deactivationReason: 'Archived through Finance settings (automatic audit note).',
      },
    })
  );
});

it('uses the neutral confirmation button to restore a fee category', async () => {
  const category = query.currentData.items[0];
  category.isActive = false;
  patchCategory.mockClear();
  try {
    render(<FeeCategoriesFixture />);
    fireEvent.click(screen.getByRole('button', { name: 'Restore' }));

    const dialog = within(screen.getByRole('dialog', { name: 'Restore Fee Category' }));
    const restore = dialog.getByRole('button', { name: 'Restore' });
    expect(restore).toHaveClass('MuiButton-contained', 'MuiButton-colorInherit');
    expect(patchCategory).not.toHaveBeenCalled();

    fireEvent.click(restore);
    await waitFor(() =>
      expect(patchCategory).toHaveBeenCalledExactlyOnceWith({
        id: 'category-1',
        body: { isActive: true, deactivationReason: null },
      })
    );
  } finally {
    category.isActive = true;
  }
});

it('shows fee category headers and the Columns menu in the same order', () => {
  const expected = ['Category name', 'Mapped fee heads', 'Description', 'Status', 'Actions'];
  render(<FeeCategoriesFixture />);
  expect(headers()).toEqual(expected);

  fireEvent.click(screen.getByRole('button', { name: 'Columns' }));
  expect(screen.getAllByRole('checkbox')).toEqual(
    expected.map((name) => screen.getByRole('checkbox', { name }))
  );
});

it('retains the hidden columns when reopening the fee category table', () => {
  window.localStorage.clear();
  try {
    const { unmount } = render(<FeeCategoriesFixture />);
    fireEvent.click(screen.getByRole('button', { name: 'Columns' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Description' }));
    unmount();

    render(<FeeCategoriesFixture />);
    expect(headers()).not.toContain('Description');
    fireEvent.click(screen.getByRole('button', { name: 'Columns' }));
    expect(screen.getByRole('checkbox', { name: 'Description' })).not.toBeChecked();
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(screen.getByRole('checkbox', { name: 'Description' })).toBeChecked();
  } finally {
    window.localStorage.clear();
  }
});

it('renders table skeleton rows while saved fee categories refresh and restores the results', () => {
  const { rerender } = render(<FeeCategoriesFixture />);
  expect(screen.getByText('Academic fees')).toBeVisible();

  query.isFetching = true;
  rerender(<FeeCategoriesFixture />);

  const categories = screen.getByRole('table', { name: 'Fee categories table' });
  expect(within(categories).getByRole('columnheader', { name: /category name/i })).toBeVisible();
  expect(categories).toHaveAttribute('aria-busy', 'true');
  expect(categories.querySelector('tbody .MuiSkeleton-root')).toBeInTheDocument();
  expect(within(categories).queryByText('Academic fees')).not.toBeInTheDocument();
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();

  query.isFetching = false;
  rerender(<FeeCategoriesFixture />);
  const refreshedCategories = screen.getByRole('table', { name: 'Fee categories table' });
  expect(within(refreshedCategories).getByText('Academic fees')).toBeVisible();
  expect(refreshedCategories).not.toHaveAttribute('aria-busy');
});
