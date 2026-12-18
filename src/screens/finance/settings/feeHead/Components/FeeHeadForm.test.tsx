import { it, vi, expect } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

import FeeHeadForm from './FeeHeadForm';

const { saveFeeHead } = vi.hoisted(() => ({
  saveFeeHead: vi.fn(() => ({ unwrap: () => Promise.resolve({}) })),
}));

vi.mock('react-redux', () => ({
  useSelector: (selector: any) => selector({ globalState: { currentYear: { id: 'year' } } }),
}));
vi.mock('../../../hooks/useFinancePermissions', () => ({
  useFinancePermissions: () => ({ canAdd: true }),
}));
vi.mock('src/redux/customQueryAndMutation', () => ({
  default: ({ type, params }: any) => {
    if (type === 'mutation') return [saveFeeHead, { isLoading: false }];
    const items = params?.operation
      ? [
          { id: 'income', name: 'AAA income' },
          { id: 'none', name: 'None' },
        ]
      : [{ id: 'fees', name: 'Fee category' }];
    return { data: { items }, currentData: { items }, isLoading: false, isFetching: false };
  },
}));
vi.mock('src/redux/feeHeadModule/feeHeadModuleApi', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useGetFeeHeadModulesQuery: () => ({
    data: [
      { value: 8, displayName: 'Library' },
      { value: 9, displayName: 'Transport' },
    ],
    isLoading: false,
    isError: false,
  }),
}));
vi.mock('src/components/back-popup-check/BackPopUpCheck', () => ({
  BackPopUpChecked: ({ children }: any) => children,
}));
vi.mock('src/components/customDialog', () => ({
  DialogScrollContent: ({ children }: any) => children,
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/screens/finance/settings/components/DownstreamUsageWarning', () => ({
  default: () => null,
}));

it('offers stored None first in the standalone Fee Head editor and keeps it selected after blur', async () => {
  render(<FeeHeadForm open={{ value: true } as never} onClose={vi.fn()} editData={null} />);
  const category = screen.getByRole('combobox', { name: 'Income Category *' });
  fireEvent.mouseDown(category);
  const options = await screen.findAllByRole('option');
  expect(options[0]).toHaveTextContent('None');
  fireEvent.click(options[0]);
  fireEvent.blur(category);
  expect(category).toHaveTextContent('None');
  expect(screen.queryByText('Income Category is required')).not.toBeInTheDocument();
});

it('sends the selected Transport module with a new fee head', async () => {
  render(<FeeHeadForm open={{ value: true } as never} onClose={vi.fn()} editData={null} />);
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Module' }));
  expect(screen.queryByRole('option', { name: 'Library' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('option', { name: 'Transport' }));
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Fee Category *' }));
  fireEvent.click(screen.getByRole('option', { name: 'Fee category' }));
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Income Category *' }));
  fireEvent.click(screen.getByRole('option', { name: 'None' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Fee Head Name *' }), {
    target: { value: 'Transport Fee' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
  await waitFor(() => {
    expect(saveFeeHead).toHaveBeenCalledWith(
      expect.objectContaining({ body: expect.objectContaining({ module: 9 }) })
    );
  });
});
