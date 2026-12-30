import type { GrantedPermission } from 'src/utils/permissions';
import type { AcademicClassOverviewRow } from 'src/redux/academicAPI/academicInsightsTypes';
import type { AcademicAttentionScope } from 'src/redux/academicAPI/academicDashboardAttentionApi';

import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { formatDateOnly } from 'src/utils/date-only';
import { academicPaths } from 'src/constants/academic-menu';
import { canAccessAcademicRoute } from 'src/utils/academic-navigation-access';
import { GradeEntryWorkflowStatus, GradeEntryWorkflowStatusLabel } from 'src/enums/grade-entry-status';
import {
  Box, Stack, Table, Button, TableRow, TableHead, TableCell, TableBody, Typography, TableContainer,
} from '@mui/material';

import { displayValue } from '../insights/components/visualization-data';
import { groupMetric, groupBalancedRows } from './academic-balanced-model';
import { getAcademicAttentionSources } from '../dashboard-design/use-academic-design-attention';
import { getGradeEntryProgressHref } from '../../examination/gradeEntry/grade-entry-progress-link';
import { getClassLessonLogsHref, getOverdueLessonPlansHref } from '../course-management/lessonPlan/lesson-plan-class-links';
import {
  CountBadge, BalancedCard, BalancedEmpty, BalancedAction, BalancedRequestRegion,
} from './academic-balanced-components';

import type { BalancedMetricKey } from './academic-balanced-model';
import type { BalancedQueryState } from './academic-balanced-components';
import type { AcademicDesignAttentionState } from '../dashboard-design/use-academic-design-attention';

type AttentionProps = {
  attention: AcademicDesignAttentionState;
  permissions: GrantedPermission[];
  scope: AcademicAttentionScope;
};

const checks = [
  { key: 'uncoveredPeriods', metric: 'uncoveredPeriods', label: 'Uncovered periods', detail: 'Daily timetable', href: academicPaths.timetable.management },
  { key: 'missingLessonLogs', metric: 'missingLessonLogs', label: 'Missing lesson logs', detail: 'Lesson log heatmap', href: academicPaths.curriculum.lessonPlan },
  { key: 'overdueLessonPlans', metric: 'overdueLessonPlans', label: 'Overdue lesson plans', detail: 'Lesson plan review', href: academicPaths.curriculum.lessonPlan },
  { key: 'marksReview', metric: 'marksAwaitingReview', label: 'Marks awaiting review', detail: 'Subject / division review batches', href: academicPaths.examination.recordMarks },
] as const;

export function attentionValue(attention: AcademicDesignAttentionState, key: (typeof checks)[number]['key']) {
  if (attention.isError || !attention.data) return null;
  if (key === 'overdueLessonPlans') return attention.data.overdueLessonPlans?.count ?? null;
  if (key === 'marksReview') return attention.data.marksReview?.count ?? null;
  return attention.data.status === 'ready'
    ? attention.data.items.find((item) => item.key === key)?.count ?? null
    : null;
}

function requestState(attention: AcademicDesignAttentionState): BalancedQueryState {
  return { isFetching: attention.isFetching, isError: attention.isError, hasData: Boolean(attention.data), refetch: attention.refetch };
}

function lessonScope(scope: AcademicAttentionScope, standardId: string) {
  return {
    academicYearId: scope.academicYearId, boardId: scope.boardId,
    academicMediumId: scope.educationMediumId, standardId, divisionId: scope.divisionId,
  };
}

function checkHref(key: (typeof checks)[number]['key'], scope: AcademicAttentionScope, date: string) {
  if (key === 'missingLessonLogs') return scope.standardId
    ? getClassLessonLogsHref(lessonScope(scope, scope.standardId), date)
    : `${academicPaths.curriculum.lessonPlan}?${new URLSearchParams({ view: 'lessonLogHeatmap', logDate: date })}`;
  if (key === 'overdueLessonPlans') return scope.standardId
    ? getOverdueLessonPlansHref(lessonScope(scope, scope.standardId))
    : academicPaths.curriculum.lessonPlan;
  if (key === 'uncoveredPeriods') {
    const params = new URLSearchParams({ view: 'class', date });
    if (scope.standardId) params.set('standardId', scope.standardId);
    return `${academicPaths.timetable.management}?${params}`;
  }
  return academicPaths.examination.recordMarks;
}

export function BalancedAttention({ attention, permissions, scope, checklistHref, detailed = false }: AttentionProps & {
  checklistHref: string; detailed?: boolean;
}) {
  if (!attention.visible) return null;
  const sources = getAcademicAttentionSources(permissions);
  const allowed = checks.filter(({ key }) => sources[key]);
  const date = attention.data?.date;
  return (
    <BalancedCard title={detailed ? 'Action Checklist' : 'Needs Attention'} icon={GlobalIcons.warning}
      help="Coverage gaps, missing logs, overdue plans and submitted or under-verification subject/division review batches."
      action={detailed ? (date && <Label>{formatDateOnly(date, 'D MMM YYYY')}</Label>)
        : <BalancedAction href={checklistHref} label="View checklist" />}>
      <BalancedRequestRegion state={requestState(attention)} label="academic attention counts">
        <Stack component="ul" spacing={0.75} sx={{ listStyle: 'none', p: 0, m: 0 }}>
          {allowed.map(({ key, label, detail, href }) => (
            <Stack key={key} component="li" direction="row" alignItems="center" gap={1}
              sx={{ bgcolor: 'background.neutral', borderRadius: 1, px: 1.25, py: 0.75, minWidth: 0, flexWrap: 'wrap' }}>
              <Box sx={{ flex: '1 1 9rem', minWidth: 0 }}>
                <Typography variant="subtitle2" color="text.primary">{label}</Typography>
                {detailed && <Typography variant="caption" color="text.secondary">{detail}</Typography>}
              </Box>
              <CountBadge value={attentionValue(attention, key)} warning />
              {detailed && date && canAccessAcademicRoute(href, permissions) && (
                <BalancedAction href={checkHref(key, scope, date)} label="Review" ariaLabel={`Review ${label.toLowerCase()}`} />
              )}
            </Stack>
          ))}
        </Stack>
      </BalancedRequestRegion>
    </BalancedCard>
  );
}

const tableSx = {
  '& th, & td': { px: 1.5, py: 1, borderColor: 'divider', whiteSpace: 'normal' },
  '& tbody th, & tbody td': { color: 'text.primary' },
  '& tbody th, & tbody td:first-of-type': { typography: 'subtitle2' },
  '& tbody tr:last-child > *': { borderBottom: 0 },
} as const;
const containerSx = { border: 1, borderColor: 'divider', borderRadius: 1, overflowX: 'auto' } as const;

export function ClassChecklist({ rows, standardId, permissions, state, selectClass }: {
  rows: readonly AcademicClassOverviewRow[]; standardId: string; permissions: GrantedPermission[];
  state: BalancedQueryState; selectClass: (standardId: string) => void;
}) {
  const sources = getAcademicAttentionSources(permissions);
  const columns = checks.filter(({ key }) => sources[key]);
  if (!columns.length) return null;
  const groups = groupBalancedRows(rows, standardId);
  return (
    <BalancedCard title="Checklist by Class" icon={GlobalIcons.tick}
      help="Open issues grouped by class, or by division when a class is selected. Marks are subject/division review batches.">
      <BalancedRequestRegion state={state} label="class checklist">
        {!groups.length ? <BalancedEmpty>No classes are available in the selected scope.</BalancedEmpty> : (
          <TableContainer sx={containerSx}>
            <Table size="small" sx={tableSx} aria-label="Checklist by Class">
              <TableHead><TableRow>
                <TableCell>{standardId ? 'Division' : 'Class'}</TableCell>
                {columns.map(({ key, label }) => <TableCell key={key} align="right">{label}</TableCell>)}
              </TableRow></TableHead>
              <TableBody>
                {groups.map((group) => (
                  <TableRow key={group.id}>
                    <TableCell component="th" scope="row" sx={{ minWidth: 90 }}>
                      {standardId ? group.label : <Button size="small" variant="text" onClick={() => selectClass(group.id)}
                        sx={{ px: 0.5, minWidth: 0, textAlign: 'start' }}>
                        {group.label}
                      </Button>}
                    </TableCell>
                    {columns.map(({ key, metric }) => <TableCell key={key} align="right">
                      <CountBadge value={groupMetric(group.rows, metric satisfies BalancedMetricKey)} warning />
                    </TableCell>)}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </BalancedRequestRegion>
    </BalancedCard>
  );
}

export function MarksReviewCard({ attention, permissions, scope }: AttentionProps) {
  if (!attention.visible || !getAcademicAttentionSources(permissions).marksReview) return null;
  const review = attention.data?.marksReview;
  const permitted = canAccessAcademicRoute(academicPaths.examination.recordMarks, permissions);
  return (
    <BalancedCard title="Marks Awaiting Review" icon={GlobalIcons.rubricFile}
      help="Preview of subject/division review batches submitted or under verification. The total represents batches rather than individual student marks."
      action={<BalancedAction href={permitted ? academicPaths.examination.recordMarks : undefined} label="View grade entry" />}>
      <BalancedRequestRegion state={requestState(attention)} label="marks review">
        {!review ? <BalancedEmpty>Marks review counts are unavailable for this scope.</BalancedEmpty> : (
          <Stack spacing={1}>
            <Stack direction="row" gap={1} alignItems="center" justifyContent="space-between" flexWrap="wrap">
              <Typography variant="caption" color="text.secondary">Showing {displayValue(review.items.length)} of {displayValue(review.count)}</Typography>
              <CountBadge value={review.count} warning />
            </Stack>
            {review.items.length ? (
              <TableContainer sx={containerSx}>
                <Table size="small" sx={tableSx} aria-label="Marks awaiting review">
                  <TableHead><TableRow>
                    {['Exam', 'Class / division', 'Subject', 'Status', ...(permitted ? ['Action'] : [])].map((label) => <TableCell key={label}>{label}</TableCell>)}
                  </TableRow></TableHead>
                  <TableBody>{review.items.map((item) => {
                    const status = item.status === 'submitted' ? GradeEntryWorkflowStatus.Submitted : GradeEntryWorkflowStatus.UnderVerification;
                    const href = permitted ? getGradeEntryProgressHref({
                      academicYearId: scope.academicYearId, academicMediumId: scope.educationMediumId,
                      classId: item.standardId, divisionId: item.divisionId, subjectId: item.subjectId,
                      examId: item.examId, month: item.examDate.slice(0, 7),
                    }) : undefined;
                    return <TableRow key={`${item.examId}:${item.divisionId}:${item.subjectId}`}>
                      <TableCell>{item.examName}</TableCell>
                      <TableCell><Typography variant="subtitle2">{item.divisionLabel}</Typography></TableCell>
                      <TableCell><Typography variant="subtitle2">{item.subjectName}</Typography></TableCell>
                      <TableCell><Label color={item.status === 'submitted' ? 'info' : 'secondary'}>{GradeEntryWorkflowStatusLabel[status]}</Label></TableCell>
                      {permitted && <TableCell><BalancedAction href={href} label="Review" ariaLabel={`Review ${item.examName}, ${item.subjectName}, ${item.divisionLabel}`} /></TableCell>}
                    </TableRow>;
                  })}</TableBody>
                </Table>
              </TableContainer>
            ) : <BalancedEmpty>{review.count ? 'No review preview is available.' : 'No marks awaiting review in this scope.'}</BalancedEmpty>}
          </Stack>
        )}
      </BalancedRequestRegion>
    </BalancedCard>
  );
}

export function OverduePlansCard({ attention, permissions, scope }: AttentionProps) {
  if (!attention.visible || !getAcademicAttentionSources(permissions).overdueLessonPlans) return null;
  const overdue = attention.data?.overdueLessonPlans;
  const permitted = canAccessAcademicRoute(academicPaths.curriculum.lessonPlan, permissions);
  return (
    <BalancedCard title="Overdue Lesson Plans" icon={GlobalIcons.documentIcon}
      help="Overdue drafts and plans needing changes, grouped by class."
      action={<BalancedAction href={permitted ? academicPaths.curriculum.lessonPlan : undefined} label="View lesson plans" />}>
      <BalancedRequestRegion state={requestState(attention)} label="overdue lesson plans">
        {!overdue ? <BalancedEmpty>Overdue lesson plan counts are unavailable.</BalancedEmpty> : (
          <Stack spacing={1}>
            <Stack direction="row" gap={1} alignItems="center" justifyContent="space-between">
              <Typography variant="caption" color="text.secondary">Drafts and plans needing changes</Typography>
              <CountBadge value={overdue.count} warning />
            </Stack>
            {overdue.classes.length ? (
              <TableContainer sx={containerSx}>
                <Table size="small" sx={tableSx} aria-label="Overdue lesson plans by class">
                  <TableHead><TableRow><TableCell>Class</TableCell><TableCell align="right">Overdue</TableCell>{permitted && <TableCell>Action</TableCell>}</TableRow></TableHead>
                  <TableBody>{overdue.classes.map(({ standardId, className, count }) => (
                    <TableRow key={standardId}>
                      <TableCell>{className}</TableCell><TableCell align="right"><CountBadge value={count} warning /></TableCell>
                      {permitted && <TableCell><BalancedAction label="Review" ariaLabel={`Review overdue lesson plans for ${className}`}
                        href={getOverdueLessonPlansHref(lessonScope(scope, standardId))} /></TableCell>}
                    </TableRow>
                  ))}</TableBody>
                </Table>
              </TableContainer>
            ) : <BalancedEmpty>No overdue lesson plans in this scope.</BalancedEmpty>}
          </Stack>
        )}
      </BalancedRequestRegion>
    </BalancedCard>
  );
}
