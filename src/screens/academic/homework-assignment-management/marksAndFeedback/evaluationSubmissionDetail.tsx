'use client';

import type { ReactNode } from 'react';

import { Alert, Button } from '@mui/material';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { RubricEvaluationStatus } from 'src/redux/academicAPI/HomeworkAssignmentApi/AssessmentAndFeedbackApi/RubricAssessmentApi';
import { useGetHomeworkSubmissionQuery } from 'src/redux/academicAPI/HomeworkAssignmentApi/AssessmentAndFeedbackApi/HomeworkAssessmentAndFeedbackApi';
import { useGetAssignmentSubmissionQuery } from 'src/redux/academicAPI/HomeworkAssignmentApi/AssessmentAndFeedbackApi/AssignmentAssessmentAndFeedbackApi';

import EvaluationSubmissionSkeleton from './evaluationSubmissionSkeleton';
import { useRubricEvaluationQueries } from './useRubricEvaluationQueries';

import type { TStudentGrade } from '../homeworkCreation/type';

type Props = {
  mode: 'homework' | 'assignment';
  open: boolean;
  academicMediumId?: string;
  taskId?: string;
  classId: string;
  divisionId: string;
  subjectId: string;
  student?: TStudentGrade | null;
  hasRubric?: boolean;
  editTitle?: string;
  editTitleInfo?: string;
  disableClose?: boolean;
  onClose: () => void;
  children: (student: TStudentGrade, isEditing: boolean) => ReactNode;
};

export default function EvaluationSubmissionDetail({
  mode, open, academicMediumId, taskId, classId, divisionId, subjectId, student,
  hasRubric = false, editTitle, editTitleInfo, disableClose, onClose, children,
}: Props) {
  const params = {
    academicMediumId, ClassId: classId, DivisionId: divisionId, SubjectId: subjectId,
    HomeworkId: taskId, AssignmentId: taskId, studentId: student?.studentId,
  };
  const skip = !open || !student?.studentId || !taskId || !academicMediumId;
  const homework = useGetHomeworkSubmissionQuery(params, { skip: skip || mode !== 'homework' });
  const assignment = useGetAssignmentSubmissionQuery(params, { skip: skip || mode !== 'assignment' });
  const { currentData, error, refetch } = mode === 'homework' ? homework : assignment;
  const detail = student && currentData ? { ...student, ...currentData } : undefined;
  const checkApproval = Boolean(!skip && detail && hasRubric && editTitle);
  const { currentEvaluation, isResolving, hasEvaluationError } = useRubricEvaluationQueries({
    mode,
    standardId: checkApproval ? classId : '',
    subjectId,
    taskId: checkApproval ? taskId ?? '' : '',
    studentId: checkApproval ? detail?.studentId : undefined,
    submissionId: detail?.id,
  });

  const pendingApproval = Boolean(hasRubric && editTitle && (detail ? isResolving : !error));
  const canEdit =
    !pendingApproval &&
    !(hasEvaluationError && currentEvaluation === undefined) &&
    currentEvaluation?.status !== RubricEvaluationStatus.Approved;
  const activeEditTitle = canEdit ? editTitle : undefined;
  const taskName = mode === 'homework' ? 'Homework' : 'Assignment';
  const previewTitle = `View ${taskName} Submission & Feedback`;
  const previewInfo = 'Review the student’s submission, recorded scores, and feedback.';

  return (
    <CustomDialog
      open={open}
      handleClose={onClose}
      disableClose={disableClose}
      title={pendingApproval ? 'Evaluation & Feedback' : activeEditTitle ?? previewTitle}
      titleInfo={activeEditTitle ? editTitleInfo : previewInfo}
      hasForm={false}
      maxWidth="md"
      paperProps={{ sx: { maxHeight: '90vh' } }}
    >
      {!skip && (error && !detail ? (
        <DialogScrollContent>
          <Alert severity="error" action={<Button color="inherit" onClick={() => refetch()}>Retry</Button>}>
            Unable to load this student&apos;s submission.
          </Alert>
        </DialogScrollContent>
      ) : detail ? (
        children(detail, Boolean(activeEditTitle))
      ) : (
        <EvaluationSubmissionSkeleton hasRubric={hasRubric} />
      ))}
    </CustomDialog>
  );
}
