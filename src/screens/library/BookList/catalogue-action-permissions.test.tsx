import { it, vi, expect, beforeEach } from 'vitest';
import { clearCachedAuthSession } from 'src/redux/session-cache';
import { act, render, screen, waitFor, fireEvent } from '@testing-library/react';
import {
  catalogueTestStore,
  catalogueTestWrapper,
} from 'src/screens/library/settings/catalogue-configuration/catalogue-test-fixture';

import BookList from './index';
import { deletionRow, serveDeletionList } from './catalogue-delete.fixture';

const navigation = vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://library.test';
  return { view: 'list' };
});

vi.mock('next-auth/react', () => ({ getSession: async () => null, signOut: vi.fn() }));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/routes/hooks', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('next/navigation', () => ({
  usePathname: () => '/library/book-list',
  useRouter: () => ({ replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams({ view: navigation.view }),
}));

beforeEach(() => {
  window.history.replaceState(null, '', '/library/book-list');
  clearCachedAuthSession();
  serveDeletionList();
});

it.each([
  { view: 'list', grant: undefined, add: false, edit: false },
  { view: 'cover', grant: undefined, add: false, edit: false },
  { view: 'summary', grant: undefined, add: false, edit: false },
  { view: 'list', grant: 'Library.AllBooks.Add', add: true, edit: false },
  { view: 'list', grant: 'Library.AllBooks.Update', add: false, edit: true },
  { view: 'cover', grant: 'Library.AllBooks.Update', add: false, edit: true },
  { view: 'summary', grant: 'Library.AllBooks.Update', add: false, edit: true },
])('shows catalogue actions for $grant in $view view', async ({ view, grant, add, edit }) => {
  navigation.view = view;
  const grants = grant ? ['Library.AllBooks.View', grant] : ['Library.AllBooks.View'];
  const store = catalogueTestStore(grants);
  render(<BookList />, { wrapper: catalogueTestWrapper(store) });

  await screen.findByText(deletionRow.title);
  expect(screen.getByRole('button', { name: `Open ${  deletionRow.title}` })).toBeEnabled();
  expect(screen.queryByText(/Lorem ipsum/i)).toBeNull();
  if (view === 'cover') {
    fireEvent.click(screen.getByRole('button', { name: `More actions for ${  deletionRow.title}` }));
    expect(screen.getByRole('menuitem', { name: 'View' })).toBeInTheDocument();
  }

  expect(Boolean(screen.queryByRole('button', { name: 'Add Book', hidden: true }))).toBe(add);
  const editRole = view === 'cover' ? 'menuitem' : 'button';
  expect(Boolean(screen.queryByRole(editRole, { name: 'Edit', hidden: true }))).toBe(edit);
});

it.each([true, false])(
  'checks the reservation grant before offering to reserve (%s)',
  async (allowed) => {
    navigation.view = 'cover';
    const store = catalogueTestStore([
      'Library.AllBooks.View',
      ...(allowed ? ['Library.IssueReturn.Reserve'] : []),
    ]);
    render(<BookList />, { wrapper: catalogueTestWrapper(store) });
    fireEvent.click(
      await screen.findByRole('button', { name: `More actions for ${  deletionRow.title}` })
    );
    expect(screen.getByRole('menuitem', { name: 'View Reservations' })).toBeEnabled();
    expect(Boolean(screen.queryByRole('menuitem', { name: 'Reserve Book' }))).toBe(allowed);
    expect(screen.queryByRole('menuitem', { name: 'Delete' })).toBeNull();
  }
);

it('keeps focus through a search, withholds one-character results and preserves the selected view', async () => {
  navigation.view = 'summary';
  const store = catalogueTestStore(['Library.AllBooks.View']);
  render(<BookList />, { wrapper: catalogueTestWrapper(store) });
  await screen.findByText(deletionRow.title);
  const input = screen.getByLabelText('Search by title, author, or ISBN');
  act(() => input.focus());
  fireEvent.change(input, { target: { value: 'A' } });
  expect(screen.getByText(/Enter at least two characters/i)).toBeVisible();
  expect(screen.queryByText(deletionRow.title)).toBeNull();
  fireEvent.change(input, { target: { value: 'Atlas' } });
  await waitFor(() => expect(screen.getByText(deletionRow.title)).toBeVisible());
  expect(input).toHaveFocus();
  expect(new URLSearchParams(window.location.search).get('search')).toBe('Atlas');
  expect(new URLSearchParams(window.location.search).get('view')).toBe('summary');
});
