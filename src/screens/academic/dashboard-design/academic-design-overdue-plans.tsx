import type { GrantedPermission } from 'src/utils/permissions';
import type {
  AcademicAttentionScope,
  AcademicAttentionOverdueLessonPlans,
} from 'src/redux/academicAPI/academicDashboardAttentionApi';

import { useId } from 'react';
import NextLink from 'next/link';
import { Label } from 'src/components/label';
import { fNumber } from 'src/utils/format-number';
import { Link, Stack, Typography } from '@mui/material';
import { academicPaths } from 'src/constants/academic-menu';
import { canAccessAcademicRoute } from 'src/utils/academic-navigation-access';

import { getOverdueLessonPlansHref } from '../course-management/lessonPlan/lesson-plan-class-links';

export function AcademicDesignOverduePlans({
  overdue,
  scope,
  permissions,
}: {
  overdue?: AcademicAttentionOverdueLessonPlans;
  scope: Pick<
    AcademicAttentionScope,
    'academicYearId' | 'boardId' | 'educationMediumId' | 'divisionId'
  >;
  permissions: GrantedPermission[];
}) {
  const headingId = useId();
  const canOpenPlans = canAccessAcademicRoute(academicPaths.curriculum.lessonPlan, permissions);

  return (
    <Stack component="section" aria-labelledby={headingId} spacing={1}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}>
        <Typography id={headingId} component="h3" variant="subtitle2">
          Overdue Lesson Plans
        </Typography>
        <Label color={overdue?.count ? 'warning' : 'default'} sx={{ flexShrink: 0 }}>
          {overdue ? fNumber(overdue.count) : 'Unavailable'}
        </Label>
      </Stack>
      {overdue && overdue.count > 0 && (
        <Stack
          component="ul"
          aria-label="Overdue plans by class"
          spacing={0.5}
          sx={{ p: 0, m: 0, listStyle: 'none' }}
        >
          {overdue.classes.map(({ standardId, className, count }) => (
            <Stack
              key={standardId}
              component="li"
              direction="row"
              alignItems="center"
              justifyContent="space-between"
              gap={1}
              sx={{ bgcolor: 'background.neutral', borderRadius: 1, px: 1, py: 0.75, minWidth: 0 }}
            >
              {canOpenPlans ? (
                <Link
                  component={NextLink}
                  underline="always"
                  variant="body2"
                  fontWeight={600}
                  color="text.primary"
                  sx={{ minWidth: 0, overflowWrap: 'anywhere' }}
                  aria-label={`Open overdue lesson plans for ${className}, ${fNumber(count)} overdue`}
                  href={getOverdueLessonPlansHref({
                    academicYearId: scope.academicYearId,
                    boardId: scope.boardId,
                    academicMediumId: scope.educationMediumId,
                    standardId,
                    divisionId: scope.divisionId,
                  })}
                >
                  {className}
                </Link>
              ) : (
                <Typography variant="body2">{className}</Typography>
              )}
              <Label color="warning" sx={{ flexShrink: 0 }}>
                {fNumber(count)}
              </Label>
            </Stack>
          ))}
        </Stack>
      )}
    </Stack>
  );
}
