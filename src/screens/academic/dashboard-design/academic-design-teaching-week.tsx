import type { GrantedPermission } from 'src/utils/permissions';
import type { AcademicAttentionScope } from 'src/redux/academicAPI/academicDashboardAttentionApi';

import NextLink from 'next/link';
import { useState } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { fNumber } from 'src/utils/format-number';
import { formatDateOnly } from 'src/utils/date-only';
import CustomSelect from 'src/components/custom-select';
import { academicPaths } from 'src/constants/academic-menu';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import { FormSectionCard } from 'src/components/form-section-card';
import { canAccessAcademicRoute } from 'src/utils/academic-navigation-access';
import {
  Box,
  Link,
  Stack,
  Table,
  Alert,
  Button,
  Tooltip,
  Skeleton,
  TableRow,
  TableHead,
  TableCell,
  TableBody,
  IconButton,
  Typography,
  TableContainer,
} from '@mui/material';

import {
  getClassLessonLogsHref,
  getWeeklyLessonPlansHref,
} from '../course-management/lessonPlan/lesson-plan-class-links';

import type { useAcademicDesignTeachingWeek } from './use-academic-design-teaching-week';

const weekControls = [
  { key: 'previousWeek', label: 'Previous week', Icon: ChevronLeftIcon },
  { key: 'nextWeek', label: 'Next week', Icon: ChevronRightIcon },
] as const;

export function AcademicDesignTeachingWeek({
  week,
  scope,
  permissions,
}: {
  week: ReturnType<typeof useAcademicDesignTeachingWeek>;
  scope: AcademicAttentionScope;
  permissions: GrantedPermission[];
}) {
  const [selected, setSelected] = useState('');
  if (!week.visible) return null;

  const { data } = week;
  const classes = data?.classes ?? [];
  const active = classes.find(({ standardId }) => standardId === selected) ?? classes[0];
  const classScope = active
    ? {
        academicYearId: scope.academicYearId,
        boardId: scope.boardId,
        academicMediumId: scope.educationMediumId,
        standardId: active.standardId,
        divisionId: scope.divisionId,
      }
    : undefined;
  const canOpenPlans = canAccessAcademicRoute(academicPaths.curriculum.lessonPlan, permissions);
  const logDate =
    active?.days.reduce((latest, day) => (day.taught > 0 ? day.date : latest), '') || data?.logDate;
  const totals = active?.days.reduce(
    (total, day) => ({ planned: total.planned + day.planned, taught: total.taught + day.taught }),
    { planned: 0, taught: 0 }
  );

  return (
    <FormSectionCard
      title="Weekly Planned vs Taught"
      aria-label="Weekly planned vs taught"
      icon={GlobalIcons.calendar}
      descriptionTooltip="Planned counts saved lesson plans except rejected ones. Taught counts periods recorded as conducted, including substitute-taught periods."
      contentSpacing={1.5}
      sx={{ minWidth: 0 }}
    >
      <Stack spacing={1.25}>
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          gap={0.75}
          role="group"
          aria-label="Week navigation"
          sx={{ p: 0.5, borderRadius: 1, bgcolor: 'background.neutral' }}
        >
          {weekControls.map(({ key, label, Icon }, index) => {
            const destination = data?.[key];
            const unavailable = !destination || week.isFetching || week.isError;
            return (
              <Tooltip key={key} title={label}>
                <Box component="span" sx={{ display: 'inline-flex', order: index * 2 }}>
                  <IconButton
                    aria-label={label}
                    aria-disabled={unavailable}
                    onClick={() => {
                      if (!unavailable) week.selectWeek(destination);
                    }}
                    sx={{
                      width: 44,
                      height: 44,
                      '&[aria-disabled="true"]': {
                        color: 'action.disabled',
                        bgcolor: 'transparent',
                        cursor: 'default',
                      },
                      '&.Mui-focusVisible': {
                        outline: '2px solid',
                        outlineColor: 'text.primary',
                        outlineOffset: -2,
                      },
                    }}
                  >
                    <Icon fontSize="small" />
                  </IconButton>
                </Box>
              </Tooltip>
            );
          })}
          <Typography variant="subtitle2" align="center" aria-live="polite" sx={{ order: 1 }}>
            {data
              ? `${formatDateOnly(data.weekStart, 'D MMM')} – ${formatDateOnly(data.weekEnd, 'D MMM YYYY')}`
              : week.isError
                ? 'Week unavailable'
                : 'Loading week…'}
          </Typography>
        </Stack>

        <Stack direction="row" alignItems="center" useFlexGap flexWrap="wrap" gap={1}>
          <Box sx={{ flex: '1 1 10.5rem', maxWidth: { sm: 250 }, minWidth: 0 }}>
            <CustomSelect
              label="Class"
              name="teachingWeekClass"
              size="small"
              fullWidth
              value={active?.standardId ?? ''}
              options={classes}
              labelKey="className"
              valueKey="standardId"
              disabled={week.isError || !active}
              onChange={(value) => setSelected(String(value))}
            />
          </Box>
          {data && active && classScope && canOpenPlans && !week.isError && (
            <Stack direction="row" useFlexGap flexWrap="wrap" gap={0.75}>
              <Button
                component={NextLink}
                size="small"
                variant="outlined"
                color="inherit"
                startIcon={<Iconify icon={GlobalIcons.documentIcon} width={16} />}
                href={getWeeklyLessonPlansHref(classScope, data.weekStart)}
              >
                View lesson plans
              </Button>
              <Button
                component={NextLink}
                size="small"
                variant="outlined"
                color="inherit"
                startIcon={<Iconify icon={GlobalIcons.notebook} width={16} />}
                href={getClassLessonLogsHref(classScope, logDate ?? data.logDate)}
              >
                View lesson logs
              </Button>
            </Stack>
          )}
        </Stack>

        <Box aria-busy={week.isFetching}>
          {week.isError ? (
            <Alert
              severity="error"
              action={
                <Button color="inherit" size="small" onClick={week.refetch}>
                  Retry
                </Button>
              }
            >
              Could not load weekly teaching activity.
            </Alert>
          ) : !data ? (
            <Stack spacing={1} role="status" aria-label="Loading weekly teaching activity">
              <Skeleton variant="rounded" height={68} aria-hidden />
              {[0, 1, 2].map((row) => (
                <Stack
                  key={row}
                  direction="row"
                  alignItems="center"
                  justifyContent="space-between"
                  sx={{ minHeight: 28 }}
                  aria-hidden
                >
                  <Skeleton width="45%" />
                  <Skeleton width={32} />
                  <Skeleton width={32} />
                </Stack>
              ))}
            </Stack>
          ) : active && classScope && totals ? (
            <Stack spacing={1.25}>
              <Box
                component="dl"
                aria-label="Week totals"
                sx={{
                  m: 0,
                  display: 'grid',
                  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                  borderRadius: 1,
                  bgcolor: 'background.neutral',
                }}
              >
                {(
                  [
                    ['Lesson plans', totals.planned],
                    ['Periods taught', totals.taught],
                  ] as const
                ).map(([label, total], index) => (
                  <Box
                    key={label}
                    sx={{
                      px: 1.5,
                      py: 1,
                      minWidth: 0,
                      ...(index > 0 && { borderLeft: 1, borderColor: 'divider' }),
                    }}
                  >
                    <Typography component="dt" variant="caption" color="text.secondary">
                      {label}
                    </Typography>
                    <Typography
                      component="dd"
                      variant="h5"
                      sx={{ m: 0, fontVariantNumeric: 'tabular-nums', overflowWrap: 'anywhere' }}
                    >
                      {fNumber(total)}
                    </Typography>
                  </Box>
                ))}
              </Box>

              {!active.days.length || (!totals.planned && !totals.taught) ? (
                <Typography
                  variant="body2"
                  color="text.secondary"
                  role="status"
                  sx={{ px: 0.5, py: 0.75 }}
                >
                  {active.days.length
                    ? 'No lesson plans or taught periods recorded for this class this week.'
                    : 'No school days are available for this class this week.'}
                </Typography>
              ) : (
                <TableContainer sx={{ border: 1, borderColor: 'divider', borderRadius: 1 }}>
                  <Table
                    size="small"
                    aria-label={`Weekly teaching for ${active.className}`}
                    sx={{
                      tableLayout: 'fixed',
                      '& .MuiTableCell-root': {
                        px: { xs: 1, sm: 1.5 },
                        fontVariantNumeric: 'tabular-nums',
                      },
                      '& tbody tr:last-child > *': { borderBottom: 0 },
                    }}
                  >
                    <TableHead>
                      <TableRow>
                        <TableCell>School day</TableCell>
                        <TableCell align="right" sx={{ width: '25%' }}>
                          Planned
                        </TableCell>
                        <TableCell align="right" sx={{ width: '23%' }}>
                          Taught
                        </TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {active.days.map(({ date, planned, taught }) => (
                        <TableRow key={date} hover>
                          <TableCell component="th" scope="row">
                            {formatDateOnly(date, 'dddd, D MMM')}
                          </TableCell>
                          <TableCell
                            align="right"
                            sx={{ color: planned ? 'text.primary' : 'text.secondary' }}
                          >
                            {fNumber(planned)}
                          </TableCell>
                          <TableCell
                            align="right"
                            sx={{ color: taught ? 'text.primary' : 'text.secondary' }}
                          >
                            {canOpenPlans && taught > 0 ? (
                              <Link
                                component={NextLink}
                                color="text.primary"
                                underline="always"
                                href={getClassLessonLogsHref(classScope, date)}
                                aria-label={`${taught} taught, view logs for ${formatDateOnly(date, 'dddd, D MMM')}`}
                                sx={{ display: 'inline-flex', py: 0.5, fontWeight: 700 }}
                              >
                                {fNumber(taught)}
                              </Link>
                            ) : (
                              fNumber(taught)
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </Stack>
          ) : (
            <Typography variant="body2" color="text.secondary">
              No classes are available in the selected academic scope.
            </Typography>
          )}
        </Box>
      </Stack>
    </FormSectionCard>
  );
}
