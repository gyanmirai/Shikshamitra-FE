import { it, vi, expect } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { renderWithProviders } from 'src/test/test-utils';
import { screen, fireEvent } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';

import GradeEntryTable from './GradeEntryTable';

vi.mock('src/redux/customQueryAndMutation', () => ({
  default: () => ({
    currentData: {
      totalCount: 2,
      eligibleCount: 1,
      items: [
        { studentId: 'eligible', studentName: 'Eligible Student', grNo: 'A1', totalMarks: 100,
          attendanceStatus: 0, obtainedMarks: 72, status: 1 },
        { studentId: 'late', studentName: 'New Student', grNo: 'B2', totalMarks: 100,
          attendanceStatus: 0, obtainedMarks: null, status: 0, lateEnrollmentDate: '2026-12-07' },
      ],
    },
  }),
}));

it('explains late admission, skips the student in bulk selection and keeps review available', async () => {
  const selectStudent = vi.fn();
  const allAssigned = vi.fn();
  const rowsChange = vi.fn();
  renderWithProviders(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <GradeEntryTable
        classId="class"
        divisionId="division"
        subjectId="subject"
        examId="exam"
        selectedStudents={[]}
        handleSelectStudent={selectStudent}
        actions={() => null}
        onAllAssignedChange={allAssigned}
        onRowsChange={rowsChange}
      />
    </ThemeProvider>
  );

  expect(await screen.findByText('Late admission')).toBeVisible();
  expect(screen.getByText(/Enrolled on 07-12-2026.*marks and attendance are disabled/i)).toBeVisible();
  expect(screen.getByRole('spinbutton', { name: /Obtained marks for New Student/ })).toBeDisabled();
  expect(screen.getByRole('spinbutton', { name: /Obtained marks for Eligible Student/ })).toBeEnabled();
  expect(screen.getByRole('checkbox', { name: /Select New Student/ })).toBeDisabled();
  fireEvent.click(screen.getByRole('checkbox', { name: /Select all students on this page/ }));
  expect(selectStudent).toHaveBeenCalledExactlyOnceWith('eligible');
  expect(allAssigned).toHaveBeenLastCalledWith(true);
  expect(rowsChange).toHaveBeenLastCalledWith([expect.objectContaining({ studentId: 'eligible' })], []);
});
