import type { GrantedPermission } from 'src/utils/permissions';
import type {
  AcademicAttentionScope,
  AcademicAttentionMarksReview,
} from 'src/redux/academicAPI/academicDashboardAttentionApi';

import { useId } from 'react';
import NextLink from 'next/link';
import { Label } from 'src/components/label';
import { fNumber } from 'src/utils/format-number';
import { academicPaths } from 'src/constants/academic-menu';
import { Box, Link, Stack, Typography } from '@mui/material';
import { canAccessAcademicRoute } from 'src/utils/academic-navigation-access';
import {
  GradeEntryWorkflowStatus,
  GradeEntryWorkflowStatusLabel,
} from 'src/enums/grade-entry-status';

import { getGradeEntryProgressHref } from '../../examination/gradeEntry/grade-entry-progress-link';

const marksStatuses = {
  submitted: {
    label: GradeEntryWorkflowStatusLabel[GradeEntryWorkflowStatus.Submitted],
    color: 'info',
  },
  underVerification: {
    label: GradeEntryWorkflowStatusLabel[GradeEntryWorkflowStatus.UnderVerification],
    color: 'secondary',
  },
} as const;

export function AcademicDesignMarksReview({
  review,
  scope,
  permissions,
}: {
  review?: AcademicAttentionMarksReview;
  scope: Pick<AcademicAttentionScope, 'academicYearId' | 'educationMediumId'>;
  permissions: GrantedPermission[];
}) {
  const headingId = useId();
  const canOpenGradeEntry = canAccessAcademicRoute(
    academicPaths.examination.recordMarks,
    permissions
  );

  return (
    <Stack component="section" aria-labelledby={headingId} spacing={1}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}>
        <Typography id={headingId} component="h3" variant="subtitle2">
          Marks Awaiting Review
        </Typography>
        <Label color={review?.count ? 'warning' : 'default'} sx={{ flexShrink: 0 }}>
          {review ? fNumber(review.count) : 'Unavailable'}
        </Label>
      </Stack>
      {review && review.count > 0 && (
        <>
          {review.items.length > 0 && (
            <Stack
              component="ul"
              aria-label="Marks review preview"
              spacing={0.75}
              sx={{ p: 0, m: 0, listStyle: 'none' }}
            >
              {review.items.map((item) => {
                const { label, color } = marksStatuses[item.status];
                return (
                  <Stack
                    key={`${item.examId}:${item.divisionId}:${item.subjectId}`}
                    component="li"
                    direction="row"
                    alignItems="center"
                    justifyContent="space-between"
                    gap={1}
                    flexWrap="wrap"
                    sx={{ bgcolor: 'background.neutral', borderRadius: 1, px: 1, py: 0.75 }}
                  >
                    <Box sx={{ minWidth: 0, flex: '1 1 12em', overflowWrap: 'anywhere' }}>
                      {canOpenGradeEntry ? (
                        <Link
                          component={NextLink}
                          href={getGradeEntryProgressHref({
                            academicYearId: scope.academicYearId,
                            academicMediumId: scope.educationMediumId,
                            classId: item.standardId,
                            divisionId: item.divisionId,
                            subjectId: item.subjectId,
                            examId: item.examId,
                            month: item.examDate.slice(0, 7),
                          })}
                          aria-label={`Open Grade Entry for ${item.examName}, ${item.subjectName}, ${item.divisionLabel}`}
                          variant="body2"
                          fontWeight={600}
                          underline="always"
                          color="text.primary"
                        >
                          {item.examName}
                        </Link>
                      ) : (
                        <Typography variant="body2" fontWeight={600}>
                          {item.examName}
                        </Typography>
                      )}
                      <Typography variant="caption" color="text.secondary" display="block">
                        {item.divisionLabel} · {item.subjectName}
                      </Typography>
                    </Box>
                    <Label color={color} sx={{ flexShrink: 0 }}>
                      {label}
                    </Label>
                  </Stack>
                );
              })}
            </Stack>
          )}
          {review.count > review.items.length && (
            <Typography variant="caption" color="text.secondary">
              Showing {fNumber(review.items.length)} of {fNumber(review.count)}
            </Typography>
          )}
        </>
      )}
    </Stack>
  );
}
