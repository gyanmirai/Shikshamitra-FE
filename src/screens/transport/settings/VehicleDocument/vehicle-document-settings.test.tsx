import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { mockViewport } from 'src/test/mock-viewport';
import { it, vi, expect, describe, afterEach } from 'vitest';
import { defaultSettings } from 'src/components/settings/config-settings';
import { render, screen, within, waitFor, fireEvent } from '@testing-library/react';

import VehicleDocumentForm from './Components/VehicleDocumentForm';
import VehicleDocumentTable from './Components/VehicleDocumentTable';

vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  usePathname: () => '/transport/settings/vehicleDocument',
  useRouter: () => ({ push: vi.fn() }),
}));

const theme = createTheme(defaultSettings);
const legacyDocument = {
  id: 'insurance-type',
  name: 'Insurance certificate',
  maxSizeMb: 5,
  acceptedFormats: [4],
  isRequired: true,
  isActive: false,
};

afterEach(() => vi.unstubAllGlobals());

it.each([1280, 390])('keeps both vehicle document actions direct at %ipx', (viewport) => {
  mockViewport(viewport);
  render(
    <ThemeProvider theme={theme}>
      <VehicleDocumentTable
        data={[legacyDocument]}
        isLoading={false}
        isRefreshing={false}
        errorContent={null}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />
    </ThemeProvider>
  );
  const row = screen.getByRole('row', { name: /Insurance certificate/ });
  expect(
    within(row)
      .getAllByRole('button')
      .map((button) => button.getAttribute('aria-label'))
  ).toEqual(['Edit Insurance certificate', 'Delete Insurance certificate']);
});

function openEditor(onSave = vi.fn().mockResolvedValue(undefined)) {
  const store = configureStore({ reducer: { confirmPopup: () => ({ isChanges: false }) } });
  render(
    <Provider store={store}>
      <ThemeProvider theme={theme}>
        <VehicleDocumentForm editData={legacyDocument} onClose={vi.fn()} onSave={onSave} />
      </ThemeProvider>
    </Provider>
  );
  return onSave;
}

describe('vehicle document editor', () => {
  it('loads and preserves the saved document requirement and other settings', async () => {
    const save = openEditor();

    expect(screen.getByRole('switch', { name: 'Required document' })).toBeChecked();
    expect(screen.queryByRole('switch', { name: 'Track expiry' })).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Missing document' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Update' }));

    await waitFor(() =>
      expect(save).toHaveBeenCalledWith({
        name: 'Insurance certificate',
        maxSizeMb: 5,
        acceptedFormats: [4],
        isRequired: true,
        isActive: false,
      })
    );
  });

  it('allows a required document to be changed to optional', async () => {
    const save = openEditor();
    fireEvent.click(screen.getByRole('switch', { name: 'Required document' }));
    fireEvent.click(screen.getByRole('button', { name: 'Update' }));
    await waitFor(() =>
      expect(save).toHaveBeenCalledWith(expect.objectContaining({ isRequired: false }))
    );
  });

  it('rejects a file size above the limit and shows the error beside the field', async () => {
    const save = openEditor();
    const size = screen.getByRole('textbox', { name: /Maximum file size/ });
    fireEvent.change(size, { target: { value: '11' } });
    fireEvent.click(screen.getByRole('button', { name: 'Update' }));

    await screen.findByText('Enter a whole number from 1 to 10 MB.');
    expect(size).toHaveAccessibleDescription('Enter a whole number from 1 to 10 MB.');
    expect(save).not.toHaveBeenCalled();
  });

  it('keeps the draft open and shows a rejected name beside the field', async () => {
    const message = 'A document with this name already exists.';
    const save = vi.fn().mockRejectedValue({
      status: 400,
      data: { errors: { 'input.Name': [message] } },
    });
    openEditor(save);
    fireEvent.click(screen.getByRole('button', { name: 'Update' }));

    await screen.findByText(message);
    expect(screen.getByRole('textbox', { name: /Document name/ })).toHaveAccessibleDescription(
      message
    );
    expect(screen.getByRole('button', { name: 'Update' })).toBeEnabled();
  });
});
