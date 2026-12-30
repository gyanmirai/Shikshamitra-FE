import type { GrantedPermission } from 'src/utils/permissions';
import type { AcademicAttentionScope } from 'src/redux/academicAPI/academicDashboardAttentionApi';
import type { AcademicClassOverviewRow, AcademicInsightsSectionKey } from 'src/redux/academicAPI/academicInsightsTypes';

import { GlobalIcons } from 'src/utils/icons';
import { useTheme } from '@mui/material/styles';
import { Iconify } from 'src/components/iconify';
import { formatDateOnly } from 'src/utils/date-only';
import { Chart, useChart } from 'src/components/chart';
import { EmptyContent } from 'src/components/empty-content';
import { academicPaths } from 'src/constants/academic-menu';
import { Box, Stack, Button, Typography } from '@mui/material';
import { getThemePalette } from 'src/components/charts/base/chartUtils';
import { canAccessAcademicRoute } from 'src/utils/academic-navigation-access';

import { ChartDataAlternative } from '../insights/components/chart-data-alternative';
import { displayValue, isFiniteValue } from '../insights/components/visualization-data';
import { academicCountTooltip } from '../insights/components/academic-chart-presentation';
import { getAcademicAttentionSources } from '../dashboard-design/use-academic-design-attention';
import { getClassLessonLogsHref } from '../course-management/lessonPlan/lesson-plan-class-links';
import {
  groupMetric, balancedMetric, findBalancedArea, groupBalancedRows,
} from './academic-balanced-model';
import {
  AreaCard, areaHref, BalancedCard, BalancedGrid, BalancedEmpty, BalancedAction, BalancedRequestRegion,
} from './academic-balanced-components';

import type { WeekState } from './academic-balanced-summary';
import type { BalancedQueryState } from './academic-balanced-components';
import type { BalancedAreas, BalancedMetricKey } from './academic-balanced-model';

type ChartSample = { key: string; label: string; value: number | null };
type ComparisonVariant = 'horizontal' | 'column' | 'dot';

function ComparisonChart({ title, samples, unit, tone = 'primary', variant = 'horizontal' }: {
  title: string; samples: ChartSample[]; unit?: string; tone?: 'primary' | 'warning' | 'info'; variant?: ComparisonVariant;
}) {
  const palette = getThemePalette(useTheme());
  const color = tone === 'warning' ? palette.warningMain : tone === 'info' ? palette.infoMain : palette.primaryMain;
  const available = samples.filter((sample): sample is ChartSample & { value: number } => isFiniteValue(sample.value));
  const horizontal = variant === 'horizontal';
  const options = useChart({
    colors: [color],
    chart: { animations: { enabled: false } },
    xaxis: { categories: samples.map((sample) => sample.label), labels: { style: { colors: palette.textSecondary } } },
    yaxis: { min: 0, ...(unit === '%' ? { max: 100 } : {}) },
    plotOptions: { bar: { horizontal, columnWidth: '48%', borderRadius: 2 } },
    ...(variant === 'dot' && { markers: { size: 6 }, stroke: { width: 0 } }),
    dataLabels: { enabled: true, formatter: (value: number) => displayValue(value, unit) },
    legend: { show: false },
    highcharts: {
      chart: { animation: false, spacing: [8, 8, 8, 0] },
      plotOptions: { series: { animation: false } },
      yAxis: { allowDecimals: unit === '%', title: { text: unit === '%' ? 'Progress (%)' : null } },
      tooltip: { useHTML: false, formatter: academicCountTooltip },
    },
  });
  if (!samples.length || !available.length) return <BalancedEmpty>No available comparison samples for this scope.</BalancedEmpty>;
  const missing = samples.filter((sample) => !isFiniteValue(sample.value));
  return <Stack spacing={0.75} sx={{ minWidth: 0 }}>
    <Chart type={variant === 'dot' ? 'scatter' : 'bar'} series={[{ name: title, data: samples.map((sample) => sample.value) }]} options={options}
      height={horizontal ? Math.max(180, samples.length * 30 + 36) : 210} role="region" aria-label={`${title} chart`}
      sx={{ minWidth: 0, overflow: 'hidden' }} />
    {missing.length > 0 && <Typography variant="caption" color="text.secondary">Unavailable: {missing.map((sample) => sample.label).join(', ')}</Typography>}
    <ChartDataAlternative series={[{ name: title, points: available }]} unit={unit} />
  </Stack>;
}

function distributionTooltip(this: { name?: string; y?: number; value?: number }) {
  return academicCountTooltip.call({ name: this.name, y: this.value ?? this.y, series: { name: 'Count' } });
}

function DistributionChart({ title, samples, variant = 'donut' }: {
  title: string; samples: ChartSample[]; variant?: 'donut' | 'pie' | 'treemap';
}) {
  const palette = getThemePalette(useTheme());
  const colors = variant === 'treemap'
    ? [palette.primaryMain, palette.infoMain, palette.primaryDark, palette.infoDark, palette.primaryLight]
    : [palette.successMain, palette.infoMain, palette.warningMain, palette.primaryMain, palette.textSecondary];
  const points = samples.filter((sample): sample is ChartSample & { value: number } => isFiniteValue(sample.value));
  const total = points.reduce((sum, point) => sum + point.value, 0);
  const options = useChart({
    labels: points.map((point) => point.label),
    colors,
    chart: { animations: { enabled: false } },
    legend: { show: false },
    dataLabels: { enabled: false },
    plotOptions: { pie: { donut: { size: '72%', labels: { total: { show: variant === 'donut', label: 'Total' } } } } },
    highcharts: {
      chart: { animation: false },
      plotOptions: {
        series: { animation: false, ...(variant === 'treemap' && { lineWidth: 0 }) },
        ...(variant === 'treemap' && { treemap: {
          layoutAlgorithm: 'squarified', colorByPoint: true, borderColor: palette.paper, borderWidth: 2, lineWidth: 0,
          dataLabels: { enabled: true, format: '{point.name}<br/>{point.value}', style: { textOutline: 'none', fontWeight: '600' } },
        } }),
      },
      ...(variant === 'treemap' && {
        xAxis: { min: 0, max: 100, visible: false, startOnTick: false, endOnTick: false, tickPositions: [] },
        yAxis: { min: 0, max: 100, visible: false, startOnTick: false, endOnTick: false, tickPositions: [] },
      }),
      tooltip: { useHTML: false, formatter: distributionTooltip },
    },
  });
  if (!points.length) return <BalancedEmpty>No recorded distribution is available for this scope.</BalancedEmpty>;
  if (points.length !== samples.length) return <Stack spacing={0.75}>
    <BalancedEmpty>Complete distribution is unavailable for this scope.</BalancedEmpty>
    {samples.map((sample) => <Stack key={sample.key} direction="row" justifyContent="space-between" gap={1}>
      <Typography variant="subtitle2" color="text.primary">{sample.label}</Typography>
      <Typography variant="subtitle2">{displayValue(sample.value)}</Typography>
    </Stack>)}
  </Stack>;
  return <Stack spacing={1}>
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: variant === 'treemap' ? 'minmax(0, 3fr) minmax(0, 2fr)' : 'minmax(0,1fr) minmax(0,1fr)' }, alignItems: 'center', gap: 1 }}>
      {total > 0 ? <Chart type={variant} series={variant === 'treemap'
        ? [{ name: title, data: points.map((point) => ({ x: point.label, y: point.value })) }]
        : points.map((point) => point.value)} options={options}
        height={170} role="region" aria-label={`${title} distribution chart`} sx={{ minWidth: 0, overflow: 'hidden' }} /> :
        <Typography variant="h4" align="center">0</Typography>}
      <Stack component="ul" spacing={1} sx={{ p: 0, m: 0, listStyle: 'none' }}>
        {points.map((point, i) => <Stack key={point.key} component="li" direction="row" gap={1} alignItems="center" justifyContent="space-between">
          <Box aria-hidden sx={{ width: 10, height: 10, borderRadius: 0.5, bgcolor: colors[i % colors.length], flexShrink: 0 }} />
          <Typography variant="subtitle2" color="text.primary" sx={{ flex: 1, overflowWrap: 'anywhere' }}>{point.label}</Typography>
          <Typography variant="subtitle2">{displayValue(point.value)}</Typography>
        </Stack>)}
      </Stack>
    </Box>
    <ChartDataAlternative series={[{ name: title, points }]} />
  </Stack>;
}

function WeeklyTeachingChart({ week, scope, permissions }: { week: WeekState; scope: AcademicAttentionScope; permissions: GrantedPermission[] }) {
  if (!week.visible) return null;
  const href = canAccessAcademicRoute(academicPaths.curriculum.lessonPlan, permissions)
    ? (scope.standardId && week.data
      ? getClassLessonLogsHref({
        academicYearId: scope.academicYearId, academicMediumId: scope.educationMediumId,
        boardId: scope.boardId, standardId: scope.standardId, divisionId: scope.divisionId,
      }, week.data.logDate)
      : `${academicPaths.curriculum.lessonPlan}?view=lessonLogHeatmap`)
    : undefined;
  return <BalancedCard title="Weekly Planned vs Taught" icon={GlobalIcons.calendar}
    help="Saved lesson plans except rejected ones compared with periods recorded as conducted on actual school days."
    action={<BalancedAction href={href} label="View lesson logs" />}>
    <BalancedRequestRegion label="weekly teaching activity"
      state={{ isFetching: week.isFetching, isError: week.isError, hasData: Boolean(week.data), refetch: week.refetch }}>
      {week.data && <Stack spacing={1}>
        <Stack direction="row" justifyContent="space-between" alignItems="center" gap={0.5} flexWrap="wrap">
          <Button variant="text" size="small" disabled={!week.data.previousWeek || week.isFetching}
            aria-label="Previous week" startIcon={<Iconify icon="mdi:chevron-left" width={16} />}
            onClick={() => week.data?.previousWeek && week.selectWeek(week.data.previousWeek)}>Previous</Button>
          <Typography variant="caption" color="text.secondary" aria-live="polite">
            {formatDateOnly(week.data.weekStart, 'D MMM')} – {formatDateOnly(week.data.weekEnd, 'D MMM YYYY')}
          </Typography>
          <Button variant="text" size="small" disabled={!week.data.nextWeek || week.isFetching}
            aria-label="Next week" endIcon={<Iconify icon="mdi:chevron-right" width={16} />}
            onClick={() => week.data?.nextWeek && week.selectWeek(week.data.nextWeek)}>Next</Button>
        </Stack>
        <WeeklyTrend data={week.data} />
      </Stack>}
    </BalancedRequestRegion>
  </BalancedCard>;
}

function WeeklyTrend({ data }: { data: NonNullable<WeekState['data']> }) {
  const palette = getThemePalette(useTheme());
  const daily = new Map<string, { date: string; planned: number; taught: number }>();
  data.classes.forEach((entry) => entry.days.forEach((day) => {
    const existing = daily.get(day.date);
    if (existing) {
      existing.planned += day.planned;
      existing.taught += day.taught;
    } else daily.set(day.date, { ...day });
  }));
  const days = [...daily.values()].sort((a, b) => a.date.localeCompare(b.date));
  const labels = days.map((day) => formatDateOnly(day.date, 'ddd, D MMM'));
  const options = useChart({
    colors: [palette.textDisabled, palette.primaryMain],
    chart: { animations: { enabled: false } },
    xaxis: { categories: labels }, yaxis: { min: 0 },
    legend: { show: true, position: 'top', horizontalAlign: 'left' },
    dataLabels: { enabled: true },
    stroke: { curve: 'straight', width: 2.5 },
    highcharts: { chart: { animation: false }, yAxis: { allowDecimals: false, title: { text: 'Periods' } },
      plotOptions: { series: { animation: false, marker: { enabled: true, radius: 3 } } },
      tooltip: { formatter: academicCountTooltip, useHTML: false } },
  });
  if (!days.length) return <BalancedEmpty>No school days are available for this week.</BalancedEmpty>;
  const series = [{ name: 'Planned', data: days.map((day) => day.planned) }, { name: 'Taught', data: days.map((day) => day.taught) }];
  return <>
    <Chart type="line" options={options} series={series} height={210} role="region" aria-label="Weekly planned and taught periods chart"
      sx={{ minWidth: 0, maxWidth: 1, overflow: 'hidden' }} />
    <ChartDataAlternative series={series.map(({ name, data: values }) => ({
      name, points: days.map((day, index) => ({ key: day.date, label: labels[index], value: values[index] })),
    }))} />
  </>;
}

type ChartDefinition = {
  title: string; label: string; key: BalancedMetricKey; area?: AcademicInsightsSectionKey;
  action: string; path: string; tone?: 'primary' | 'info' | 'warning'; unit?: string; variant?: ComparisonVariant | 'treemap';
};
const definitions: ChartDefinition[] = [
  { title: 'Student Enrollment', label: 'Enrolled students', key: 'enrolledStudents', area: 'student360', action: 'View students', path: academicPaths.studentAcademic360, tone: 'info', variant: 'column' },
  { title: 'Weekly Timetable Entries', label: 'Weekly entries', key: 'weeklyEntries', area: 'timetable', action: 'View timetable', path: academicPaths.timetable.management, variant: 'column' },
  { title: 'Published Homework & Assignments', label: 'Published task schedules', key: 'publishedTaskSchedules', area: 'tasks', action: 'View learning tasks', path: academicPaths.homework.learningTasks, variant: 'treemap' },
  { title: 'Submissions Without Recorded Review', label: 'No recorded review', key: 'submissionsWithoutRecordedReview', area: 'evaluation', action: 'View evaluations', path: academicPaths.homework.assessment, tone: 'warning' },
  { title: 'Saved Lesson Plans', label: 'Saved plans', key: 'savedLessonPlans', area: 'lesson', action: 'View lesson plans', path: academicPaths.curriculum.lessonPlan, tone: 'info', variant: 'column' },
  { title: 'Marks Awaiting Review by Class', label: 'Subject / division review batches', key: 'marksAwaitingReview', action: 'View grade entry', path: academicPaths.examination.recordMarks, tone: 'warning', variant: 'dot' },
];

export function BalancedAnalytics({ areas, rows, standardId, state, retry, refreshing, week, scope, permissions }: {
  areas: BalancedAreas; rows: readonly AcademicClassOverviewRow[]; standardId: string; state: BalancedQueryState;
  retry: () => void; refreshing: boolean; week: WeekState; scope: AcademicAttentionScope; permissions: GrantedPermission[];
}) {
  const groups = groupBalancedRows(rows, standardId);
  const samples = (key: BalancedMetricKey) =>
    groups.map((group) => ({ key: group.id, label: group.label, value: groupMetric(group.rows, key) }));
  const curriculum = findBalancedArea(areas, 'curriculum');
  const classrooms = findBalancedArea(areas, 'classrooms');
  const exams = findBalancedArea(areas, 'exams');
  const mapped = balancedMetric(classrooms, 'mapped');
  const totalDivisions = balancedMetric(classrooms, 'divisions');
  const visible = curriculum || classrooms || exams || week.visible || definitions.some((definition) =>
    definition.area ? Boolean(findBalancedArea(areas, definition.area)) :
      definition.key === 'marksAwaitingReview' && getAcademicAttentionSources(permissions).marksReview);
  if (!visible) return <EmptyContent title="No academic charts available"
    description="No chart sections are available for your current permissions and selected academic scope." sx={{ minHeight: 280 }} />;
  return <Stack spacing={1}>
    <BalancedGrid>
      <AreaCard entry={curriculum} retry={retry} refreshing={refreshing}
        action={<BalancedAction href={areaHref(curriculum, academicPaths.curriculum.chaptersManagement)} label="View syllabus" />}>
        <Typography variant="h4">{displayValue(balancedMetric(curriculum, 'recorded-progress'), '%')}</Typography>
        <Typography variant="subtitle2" color="text.primary">Recorded syllabus progress</Typography>
        <BalancedRequestRegion state={state} label="class syllabus progress">
          <ComparisonChart title="Recorded progress" samples={samples('recordedProgress')} unit="%" />
        </BalancedRequestRegion>
      </AreaCard>
      <WeeklyTeachingChart week={week} scope={scope} permissions={permissions} />
    </BalancedGrid>
    <BalancedGrid>
      <AreaCard entry={classrooms} retry={retry} refreshing={refreshing}
        action={<BalancedAction href={areaHref(classrooms, academicPaths.classTeacherAssignment)} label="View mapping" />}>
        <DistributionChart title="Class teacher assignments" samples={[
          { key: 'mapped', label: 'Mapped', value: mapped },
          { key: 'unmapped', label: 'Unmapped', value: isFiniteValue(mapped) && isFiniteValue(totalDivisions) && totalDivisions >= mapped ? totalDivisions - mapped : null },
        ]} />
      </AreaCard>
      <AreaCard entry={exams} retry={retry} refreshing={refreshing} action={<BalancedAction href={areaHref(exams)} label="View examinations" />}>
        <DistributionChart title="Exam stages" variant="pie" samples={exams?.section.series.filter((series) => series.name === 'stages').flatMap((series) => series.points) ?? []} />
      </AreaCard>
    </BalancedGrid>
    <BalancedGrid>
      {definitions.map((definition) => {
        const entry = definition.area ? findBalancedArea(areas, definition.area) : undefined;
        const marks = definition.key === 'marksAwaitingReview';
        if (!entry && (!marks || !getAcademicAttentionSources(permissions).marksReview)) return null;
        const content = <BalancedRequestRegion state={state} label={definition.title.toLowerCase()}>
          {definition.variant === 'treemap' ? <DistributionChart title={definition.label} samples={samples(definition.key)} variant="treemap" /> :
            <ComparisonChart title={definition.label} samples={samples(definition.key)} unit={definition.unit} tone={definition.tone} variant={definition.variant} />}
        </BalancedRequestRegion>;
        const action = <BalancedAction label={definition.action}
          href={entry ? areaHref(entry, definition.path) : canAccessAcademicRoute(definition.path, permissions) ? definition.path : undefined} />;
        return entry ? <AreaCard key={definition.key} entry={entry} title={definition.title}
          retry={retry} refreshing={refreshing} action={action}>{content}</AreaCard>
          : <BalancedCard key={definition.key} title={definition.title} icon={GlobalIcons.rubricFile}
            help="Submitted or under-verification subject/division review batches by class or division."
            action={action}>{content}</BalancedCard>;
      })}
    </BalancedGrid>
  </Stack>;
}
