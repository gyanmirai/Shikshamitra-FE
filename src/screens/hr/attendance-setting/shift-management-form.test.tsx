import { vi, it, expect } from 'vitest';
import { act, render, screen, waitFor, fireEvent } from '@testing-library/react';

import { ShiftManagementForm } from './shift-management';

const state = vi.hoisted(() => ({ save: vi.fn(), loading: false }));
vi.mock('src/redux/customQueryAndMutation', () => ({
  default: () => [state.save, { isLoading: state.loading }],
}));
vi.mock('src/screens/hr/hooks/use-hr-table-query', () => ({ useHrTableQuery: vi.fn() }));
vi.mock('src/screens/hr/hooks/use-hr-table-export', () => ({ useHrTableExport: vi.fn() }));
vi.mock('src/components/custom-breadcrumbs', () => ({ CustomBreadcrumbs: () => null }));
vi.mock('src/components/customizabaleTable', () => ({ default: () => null }));
vi.mock('src/components/customDialog', () => ({
  default: () => null,
  DialogScrollContent: ({ children }: any) => children,
}));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock('@mui/x-date-pickers', () => ({
  TimePicker: ({ label, disabled }: any) => <input aria-label={label} disabled={disabled} />,
}));

it('prevents losing edits made while the work shift is being saved', async () => {
  let finish!: () => void;
  const pending = new Promise<void>((resolve) => {
    finish = resolve;
  });
  state.save.mockReturnValueOnce({ unwrap: () => pending });
  const close = vi.fn();
  const form = <ShiftManagementForm editData={null} handleClose={close} />;
  const { rerender } = render(form);
  const name = screen.getByLabelText(/Shift Name/);
  fireEvent.change(name, { target: { value: 'Morning' } });
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
  await waitFor(() => expect(state.save).toHaveBeenCalledOnce());
  state.loading = true;
  rerender(<ShiftManagementForm editData={null} handleClose={close} />);
  expect(name).toBeDisabled();
  expect(screen.getByLabelText('Start Time')).toBeDisabled();
  expect(screen.getByLabelText('End Time')).toBeDisabled();
  expect(screen.getByLabelText('Active')).toBeDisabled();
  await act(async () => finish());
  expect(close).toHaveBeenCalledOnce();
});
