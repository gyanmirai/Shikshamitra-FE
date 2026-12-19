import type { VehicleDocument } from 'src/redux/transport/vehicle-management/vehicle-management-api';

import { it, vi, expect } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { renderWithTransportYear } from 'src/screens/transport/test-utils';
import { act, screen, waitFor, fireEvent } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';

import VehicleDocumentEditor from './vehicle-document-editor';

const theme = createTheme(defaultSettings);

const insurance: VehicleDocument = {
  id: 'document-1',
  requiredDocumentId: 'insurance-1',
  name: 'Insurance certificate',
  status: 'Uploaded',
};

it('stages an ordinary replacement using the saved document ID', async () => {
  const onStage = vi.fn();
  const file = new File(['sample'], 'replacement.pdf', { type: 'application/pdf' });
  renderWithTransportYear(
    <ThemeProvider theme={theme}>
      <VehicleDocumentEditor document={insurance} onStage={onStage} onClose={vi.fn()} />
    </ThemeProvider>
  );

  fireEvent.change(document.querySelector('input[type="file"]')!, { target: { files: [file] } });
  fireEvent.click(screen.getByRole('button', { name: 'Apply' }));

  await waitFor(() => expect(onStage).toHaveBeenCalledTimes(1));
  expect(onStage.mock.calls[0][0]).toEqual({
    id: 'document-1',
    requiredDocumentId: 'insurance-1',
    file,
  });
});

it('clears the missing-file error on valid selection and restores it on removal', async () => {
  const onStage = vi.fn();
  renderWithTransportYear(
    <ThemeProvider theme={theme}>
      <VehicleDocumentEditor document={insurance} onStage={onStage} onClose={vi.fn()} />
    </ThemeProvider>
  );

  fireEvent.click(screen.getByRole('button', { name: 'Apply' }));

  expect(await screen.findByText('Select a file.')).toBeInTheDocument();
  expect(onStage).not.toHaveBeenCalled();
  const file = new File(['sample'], 'replacement.pdf', { type: 'application/pdf' });
  const input = document.querySelector('input[type="file"]')!;
  await act(async () => fireEvent.change(input, { target: { files: [file] } }));
  expect(screen.getByText(file.name)).toBeVisible();
  expect(input).not.toHaveAttribute('aria-invalid', 'true');
  expect(screen.queryByText('Select a file.')).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: `Remove ${file.name}` }));
  expect(await screen.findByText('Select a file.')).toBeInTheDocument();
  expect(screen.queryByText(file.name)).not.toBeInTheDocument();
  expect(onStage).not.toHaveBeenCalled();
});
