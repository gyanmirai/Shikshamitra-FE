import { vi, it, expect } from 'vitest';
import { screen, render, waitFor, fireEvent } from '@testing-library/react';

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
        ].map((name) => ({ name, isGranted: true })),
      },
    }),
}));

vi.mock('../hooks/use-student-report-scope-options', () => ({
  useStudentReportScopeOptions: () => ({
    currentData: {
      academicYears: [{ id: 'year-1', name: '2026–27' }],
      boards: [{ id: 'board', name: 'CBSE' }],
      mediums: [{ id: 'medium', name: 'English', parentId: 'board' }],
      standards: [{ id: 'standard', name: 'Class 1', parentId: 'medium' }],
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
  await waitFor(() => expect(control).toHaveTextContent(choice));
}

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
  await chooseReportFilter('Division', 'All available divisions');
  await chooseReportFilter('Division', 'Division A');
  await chooseReportFilter('Class', 'All available classes');
  expect(screen.getByRole('combobox', { name: 'Division' })).toHaveTextContent(
    'All available divisions'
  );
  await chooseReportFilter('Medium', 'All available mediums');
  await chooseReportFilter('Board', 'All available boards');

  fireEvent.click(screen.getByRole('button', { name: 'Queue export' }));
  await waitFor(() => {
    expect(onQueue).toHaveBeenCalledExactlyOnceWith({
      reportType: 'DivisionStrength',
      academicYearId: 'year-1',
      format: 'excel',
      skipCount: 0,
      maxResultCount: 100,
    });
  });
});

it('shows All categories and removes the narrowed admission category from the export', async () => {
  const onQueue = vi.fn(async () => {});
  render(<ScopedStudentReportForm reportType="AdmissionCategoryList" onQueue={onQueue} />);

  await chooseReportFilter('Admission category', 'General');
  await chooseReportFilter('Admission category', 'All categories');
  fireEvent.click(screen.getByRole('button', { name: 'Queue export' }));

  await waitFor(() => {
    expect(onQueue).toHaveBeenCalledExactlyOnceWith({
      reportType: 'AdmissionCategoryList',
      academicYearId: 'year-1',
      format: 'excel',
      skipCount: 0,
      maxResultCount: 100,
    });
  });
});
