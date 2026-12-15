'use client';

import React from 'react';
import { LoadingButton } from '@mui/lab';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { FormSectionCard } from 'src/components/form-section-card';
import { Card, Alert, Stack, Skeleton, Typography } from '@mui/material';
import { RubricScoringModel } from 'src/redux/academicAPI/HomeworkAssignmentApi/AssessmentAndFeedbackApi/RubricAssessmentApi';

import RubricScoreSummary from './rubricScoreSummary';
import { useRubricEvaluation } from './useRubricEvaluation';
import RubricCriterionScoring from './rubricCriterionScoring';
import RubricRecordedCriteria from './rubricRecordedCriteria';
import RubricEvaluationErrorAlert from './rubricEvaluationErrorAlert';

import type { RubricEvaluationPanelRef, RubricEvaluationPanelProps } from './rubricEvaluationTypes';

export type { RubricEvaluationPanelRef } from './rubricEvaluationTypes';

const RubricEvaluationPanel = React.forwardRef<
  RubricEvaluationPanelRef,
  RubricEvaluationPanelProps
>((props, ref) => {
  const evaluation = useRubricEvaluation(props);
  const compact = props.compactLayout ?? false;
  const showRubricFeedback = Boolean(props.readOnly);
  const readOnly =
    props.readOnly || evaluation.isLocked || evaluation.isLoading || evaluation.hasEvaluationError;
  const { onStateChange, studentRow } = props;
  const scoringGuidance =
    evaluation.activeRubric?.scoringModel === RubricScoringModel.Checklist
      ? 'Mark each item Met or Not met.'
      : evaluation.activeRubric?.scoringModel === RubricScoringModel.WeightedPercentage &&
          !evaluation.activeRubric.performanceLevels.length
        ? 'Enter achievement from 0 to 100% for each weighted criterion.'
        : evaluation.activeRubric?.scoringModel === RubricScoringModel.PointsBased &&
            !evaluation.activeRubric.performanceLevels.length
          ? 'Enter points earned for each criterion.'
          : evaluation.activeRubric?.scoringModel === RubricScoringModel.RatingScale
            ? 'Choose a rating for each criterion.'
            : 'Select a performance level for every criterion.';

  React.useEffect(() => {
    onStateChange?.({
      studentId: studentRow?.studentId,
      isLocked: evaluation.isLocked,
      isLoading: evaluation.isLoading,
      hasError: evaluation.hasEvaluationError,
    });
  }, [
    onStateChange,
    studentRow?.studentId,
    evaluation.isLocked,
    evaluation.isLoading,
    evaluation.hasEvaluationError,
  ]);

  React.useImperativeHandle(ref, () => ({ save: evaluation.save, isLocked: evaluation.isLocked }));

  return (
    <FormSectionCard
      title="Rubric Assessment"
      icon={GlobalIcons.rubricFile}
      titleTypographyProps={{ variant: 'subtitle1', fontWeight: 600 }}
      descriptionTooltip={
        props.readOnly || evaluation.isLocked
          ? 'Review the recorded score and feedback for every criterion.'
          : scoringGuidance
      }
      action={evaluation.isLocked ? <Label color="success">Published</Label> : undefined}
    >
      {evaluation.isLocked ? (
        <Alert severity="info" sx={{ mb: 1.5 }}>
          This evaluation is approved and locked.
        </Alert>
      ) : null}

      {evaluation.hasEvaluationError ? (
        <RubricEvaluationErrorAlert
          isLoading={evaluation.isLoading}
          onRetry={evaluation.retryEvaluation}
        />
      ) : evaluation.isLoading ? (
        <Stack role="status" aria-label="Loading rubric assessment" aria-busy>
          <Card variant="outlined" aria-hidden="true" sx={{ p: 1.5, borderRadius: 1 }}>
            <Stack direction="row" spacing={2} alignItems="center" justifyContent="space-between">
              <Skeleton width="40%" height={22} animation={false} />
              <Skeleton width="20%" height={22} animation={false} />
            </Stack>
            <Skeleton variant="rounded" width={150} height={36} animation={false} sx={{ mt: 1, maxWidth: '100%' }} />
          </Card>
        </Stack>
      ) : !evaluation.activeRubric ? (
        <Stack spacing={1}>
          <Typography variant="body2" color="text.secondary">
            No rubric is linked to this {props.mode}.
          </Typography>
          {!readOnly && (
            <LoadingButton
              size="small"
              variant="outlined"
              loading={evaluation.isCreating || evaluation.isPublishing}
              startIcon={<Iconify icon="material-symbols-light:rubric-rounded" />}
              onClick={evaluation.createDefaultRubric}
            >
              Create rubric
            </LoadingButton>
          )}
        </Stack>
      ) : (
        <Stack spacing={1.5}>
          {props.readOnly || evaluation.isLocked ? (
            <RubricRecordedCriteria
              rubric={evaluation.activeRubric}
              values={evaluation.criterionValues}
              showFeedback={showRubricFeedback}
            />
          ) : (
            <RubricCriterionScoring
              rubric={evaluation.activeRubric}
              values={evaluation.criterionValues}
              onMarksChange={evaluation.setCriterionMarks}
              onCommentsChange={evaluation.setCriterionComments}
              showFeedback={showRubricFeedback}
              readOnly={readOnly}
              compact={compact}
            />
          )}

          {showRubricFeedback && (
            <RubricScoreSummary
              totalMarks={evaluation.totalMarks}
              maxMarks={evaluation.activeRubric.totalMarks}
              scoringModel={evaluation.activeRubric.scoringModel}
              remarks={evaluation.remarks}
              onRemarksChange={evaluation.setRemarks}
              readOnly={readOnly}
              compact={compact}
            />
          )}
        </Stack>
      )}
    </FormSectionCard>
  );
});

export default RubricEvaluationPanel;
