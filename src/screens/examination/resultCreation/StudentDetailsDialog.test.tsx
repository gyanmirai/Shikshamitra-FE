import { renderWithProviders } from 'src/test/test-utils';
import { screen, fireEvent } from '@testing-library/react';
import { vi, it, expect, describe, beforeEach } from 'vitest';

import { StudentDetailsDialog } from './ResultCreation';

vi.mock('react-to-print', () => ({
  useReactToPrint: () => vi.fn(),
}));

vi.mock('./ReportCardDialog', () => ({
  ReportCardDialog: ({
    scope,
    canPublish,
  }: {
    scope: Record<string, string>;
    canPublish: boolean;
  }) => (
    <div role="dialog" aria-label="Student Report Card">
      {scope.examId}/{scope.divisionId}/{scope.studentId}/{canPublish ? 'publish' : 'view'}
    </div>
  ),
}));

const query = vi.hoisted(() => ({ refetch: vi.fn(), state: 'loaded' }));

vi.mock('src/redux/customQueryAndMutation', () => ({
  default: () => ({
    isFetching: query.state === 'loading',
    isError: query.state === 'error',
    refetch: query.refetch,
    currentData:
      query.state === 'loaded'
        ? {
            studentName: 'Advait Badgujar',
            grNo: '10013',
            rollNo: '1',
            dateOfBirth: '2019-01-01',
            className: 'LKG',
            divisionName: 'A',
            examName: 'Hindi oral exam',
            grade: 'B',
            rank: 1,
            totalStudentsInClass: 1,
            totalMarks: '100.00',
            obtainedMarks: '55.00',
            attendancePercentage: 92,
            percentage: '55%',
            status: 'PASS',
            subjects: [
              {
                subjectName: 'Hindi',
                maxMarks: '100.00',
                marksObtained: '55.00',
                grade: 'B',
                isPassed: true,
              },
            ],
          }
        : undefined,
  }),
}));

vi.mock('src/components/customizabaleTable', () => ({
  default: ({ data }: { data: Array<{ subjectName: string }> }) => (
    <div aria-label="Student subject results">
      {data.map((subject) => (
        <span key={subject.subjectName}>{subject.subjectName}</span>
      ))}
    </div>
  ),
}));

describe('StudentDetailsDialog', () => {
  beforeEach(() => {
    query.refetch.mockClear();
    query.state = 'loaded';
  });

  it('offers retry after a failed request instead of continuing to load', () => {
    query.state = 'error';
    renderWithProviders(
      <StudentDetailsDialog
        open
        onClose={vi.fn()}
        row={{ StudentId: 'student-1' }}
        examId="exam-1"
      />
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Could not load the student result.');
    expect(screen.queryByLabelText('Loading student result')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(query.refetch).toHaveBeenCalledOnce();
  });

  it('ends the preview after scholastic marks without a calculation explanation', () => {
    renderWithProviders(
      <StudentDetailsDialog
        open
        onClose={vi.fn()}
        row={{ StudentId: 'student-1' }}
        examId="exam-1"
        examName="Hindi oral exam"
      />
    );

    expect(screen.getByText('Marks Obtained (Scholastic Areas)')).toBeVisible();
    expect(screen.getByLabelText('Student subject results')).toHaveTextContent('Hindi');
    expect(screen.queryByText('Calculation Explanation')).not.toBeInTheDocument();
    expect(screen.queryByText(/Percentage is calculated from/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Close' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Print Result' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Save PDF' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Report card' })).not.toBeInTheDocument();
  });

  it('opens a report card with the exact student, exam, and division from the result', () => {
    renderWithProviders(
      <StudentDetailsDialog
        open
        onClose={vi.fn()}
        row={{ StudentId: 'student-1' }}
        examId="exam-1"
        reportCardAccess={{ divisionId: 'division-1', canPublish: false }}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Report card' }));
    expect(screen.getByRole('dialog', { name: 'Student Report Card' })).toHaveTextContent(
      'exam-1/division-1/student-1/view'
    );
  });
});
