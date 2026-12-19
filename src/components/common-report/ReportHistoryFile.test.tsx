import { it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';

import ReportHistoryFile, { formatReportHistoryDate } from './ReportHistoryFile';

const creationTime = new Date(2026, 11, 18, 16, 5).toISOString();

it('uses the common 12-hour date and time format while preserving unavailable dates', () => {
  expect(formatReportHistoryDate(creationTime)).toBe('18-12-2026 4:05 PM');
  expect(formatReportHistoryDate(null)).toBe('—');
  expect(formatReportHistoryDate('-')).toBe('—');
});

it('uses a readable file name with its extension and retains the original name', () => {
  render(
    <ReportHistoryFile
      job={{ status: 'Completed', creationTime, fileName: 'route-capacity-20261218160500.xlsx' }}
      reportTitle="Route Capacity"
      format="excel"
      canDownload
    />
  );
  expect(screen.getByText('Route Capacity - 18-12-2026.xlsx')).toHaveAttribute(
    'title',
    'route-capacity-20261218160500.xlsx'
  );
  expect(screen.queryByText('Report ready')).not.toBeInTheDocument();
});

it.each(['Queued', 'Generating', 'Failed', 'Cancelled', 'Expired'] as const)(
  'retains the %s state in the file cell',
  (status) => {
    render(
      <ReportHistoryFile
        job={{ status, creationTime }}
        reportTitle="Route Capacity"
        format="pdf"
        canDownload={false}
      />
    );
    expect(screen.getByText(status)).toBeInTheDocument();
    expect(screen.getByText('—')).toBeInTheDocument();
  }
);

it('explains when a completed file cannot be downloaded', () => {
  render(
    <ReportHistoryFile
      job={{ status: 'Completed', creationTime }}
      reportTitle="Route Capacity"
      format="pdf"
      canDownload={false}
    />
  );
  expect(screen.getByText('Unavailable')).toBeInTheDocument();
  expect(screen.getByText('Route Capacity - 18-12-2026.pdf')).toBeInTheDocument();
});
