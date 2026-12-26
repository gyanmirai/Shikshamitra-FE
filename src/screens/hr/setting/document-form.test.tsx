import { vi, it, expect } from 'vitest';
import { act, render, screen, waitFor, fireEvent } from '@testing-library/react';

import HrSetting from './index';

const save = vi.hoisted(() => vi.fn(() => ({ unwrap: async () => ({}) })));

vi.mock('react-redux', () => ({
  useSelector: (select: any) => select({ globalState: { currentYear: { id: 'year' } } }),
  useDispatch: () => vi.fn(),
}));
vi.mock('src/redux/customQueryAndMutation', () => ({
  default: ({ type }: any) => (type === 'mutation' ? [save, {}] : {}),
}));
vi.mock('src/redux/hr/employeeApi', async (original) => ({
  ...(await original<typeof import('src/redux/hr/employeeApi')>()),
  useDeleteDocumentConfigurationMutation: () => [vi.fn(), {}],
}));
vi.mock('src/screens/hr/hooks/use-hr-table-query', () => ({ useHrTableQuery: () => ({}) }));
vi.mock('src/screens/hr/hooks/use-hr-table-export', () => ({ useHrTableExport: () => vi.fn() }));
vi.mock('src/components/custom-breadcrumbs', () => ({
  CustomBreadcrumbs: ({ action }: any) => action,
}));
vi.mock('src/components/customizabaleTable', () => ({ default: () => null }));
vi.mock('src/components/customDialog', () => ({
  default: ({ open, children }: any) => (open ? children : null),
  DialogScrollContent: ({ children }: any) => children,
}));

it('preserves invalid document names and explains the inclusive size limits', async () => {
  render(<HrSetting />);
  fireEvent.click(screen.getByRole('button', { name: 'Add Document' }));
  const name = screen.getByLabelText(/Document Name/);
  const size = screen.getByRole('spinbutton');
  fireEvent.change(name, { target: { value: 'Form 16' } });
  fireEvent.change(size, { target: { value: '21' } });
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
  expect(name).toHaveValue('Form 16');
  expect(await screen.findByText('Use only letters A to Z and spaces')).toBeVisible();
  expect(screen.getByText('Enter a whole number from 1 to 20 MB')).toBeVisible();
  expect(screen.getByText('Select at least one accepted format')).toBeVisible();
  fireEvent.change(name, { target: { value: '   ' } });
  expect(await screen.findByText('Document name is required')).toBeVisible();
  fireEvent.change(size, { target: { value: '1' } });
  await waitFor(() => expect(size).toHaveAttribute('aria-invalid', 'false'));
  fireEvent.change(size, { target: { value: '1.5' } });
  await waitFor(() => expect(size).toHaveAttribute('aria-invalid', 'true'));
  fireEvent.change(size, { target: { value: '20' } });
  await waitFor(() => expect(size).toHaveAttribute('aria-invalid', 'false'));
  expect(save).not.toHaveBeenCalled();
});

it('keeps the document draft after rejection and closes only after a successful retry', async () => {
  save.mockClear();
  save.mockReturnValueOnce({ unwrap: async () => Promise.reject(new Error('Rejected')) });
  render(<HrSetting />);
  fireEvent.click(screen.getByRole('button', { name: 'Add Document' }));
  const name = screen.getByLabelText(/Document Name/);
  fireEvent.change(name, { target: { value: 'Certificate' } });
  fireEvent.mouseDown(screen.getByRole('combobox'));
  fireEvent.click(await screen.findByRole('option', { name: 'Pdf' }));
  const submit = screen.getByRole('button', { name: 'Submit' });
  fireEvent.click(submit);
  await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
  expect(name).toHaveValue('Certificate');
  fireEvent.click(submit);
  await waitFor(() => expect(name).not.toBeInTheDocument());
  expect(save).toHaveBeenCalledTimes(2);
  expect(save).toHaveBeenLastCalledWith({
    academicYearId: 'year',
    body: { title: 'Certificate', documentTypes: [4], documentSize: 5 },
  });
});

it('does not close a new document draft when an earlier save finishes', async () => {
  save.mockClear();
  let finish!: (value: object) => void;
  const pending = new Promise<object>((resolve) => {
    finish = resolve;
  });
  save.mockReturnValueOnce({ unwrap: () => pending });
  render(<HrSetting />);
  const add = screen.getByRole('button', { name: 'Add Document' });
  fireEvent.click(add);
  fireEvent.change(screen.getByLabelText(/Document Name/), { target: { value: 'Certificate' } });
  fireEvent.mouseDown(screen.getByRole('combobox'));
  fireEvent.click(await screen.findByRole('option', { name: 'Pdf' }));
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
  await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  fireEvent.click(add);
  fireEvent.change(screen.getByLabelText(/Document Name/), { target: { value: 'Passport' } });
  await act(async () => finish({}));
  expect(screen.getByLabelText(/Document Name/)).toHaveValue('Passport');
});
