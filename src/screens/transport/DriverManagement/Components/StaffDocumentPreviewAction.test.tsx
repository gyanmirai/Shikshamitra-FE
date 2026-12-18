import { vi, it, expect } from 'vitest';
import userEvent from '@testing-library/user-event';
import { renderWithTransportYear } from 'src/screens/transport/test-utils';
import { screen, within, waitFor } from '@testing-library/react';
import { fetchProtectedPreview } from 'src/components/preview-document/fetch-protected-preview';

import StaffDocumentPreviewAction from './StaffDocumentPreviewAction';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('src/components/preview-document/fetch-protected-preview');
vi.mock('src/components/preview-document/pdf-preview', () => ({ default: () => null }));

const document = {
  documentTypeId: 'licence-type',
  name: 'Driver licence',
  fileName: 'licence.png',
  status: 'OnFile' as const,
  isRequired: true,
  allowedExtensions: ['png'],
  maxFileSizeBytes: 1024,
};

it.each([
  { scope: { staffId: 'staff-1' }, query: 'staffId=staff-1' },
  { scope: { employeeId: 'employee-1', role: 0 }, query: 'employeeId=employee-1&role=0' },
])(
  'previews the protected staff document in the shared popup for $query',
  async ({ scope, query }) => {
    const user = userEvent.setup();
    const createObjectURL = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:transport-test');
    const revokeObjectURL = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const openWindow = vi.spyOn(window, 'open').mockImplementation(() => null);
    vi.mocked(fetchProtectedPreview).mockResolvedValue(new Blob(['image'], { type: 'image/png' }));

    try {
      renderWithTransportYear(
        <StaffDocumentPreviewAction
          document={document}
          scope={{ academicYearId: 'year-1', ...scope }}
        />
      );
      const preview = screen.getByRole('button', { name: 'Preview Driver licence' });
      await user.click(preview);

      const dialog = await screen.findByRole('dialog', {
        name: 'Driver licence · Document Preview',
      });
      const image = await within(dialog).findByRole('img', {
        name: 'Driver licence · Document Preview',
      });
      expect(image).toHaveAttribute('src', 'blob:transport-test');
      expect(fetchProtectedPreview).toHaveBeenLastCalledWith(
        `/api/transport/staff/employee-documents/licence-type/file?academicYearId=year-1&${query}`,
        expect.any(AbortSignal)
      );
      expect(openWindow).not.toHaveBeenCalled();

      await user.click(within(dialog).getByRole('button', { name: /^close$/i }));
      await waitFor(() => expect(dialog).not.toBeInTheDocument());
      expect(preview).toHaveFocus();
      expect(revokeObjectURL).toHaveBeenCalledWith('blob:transport-test');
    } finally {
      createObjectURL.mockRestore();
      revokeObjectURL.mockRestore();
      openWindow.mockRestore();
    }
  }
);
