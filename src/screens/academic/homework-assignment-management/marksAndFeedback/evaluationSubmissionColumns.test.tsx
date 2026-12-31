import { vi, it, expect, describe } from 'vitest';
import userEvent from '@testing-library/user-event';
import { render, screen, cleanup } from '@testing-library/react';
import { matchesTableRowFilters } from 'src/components/customizabaleTable/hooks/table-row-filter';

import EvaluationFeedbackCell from './evaluationFeedbackCell';
import { FeedbackStatusChip, filterEvaluationRows, getEvaluationSummary } from './evaluationWorkspaceUi';
import EvaluationRowActions from './evaluationRowActions';
import { getEvaluationSubmissionColumns } from './evaluationSubmissionColumns';

const options = { assignment: true, canAdd: true, onView: vi.fn(), onEdit: vi.fn() };
const columns = getEvaluationSubmissionColumns(options);
const row = {
  studentName: 'Student One',
  grNumber: '00123',
  status: 0,
  submissionStatusLabel: 'Not Submitted',
  evaluationStatus: 'Draft',
  marks: null,
};

describe('Evaluation submission controls', () => {
  it.each([false, true])('shows a late joiner without pending counts or actions (assignment: %s)', (assignment) => {
    const late = { ...row, studentId: 'late-student', isLateJoiner: true,
      eligibilityReason: 'Joined after this task was assigned' };
    const taskColumns = getEvaluationSubmissionColumns({ ...options, assignment });
    expect(getEvaluationSummary([row, late]).totalStudents).toBe(1);
    expect(getEvaluationSummary([row, late]).notSubmitted).toBe(1);
    expect(filterEvaluationRows([row, late], 'notSubmitted')).toEqual([row]);
    expect(filterEvaluationRows([row, late], 'all')).toEqual([row, late]);
    expect(matchesTableRowFilters(late, [{ column: 'evaluationStatus', type: 'equals', value: 'Not Applicable', valueType: 'enum' }], taskColumns)).toBe(true);
    render(<><FeedbackStatusChip row={late} /><EvaluationRowActions {...options} row={late} onNotify={vi.fn()} taskSubmissionType={2} /></>);
    expect(screen.getByText('Not Applicable')).toBeVisible();
    expect(screen.getByText(late.eligibilityReason)).toBeVisible();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    cleanup();
  });

  it('keeps the average unavailable until at least one actual mark is recorded', () => {
    expect(getEvaluationSummary([{ marks: null }, { marks: '' }, {}]).averageMarks).toBeNull();
    expect(getEvaluationSummary([{}]).totalMarks).toBeNull();
  });

  it('includes an actual zero score while excluding missing marks from the average', () => {
    expect(getEvaluationSummary([{ marks: 0 }, { marks: 10 }, { marks: null }]).averageMarks).toBe(
      5
    );
  });
  it('filters the displayed submission status using the numeric domain status', () => {
    const filters = [
      { column: 'submissionStatusLabel', type: 'equals', value: 0, valueType: 'enum' },
    ];
    expect(matchesTableRowFilters(row, filters, columns)).toBe(true);
    expect(matchesTableRowFilters({ ...row, status: 1 }, filters, columns)).toBe(false);
  });

  it('filters the same evaluation status that is shown when feedback has been recorded', () => {
    const filters = [
      { column: 'evaluationStatus', type: 'equals', value: 'Reviewed', valueType: 'enum' },
    ];
    expect(matchesTableRowFilters({ ...row, feedback: 'Good work' }, filters, columns)).toBe(true);
    expect(
      matchesTableRowFilters({ ...row, evaluationStatus: 'Not Started' }, filters, columns)
    ).toBe(false);
  });

  it('finds a student by GR number while preserving leading zeros', () => {
    expect(
      matchesTableRowFilters(
        row,
        [{ column: 'studentName', type: 'contains', value: '00123', valueType: 'string' }],
        columns
      )
    ).toBe(true);
  });

  it('opens feedback with the keyboard for the intended student', async () => {
    const onEdit = vi.fn();
    render(
      <EvaluationFeedbackCell
        row={row}
        canAdd
        taskSubmissionType={2}
        onView={vi.fn()}
        onEdit={onEdit}
      />
    );
    const user = userEvent.setup();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Add feedback for Student One' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(onEdit).toHaveBeenCalledWith(row);
    cleanup();
  });

  it('keeps unsubmitted online work unavailable for evaluation', () => {
    render(
      <EvaluationFeedbackCell
        row={row}
        canAdd
        taskSubmissionType={0}
        onView={vi.fn()}
        onEdit={vi.fn()}
      />
    );
    expect(screen.getByText('No submission')).toBeVisible();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    cleanup();
  });

  it('labels feedback for a reviewed rubric submission as a review action', async () => {
    const reviewed = { ...row, status: 4, feedback: 'Saved feedback' };
    const onEdit = vi.fn();
    const optionsWithRubric = { ...options, hasRubric: true, onEdit };
    render(<EvaluationFeedbackCell {...optionsWithRubric} row={reviewed} />);

    await userEvent.click(screen.getByRole('button', { name: 'Review feedback for Student One' }));
    expect(onEdit).toHaveBeenCalledWith(reviewed);
    cleanup();
  });
});
