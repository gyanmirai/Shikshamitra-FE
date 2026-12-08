import type { AdmissionReportRequest } from 'src/redux/student/admissions/admission-reports-api';

import { expect, it, vi } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { defaultSettings } from 'src/components/settings/config-settings';
import { render, screen, within, fireEvent } from '@testing-library/react';

import AdmissionReportPreview from './admission-report-preview';

const { usePreview } = vi.hoisted(() => ({ usePreview: vi.fn() }));
vi.mock('src/redux/student/admissions/admission-reports-api', () => ({
  usePreviewAdmissionReportQuery: usePreview,
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));

const request: AdmissionReportRequest = {
  reportType: 'Inquiry',
  academicYearId: 'year',
  search: 'approved scope',
};

it('opens the Academic-style table preview with ten rows and no workspace toolbar', () => {
  const data = { columns: ['Source'], rows: [{ Source: 'Walk-in' }], totalCount: 22 };
  usePreview.mockReturnValue({ data, currentData: data });
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <AdmissionReportPreview owner="school:user" request={request} onClose={vi.fn()} />
    </ThemeProvider>
  );
  const drawer = within(screen.getByRole('dialog', { name: 'Inquiry Register and Follow-ups' }));

  expect(
    drawer.getByRole('table', { name: 'Inquiry Register and Follow-ups preview' })
  ).toBeInTheDocument();
  expect(drawer.getByRole('cell', { name: 'Walk-in' })).toBeInTheDocument();
  expect(drawer.queryByRole('textbox', { name: 'Search report preview' })).not.toBeInTheDocument();
  expect(drawer.getByText('Rows:')).toBeInTheDocument();
  expect(usePreview).toHaveBeenLastCalledWith(
    { owner: 'school:user', request: { ...request, skipCount: 0, maxResultCount: 10 } },
    { refetchOnMountOrArgChange: true }
  );

  fireEvent.click(drawer.getByRole('button', { name: 'Go to next page' }));
  expect(usePreview).toHaveBeenLastCalledWith(
    { owner: 'school:user', request: { ...request, skipCount: 10, maxResultCount: 10 } },
    { refetchOnMountOrArgChange: true }
  );

  fireEvent.click(drawer.getByRole('button', { name: 'Source' }));
  expect(usePreview).toHaveBeenLastCalledWith(
    {
      owner: 'school:user',
      request: { ...request, skipCount: 0, maxResultCount: 10, sorting: 'Source asc' },
    },
    { refetchOnMountOrArgChange: true }
  );
});
