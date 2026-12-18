import { it, vi, expect, describe } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { renderWithProviders } from 'src/test/test-utils';
import { screen, within, fireEvent } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';

import { ExamProgressDialog } from './ExamProgressDialog';

const selection = {
  academicYearId: 'year-1', academicMediumId: 'medium-1', classId: 'class-1',
  divisionId: 'division-1', examId: 'exam-1', month: '2026-06',
};
const math = {
  subjectId: 'math', subjectName: 'Mathematics', requiredEntries: 10, marksEntered: 6,
  recordedAbsences: 1, otherAttendance: 1, missingEntries: 2, awaitingReview: 0, workflowStatus: 0,
};
const english = {
  subjectId: 'english', subjectName: 'English', requiredEntries: 10, marksEntered: 7,
  recordedAbsences: 2, otherAttendance: 1, missingEntries: 0, awaitingReview: 7, workflowStatus: 5,
};

function open(progress: typeof math[] | null | undefined, canViewMarks = true, error?: unknown, onRetry?: () => void) {
  renderWithProviders(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <ExamProgressDialog
        open
        onClose={vi.fn()}
        progress={progress}
        canViewMarks={canViewMarks}
        selection={selection}
        contextLabel="Term Exam · Class 6 / A"
        error={error}
        onRetry={onRetry}
      />
    </ThemeProvider>
  );
  return within(screen.getByRole('dialog', { name: 'Exam Progress' }));
}

describe('exam progress review', () => {
  it('shows per-subject entry totals, workflow status and the scoped Marks Entry link', () => {
    const dialog = open([math, english]);
    const englishRow = within(dialog.getByRole('row', { name: /English/ }));
    expect(dialog.queryByRole('button', { name: /^Filter/ })).not.toBeInTheDocument();
    expect(englishRow.getByText('Under Verification')).toBeVisible();
    expect(englishRow.getAllByRole('cell').slice(0, 6).map((cell) => cell.textContent))
      .toEqual(['10', '7', '2', '1', '0', '7']);
    const totals = within(dialog.getByRole('row', { name: /^Total/ }));
    expect(totals.getAllByRole('cell').slice(0, 6).map((cell) => cell.textContent))
      .toEqual(['20', '13', '3', '2', '2', '7']);
    const link = englishRow.getByRole('link', { name: 'Open Marks Entry for English' });
    const url = new URL(link.getAttribute('href')!, 'http://localhost');
    expect(url.pathname).toBe('/academic/gradeEntry');
    expect(Object.fromEntries(url.searchParams)).toEqual({ ...selection, subjectId: 'english' });
  });

  it('keeps progress readable when the viewer lacks Record Marks View', () => {
    const dialog = open([math], false);
    expect(dialog.getByText('Mathematics')).toBeVisible();
    expect(dialog.queryByRole('link')).not.toBeInTheDocument();
  });

  it('shows a retry when readiness fails without reporting stale totals', () => {
    const retry = vi.fn();
    const dialog = open([math], true, { status: 500 }, retry);
    expect(dialog.getByRole('alert')).toHaveTextContent('Could not load Exam Progress.');
    expect(dialog.queryByRole('rowheader', { name: 'Total' })).not.toBeInTheDocument();
    fireEvent.click(dialog.getByRole('button', { name: 'Retry' }));
    expect(retry).toHaveBeenCalledOnce();
  });

  it.each([
    { progress: [], message: 'No subjects require marks for the selected exam and division.' },
    { progress: undefined, message: 'Subject progress is unavailable for this selection.' },
  ])('distinguishes empty results from unavailable progress', ({ progress, message }) => {
    const dialog = open(progress);
    expect(dialog.getByText(message)).toBeVisible();
    expect(dialog.queryByRole('rowheader', { name: 'Total' })).not.toBeInTheDocument();
  });
});
