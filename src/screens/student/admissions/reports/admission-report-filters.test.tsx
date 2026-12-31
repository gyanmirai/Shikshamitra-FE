import { it, vi, expect } from 'vitest';
import { LocalizationProvider } from '@mui/x-date-pickers';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { render, screen, within, waitFor, fireEvent } from '@testing-library/react';

import AdmissionReportFilters from './admission-report-filters';

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/redux/student/admissions/admission-reports-api', () => ({
  useGetAdmissionReportDocumentTypesQuery: () => ({
    currentData: ['Birth Certificate', 'Address Proof', 'Previous Report Card'],
    isFetching: false,
  }),
}));

it('opens Admissions Overview with weekly grouping and searchable school scope', async () => {
  const onPreview = vi.fn();
  render(
    <LocalizationProvider dateAdapter={AdapterDayjs}>
      <AdmissionReportFilters
        reportType="Overview"
        yearId="year-1"
        yearName="2026–2027"
        options={{
          reportTypes: ['Overview'],
          canGenerate: false,
          cycles: [
            { id: 'period-1', name: 'Main Period' },
            { id: 'period-2', name: 'Late Period' },
          ],
          offerings: [],
          counsellors: [],
          documentSections: [],
        }}
        onPreview={onPreview}
      />
    </LocalizationProvider>
  );
  expect(screen.queryByRole('textbox', { name: /search report/i })).not.toBeInTheDocument();
  ['Admission Period', 'Class', 'Admission Type', 'Offering'].forEach((name) =>
    expect(screen.getByRole('combobox', { name })).toHaveTextContent('All')
  );
  expect(screen.getByRole('combobox', { name: 'Group By' })).toHaveTextContent('Week');
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Admission Period' }));
  const periods = screen.getByRole('listbox', { name: 'Admission Period' });
  expect(within(periods).getByRole('option', { name: 'All' })).toHaveAttribute(
    'aria-selected',
    'true'
  );
  fireEvent.click(within(periods).getByRole('option', { name: 'Main Period' }));
  fireEvent.change(within(periods).getByRole('textbox', { name: 'Search Admission Period' }), {
    target: { value: 'Late' },
  });
  fireEvent.click(within(periods).getByRole('option', { name: 'Late Period' }));
  fireEvent.keyDown(periods, { key: 'Escape' });
  fireEvent.click(await screen.findByRole('button', { name: 'Preview' }));
  await waitFor(() =>
    expect(onPreview).toHaveBeenCalledWith(
      expect.objectContaining({
        groupBy: 'week',
        overviewFilters: { cycleIds: ['period-1', 'period-2'] },
      })
    )
  );
});

it('configures Documents & Verification with searchable type and status checkboxes', async () => {
  const onPreview = vi.fn();
  render(
    <LocalizationProvider dateAdapter={AdapterDayjs}>
      <AdmissionReportFilters
        reportType="Documents"
        owner="school:user"
        yearId="year-1"
        yearName="2026–2027"
        options={{
          reportTypes: ['Documents'],
          canGenerate: false,
          cycles: [],
          offerings: [],
          counsellors: [],
          documentSections: ['admissions', 'setup'],
        }}
        onPreview={onPreview}
      />
    </LocalizationProvider>
  );
  expect(screen.queryByRole('textbox', { name: /search report/i })).not.toBeInTheDocument();
  expect(screen.getByRole('combobox', { name: 'Class' })).toHaveTextContent('All');
  expect(screen.getByRole('combobox', { name: 'Offering' })).toHaveTextContent('All');
  expect(screen.getByRole('combobox', { name: 'Section' })).toHaveTextContent('Admissions');
  expect(screen.getByRole('combobox', { name: 'Requirement' })).toHaveTextContent('All');
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Document Type' }));
  const types = screen.getByRole('listbox', { name: 'Document Type' });
  expect(within(types).getByRole('option', { name: 'All' })).toHaveAttribute(
    'aria-selected',
    'true'
  );
  fireEvent.click(within(types).getByRole('option', { name: 'Birth Certificate' }));
  fireEvent.change(within(types).getByRole('textbox', { name: 'Search Document Type' }), {
    target: { value: 'address' },
  });
  fireEvent.click(within(types).getByRole('option', { name: 'Address Proof' }));
  fireEvent.keyDown(types, { key: 'Escape' });
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Verification Status' }));
  const statuses = screen.getByRole('listbox', { name: 'Verification Status' });
  fireEvent.click(within(statuses).getByRole('option', { name: 'Pending Review' }));
  fireEvent.keyDown(statuses, { key: 'Escape' });
  fireEvent.click(await screen.findByRole('button', { name: 'Preview' }));
  await waitFor(() =>
    expect(onPreview).toHaveBeenCalledWith(
      expect.objectContaining({
        documentSection: 'admissions',
        documentFilters: {
          documentTypes: ['Birth Certificate', 'Address Proof'],
          statuses: ['pendingReview'],
        },
      })
    )
  );
});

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
  expect(screen.queryByRole('textbox', { name: /search report/i })).not.toBeInTheDocument();
  expect(settings).toContainElement(screen.getByRole('combobox', { name: /Format/ }));
  expect(settings).not.toContainElement(preview);
  expect(settings).not.toContainElement(queue);
  expect(preview.closest('footer')).toContainElement(queue);
  fireEvent.click(queue);
  await waitFor(() =>
    expect(onQueue).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ academicYearId: 'year-1', reportType: 'Inquiry', format: 'excel' })
    )
  );
  expect(onPreview).not.toHaveBeenCalled();
});

it('shows and preserves a search from an older Inquiry report', async () => {
  const onPreview = vi.fn();
  render(
    <LocalizationProvider dateAdapter={AdapterDayjs}>
      <AdmissionReportFilters
        reportType="Inquiry"
        yearId="year-1"
        yearName="2026–2027"
        savedRequest={{ reportType: 'Inquiry', academicYearId: 'year-1', search: 'Patel' }}
        options={{
          reportTypes: ['Inquiry'],
          canGenerate: false,
          cycles: [],
          offerings: [],
          counsellors: [],
          documentSections: [],
        }}
        onPreview={onPreview}
      />
    </LocalizationProvider>
  );

  expect(screen.getByRole('textbox', { name: 'Saved Search' })).toHaveValue('Patel');
  fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
  await waitFor(() =>
    expect(onPreview).toHaveBeenCalledWith(expect.objectContaining({ search: 'Patel' }))
  );
});

it('uses All and searchable checkboxes for new Application report filters', async () => {
  const onPreview = vi.fn();
  render(
    <LocalizationProvider dateAdapter={AdapterDayjs}>
      <AdmissionReportFilters
        reportType="Applications"
        yearId="year-1"
        yearName="2026–2027"
        options={{
          reportTypes: ['Applications'],
          canGenerate: false,
          cycles: [{ id: 'period', name: 'Main Period' }],
          offerings: [
            {
              id: 'offering',
              name: 'Class 1',
              cycleId: 'period',
              boardId: 'board',
              mediumId: 'medium',
              standardId: 'class',
              track: 0,
            },
          ],
          applicationStages: [
            { offeringId: 'offering', name: 'Registration' },
            { offeringId: 'offering', name: 'Assessment' },
          ],
          counsellors: [],
          documentSections: [],
        }}
        onPreview={onPreview}
      />
    </LocalizationProvider>
  );

  expect(screen.queryByRole('textbox', { name: /search report/i })).not.toBeInTheDocument();
  expect(screen.getByRole('combobox', { name: 'Admission Period' })).toHaveTextContent('All');
  expect(screen.getByRole('combobox', { name: 'Pending With' })).toHaveTextContent('All');
  expect(screen.getByRole('combobox', { name: 'Filter Dates By' })).toHaveTextContent('All');
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Stage' }));
  const stages = screen.getByRole('listbox', { name: 'Stage' });
  expect(within(stages).getByRole('option', { name: 'All' })).toHaveAttribute(
    'aria-selected',
    'true'
  );
  fireEvent.click(within(stages).getByRole('option', { name: 'Registration' }));
  fireEvent.change(within(stages).getByRole('textbox', { name: 'Search Stage' }), {
    target: { value: 'Assessment' },
  });
  fireEvent.click(within(stages).getByRole('option', { name: 'Assessment' }));
  fireEvent.keyDown(stages, { key: 'Escape' });
  fireEvent.click(await screen.findByRole('button', { name: 'Preview' }));

  await waitFor(() =>
    expect(onPreview).toHaveBeenCalledWith(
      expect.objectContaining({
        applicationFilters: { dateFields: [], stageNames: ['Registration', 'Assessment'] },
      })
    )
  );
});

it('uses searchable Decision checkboxes with All and no free-text search', async () => {
  const onPreview = vi.fn();
  render(
    <LocalizationProvider dateAdapter={AdapterDayjs}>
      <AdmissionReportFilters
        reportType="Decisions"
        yearId="year-1"
        yearName="2026–2027"
        options={{
          reportTypes: ['Decisions'],
          canGenerate: false,
          cycles: [],
          offerings: [],
          counsellors: [],
          documentSections: [],
        }}
        onPreview={onPreview}
      />
    </LocalizationProvider>
  );

  expect(screen.queryByRole('textbox', { name: /search report/i })).not.toBeInTheDocument();
  expect(screen.getByRole('combobox', { name: 'Class' })).toHaveTextContent('All');
  expect(screen.getByRole('combobox', { name: 'Finalization' })).toHaveTextContent('All');
  expect(screen.getByRole('combobox', { name: 'Activation' })).toHaveTextContent('All');
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Decision' }));
  const options = screen.getByRole('listbox', { name: 'Decision' });
  expect(within(options).getByRole('option', { name: 'All' })).toHaveAttribute(
    'aria-selected',
    'true'
  );
  expect(within(options).getByRole('textbox', { name: 'Search Decision' })).toBeInTheDocument();
  fireEvent.click(within(options).getByRole('option', { name: 'Pending' }));
  fireEvent.click(within(options).getByRole('option', { name: 'Waitlisted' }));
  fireEvent.keyDown(options, { key: 'Escape' });
  fireEvent.click(await screen.findByRole('button', { name: 'Preview' }));
  await waitFor(() =>
    expect(onPreview).toHaveBeenCalledWith(
      expect.objectContaining({
        decisionFilters: { dateFields: [], outcomes: ['pending', 'waitlisted'] },
      })
    )
  );
});

it('passes searchable class and source selections to the report and restores All on demand', async () => {
  const onPreview = vi.fn();
  render(
    <LocalizationProvider dateAdapter={AdapterDayjs}>
      <AdmissionReportFilters
        reportType="Inquiry"
        yearId="year-1"
        yearName="2026–2027"
        options={{
          reportTypes: ['Inquiry'],
          canGenerate: false,
          cycles: [{ id: 'period', name: 'Main Period' }],
          offerings: ['class-1', 'class-2'].map((id, index) => ({
            id: `offering-${id}`,
            name: `Offering ${index + 1}`,
            cycleId: 'period',
            boardId: 'board',
            mediumId: 'medium',
            standardId: id,
            standardName: `Class ${index + 1}`,
            track: 0,
          })),
          counsellors: [],
          documentSections: [],
        }}
        onPreview={onPreview}
      />
    </LocalizationProvider>
  );

  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Class' }));
  const classes = screen.getByRole('listbox', { name: 'Class' });
  expect(within(classes).getByRole('option', { name: 'All' })).toHaveAttribute(
    'aria-selected',
    'true'
  );
  const search = within(classes).getByRole('textbox', { name: 'Search Class' });
  fireEvent.change(search, { target: { value: 'Class 2' } });
  expect(within(classes).queryByRole('option', { name: 'Class 1' })).not.toBeInTheDocument();
  fireEvent.click(within(classes).getByRole('option', { name: 'Class 2' }));
  fireEvent.change(search, { target: { value: '' } });
  fireEvent.click(within(classes).getByRole('option', { name: 'Class 1' }));
  expect(within(classes).getByRole('option', { name: 'Class 2' })).toHaveAttribute(
    'aria-selected',
    'true'
  );
  fireEvent.keyDown(classes, { key: 'Escape' });

  fireEvent.mouseDown(await screen.findByRole('combobox', { name: 'Source' }));
  const sources = screen.getByRole('listbox', { name: 'Source' });
  fireEvent.click(within(sources).getByRole('option', { name: 'Website' }));
  fireEvent.click(within(sources).getByRole('option', { name: 'Phone' }));
  fireEvent.keyDown(sources, { key: 'Escape' });
  fireEvent.click(await screen.findByRole('button', { name: 'Preview' }));
  await waitFor(() =>
    expect(onPreview).toHaveBeenLastCalledWith(
      expect.objectContaining({
        inquiryFilters: { standardIds: ['class-2', 'class-1'], sources: [0, 2] },
      })
    )
  );

  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Source' }));
  const sourceMenu = screen.getByRole('listbox', { name: 'Source' });
  fireEvent.click(within(sourceMenu).getByRole('option', { name: 'All' }));
  fireEvent.keyDown(sourceMenu, { key: 'Escape' });
  fireEvent.click(await screen.findByRole('button', { name: 'Preview' }));
  await waitFor(() =>
    expect(onPreview).toHaveBeenLastCalledWith(
      expect.objectContaining({
        inquiryFilters: { standardIds: ['class-2', 'class-1'], sources: [] },
      })
    )
  );
});
