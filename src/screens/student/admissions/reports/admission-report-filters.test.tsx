import { it, vi, expect } from 'vitest';
import { LocalizationProvider } from '@mui/x-date-pickers';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

import AdmissionReportFilters from './admission-report-filters';

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));

it('keeps preview and export available in the footer outside the report settings', async () => {
  const onPreview = vi.fn();
  const onQueue = vi.fn(async () => {});
  render(
    <LocalizationProvider dateAdapter={AdapterDayjs}>
      <AdmissionReportFilters
        reportType="Inquiry"
        yearId="year-1"
        yearName="2026–2027"
        options={{
          reportTypes: ['Inquiry'],
          canGenerate: true,
          cycles: [],
          offerings: [],
          counsellors: [],
          documentSections: [],
        }}
        onPreview={onPreview}
        onQueue={onQueue}
      />
    </LocalizationProvider>
  );

  const settings = screen.getByRole('region', { name: 'Report settings' });
  const preview = screen.getByRole('button', { name: 'Preview' });
  const queue = screen.getByRole('button', { name: 'Queue export' });
  expect(settings).toContainElement(screen.getByRole('combobox', { name: /Format/ }));
  expect(settings).not.toContainElement(preview);
  expect(settings).not.toContainElement(queue);
  expect(preview.closest('footer')).toContainElement(queue);
  fireEvent.click(queue);
  await waitFor(() =>
    expect(onQueue).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ academicYearId: 'year-1', reportType: 'Inquiry', format: 'pdf' })
    )
  );
  expect(onPreview).not.toHaveBeenCalled();
});
