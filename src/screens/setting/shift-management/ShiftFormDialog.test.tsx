import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { renderWithProviders } from 'src/test/test-utils';
import { vi, it, expect, describe, beforeEach } from 'vitest';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { defaultSettings } from 'src/components/settings/config-settings';
import { screen, within, waitFor, fireEvent } from '@testing-library/react';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';

import { ShiftFormDialog } from './ShiftFormDialog';

import type { ShiftRecord } from './use-shift-form';

const mocks = vi.hoisted(() => ({ busy: false, mutate: vi.fn() }));
vi.mock('src/components/institute-field-formatting/use-institute-field-preview', () => ({
  useInstituteFieldPreview: () => undefined,
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => <span aria-hidden /> }));
vi.mock('src/components/iconify/iconify', () => ({ Iconify: () => <span aria-hidden /> }));
vi.mock('src/redux/customQueryAndMutation', () => ({
  default: () => [mocks.mutate, { isLoading: mocks.busy }],
}));

const savedShift: ShiftRecord = {
  id: 'shift-1',
  shiftName: 'Morning shift',
  startTime: '08:00:00',
  endTime: '12:00:00',
};

function renderForm(editData: ShiftRecord | null = null) {
  const onClose = vi.fn();
  renderWithProviders(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <LocalizationProvider dateAdapter={AdapterDayjs}>
        <ShiftFormDialog editData={editData} onClose={onClose} />
      </LocalizationProvider>
    </ThemeProvider>
  );
  return onClose;
}

beforeEach(() => {
  mocks.busy = false;
  mocks.mutate.mockReset();
});

describe('Shift form presentation and close guard', () => {
  it('rejects a whitespace-only shift name', async () => {
    renderForm(savedShift);
    const name = screen.getByRole('textbox', { name: /Shift name/ });
    fireEvent.change(name, { target: { value: '   ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    expect(await screen.findByText('Shift name is required')).toBeVisible();
    expect(mocks.mutate).not.toHaveBeenCalled();
  });

  it('trims the shift name in the request', async () => {
    mocks.mutate.mockReturnValue({ unwrap: async () => ({}) });
    const onClose = renderForm(savedShift);
    fireEvent.change(screen.getByRole('textbox', { name: /Shift name/ }), {
      target: { value: '  Revised shift  ' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(mocks.mutate).toHaveBeenCalledWith({
      id: 'shift-1',
      body: { shiftName: 'Revised shift', startTime: '08:00:00', endTime: '12:00:00' },
    });
  });

  it.each(['08:00:00', '07:59:00'])('rejects an end time of %s for an 8 AM start', async (endTime) => {
    renderForm({ ...savedShift, endTime });
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    expect(await screen.findByText('End time must be after start time.')).toBeVisible();
    expect(mocks.mutate).not.toHaveBeenCalled();
  });

  it('uses field labels for an incomplete time', async () => {
    renderForm({ ...savedShift, startTime: 'Invalid Date' });
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    expect(await screen.findByText('Enter a complete start time.')).toBeVisible();
    expect(mocks.mutate).not.toHaveBeenCalled();
  });

  it('shows the end time rule when the server rejects the range', async () => {
    mocks.mutate.mockReturnValue({
      unwrap: vi.fn().mockRejectedValue({ status: 400, data: { error: { code: 'HR:Attendance:020311' } } }),
    });
    renderForm(savedShift);
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    expect(await screen.findByText('End time must be after start time.')).toBeVisible();
  });

  it('groups required fields under the shared section with header help', () => {
    renderForm();
    expect(
      screen.getByRole('heading', { name: 'Shift Details' }).closest('section')
    ).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Shift Details information' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Add Shift information' })).toBeVisible();
    expect(screen.getByRole('textbox', { name: /Shift name/ })).toBeRequired();
    ['startTime', 'endTime'].forEach((name) => {
      expect(document.querySelector(`input[name="${name}"]`)).toBeRequired();
    });
    expect(screen.queryByText('Shift Start Time')).not.toBeInTheDocument();
  });

  it('closes a clean form once without a discard decision', () => {
    const onClose = renderForm();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalledOnce();
    expect(
      screen.queryByRole('dialog', { name: 'Discard Unsaved Changes?' })
    ).not.toBeInTheDocument();
    expect(mocks.mutate).not.toHaveBeenCalled();
  });

  it.each(['Cancel', 'close', 'Escape'])('protects the same draft through %s', async (action) => {
    const onClose = renderForm();
    fireEvent.change(screen.getByRole('textbox', { name: /Shift name/ }), {
      target: { value: 'UI draft' },
    });
    if (action === 'Escape') fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    else fireEvent.click(screen.getByRole('button', { name: action }));
    const confirmation = await screen.findByRole('dialog', { name: 'Discard Unsaved Changes?' });
    fireEvent.click(within(confirmation).getByRole('button', { name: 'Keep editing' }));
    expect(screen.getByRole('textbox', { name: /Shift name/ })).toHaveValue('UI draft');
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    const second = await screen.findByRole('dialog', { name: 'Discard Unsaved Changes?' });
    fireEvent.click(within(second).getByRole('button', { name: 'Discard changes' }));
    expect(onClose).toHaveBeenCalledOnce();
    expect(screen.getByRole('textbox', { name: /Shift name/ })).toHaveValue('');
    expect(mocks.mutate).not.toHaveBeenCalled();
  });

  it('locks inputs, Cancel and shell close while a save is busy', () => {
    mocks.busy = true;
    const onClose = renderForm();
    expect(screen.getByRole('textbox', { name: /Shift name/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'close' })).toBeDisabled();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
    expect(mocks.mutate).not.toHaveBeenCalled();
  });
});
