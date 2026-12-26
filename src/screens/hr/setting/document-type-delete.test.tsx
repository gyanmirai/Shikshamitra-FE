import userEvent from '@testing-library/user-event';
import { it, vi, expect, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';

import HrSetting from './index';

const mocks = vi.hoisted(() => ({ remove: vi.fn(), success: vi.fn() }));
const row = { id: 'type-1', title: 'Offer Letter', documentSize: 5, documentTypes: [0] };

vi.mock('react-redux', () => ({
  useSelector: (select: any) => 
    select({ globalState: { currentYear: { id: 'year' } }, confirmPopup: { isChanges: false } }),
  useDispatch: () => vi.fn(),
}));
vi.mock('src/redux/customQueryAndMutation', () => ({ default: () => ({}) }));
vi.mock('src/redux/hr/employeeApi', async (original) => ({
  ...(await original<typeof import('src/redux/hr/employeeApi')>()),
  useDeleteDocumentConfigurationMutation: () => [mocks.remove, { isLoading: false }],
}));
vi.mock('src/components/toast', () => ({ shikshaMitraToast: { success: mocks.success } }));
vi.mock('src/screens/hr/hooks/use-hr-table-query', () => ({
  useHrTableQuery: () => ({ data: { items: [row], totalCount: 1 } }),
}));
vi.mock('src/screens/hr/hooks/use-hr-table-export', () => ({ useHrTableExport: () => vi.fn() }));
vi.mock('src/components/custom-breadcrumbs', () => ({ CustomBreadcrumbs: () => null }));
vi.mock('src/components/customizabaleTable', () => ({
  default: ({ columns, data }: any) =>
    data.map((item: any) => (
      <div key={item.id}>
        {item.title}
        {columns.at(-1).render(undefined, item)}
      </div>
    )),
}));

beforeEach(() => vi.resetAllMocks());

async function confirmDelete() {
  await userEvent.click(screen.getByRole('button', { name: 'Delete Offer Letter' }));
  await userEvent.click(screen.getByRole('button', { name: 'Yes' }));
}

it('keeps a document type with staff files and shows why', async () => {
  const detail = 'Offer Letter has uploaded staff files, so it cannot be deleted.';
  mocks.remove.mockReturnValue({
    unwrap: async () => {
      // RTK Query rejects with a plain error object.
      // eslint-disable-next-line @typescript-eslint/no-throw-literal
      throw { status: 400, data: { errorCode: 'HR:Employee:010049', detail } };
    },
  });
  render(<HrSetting />);
  await confirmDelete();
  expect(await screen.findByRole('alert')).toHaveTextContent(detail);
  expect(mocks.success).not.toHaveBeenCalled();
});

it('reports success only after the server deletes the type', async () => {
  mocks.remove.mockReturnValue({ unwrap: () => Promise.resolve() });
  render(<HrSetting />);
  await confirmDelete();
  await waitFor(() => expect(mocks.success).toHaveBeenCalledOnce());
  expect(mocks.remove).toHaveBeenCalledWith('type-1');
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Yes' })).not.toBeInTheDocument());
});
