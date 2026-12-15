import { useState } from 'react';
import { it, vi, expect, describe } from 'vitest';
import { act, render, screen, fireEvent, waitFor } from '@testing-library/react';

import ConcessionDocumentList from './ConcessionDocumentList';

const state = vi.hoisted(() => ({ upload: vi.fn() }));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/components/preview-document/DocumentPreviewDialog', () => ({ default: () => null }));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock('src/redux/customQueryAndMutation', () => ({
  default: ({ type }: any) =>
    type === 'query' ? { isLoading: false } : [state.upload, { isLoading: false }],
}));
vi.mock('src/redux/finance/concessionType', () => ({ useGetConcessionTypeByIdQuery: vi.fn() }));
vi.mock('src/redux/finance/ConcessionManagement/concessionManagementApi', () => ({
  useUploadConcessionDocumentFileMutation: vi.fn(),
}));

const requirements = [
  {
    documentId: 'proof',
    documentName: 'Income proof',
    isRequired: true,
    acceptedFormats: [4],
    maxFileSizeBytes: 1024 * 1024,
  },
];
function Documents() {
  const [documents, setDocuments] = useState<any[]>([]);
  return (
    <ConcessionDocumentList
      concessionId="type"
      concessionName="Concession"
      submittedDocuments={documents}
      onSave={setDocuments}
      requirements={requirements}
      canView
    />
  );
}

describe('concession supporting documents', () => {
  it('keeps upload progress and locks inside the document card until the file is saved', async () => {
    let finishUpload!: (result: { url: string }) => void;
    state.upload.mockReturnValue({
      unwrap: () =>
        new Promise<{ url: string }>((resolve) => {
          finishUpload = resolve;
        }),
    });
    render(<Documents />);
    fireEvent.change(screen.getByLabelText('Choose Income proof file'), {
      target: { files: [new File(['proof'], 'income-proof.pdf', { type: 'application/pdf' })] },
    });
    expect(screen.getByRole('region', { name: 'Income proof' })).toHaveAttribute(
      'aria-busy',
      'true'
    );
    expect(screen.getByRole('button', { name: 'Upload Income proof' })).toBeDisabled();
    expect(screen.getByRole('progressbar', { name: 'Upload Income proof' })).toBeVisible();
    await act(async () => {
      finishUpload({ url: '/files/income-proof.pdf' });
    });
    expect(screen.getByText('income-proof.pdf')).toBeVisible();
    expect(screen.getByRole('region', { name: 'Income proof' })).toHaveAttribute(
      'aria-busy',
      'false'
    );
    expect(screen.getByRole('button', { name: 'Replace Income proof' })).toBeEnabled();
  });

  it('makes document requirements available from a keyboard-focusable info icon', async () => {
    render(<Documents />);
    const info = screen.getByRole('button', { name: 'Income proof requirements' });
    act(() => info.focus());
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Mandatory · PDF · Max 1 MB');
    expect(
      screen.getByRole('button', { name: 'Upload Income proof' })
    ).not.toHaveAccessibleDescription();
  });

  it('marks required documents with an asterisk and updates the status after upload and remove', async () => {
    state.upload.mockReturnValue({
      unwrap: () => Promise.resolve({ url: '/files/income-proof.pdf' }),
    });
    render(<Documents />);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Upload Income proof' })
    ).not.toHaveAccessibleDescription();
    expect(screen.getByText('*', { exact: true })).toBeVisible();
    expect(screen.queryByText(/Income proof is required/)).not.toBeInTheDocument();
    expect(screen.getByLabelText('Choose Income proof file')).toHaveAttribute(
      'aria-required',
      'true'
    );
    expect(screen.getByLabelText('Choose Income proof file')).not.toHaveAttribute(
      'aria-invalid',
      'true'
    );
    expect(screen.getByText('Not uploaded')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Upload Income proof' })).toBeEnabled();
    fireEvent.change(screen.getByLabelText('Choose Income proof file'), {
      target: { files: [new File(['proof'], 'income-proof.pdf', { type: 'application/pdf' })] },
    });
    await waitFor(() => expect(screen.getByText('income-proof.pdf')).toBeVisible());
    expect(screen.queryByText(/Uploaded ·/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Income proof is required/)).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    const replace = screen.getByRole('button', { name: 'Replace Income proof' });
    expect(replace).toBeEnabled();
    expect(replace.nextElementSibling).toBe(
      screen.getByRole('button', { name: 'Preview Income proof' })
    );
    fireEvent.click(screen.getByRole('button', { name: 'Remove Income proof' }));
    expect(screen.getByText('Not uploaded')).toBeVisible();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Upload Income proof' })
    ).not.toHaveAccessibleDescription();
  });
});
