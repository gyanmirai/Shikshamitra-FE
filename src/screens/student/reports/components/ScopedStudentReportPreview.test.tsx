import { vi, it, expect, describe, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

import ScopedStudentReportPreview from './ScopedStudentReportPreview';

const mocks = vi.hoisted(() => ({
  queue: vi.fn(),
  report: vi.fn(),
}));

vi.mock('../hooks/use-scoped-student-report-preview', () => ({
  useScopedStudentReportPreview: mocks.report,
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));

const props = {
  request: { reportType: 'GenderSummary' as const, academicYearId: 'year-1', divisionId: 'a' },
  title: 'Genderwise Summary',
  scopeLabel: '2026–27 · Division A',
  canGenerate: true,
  onClose: vi.fn(),
  onQueue: mocks.queue,
  onClearFilters: vi.fn(),
};

function mockPreview({ grandTotal, totalCount }: { grandTotal: number; totalCount: number }) {
  mocks.report.mockReturnValue({
    preview: {
      currentData: {
        columns: ['Gender', 'Active students'],
        rows: totalCount ? [{ Gender: 'Not recorded', 'Active students': '2' }] : [],
        grandTotal,
        totalCount,
      },
      isError: false,
      isFetching: false,
    },
    page: 0,
    size: 25,
  });
}

describe('Scoped student report preview', () => {
  beforeEach(() => {
    mocks.queue.mockClear();
  });

  it('shows the full-scope missing-address count and queues address labels in the selected format', () => {
    mocks.report.mockReturnValue({
      preview: {
        currentData: {
          columns: ['Student', 'Address'],
          rows: [{ Student: 'Sample Student', Address: 'Street\nCity' }],
          totalCount: 1,
          skippedCount: 1432,
        },
        isError: false,
        isFetching: false,
      },
      page: 0,
      size: 25,
    });
    render(
      <ScopedStudentReportPreview
        {...props}
        title="Address Label Report"
        request={{ reportType: 'AddressLabels', academicYearId: 'year-1', format: 'excel' }}
      />
    );
    expect(
      screen.getByText('1,432 students skipped because an address label was unavailable.')
    ).toBeVisible();
    expect(screen.getByText('Street City')).toHaveStyle({ whiteSpace: 'pre-line' });
    fireEvent.click(screen.getByRole('button', { name: 'Queue export' }));
    expect(mocks.queue).toHaveBeenCalledExactlyOnceWith({
      reportType: 'AddressLabels',
      academicYearId: 'year-1',
      format: 'excel',
      skipCount: 0,
      maxResultCount: 100,
    });
  });
  it('shows scope information on demand, backend count, and grand total independently of visible rows', async () => {
    mockPreview({ grandTotal: 1200, totalCount: 26 });
    render(<ScopedStudentReportPreview {...props} />);

    expect(screen.getByRole('dialog', { name: 'Genderwise Summary' })).toBeVisible();
    expect(screen.queryByText('2026–27 · Division A')).not.toBeInTheDocument();
    fireEvent.mouseOver(screen.getByRole('button', { name: 'Report scope' }));
    expect(await screen.findByRole('tooltip')).toHaveTextContent('2026–27 · Division A');
    expect(screen.getByRole('cell', { name: 'Not recorded' })).toBeVisible();
    expect(screen.getByText('Grand total')).toBeVisible();
    expect(screen.getByText('1,200')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Queue export' }));
    expect(mocks.queue).toHaveBeenCalledExactlyOnceWith({
      ...props.request,
      skipCount: 0,
      maxResultCount: 100,
    });
  });

  it('displays report dates as DD-MM-YYYY and leaves identifiers unchanged', () => {
    mocks.report.mockReturnValue({
      preview: {
        currentData: {
          columns: ['Student', 'Exit date', 'GR number'],
          rows: [
            { Student: 'Sample Student', 'Exit date': '2026-12-18', 'GR number': '2026-12-18' },
          ],
          totalCount: 1,
        },
        isError: false,
        isFetching: false,
      },
      page: 0,
      size: 25,
    });
    render(
      <ScopedStudentReportPreview
        {...props}
        request={{ reportType: 'LeftStudentList', academicYearId: 'year-1' }}
      />
    );
    expect(screen.getByRole('cell', { name: '18-12-2026' })).toBeVisible();
    expect(screen.getByRole('cell', { name: '2026-12-18' })).toBeVisible();
  });

  it('lets the user clear the report scope when no active students match', () => {
    mockPreview({ grandTotal: 0, totalCount: 0 });
    render(<ScopedStudentReportPreview {...props} />);

    expect(screen.getByText('No active students match this report’s filters.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Queue export' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(props.onClearFilters).toHaveBeenCalledOnce();
  });

  it('shows an exit-specific empty state and clears a date-only filter', () => {
    const onClearFilters = vi.fn();
    mocks.report.mockReturnValue({
      preview: {
        currentData: { columns: ['Student', 'Exit date'], rows: [], totalCount: 0 },
        isError: false,
        isFetching: false,
      },
      page: 0,
      size: 25,
    });
    render(
      <ScopedStudentReportPreview
        {...props}
        request={{ reportType: 'LeftStudentList', academicYearId: 'year-1', exitTo: '2026-11-05' }}
        onClearFilters={onClearFilters}
      />
    );

    expect(screen.getByText('No recorded exits match this report’s filters.')).toBeVisible();
    expect(screen.queryByText('Grand total')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Queue export' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(onClearFilters).toHaveBeenCalledOnce();
  });

  it('explains when the required birthday dates have no matches', () => {
    mocks.report.mockReturnValue({
      preview: {
        currentData: {
          columns: ['Student', 'Class', 'Division', 'Birthday'],
          rows: [],
          totalCount: 0,
        },
        isError: false,
        isFetching: false,
      },
      page: 0,
      size: 25,
    });
    render(
      <ScopedStudentReportPreview
        {...props}
        title="All Birthday Wish List Report"
        request={{
          reportType: 'BirthdayWishList',
          academicYearId: 'year-1',
          birthdayFrom: '2026-07-01',
          birthdayTo: '2026-07-05',
        }}
      />
    );

    expect(screen.getByText('No birthdays match the selected scope and dates.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Queue export' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Clear filters' })).not.toBeInTheDocument();
  });

  it('uses the shared drawer to open the saved file with current masked compliance rows', () => {
    const onDownload = vi.fn();
    mocks.report.mockReturnValue({
      preview: {
        currentData: {
          columns: ['Student', 'Aadhaar verification'],
          rows: [{ Student: 'Sample Student', 'Aadhaar verification': 'PendingReview' }],
          totalCount: 1,
        },
        isError: false,
        isFetching: false,
      },
      page: 0,
      size: 25,
    });
    render(
      <ScopedStudentReportPreview
        {...props}
        title="UDISE+ Baseline"
        request={{ reportType: 'UdiseBaseline', academicYearId: 'year-1' }}
        readOnly
        onDownload={onDownload}
      />
    );

    expect(screen.getByRole('dialog', { name: 'UDISE+ Baseline' })).toBeVisible();
    expect(screen.getByRole('cell', { name: 'Pending Review' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Queue export' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Download Excel' }));
    expect(onDownload).toHaveBeenCalledOnce();
  });

  it('locks the drawer while queueing and suppresses actions if access is revoked', () => {
    mockPreview({ grandTotal: 1200, totalCount: 26 });
    const { rerender } = render(<ScopedStudentReportPreview {...props} isQueueing />);

    expect(screen.getByRole('button', { name: 'Queue export' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Close report preview' })).toBeDisabled();

    mocks.report.mockReturnValue({
      preview: {
        isError: true,
        isFetching: false,
        error: { status: 403 },
        data: { columns: ['Student'], rows: [{ Student: 'Sample Student' }], totalCount: 1 },
      },
      page: 0,
      size: 25,
    });
    rerender(<ScopedStudentReportPreview {...props} readOnly onDownload={vi.fn()} />);

    expect(screen.getByText('You no longer have access to preview this report.')).toBeVisible();
    expect(screen.queryByText('Sample Student')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Download Excel' })).not.toBeInTheDocument();
  });
});
