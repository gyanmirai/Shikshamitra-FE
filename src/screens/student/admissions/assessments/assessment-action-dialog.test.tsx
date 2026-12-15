import { it, vi, expect } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { renderWithProviders } from 'src/test/test-utils';
import { defaultSettings } from 'src/components/settings';
import { act, screen, waitFor, fireEvent } from '@testing-library/react';
import { assessmentResponse } from 'src/redux/student/admissions/assessment-test-fixture';

import { AssessmentActionDialog } from './assessment-action-dialog';

const mocks = vi.hoisted(() => ({ run: vi.fn() }));
vi.mock('./use-assessment-actions', () => ({ useAssessmentActions: () => mocks.run }));
vi.mock('src/components/iconify', () => ({ Iconify: () => <span aria-hidden /> }));

it('opens an attendance correction with the saved mark and notes and requires a change', () => {
  renderWithProviders(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <AssessmentActionDialog
        action="attendance"
        assessment={{
          ...assessmentResponse,
          policy: assessmentResponse.policy!,
          canRecordAttendance: true,
          attempts: [{
            id: 'attempt',
            attemptNumber: 1,
            attendance: 'present',
            status: 'pending',
            outcome: 'pending',
            notes: 'Arrived on time',
            concurrencyStamp: 'stamp',
            createdAt: '2026-11-15T09:00:00Z',
          }],
        }}
        admissionOfferingId="offering-1"
        workflowStageDefinitionId="definition-1"
        onClose={vi.fn()}
      />
    </ThemeProvider>
  );
  expect(screen.getByRole('dialog', { name: 'Edit Attendance' })).toBeVisible();
  const notes = screen.getByRole('textbox', { name: /Notes \/ Reason/ });
  expect(notes).toHaveValue('Arrived on time');
  expect(screen.getByRole('button', { name: 'Save Changes' })).toBeDisabled();
  fireEvent.change(notes, { target: { value: 'Arrival time verified' } });
  expect(screen.getByRole('button', { name: 'Save Changes' })).toBeEnabled();
});

it('keeps a waiver visibly pending, locks dismissal and preserves its reason after failure', async () => {
  let rejectWaiver!: (failure: Error) => void;
  mocks.run
    .mockReturnValueOnce(
      new Promise((_resolve, reject) => {
        rejectWaiver = reject;
      })
    )
    .mockResolvedValueOnce(assessmentResponse);
  const onClose = vi.fn();
  renderWithProviders(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <AssessmentActionDialog
        action="waive"
        assessment={{ ...assessmentResponse, policy: assessmentResponse.policy!, canWaive: true }}
        admissionOfferingId="offering-1"
        workflowStageDefinitionId="definition-1"
        onClose={onClose}
      />
    </ThemeProvider>
  );
  const notes = screen.getByRole('textbox', { name: /Notes \/ Reason/ });
  fireEvent.change(notes, { target: { value: 'Prior school assessment accepted' } });
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
  await waitFor(() => expect(mocks.run).toHaveBeenCalledOnce());
  expect(screen.getByRole('status', { name: 'Saving Assessment…' })).toBeVisible();
  expect(notes).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'close' })).toBeDisabled();
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
  expect(onClose).not.toHaveBeenCalled();
  expect(mocks.run).toHaveBeenCalledOnce();

  await act(async () => rejectWaiver(new Error('Waiver could not be saved')));
  expect(screen.queryByRole('status', { name: 'Saving Assessment…' })).not.toBeInTheDocument();
  expect(notes).toHaveValue('Prior school assessment accepted');
  expect(notes).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Submit' })).toBeEnabled();
  expect(onClose).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
});

it('shows a compact result form and submits scores including previously saved marks', async () => {
  mocks.run.mockClear().mockResolvedValueOnce(assessmentResponse);
  const profile = {
    id: 'profile',
    name: 'Class 1, Class 2',
    boardId: 'board',
    mediumId: 'medium',
    standardIds: ['class-1'],
    passRule: 'overall' as const,
    passingMarks: 40,
    subjects: [{ code: 'english', name: 'English', totalMarks: 100 }],
  };
  renderWithProviders(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <AssessmentActionDialog
        action="result"
        assessment={{
          ...assessmentResponse,
          policy: { ...assessmentResponse.policy!, scoringMode: 'subjects' },
          effectiveProfile: profile,
          canSaveResultDraft: true,
          attempts: [{
            id: 'attempt',
            attemptNumber: 1,
            attendance: 'present',
            status: 'pending',
            outcome: 'pending',
            concurrencyStamp: 'stamp',
            createdAt: '2026-11-15T09:00:00Z',
            subjectScores: [{ code: 'english', marks: 55 }],
          }],
        }}
        admissionOfferingId="offering-1"
        workflowStageDefinitionId="definition-1"
        onClose={vi.fn()}
      />
    </ThemeProvider>
  );
  expect(screen.queryByText('Class 1, Class 2')).not.toBeInTheDocument();
  expect(screen.queryByText(/Passing:|Total Entered/i)).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /save draft/i })).not.toBeInTheDocument();
  expect(screen.getByRole('textbox', { name: /English/ })).toHaveValue('55');
  fireEvent.click(screen.getByRole('button', { name: 'Submit result' }));
  await waitFor(() =>
    expect(mocks.run).toHaveBeenCalledWith('result', expect.objectContaining({
      subjectScores: { english: '55' },
    }))
  );
});
