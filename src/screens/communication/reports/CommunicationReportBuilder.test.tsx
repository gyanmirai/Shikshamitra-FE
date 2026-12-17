import type {
  CommunicationReportOptions,
  CommunicationReportRequest,
} from 'src/redux/communication/communicationReportsApi';

import { it, vi, expect, describe } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { defaultSettings } from 'src/components/settings/config-settings';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';

import { CommunicationReportBuilder } from './CommunicationReportBuilder';

const { preview, queue } = vi.hoisted(() => ({ preview: vi.fn(), queue: vi.fn() }));

vi.mock('src/redux/communication/communicationReportsApi', () => ({
  usePreviewCommunicationReportMutation: () => [preview, { isLoading: false }],
  useQueueCommunicationReportMutation: () => [queue, { isLoading: false }],
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));

const report = {
  id: 'Communication.ANN-01',
  label: 'Announcement register',
  category: 'Announcements',
  description: 'Find notices issued during the selected academic year.',
};
const options: CommunicationReportOptions = {
  academicYearId: 'active-year',
  academicYear: '2026–2027',
  startDate: '2026-04-01',
  endDate: '2027-03-31',
  reports: [report],
};

describe('Communication report builder', () => {
  it('previews within the global year and queues only the latest confirmed filters', async () => {
    preview.mockReset().mockImplementation((request: CommunicationReportRequest) => ({
      unwrap: async () => ({
        academicYear: options.academicYear,
        columns: [{ id: 'Title', label: 'Title' }],
        rows: [{ Title: 'Sample announcement' }],
        totalCount: 1,
        page: 1,
        pageSize: 25,
        normalizedFilters: { ...request.filters, status: null },
      }),
    }));
    queue.mockReset().mockReturnValue({ unwrap: () => Promise.resolve() });
    const onQueued = vi.fn();
    render(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <LocalizationProvider dateAdapter={AdapterDayjs}>
          <CommunicationReportBuilder report={report} options={options} onQueued={onQueued} />
        </LocalizationProvider>
      </ThemeProvider>
    );

    const year = screen.getByRole('textbox', { name: 'Academic year' });
    expect(year).toHaveValue(options.academicYear);
    expect(year).toHaveAttribute('readonly');
    const previewButton = screen.getByRole('button', { name: 'Preview' });
    const exportButton = screen.getByRole('button', { name: 'Queue export' });
    expect(exportButton).toBeDisabled();

    fireEvent.click(previewButton);
    await screen.findByText('Sample announcement');
    expect(preview).toHaveBeenLastCalledWith({
      reportType: report.id, format: 'excel', page: 1, pageSize: 25,
      filters: {
        academicYearId: options.academicYearId, fromDate: options.startDate, toDate: options.endDate,
        dateBasis: 'published', status: undefined, search: undefined,
      },
    });

    fireEvent.change(screen.getByRole('textbox', { name: 'Title search' }), { target: { value: 'Trip' } });
    expect(exportButton).toBeDisabled();
    expect(screen.queryByText('Sample announcement')).not.toBeInTheDocument();
    fireEvent.click(previewButton);
    await screen.findByText('Sample announcement');
    fireEvent.click(exportButton);
    await waitFor(() => expect(onQueued).toHaveBeenCalledTimes(1));
    expect(queue).toHaveBeenCalledWith({
      reportType: report.id, format: 'excel', filters: {
        academicYearId: options.academicYearId, fromDate: options.startDate, toDate: options.endDate,
        dateBasis: 'published', status: null, search: 'Trip',
      },
    });
  }, 20_000);
});
