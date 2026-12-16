import { it, expect, describe } from 'vitest';

import { getVehicleDocumentStatus, buildVehicleDocumentUpload } from './vehicle-documents';

describe('vehicle documents', () => {
  it('shows a pending required file without a policy warning', () => {
    expect(getVehicleDocumentStatus({ status: 'Pending' })).toEqual({
      label: 'Pending',
      color: 'default',
    });
  });

  it('keeps a selected file pending until the server confirms it, including replacements', () => {
    expect(getVehicleDocumentStatus({ status: 'Pending' }, true).label).toBe('Pending');
    expect(getVehicleDocumentStatus({ status: 'Uploaded' }, true).label).toBe('Pending');
    expect(getVehicleDocumentStatus({ status: 'Uploaded' })).toEqual({
      label: 'Uploaded',
      color: 'success',
    });
  });

  it('sends the selected file against its document type', () => {
    const file = new File(['contents'], 'insurance.pdf', { type: 'application/pdf' });
    const form = buildVehicleDocumentUpload('insurance', file);

    expect(form.get('requiredDocumentId')).toBe('insurance');
    expect(form.get('file')).toEqual(file);
    expect(Array.from(form.keys())).toEqual(['requiredDocumentId', 'file', 'fileName']);
  });
});
