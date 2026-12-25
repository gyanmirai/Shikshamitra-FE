'use client';

import type { RootState } from 'src/redux/store';
import type { RubricEvaluationPanelRef } from 'src/screens/academic/homework-assignment-management/marksAndFeedback/rubricEvaluationPanel';

import React, { useState } from 'react';
import { useBoolean } from 'src/hooks/use-boolean';
import { useSelector, useDispatch } from 'react-redux';
import { Box, Button, Typography } from '@mui/material';
import { shikshaMitraToast } from 'src/components/toast';
import { hasGrantedPermission } from 'src/utils/permissions';
import { academicPermissions } from 'src/constants/academic-menu';
import CustomizableTable from 'src/components/customizabaleTable';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { setIsChanges } from 'src/redux/confirmPopup/confirmPopupSlice';
import { getEvaluationSubmissionColumns } from 'src/screens/academic/homework-assignment-management/marksAndFeedback/evaluationSubmissionColumns';
import {
  AssignmentStatus,
  evaluationUsesMarks,
  isEvaluationEnabled,
  AssignmentSubmissionType,
  AssignmentEvaluationMethod,
} from 'src/enums/assignment';
import {
  filterEvaluationRows,
  dedupeEvaluationRows,
  isRowEvaluationDisabled,
} from 'src/screens/academic/homework-assignment-management/marksAndFeedback/evaluationWorkspaceUi';
import {
  useGetAssignmentSubmissionsQuery,
  useUpdateSubmissionFeedbackMutation,
} from 'src/redux/academicAPI/HomeworkAssignmentApi/AssessmentAndFeedbackApi/AssignmentAssessmentAndFeedbackApi';

import AssignGrade from './assignMarksForm';
import AssignmentRubricEvaluationContent from './assignmentRubricEvaluationContent';
import EvaluationSubmissionDetail from '../../marksAndFeedback/evaluationSubmissionDetail';
import { useLearningTaskReminder, getPendingReminderRecipients } from '../../marksAndFeedback/use-learning-task-reminder';
import {
  saveAssignmentRubricAndFeedback,
  submitAssignmentRubricEvaluation,
} from './submitAssignmentRubricEvaluation';

import type { IStudentSubmissionsProps } from '../type';
import type { TStudentGrade } from '../../homeworkCreation/type';

export const StudentSubmissions: React.FC<IStudentSubmissionsProps> = ({
  selectedAssignment,
  selectedClass,
  selectedDivision,
  selectedSubject,
  activeFilter = 'all',
}) => {
  const resolveTotalMarks = React.useCallback(
    (row: any): number => {
      const candidates = [
        row?.totalMarks,
        row?.assignmentTotalMarks,
        row?.maxMarks,
        selectedAssignment?.totalMarks,
      ];

      const parsed = candidates
        .map((candidate) => Number(candidate))
        .find((value) => Number.isFinite(value) && value > 0);

      if (parsed !== undefined) {
        return parsed;
      }

      return 25;
    },
    [selectedAssignment?.totalMarks]
  );

  // Local state for selected students
  const { currentMedium: medium } = useSelector((state: RootState) => state.globalState);
  const { permissions } = useSelector((state: RootState) => state.auth);

  // Permission checks
  const canAdd = hasGrantedPermission(
    permissions,
    `${academicPermissions.homework.assessment}.Add`
  );

  const reminder = useLearningTaskReminder('Assignment', selectedAssignment?.id, selectedAssignment?.title ?? 'Assignment', selectedDivision);
  const {
    currentData: assignmentSubmissions,
    error: submissionsError,
    refetch: refetchSubmissions,
    isLoading: isSubmissionsLoading,
    isFetching,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetAssignmentSubmissionsQuery,
    params: {
      academicMediumId: medium?.id,
      ClassId: selectedClass,
      DivisionId: selectedDivision,
      SubjectId: selectedSubject,
      AssignmentId: selectedAssignment?.id,
      Lightweight: true,
    },
  });
  const [updateSubmissionFeedback] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateSubmissionFeedbackMutation,
  });
  // State to track the currently selected student for individual grading
  const [selectedStudent, setSelectedStudent] = useState<TStudentGrade | null>(null);
  const [isEditMode, setIsEditMode] = useState(true);
  const rubricEvaluationRef = React.useRef<RubricEvaluationPanelRef | null>(null);
  const rubricSaveInFlightRef = React.useRef(false);
  const [isRubricSaving, setIsRubricSaving] = useState(false);
  const [isFeedbackSaving, setIsFeedbackSaving] = useState(false);
  const [rubricFeedback, setRubricFeedback] = useState('');

  // Dialog control for single student grade assignment
  // Redux state for tracking unsaved changes
  const { isChanges } = useSelector((state: RootState) => state.confirmPopup);
  // Redux dispatch
  const dispatch = useDispatch();
  // Dialog control for viewing student submission details
  const viewSubmissionDialog = useBoolean();

  const normalizedData = React.useMemo(
    () => dedupeEvaluationRows(assignmentSubmissions?.data || []),
    [assignmentSubmissions?.data]
  );

  const filteredData = React.useMemo(
    () => filterEvaluationRows(normalizedData, activeFilter),
    [activeFilter, normalizedData]
  );

  // Unsubmitted rows share the API's empty submission UUID. Give the table a
  // stable student-specific ID while retaining the real submission ID for actions.
  const tableData = React.useMemo(
    () =>
      filteredData.map((row: any) => ({
        ...row,
        submissionId: row.id,
        id: row.studentId || row.id,
      })),
    [filteredData]
  );
  const pendingReminderCount = getPendingReminderRecipients(tableData).length;

  const selectedIndex = React.useMemo(
    () => filteredData.findIndex((row: any) => row.studentId === selectedStudent?.studentId),
    [filteredData, selectedStudent?.studentId]
  );
  const evaluationMethod =
    selectedAssignment?.evaluationMethod ??
    selectedAssignment?.defaultEvaluationMethod ??
    AssignmentEvaluationMethod.Marks;
  const evaluationEnabled = isEvaluationEnabled(
    selectedAssignment?.evaluationRequired,
    evaluationMethod
  );
  const usesRubric = evaluationMethod === AssignmentEvaluationMethod.Rubric;
  const rubricRows = usesRubric
    ? filteredData.filter(
        (row: any) => !isRowEvaluationDisabled(row, selectedAssignment?.submissionType)
      )
    : [];
  const rubricIndex = rubricRows.findIndex(
    (row: any) => row.studentId === selectedStudent?.studentId
  );
  const previousRubricRow = rubricIndex > 0 ? rubricRows[rubricIndex - 1] : null;
  const nextRubricRow = rubricIndex >= 0 ? rubricRows[rubricIndex + 1] : null;
  const requiresMarks = evaluationUsesMarks(
    selectedAssignment?.evaluationRequired,
    evaluationMethod
  );
  const selectedSubmissionType =
    selectedStudent?.submissionType ?? selectedAssignment?.submissionType;
  const selectedSubmissionTypeLabel = String(selectedSubmissionType ?? '').toLowerCase();
  const isSelectedInPerson =
    Number(selectedSubmissionType) === AssignmentSubmissionType.InPerson ||
    selectedSubmissionTypeLabel.includes('inperson') ||
    selectedSubmissionTypeLabel.includes('in person');
  const hasRealSubmissionId = (id?: string) => Boolean(id && !id.startsWith('00000000'));

  const ensureInPersonSubmissionId = async () => {
    if (hasRealSubmissionId(selectedStudent?.id)) {
      return selectedStudent?.id ?? null;
    }

    if (!selectedStudent?.studentId || !selectedAssignment?.id || !isSelectedInPerson) {
      return null;
    }

    try {
      const response = await updateSubmissionFeedback({
        assignmentId: selectedAssignment.id,
        studentId: selectedStudent.studentId,
        academicMediumId: (medium as any)?.id,
        body: {
          marks: null,
          totalMarks: null,
          feedback: null,
          remarks: 'Rubric evaluation started.',
          status: 6,
        },
      }).unwrap();
      const submissionId = response?.data?.submissionId;

      if (submissionId) {
        setSelectedStudent((prev) => (prev ? { ...prev, id: submissionId, status: '6' } : prev));
      }

      return submissionId ?? null;
    } catch (error) {
      console.error('Failed to start submission', error);
      return null;
    }
  };

  const moveStudent = React.useCallback(
    (direction: 1 | -1) => {
      const nextRow = filteredData[selectedIndex + direction];
      if (nextRow) {
        setRubricFeedback(nextRow.feedback || '');
        setSelectedStudent({
          ...(nextRow as TStudentGrade),
          totalMarks: resolveTotalMarks(nextRow),
        });
      }
    },
    [filteredData, resolveTotalMarks, selectedIndex]
  );

  const openRubricStudent = (row: TStudentGrade) => {
    setRubricFeedback(row.feedback || '');
    setSelectedStudent({ ...row, totalMarks: resolveTotalMarks(row) });
  };

  /**
   * Handles closing the view submission dialog and resetting the selected student
   */
  const handleClose = (_e: any, isSubmit?: boolean) => {
    const resetState = () => {
      setSelectedStudent(null);
      setRubricFeedback('');
      dispatch(setIsChanges(false));
    };

    if (isSubmit || (isChanges && window.confirm('Are you sure you want to leave this page?'))) {
      viewSubmissionDialog.onFalse();
      resetState();
    } else if (!isChanges) {
      viewSubmissionDialog.onFalse();
      resetState();
    }
  };

  const openStudentForEdit = React.useCallback(
    (row: any) => {
      setIsEditMode(true);
      setRubricFeedback(row.feedback || '');
      setSelectedStudent({
        ...(row as TStudentGrade),
        id: row.submissionId ?? row.id,
        totalMarks: resolveTotalMarks(row),
      });
      viewSubmissionDialog.onTrue();
    },
    [resolveTotalMarks, viewSubmissionDialog]
  );

  const openStudentForView = React.useCallback(
    (row: any) => {
      setIsEditMode(false);
      setRubricFeedback(row.feedback || '');
      setSelectedStudent({
        ...(row as TStudentGrade),
        id: row.submissionId ?? row.id,
        totalMarks: resolveTotalMarks(row),
      });
      viewSubmissionDialog.onTrue();
    },
    [resolveTotalMarks, viewSubmissionDialog]
  );

  const handleRubricSubmit = async (advance: boolean) => {
    const rubricPanel = rubricEvaluationRef.current;
    const assignmentId = selectedAssignment?.id;
    const studentId = selectedStudent?.studentId;
    if (rubricSaveInFlightRef.current || !rubricPanel || !assignmentId || !studentId) return;
    const nextStudent = advance ? nextRubricRow : null;
    if (advance && !nextStudent) return;

    rubricSaveInFlightRef.current = true;
    setIsRubricSaving(true);
    try {
      if (
        await submitAssignmentRubricEvaluation({
          save: () =>
            saveAssignmentRubricAndFeedback({
              saveRubric: () => rubricPanel.save(),
              feedbackChanged: rubricFeedback !== (selectedStudent?.feedback || ''),
              saveFeedback: async () => {
                await updateSubmissionFeedback({
                  assignmentId,
                  studentId,
                  academicMediumId: (medium as any)?.id,
                  body: { feedback: rubricFeedback, status: 4 },
                }).unwrap();
              },
            }),
          advance,
          nextStudent,
          onAdvance: openRubricStudent,
          onClose: () => handleClose(null, true),
        })
      ) {
        shikshaMitraToast.success({ message: 'Rubric evaluation submitted successfully.' });
      }
    } catch (error) {
      shikshaMitraToast.error({
        message: parseApiProblemDetail(error).detail || 'Failed to save assignment feedback.',
      });
    } finally {
      rubricSaveInFlightRef.current = false;
      setIsRubricSaving(false);
    }
  };

  if (
    selectedAssignment?.status !== AssignmentStatus.Published ||
    selectedAssignment?.submissionType === AssignmentSubmissionType.NoSubmissionRequired ||
    !evaluationEnabled
  ) {
    return (
      <Box sx={{ p: 2 }}>
        <Typography color="text.secondary">
          {selectedAssignment?.status === AssignmentStatus.Closed
            ? 'This assignment is closed. Evaluation controls are no longer available.'
            : selectedAssignment?.status !== AssignmentStatus.Published
              ? 'Publish this assignment before evaluating submissions.'
              : selectedAssignment?.submissionType === AssignmentSubmissionType.NoSubmissionRequired
                ? 'This assignment does not require student submissions.'
                : 'This assignment does not require evaluation.'}
        </Typography>
      </Box>
    );
  }

  return (
    <>
      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          overflow: { xs: 'visible', md: 'hidden' },
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <CustomizableTable
          tableId="assignment-evaluation-submissions"
          tableTitle="Assignment Submissions"
          headerContent={reminder.onNotifyPending && pendingReminderCount > 0 && (
            <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 1 }}>
              <Button
                size="small"
                variant="outlined"
                disabled={isFetching}
                onClick={() => reminder.onNotifyPending?.(tableData)}
              >
                Review pending reminders ({pendingReminderCount})
              </Button>
            </Box>
          )}
          noDataText="No student submissions match the selected task."
          error={submissionsError}
          onRetry={() => refetchSubmissions()}
          wrapperProps={{ sx: { flex: 1, minHeight: 0, height: { xs: 'auto', md: 1 } } }}
          tableContainerProps={{ sx: { height: { xs: 'auto', md: 1 } } }}
          columns={getEvaluationSubmissionColumns({
            assignment: true,
            requiresMarks,
            canAdd,
            hasRubric: usesRubric,
            taskSubmissionType: selectedAssignment?.submissionType,
            onView: openStudentForView,
            onEdit: openStudentForEdit,
            onNotify: reminder.onNotify,
          })}
          isLoading={isSubmissionsLoading || (isFetching && !assignmentSubmissions)}
          isRefreshing={isFetching && Boolean(assignmentSubmissions)}
          data={tableData}
        />
      </Box>

      {reminder.dialog}
      <EvaluationSubmissionDetail
        mode="assignment"
        open={viewSubmissionDialog.value}
        academicMediumId={medium?.id}
        taskId={selectedAssignment?.id}
        classId={selectedClass}
        divisionId={selectedDivision}
        subjectId={selectedSubject}
        student={selectedStudent}
        hasRubric={usesRubric}
        disableClose={isFeedbackSaving || (usesRubric && isRubricSaving)}
        onClose={() => {
          viewSubmissionDialog.onFalse();
          setSelectedStudent(null);
          setRubricFeedback('');
        }}
        editTitle={
          !isEditMode
            ? undefined
            : usesRubric
              ? selectedStudent?.feedback
                ? 'Edit Feedback'
                : 'Add Feedback'
              : `${selectedStudent?.marks || selectedStudent?.feedback ? 'Edit' : 'Add'} ${requiresMarks ? 'Feedback & Marks' : 'Feedback'}`
        }
        editTitleInfo={
          usesRubric
            ? "Evaluate the student's submission with the configured rubric."
            : requiresMarks
              ? "Provide feedback and marks for the student's assignment submission."
              : "Provide feedback for the student's assignment submission."
        }
      >
        {(student, isEditing) => usesRubric ? (
          selectedClass && selectedSubject && selectedAssignment?.id && (
            <AssignmentRubricEvaluationContent
              key={student.studentId}
              student={student}
              standardId={selectedClass}
              subjectId={selectedSubject}
              assignmentId={selectedAssignment.id}
              assignmentTitle={selectedAssignment.title}
              submissionType={Number(
                student.submissionType ?? selectedAssignment.submissionType
              )}
              feedback={rubricFeedback}
              onFeedbackChange={setRubricFeedback}
              ensureSubmissionId={isSelectedInPerson ? ensureInPersonSubmissionId : undefined}
              rubricRef={rubricEvaluationRef}
              isEditMode={isEditing}
              isSaving={isRubricSaving}
              hasPrevious={Boolean(previousRubricRow)}
              hasNext={Boolean(nextRubricRow)}
              onPrevious={() => previousRubricRow && openRubricStudent(previousRubricRow)}
              onNext={() => nextRubricRow && openRubricStudent(nextRubricRow)}
              onClose={() => handleClose(null, false)}
              onSubmit={handleRubricSubmit}
            />
          )
        ) : (
          <AssignGrade
            onBusyChange={setIsFeedbackSaving}
            key={student.studentId}
            data={student}
            onClose={handleClose}
            isEdit={isEditing}
            assignmentId={selectedAssignment?.id}
            requiresMarks={requiresMarks}
            hasPrevious={selectedIndex > 0}
            hasNext={selectedIndex >= 0 && selectedIndex < filteredData.length - 1}
            onPrevious={() => moveStudent(-1)}
            onNext={() => moveStudent(1)}
          />
        )}
      </EvaluationSubmissionDetail>
    </>
  );
};
