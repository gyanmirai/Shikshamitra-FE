import type { GrantedPermission } from 'src/utils/permissions';
import type { AcademicClassOverviewRow } from 'src/redux/academicAPI/academicInsightsTypes';
import type { AcademicAttentionScope } from 'src/redux/academicAPI/academicDashboardAttentionApi';

import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { formatDateOnly } from 'src/utils/date-only';
import { Box, Stack, Typography } from '@mui/material';
import { academicPaths } from 'src/constants/academic-menu';
import { InfoTooltipIcon } from 'src/components/custom-tooltip/info-tooltip-icon';

import { attentionValue, BalancedAttention } from './academic-balanced-attention';
import { AcademicDesignRecords } from '../dashboard-design/academic-design-records';
import { AcademicDesignSettings } from '../dashboard-design/academic-design-settings';
import { AcademicDesignOverview } from '../dashboard-design/academic-design-overview';
import { getAcademicSettingRows } from '../insights/components/academic-settings-data';
import { displayValue, isFiniteValue } from '../insights/components/visualization-data';
import { getAcademicAttentionSources } from '../dashboard-design/use-academic-design-attention';
import { balancedMetric, findBalancedArea, getWeeklyEntries, noRecordedReview, getBalancedOverview } from './academic-balanced-model';
import {
  AreaCard, areaHref, CountBadge, BalancedCard, BalancedGrid, BalancedRows, BalancedEmpty, BalancedAction, BalancedRequestRegion,
} from './academic-balanced-components';

import type { BalancedAreas } from './academic-balanced-model';
import type { AcademicDesignAttentionState } from '../dashboard-design/use-academic-design-attention';
import type { useAcademicDesignTeachingWeek } from '../dashboard-design/use-academic-design-teaching-week';

export type WeekState = ReturnType<typeof useAcademicDesignTeachingWeek>;

type SummaryProps = {
  areas: BalancedAreas;
  retry: () => void;
  refreshing: boolean;
};

function ModuleSummary({ areas, analyticsHref }: { areas: BalancedAreas; analyticsHref: string }) {
  const modules = [
    { key: 'student360', label: 'Student Academic 360', metric: 'students', help: 'Enrolled students within the selected scope.' },
    { key: 'lesson', label: 'Lesson plans', metric: 'plans', help: 'Recorded lesson plans within the selected scope.' },
    { key: 'tasks', label: 'Homework & assignments', metric: 'published-schedules', help: 'Published homework and assignment division schedules.' },
    { key: 'evaluation', label: 'Evaluation & feedback', metric: 'submissions', help: 'Received submissions within the selected scope.' },
    { key: 'exams', label: 'Examination', metric: 'exams', help: 'Exams within the selected, permitted academic scope.' },
    { key: 'reports', label: 'Academic reports', metric: 'completed-exports', help: 'Completed exports in the verified preview window and permitted report families.' },
  ] as const;
  const visible = modules.filter(({ key }) => findBalancedArea(areas, key));
  if (!visible.length) return null;
  return <BalancedCard title="Academic Module Summary" icon={GlobalIcons.dashboard}
    help="Key counts for the permitted academic modules in the selected scope."
    action={<BalancedAction href={analyticsHref} label="View analytics" />}>
    <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', sm: 'repeat(2,minmax(0,1fr))', lg: 'repeat(3,minmax(0,1fr))' } }}>
      {visible.map(({ key, label, metric, help }) => {
        const entry = findBalancedArea(areas, key);
        return <Box key={key} sx={{ minWidth: 0, borderBottom: 1, borderColor: 'divider', pb: 1 }}>
          <Stack direction="row" alignItems="center" gap={0.25}>
            <Typography variant="subtitle2" color="text.primary">{label}</Typography>
            <InfoTooltipIcon compact nearIcon title={help} label={`${label} information`} />
          </Stack>
          <Typography variant="h5" sx={{ fontVariantNumeric: 'tabular-nums' }}>{displayValue(balancedMetric(entry, metric))}</Typography>
          <Typography variant="body2" color="text.primary" fontWeight={600}>{entry?.section.metrics.find((item) => item.key === metric)?.label ?? 'Unavailable'}</Typography>
        </Box>;
      })}
    </Box>
  </BalancedCard>;
}

export function getWeekTotals(week: WeekState) {
  if (week.isError || !week.data || !week.data.classes.length) return null;
  const days = week.data.classes.flatMap((entry) => entry.days);
  if (!days.length) return null;
  return days.reduce((totals, day) => ({ planned: totals.planned + day.planned, taught: totals.taught + day.taught }),
    { planned: 0, taught: 0 });
}

function TeachingSummary({ areas, week, attention, permissions, analyticsHref }: {
  areas: BalancedAreas; week: WeekState; attention: AcademicDesignAttentionState;
  permissions: GrantedPermission[]; analyticsHref: string;
}) {
  const lesson = findBalancedArea(areas, 'lesson');
  if (!lesson && !week.visible) return null;
  const totals = getWeekTotals(week);
  const rows = [
    ...(lesson ? [{ label: 'Saved lesson plans', value: displayValue(balancedMetric(lesson, 'plans')) }] : []),
    ...(attention.visible && getAcademicAttentionSources(permissions).missingLessonLogs ? [
      { label: 'Missing lesson logs', value: <CountBadge value={attentionValue(attention, 'missingLessonLogs')} warning /> },
    ] : []),
  ];
  return <BalancedCard title="Weekly Teaching Summary" icon={GlobalIcons.notebook}
    help="Saved lesson plans and conducted periods for the displayed week, plus missing lesson logs in the daily attention checks."
    action={<BalancedAction href={analyticsHref} label="View analytics" />}>
    {week.visible && <BalancedRequestRegion label="weekly teaching activity"
      state={{ isFetching: week.isFetching, isError: week.isError, hasData: Boolean(week.data), refetch: week.refetch }}>
      {week.data && <Typography variant="caption" color="text.secondary">
        {formatDateOnly(week.data.weekStart, 'D MMM')} – {formatDateOnly(week.data.weekEnd, 'D MMM YYYY')}
      </Typography>}
      {totals ? <BalancedRows rows={[
        { label: 'Planned lessons', value: displayValue(totals.planned) },
        { label: 'Periods taught', value: displayValue(totals.taught) },
      ]} /> : <BalancedEmpty>No teaching activity is available for this week.</BalancedEmpty>}
    </BalancedRequestRegion>}
    <BalancedRows rows={rows} />
  </BalancedCard>;
}

function OperationsSummary({ areas, checklistHref, detailed = false }: { areas: BalancedAreas; checklistHref?: string; detailed?: boolean }) {
  const reports = findBalancedArea(areas, 'reports');
  const notifications = findBalancedArea(areas, 'notifications');
  const audits = findBalancedArea(areas, 'audits');
  const settings = findBalancedArea(areas, 'settings');
  const calendar = findBalancedArea(areas, 'calendar');
  const settingRows = settings && settings.section.status === 'ready' ? getAcademicSettingRows(settings.section, settings.links) : [];
  const values = [
    ...(reports ? [{ label: 'Academic reports', description: 'Completed exports in preview window', value: displayValue(balancedMetric(reports, 'completed-exports')), entry: reports }] : []),
    ...(notifications ? [{
      label: 'Notification templates', description: 'Read-only template categories',
      value: displayValue(['ready', 'empty'].includes(notifications.section.status) ? notifications.section.items.length : null), entry: notifications,
    }] : []),
    ...(audits ? [{ label: 'Academic audits', description: 'Events in authorized scope', value: displayValue(balancedMetric(audits, 'events')), entry: audits }] : []),
    ...(!detailed && settings ? [{ label: 'Academic settings', description: 'Settings with records available',
      value: settingRows.length ? `${settingRows.filter((row) => row.status === 'configured').length} / ${settingRows.length}` : 'Unavailable', entry: settings }] : []),
    ...(detailed && calendar ? [{ label: 'Academic calendar', description: 'Upcoming calendar entries', value: displayValue(balancedMetric(calendar, 'upcoming')), entry: calendar }] : []),
  ];
  if (!values.length) return null;
  return <BalancedCard title={detailed ? 'Operational Review' : 'Academic Operations'} icon={GlobalIcons.academicFieldSettings}
    help="Permitted academic report jobs, read-only notification catalogue, academic audit events and setup record checks."
    action={checklistHref && <BalancedAction href={checklistHref} label="View checklist" />}>
    <Stack spacing={0}>
      {values.map(({ label, value, description, entry }) => (
        <Stack key={label} direction="row" alignItems="center" gap={1} sx={{ py: 0.75, minWidth: 0, flexWrap: 'wrap',
          borderBottom: 1, borderColor: 'divider', '&:last-child': { borderBottom: 0 } }}>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography variant="subtitle2" color="text.primary">{label}</Typography>
            <Typography variant="body2" color="text.primary">{description}</Typography>
          </Box>
          <Typography variant="subtitle2">{value}</Typography>
          {detailed && <BalancedAction href={areaHref(entry)} label="Review" ariaLabel={`Review ${label.toLowerCase()}`} />}
        </Stack>
      ))}
    </Stack>
  </BalancedCard>;
}

export function BalancedOverview({ areas, retry, refreshing, week, attention, permissions, scope, analyticsHref, checklistHref }: SummaryProps & {
  week: WeekState; attention: AcademicDesignAttentionState; permissions: GrantedPermission[];
  scope: AcademicAttentionScope; analyticsHref: string; checklistHref: string;
}) {
  const classrooms = findBalancedArea(areas, 'classrooms');
  const timetable = findBalancedArea(areas, 'timetable');
  const tasks = findBalancedArea(areas, 'tasks');
  const evaluation = findBalancedArea(areas, 'evaluation');
  const exams = findBalancedArea(areas, 'exams');
  const calendar = findBalancedArea(areas, 'calendar');
  const divisions = balancedMetric(classrooms, 'divisions');
  const mapped = balancedMetric(classrooms, 'mapped');
  const uncovered = attention.visible && getAcademicAttentionSources(permissions).uncoveredPeriods;
  return <Stack spacing={1}>
    <AcademicDesignOverview metrics={getBalancedOverview(areas)} compact />
    <ModuleSummary areas={areas} analyticsHref={analyticsHref} />
    <BalancedGrid wideLeft>
      <TeachingSummary areas={areas} week={week} attention={attention} permissions={permissions} analyticsHref={analyticsHref} />
      <BalancedAttention attention={attention} permissions={permissions} scope={scope} checklistHref={checklistHref} />
    </BalancedGrid>
    <BalancedGrid>
      <AreaCard entry={classrooms} retry={retry} refreshing={refreshing}
        action={<BalancedAction href={areaHref(classrooms, academicPaths.classTeacherAssignment)} label="View mapping" />}>
        <BalancedRows rows={[
          { label: 'Total divisions', value: displayValue(divisions) },
          { label: 'Class teacher mapped', value: <CountBadge value={mapped} /> },
          { label: 'Unmapped divisions', value: <CountBadge value={isFiniteValue(divisions) && isFiniteValue(mapped) && divisions >= mapped ? divisions - mapped : null} warning /> },
        ]} />
      </AreaCard>
      <AreaCard entry={timetable} title="Weekly Timetable" retry={retry} refreshing={refreshing}
        action={<BalancedAction href={areaHref(timetable, academicPaths.timetable.management)} label="View timetable" />}>
        <BalancedRows rows={[
          { label: 'Saved timetables', value: displayValue(balancedMetric(timetable, 'timetables')) },
          { label: 'Weekly timetable entries', value: displayValue(getWeeklyEntries(timetable)) },
          ...(uncovered ? [{ label: 'Uncovered periods', value: <CountBadge value={attentionValue(attention, 'uncoveredPeriods')} warning /> }] : []),
        ]} />
      </AreaCard>
    </BalancedGrid>
    <BalancedGrid>
      {(tasks || evaluation) && <BalancedCard title="Homework & Assignments" icon={GlobalIcons.documentIcon}
        help="Published division schedules and submissions without a recorded review. A missing review does not imply evaluation is required."
        action={<BalancedAction href={areaHref(tasks, academicPaths.homework.learningTasks) ?? areaHref(evaluation, academicPaths.homework.assessment)}
          label={areaHref(tasks, academicPaths.homework.learningTasks) ? 'View learning tasks' : 'View evaluations'} />}>
        <BalancedRows rows={[
          ...(tasks ? [{ label: 'Published task schedules', value: displayValue(balancedMetric(tasks, 'published-schedules')) }] : []),
          ...(evaluation ? [{ label: 'Submissions without recorded review', value: displayValue(noRecordedReview(evaluation)) }] : []),
        ]} />
      </BalancedCard>}
      <AreaCard entry={exams} title="Examination Summary" retry={retry} refreshing={refreshing}
        action={<BalancedAction href={areaHref(exams)} label="View examinations" />}>
        <BalancedRows rows={[
          { label: 'Total exams', value: displayValue(balancedMetric(exams, 'exams')) },
          ...(exams?.section.series.filter((series) => series.name === 'stages').flatMap((series) => series.points)
            .map((point) => ({ label: point.label, value: displayValue(point.value) })) ?? []),
        ]} />
      </AreaCard>
    </BalancedGrid>
    <BalancedGrid>
      <AreaCard entry={calendar} retry={retry} refreshing={refreshing}
        action={<BalancedAction href={areaHref(calendar, academicPaths.academicCalendar.management)} label="View calendar" />}>
        {calendar && <AcademicDesignRecords section={calendar.section} />}
      </AreaCard>
      <OperationsSummary areas={areas} checklistHref={checklistHref} />
    </BalancedGrid>
  </Stack>;
}

export function BalancedReadiness({ areas, rows, hasClassData }: {
  areas: BalancedAreas; rows: readonly AcademicClassOverviewRow[]; hasClassData: boolean;
}) {
  const classrooms = findBalancedArea(areas, 'classrooms');
  const timetable = findBalancedArea(areas, 'timetable');
  const settings = findBalancedArea(areas, 'settings');
  if (!classrooms && !timetable && !settings) return null;
  const mapped = balancedMetric(classrooms, 'mapped');
  const divisionTotal = balancedMetric(classrooms, 'divisions');
  const coverage = hasClassData && rows.every((row) => isFiniteValue(row.savedTimetables))
    ? rows.filter((row) => (row.savedTimetables ?? 0) > 0).length : null;
  const settingsRows = settings?.section.status === 'ready' ? getAcademicSettingRows(settings.section, settings.links) : [];
  const rowsToShow = [
    ...(classrooms ? [{ label: 'Class teacher assignments', value: <Label color={isFiniteValue(mapped) && mapped === divisionTotal ? 'success' : 'default'}>{displayValue(mapped)} / {displayValue(divisionTotal)}</Label> }] : []),
    ...(timetable ? [{ label: 'Divisions with saved timetables', value: <Label>{displayValue(coverage)} / {hasClassData ? rows.length : 'Unavailable'}</Label> }] : []),
    ...(settings ? [{ label: 'Setup records available', value: <Label>{settingsRows.length ? `${settingsRows.filter((row) => row.status === 'configured').length} / ${settingsRows.length}` : 'Unavailable'}</Label> }] : []),
  ];
  return <BalancedCard title="Academic Readiness" icon={GlobalIcons.tick}
    help="Record availability and class coverage checks. Record existence does not establish operational readiness."
    action={<BalancedAction href={areaHref(settings, academicPaths.setup)} label="Open setup guide" />}>
    <BalancedRows rows={rowsToShow} />
  </BalancedCard>;
}

export function BalancedOperationalReview({ areas }: { areas: BalancedAreas }) {
  return <OperationsSummary areas={areas} detailed />;
}

export function BalancedSettings({ areas, retry, refreshing }: SummaryProps) {
  const settings = findBalancedArea(areas, 'settings');
  return <AreaCard entry={settings} title="Settings & Setup Checklist" retry={retry} refreshing={refreshing}
    action={<BalancedAction href={areaHref(settings, academicPaths.setup)} label="Open setup guide" />}>
    {settings && (getAcademicSettingRows(settings.section, settings.links).length ?
      <AcademicDesignSettings entry={settings} showActions /> :
      <BalancedEmpty>No configuration checks are available for this scope.</BalancedEmpty>)}
  </AreaCard>;
}
