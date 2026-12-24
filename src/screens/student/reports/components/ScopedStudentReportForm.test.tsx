import { vi, it, expect } from 'vitest';
import { screen, render, within, waitFor, fireEvent } from '@testing-library/react';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';

import ScopedStudentReportForm from './ScopedStudentReportForm';

vi.mock('react-redux', () => ({
  useSelector: (selector: (state: object) => unknown) =>
    selector({
      globalState: { currentYear: { id: 'year-1', name: '2026–27' } },
      auth: {
        permissions: [
          'Students.Records.Reports.View',
          'Students.Records.StudentList.View',
          'Students.Records.Reports.Add',
          'Students.Admissions.Applications.View',
          'Students.IdentityCompliance.View',
        ].map((name) => ({ name, isGranted: true })),
      },
    }),
}));

vi.mock('../hooks/use-student-report-scope-options', () => ({
  useStudentReportScopeOptions: () => ({
    currentData: {
      academicYears: [{ id: 'year-1', name: '2026–27' }],
      boards: [
        { id: 'board', name: 'CBSE' },
        { id: 'other-board', name: 'GSEB' },
      ],
      mediums: [
        { id: 'medium', name: 'English', parentId: 'board' },
        { id: 'other-medium', name: 'Gujarati', parentId: 'other-board' },
      ],
      standards: [
        { id: 'standard', name: 'Class 1', parentId: 'medium' },
        { id: 'other-standard', name: 'Class 1', parentId: 'other-medium' },
      ],
      divisions: [{ id: 'division', name: 'Division A', parentId: 'standard' }],
    },
    isFetching: false,
    isError: false,
  }),
}));

vi.mock('./ScopedStudentReportPreview', () => ({ default: () => null }));

async function chooseReportFilter(label: string, choice: string) {
  const control = screen.getByRole('combobox', { name: label });
  fireEvent.mouseDown(control);
  fireEvent.click(await screen.findByRole('option', { name: choice }));
  const menu = screen.queryByRole('listbox', { name: label });
  if (menu) fireEvent.keyDown(menu, { key: 'Escape' });
  await waitFor(() => expect(control).toHaveTextContent(choice));
}

it('uses searchable All checkboxes and queues division student criteria', async () => {
  const onQueue = vi.fn(async () => {});
  render(<ScopedStudentReportForm reportType="DivisionStudentList" onQueue={onQueue} />);
  ['Board', 'Medium', 'Class', 'Division', 'Gender', 'Roll Number Availability'].forEach((name) =>
    expect(screen.getByRole('combobox', { name })).toHaveTextContent('All')
  );
  expect(screen.queryByRole('textbox', { name: /search report/i })).not.toBeInTheDocument();
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Class' }));
  const classes = screen.getByRole('listbox', { name: 'Class' });
  expect(within(classes).getByRole('option', { name: 'Class 1 · English · CBSE' })).toBeVisible();
  expect(within(classes).getByRole('option', { name: 'Class 1 · Gujarati · GSEB' })).toBeVisible();
  fireEvent.keyDown(classes, { key: 'Escape' });
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Gender' }));
  const genders = screen.getByRole('listbox', { name: 'Gender' });
  expect(within(genders).getByRole('option', { name: 'All' })).toHaveAttribute(
    'aria-selected',
    'true'
  );
  fireEvent.click(within(genders).getByRole('option', { name: 'Male' }));
  fireEvent.change(within(genders).getByRole('textbox', { name: 'Search Gender' }), {
    target: { value: 'Female' },
  });
  fireEvent.click(within(genders).getByRole('option', { name: 'Female' }));
  fireEvent.keyDown(genders, { key: 'Escape' });
  fireEvent.click(await screen.findByRole('button', { name: 'Queue export' }));
  await waitFor(() =>
    expect(onQueue).toHaveBeenCalledWith(
      expect.objectContaining({
        reportType: 'DivisionStudentList',
        listFilters: expect.objectContaining({
          enhanced: true,
          genders: ['Male', 'Female'],
          boardIds: [],
          divisionIds: [],
        }),
      })
    )
  );
});

it.each([
  ['UdiseBaseline', 'UDISE Sync Status', 'Ready', 'udiseStatuses', 'Ready'],
  ['GujaratCompliance', 'Missing Information', 'PEN', 'complianceMissingFields', 'Pen'],
  ['IdentityExceptions', 'Issue Type', 'Missing Compliance Record', 'identityIssueTypes', 'MissingRecord'],
  ['EligibilityTracking', 'Scholarship Status', 'Applied', 'scholarshipStatuses', 'Applied'],
] as const)('uses searchable compliance criteria for %s', async (reportType, label, choice, field, value) => {
  const onQueue = vi.fn(async () => {});
  render(
    <LocalizationProvider dateAdapter={AdapterDayjs}>
      <ScopedStudentReportForm reportType={reportType} onQueue={onQueue} />
    </LocalizationProvider>
  );
  ['Board', 'Medium', 'Class', 'Division', label].forEach((name) => expect(screen.getByRole('combobox', { name })).toHaveTextContent('All'));
  if (reportType === 'GujaratCompliance') {
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Board' }));
    const boardMenu = screen.getByRole('listbox', { name: 'Board' });
    expect(within(boardMenu).getByRole('option', { name: 'GSEB' })).toBeVisible();
    expect(within(boardMenu).queryByRole('option', { name: 'CBSE' })).not.toBeInTheDocument();
    fireEvent.keyDown(boardMenu, { key: 'Escape' });
  }
  fireEvent.mouseDown(screen.getByRole('combobox', { name: label }));
  const menu = screen.getByRole('listbox', { name: label });
  expect(within(menu).getByRole('option', { name: 'All' })).toHaveAttribute('aria-selected', 'true');
  fireEvent.change(within(menu).getByRole('textbox', { name: `Search ${label}` }), { target: { value: choice } });
  fireEvent.click(within(menu).getByRole('option', { name: choice }));
  fireEvent.keyDown(menu, { key: 'Escape' });
  fireEvent.click(screen.getByRole('button', { name: 'Queue export' }));
  await waitFor(() => expect(onQueue).toHaveBeenCalledWith(expect.objectContaining({ reportType, listFilters: expect.objectContaining({ [field]: [value] }) })));
});

it('queues the format chosen in the report settings from the action footer', async () => {
  const onQueue = vi.fn(async () => {});
  render(<ScopedStudentReportForm reportType="DivisionStrength" onQueue={onQueue} />);

  const format = screen.getByRole('combobox', { name: 'Format' });
  expect(format).toHaveTextContent('Excel');
  fireEvent.mouseDown(format);
  fireEvent.click(await screen.findByRole('option', { name: 'PDF' }));

  const settings = screen.getByRole('region', { name: 'Report settings' });
  const queue = screen.getByRole('button', { name: 'Queue export' });
  expect(settings).toContainElement(format);
  expect(settings).not.toContainElement(screen.getByRole('button', { name: 'Preview' }));
  expect(settings).not.toContainElement(screen.getByRole('button', { name: 'Reset filters' }));
  expect(settings).not.toContainElement(queue);

  fireEvent.click(queue);
  await waitFor(() => {
    expect(onQueue).toHaveBeenCalledExactlyOnceWith({
      reportType: 'DivisionStrength',
      academicYearId: 'year-1',
      format: 'pdf',
      listFilters: { enhanced: true, boardIds: [], mediumIds: [], standardIds: [], divisionIds: [] },
      skipCount: 0,
      maxResultCount: 100,
    });
  });
});

it('shows All for each academic filter and clears dependent selections from the export', async () => {
  const onQueue = vi.fn(async () => {});
  render(<ScopedStudentReportForm reportType="DivisionStrength" onQueue={onQueue} />);

  await chooseReportFilter('Board', 'CBSE');
  await chooseReportFilter('Medium', 'English');
  await chooseReportFilter('Class', 'Class 1');
  await chooseReportFilter('Division', 'Division A');
  await chooseReportFilter('Division', 'All');
  await chooseReportFilter('Division', 'Division A');
  await chooseReportFilter('Class', 'All');
  expect(screen.getByRole('combobox', { name: 'Division' })).toHaveTextContent(
    'Division A'
  );
  await chooseReportFilter('Medium', 'All');
  await chooseReportFilter('Board', 'All');
  await chooseReportFilter('Board', 'GSEB');
  expect(screen.getByRole('combobox', { name: 'Division' })).toHaveTextContent('All');
  await chooseReportFilter('Board', 'All');

  fireEvent.click(screen.getByRole('button', { name: 'Queue export' }));
  await waitFor(() => {
    expect(onQueue).toHaveBeenCalledExactlyOnceWith({
      reportType: 'DivisionStrength',
      academicYearId: 'year-1',
      format: 'excel',
      listFilters: { enhanced: true, boardIds: [], mediumIds: [], standardIds: [], divisionIds: [] },
      skipCount: 0,
      maxResultCount: 100,
    });
  });
});

it('shows All and removes the narrowed admission type from the export', async () => {
  const onQueue = vi.fn(async () => {});
  render(<ScopedStudentReportForm reportType="AdmissionCategoryList" onQueue={onQueue} />);

  await chooseReportFilter('Admission Type', 'General');
  await chooseReportFilter('Admission Type', 'All');
  fireEvent.click(screen.getByRole('button', { name: 'Queue export' }));

  await waitFor(() => {
    expect(onQueue).toHaveBeenCalledExactlyOnceWith({
      reportType: 'AdmissionCategoryList',
      academicYearId: 'year-1',
      format: 'excel',
      listFilters: { enhanced: true, boardIds: [], mediumIds: [], standardIds: [], divisionIds: [], admissionTypes: [] },
      skipCount: 0,
      maxResultCount: 100,
    });
  });
});

it.each([
  ['ReligionSummary', 'Religion', 'Hinduism'],
  ['CasteCategorySummary', 'Caste Category', 'OBC'],
  ['BloodGroupSummary', 'Blood Group', 'O+'],
  ['MotherTongueSummary', 'Mother Tongue', 'Malayalam'],
] as const)('queues the selected demographic categories and class-division breakdown for %s', async (reportType, label, value) => {
  const onQueue = vi.fn(async () => {});
  render(<ScopedStudentReportForm reportType={reportType} onQueue={onQueue} />);
  ['Board', 'Medium', 'Class', 'Division', label].forEach((name) =>
    expect(screen.getByRole('combobox', { name })).toHaveTextContent('All')
  );
  const breakdown = screen.getByRole('checkbox', { name: 'Show Class & Division Breakdown' });
  expect(breakdown).not.toBeChecked();
  fireEvent.mouseDown(screen.getByRole('combobox', { name: label }));
  const menu = screen.getByRole('listbox', { name: label });
  expect(within(menu).getByRole('option', { name: 'All' })).toHaveAttribute('aria-selected', 'true');
  fireEvent.click(within(menu).getByRole('option', { name: value }));
  fireEvent.change(within(menu).getByRole('textbox', { name: `Search ${label}` }), { target: { value: 'Not Recorded' } });
  fireEvent.click(within(menu).getByRole('option', { name: 'Not Recorded' }));
  fireEvent.keyDown(menu, { key: 'Escape' });
  fireEvent.click(breakdown);
  fireEvent.click(screen.getByRole('button', { name: 'Queue export' }));
  await waitFor(() => expect(onQueue).toHaveBeenCalledWith(expect.objectContaining({
    reportType,
    listFilters: expect.objectContaining({ demographicValues: [value, 'NotRecorded'], showClassDivisionBreakdown: true }),
  })));
});
