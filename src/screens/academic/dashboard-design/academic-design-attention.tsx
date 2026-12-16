import type { GrantedPermission } from 'src/utils/permissions';
import type {
  AcademicAttentionScope,
  AcademicAttentionResponse,
} from 'src/redux/academicAPI/academicDashboardAttentionApi';

import Link from 'next/link';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { formatDateOnly } from 'src/utils/date-only';
import { academicPaths } from 'src/constants/academic-menu';
import { FormSectionCard } from 'src/components/form-section-card';
import { canAccessAcademicRoute } from 'src/utils/academic-navigation-access';
import {
  Box,
  Alert,
  Stack,
  Button,
  Divider,
  Skeleton,
  ButtonBase,
  Typography,
} from '@mui/material';

import { AcademicDesignMarksReview } from './academic-design-marks-review';
import { AcademicDesignOverduePlans } from './academic-design-overdue-plans';
import { getAcademicAttentionSources } from './use-academic-design-attention';

import type { AcademicDesignAttentionState } from './use-academic-design-attention';

const attentionItems = {
  uncoveredPeriods: {
    label: 'Uncovered periods',
    path: academicPaths.timetable.management,
    filters: (date: string) => ({ view: 'class', date }),
  },
  missingLessonLogs: {
    label: 'Missing lesson logs',
    path: academicPaths.curriculum.lessonPlan,
    filters: (date: string) => ({ view: 'lessonLogHeatmap', logDate: date }),
  },
};

const formatCount = new Intl.NumberFormat('en-IN');
const dailyKeys = ['uncoveredPeriods', 'missingLessonLogs'] as const;

function DailyAttention({
  data,
  permissions,
  sources,
}: {
  data: AcademicAttentionResponse;
  permissions: GrantedPermission[];
  sources: ReturnType<typeof getAcademicAttentionSources>;
}) {
  const available = data.status === 'ready' ? data.items.filter(({ key }) => sources[key]) : [];
  const pending = available.filter(({ count }) => count > 0);
  const hasOtherChecks =
    sources.marksReview || (sources.overdueLessonPlans && Boolean(data.overdueLessonPlans));
  const missing = dailyKeys.filter(
    (key) => sources[key] && !available.some((item) => item.key === key)
  );

  return (
    <Stack spacing={0.75} component="section" aria-label="Daily checks">
      <Stack
        direction="row"
        gap={0.75}
        alignItems="baseline"
        justifyContent="space-between"
        flexWrap="wrap"
      >
        <Typography component="h3" variant="subtitle2">
          Daily Checks
        </Typography>
        <Typography component="time" dateTime={data.date} variant="caption" color="text.secondary">
          {formatDateOnly(data.date, 'D MMM YYYY')}
        </Typography>
      </Stack>
      {pending.length > 0 ? (
        <Stack
          component="ul"
          aria-label="Academic attention items"
          spacing={0.5}
          sx={{ p: 0, m: 0, listStyle: 'none' }}
        >
          {pending.map(({ key, count }) => {
            const { label, path, filters } = attentionItems[key];
            const href = `${path}?${new URLSearchParams(filters(data.date)).toString()}`;
            const canOpen = canAccessAcademicRoute(path, permissions);
            const row = (
              <>
                <Typography
                  variant="body2"
                  fontWeight={600}
                  sx={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}
                >
                  {label}
                </Typography>
                <Label color="warning">{formatCount.format(count)}</Label>
                {canOpen && (
                  <Iconify
                    icon={GlobalIcons.arrowRight}
                    width={16}
                    sx={{ flexShrink: 0, color: 'text.secondary' }}
                  />
                )}
              </>
            );
            const rowSx = {
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              px: 1,
              py: 0.75,
              width: 1,
              minHeight: 44,
              minWidth: 0,
              borderRadius: 1,
              bgcolor: 'background.neutral',
            } as const;
            return (
              <Box component="li" key={key}>
                {canOpen ? (
                  <ButtonBase
                    component={Link}
                    href={href}
                    sx={{
                      ...rowSx,
                      textAlign: 'start',
                      '&:hover': { bgcolor: 'action.hover' },
                      '&.Mui-focusVisible': {
                        outline: '2px solid',
                        outlineColor: 'text.primary',
                        outlineOffset: -2,
                      },
                    }}
                  >
                    {row}
                  </ButtonBase>
                ) : (
                  <Box sx={rowSx}>{row}</Box>
                )}
              </Box>
            );
          })}
        </Stack>
      ) : (
        <Typography variant="body2" color="text.secondary">
          {available.length
            ? hasOtherChecks
              ? 'No issues in the available daily checks.'
              : 'No issues need attention for the available checks.'
            : hasOtherChecks
              ? 'Daily attention counts are unavailable for this scope.'
              : 'Academic attention counts are unavailable for this scope.'}
        </Typography>
      )}
      {available.length > 0 && missing.length > 0 && (
        <Typography variant="caption" color="text.secondary">
          {missing.map((key) => attentionItems[key].label).join(' and ')} could not be checked in
          this scope.
        </Typography>
      )}
    </Stack>
  );
}

export function AcademicDesignAttention({
  attention,
  permissions,
  scope,
}: {
  attention: AcademicDesignAttentionState;
  permissions: GrantedPermission[];
  scope: AcademicAttentionScope;
}) {
  if (!attention.visible) return null;
  const { data } = attention;
  const sources = getAcademicAttentionSources(permissions);
  const hasDailyChecks = sources.uncoveredPeriods || sources.missingLessonLogs;

  return (
    <FormSectionCard
      title="Needs Attention"
      aria-label="Needs Attention"
      icon={GlobalIcons.warning}
      descriptionTooltip="Review coverage gaps, missing lesson logs, overdue lesson plans, and marks awaiting review."
      contentSpacing={1}
    >
      <Box aria-busy={attention.isFetching}>
        {attention.isError ? (
          <Alert
            severity="error"
            action={
              <Button size="small" color="inherit" onClick={attention.refetch}>
                Retry
              </Button>
            }
          >
            Could not load academic attention counts.
          </Alert>
        ) : !data ? (
          <Stack spacing={1} role="status" aria-label="Loading academic attention counts">
            {Object.entries(sources)
              .filter(([, allowed]) => allowed)
              .map(([key]) => (
                <Stack
                  key={key}
                  direction="row"
                  gap={1}
                  alignItems="center"
                  justifyContent="space-between"
                  sx={{ minHeight: 32 }}
                  aria-hidden
                >
                  <Skeleton width="45%" />
                  <Skeleton width={32} />
                </Stack>
              ))}
          </Stack>
        ) : (
          <Stack spacing={1.5}>
            {hasDailyChecks && (
              <DailyAttention data={data} permissions={permissions} sources={sources} />
            )}
            {hasDailyChecks && sources.marksReview && <Divider />}
            {sources.marksReview && (
              <AcademicDesignMarksReview
                review={data.marksReview}
                permissions={permissions}
                scope={scope}
              />
            )}
            {sources.overdueLessonPlans && (hasDailyChecks || sources.marksReview) && <Divider />}
            {sources.overdueLessonPlans && (
              <AcademicDesignOverduePlans
                overdue={data.overdueLessonPlans}
                permissions={permissions}
                scope={scope}
              />
            )}
          </Stack>
        )}
      </Box>
    </FormSectionCard>
  );
}
