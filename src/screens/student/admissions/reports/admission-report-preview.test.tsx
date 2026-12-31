import type { AdmissionReportRequest } from 'src/redux/student/admissions/admission-reports-api';

import { it, vi, expect } from 'vitest';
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

it('displays current pending work above weekly activity with consistent exported headers', () => {
  const data = {
    columns: [
      'Week Starting',
      'Class',
      'Inquiries',
      'Applications Submitted',
      'Decisions Recorded',
      'Students Activated',
    ],
    rows: [
      {
        'Week Starting': '2026-07-06',
        Class: 'Class 1',
        Inquiries: '27',
        'Applications Submitted': '17',
        'Decisions Recorded': '12',
        'Students Activated': '8',
      },
    ],
    totalCount: 1,
    summary: {
      Inquiries: 27,
      'Applications Submitted': 17,
      'Decisions Recorded': 12,
      'Students Activated': 8,
      'Currently awaiting decision': 8,
      'Currently awaiting finalization': 5,
      'Currently awaiting activation': 3,
    },
  };
  usePreview.mockReturnValue({ data, currentData: data });
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <AdmissionReportPreview
        owner="school:user"
        request={{
          reportType: 'Overview',
          academicYearId: 'year',
          groupBy: 'week',
          overviewFilters: {},
        }}
        onClose={vi.fn()}
      />
    </ThemeProvider>
  );
  const drawer = within(screen.getByRole('dialog', { name: 'Admissions Overview' }));
  const pending = within(drawer.getByRole('group', { name: 'Current Pending Work' }));
  expect(pending.getByText('Decision').parentElement).toHaveTextContent('8');
  expect(pending.getByText('Finalization').parentElement).toHaveTextContent('5');
  expect(pending.getByText('Activation').parentElement).toHaveTextContent('3');
  expect(drawer.getByRole('heading', { name: 'Activity in Selected Dates' })).toBeVisible();
  expect(drawer.getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual(data.columns);
  expect(drawer.getByRole('cell', { name: '06-07-2026' })).toBeVisible();
  expect(usePreview).toHaveBeenCalledWith(
    expect.objectContaining({ request: expect.objectContaining({ sorting: 'Week Starting asc' }) }),
    expect.anything()
  );
});

it('shows document verification totals and the five exported column labels', () => {
  const data = {
    columns: ['Student Number', 'Student', 'Document', 'Verification Status', 'Next Step'],
    rows: [
      {
        'Student Number': 'STU-1',
        Student: 'Demo Student',
        Document: 'Birth Certificate',
        'Verification Status': 'Missing Required',
        'Next Step': 'Request Document',
      },
    ],
    totalCount: 4,
    summary: { 'Students With Pending Documents': 3, 'Pending Documents': 4 },
  };
  usePreview.mockReturnValue({ data, currentData: data });
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <AdmissionReportPreview
        owner="school:user"
        request={{
          reportType: 'Documents',
          academicYearId: 'year',
          documentSection: 'admissions',
          documentFilters: {},
        }}
        onClose={vi.fn()}
      />
    </ThemeProvider>
  );
  const drawer = within(screen.getByRole('dialog', { name: 'Documents & Verification' }));
  const totals = within(drawer.getByRole('group', { name: 'Pending document totals' }));
  expect(totals.getByText('Students With Pending Documents')).toBeVisible();
  expect(totals.getByText('3')).toBeVisible();
  expect(totals.getByText('Pending Documents')).toBeVisible();
  expect(totals.getByText('4')).toBeVisible();
  expect(drawer.getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual(data.columns);
  expect(drawer.getByRole('cell', { name: 'Missing Required' })).toBeVisible();
  expect(drawer.getByRole('cell', { name: 'Request Document' })).toBeVisible();
});

it('opens the Academic-style table preview with ten rows and no workspace toolbar', () => {
  const data = {
    columns: ['Student', 'Source', 'Last Handled By', 'Latest Follow-up By'],
    rows: [
      {
        Student: 'Demo Student',
        Source: 'Walk-in',
        'Last Handled By': 'Asha Sharma',
        'Latest Follow-up By': 'Ravi Patel',
      },
    ],
    totalCount: 22,
  };
  usePreview.mockReturnValue({ data, currentData: data });
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <AdmissionReportPreview owner="school:user" request={request} onClose={vi.fn()} />
    </ThemeProvider>
  );
  const drawer = within(screen.getByRole('dialog', { name: 'Inquiries & Follow-ups' }));

  expect(drawer.getByRole('table', { name: 'Inquiries & Follow-ups preview' })).toBeInTheDocument();
  expect(drawer.getByRole('cell', { name: 'Walk-in' })).toBeInTheDocument();
  expect(drawer.getByRole('cell', { name: 'Demo Student' })).toBeInTheDocument();
  expect(drawer.getByRole('cell', { name: 'Asha Sharma' })).toBeInTheDocument();
  expect(drawer.getByRole('cell', { name: 'Ravi Patel' })).toBeInTheDocument();
  expect(drawer.queryByRole('columnheader', { name: 'Counsellor' })).not.toBeInTheDocument();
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

it('keeps the selected decision queue in the preview and the export request', () => {
  const data = {
    columns: [
      'Student Number',
      'Student',
      'Class',
      'Decision',
      'Days Waiting',
      'Decision By',
      'Finalized By',
    ],
    rows: [{ 'Student Number': 'APP-7', Student: 'Demo Student', Decision: 'Pending' }],
    totalCount: 1,
    decisionQueues: { decision: 1, finalization: 2, activation: 3 },
  };
  const onQueue = vi.fn(async () => {});
  usePreview.mockReturnValue({ data, currentData: data });
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <AdmissionReportPreview
        owner="school:user"
        request={{
          reportType: 'Decisions',
          academicYearId: 'year',
          decisionFilters: { dateFields: [] },
        }}
        onClose={vi.fn()}
        onQueue={onQueue}
        allowDecisionQueueSelection
        scopeText="2026–2027"
      />
    </ThemeProvider>
  );
  const drawer = within(screen.getByRole('dialog', { name: 'Decisions & Finalization' }));
  const queues = drawer.getByRole('group', { name: 'Decision Queue' });
  const activation = within(queues).getByRole('button', { name: 'Awaiting Activation 3' });
  fireEvent.click(activation);
  expect(activation).toHaveAttribute('aria-pressed', 'true');
  expect(usePreview).toHaveBeenLastCalledWith(
    {
      owner: 'school:user',
      request: expect.objectContaining({
        decisionFilters: { dateFields: [], queue: 'activation' },
        skipCount: 0,
      }),
    },
    { refetchOnMountOrArgChange: true }
  );
  fireEvent.click(drawer.getByRole('button', { name: 'Queue export' }));
  expect(onQueue).toHaveBeenCalledWith(
    expect.objectContaining({
      decisionFilters: { dateFields: [], queue: 'activation' },
    })
  );
  fireEvent.click(within(queues).getByRole('button', { name: 'All' }));
  expect(activation).toHaveAttribute('aria-pressed', 'false');
});
