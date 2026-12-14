import type { VehicleDocument } from 'src/redux/transport/vehicle-management/vehicle-management-api';

import { it, vi, expect } from 'vitest';
import { renderWithProviders } from 'src/test/test-utils';
import { screen, waitFor, fireEvent } from '@testing-library/react';

import VehicleDocumentEditor from './vehicle-document-editor';

vi.mock('src/components/custom-upload', () => ({
  default: ({ onChange, error }: { onChange: (file: File) => void; error?: string }) => (
    <>
      <input
        type="file"
        aria-label="Document file"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onChange(file);
        }}
      />
      {error && <span role="alert">{error}</span>}
    </>
  ),
}));

const insurance: VehicleDocument = {
  id: 'document-1',
  requiredDocumentId: 'insurance-1',
  name: 'Insurance certificate',
  status: 'Uploaded',
};

it('stages an ordinary replacement using the saved document ID', async () => {
  const onStage = vi.fn();
  const file = new File(['sample'], 'replacement.pdf', { type: 'application/pdf' });
  renderWithProviders(
    <VehicleDocumentEditor document={insurance} onStage={onStage} onClose={vi.fn()} />
  );

  fireEvent.change(screen.getByLabelText('Document file'), { target: { files: [file] } });
  fireEvent.click(screen.getByRole('button', { name: 'Apply' }));

  await waitFor(() => expect(onStage).toHaveBeenCalledTimes(1));
  expect(onStage.mock.calls[0][0]).toEqual({
    id: 'document-1',
    requiredDocumentId: 'insurance-1',
    file,
  });
});

it('requires a file to stage a document change', async () => {
  const onStage = vi.fn();
  renderWithProviders(
    <VehicleDocumentEditor document={insurance} onStage={onStage} onClose={vi.fn()} />
  );

  fireEvent.click(screen.getByRole('button', { name: 'Apply' }));

  expect(await screen.findByText('Select a file.')).toBeInTheDocument();
  expect(onStage).not.toHaveBeenCalled();
});
