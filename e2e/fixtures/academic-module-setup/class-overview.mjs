import { insightsResponse } from './insights.mjs';

const weekStart = '2026-10-26';
const weekEnd = '2026-11-01';
const asOfDate = '2026-10-29';

const rows = [
  {
    standardId: 'class-6', standardName: 'Class 6', divisionId: '6a', divisionName: 'A',
    teacherMapped: true, enrolledStudents: 1, recordedProgress: 68, recordedProgressRecordCount: 1,
    savedTimetables: 1, weeklyEntries: 16, savedLessonPlans: 10, publishedTaskSchedules: 8,
    submissionsWithoutRecordedReview: 2, uncoveredPeriods: 0, missingLessonLogs: 1,
    overdueLessonPlans: 1, marksAwaitingReview: 1,
  },
  {
    standardId: 'class-6', standardName: 'Class 6', divisionId: '6b', divisionName: 'B',
    teacherMapped: false, enrolledStudents: 1, recordedProgress: 54, recordedProgressRecordCount: 1,
    savedTimetables: 0, weeklyEntries: 0, savedLessonPlans: 6, publishedTaskSchedules: 7,
    submissionsWithoutRecordedReview: 3, uncoveredPeriods: 2, missingLessonLogs: 2,
    overdueLessonPlans: 2, marksAwaitingReview: 2,
  },
  {
    standardId: 'class-7', standardName: 'Class 7', divisionId: '7a', divisionName: 'A',
    teacherMapped: true, enrolledStudents: 1, recordedProgress: 77, recordedProgressRecordCount: 1,
    savedTimetables: 1, weeklyEntries: 14, savedLessonPlans: 8, publishedTaskSchedules: 8,
    submissionsWithoutRecordedReview: 2, uncoveredPeriods: 1, missingLessonLogs: 0,
    overdueLessonPlans: 1, marksAwaitingReview: 1,
  },
];

const isPersonal = ({ role } = {}) => role === 'parent' || role === 'student';

function permittedRows(options) {
  if (isPersonal(options) || !options?.populated) return [];
  if (!options.restricted) return rows;
  return rows.slice(0, 1).map((row) => ({
    ...row, teacherMapped: null, recordedProgress: null, recordedProgressRecordCount: null,
    savedTimetables: null, weeklyEntries: null, savedLessonPlans: null, publishedTaskSchedules: null,
    submissionsWithoutRecordedReview: null, uncoveredPeriods: null, missingLessonLogs: null,
    overdueLessonPlans: null, marksAwaitingReview: null,
  }));
}

function scopedRows(options, search) {
  const standardId = search.get('standardId');
  const divisionId = search.get('divisionId');
  return permittedRows(options).filter(row =>
    (!standardId || row.standardId === standardId) && (!divisionId || row.divisionId === divisionId)
  );
}

const total = (entries, key) => entries.reduce((sum, entry) => sum + (entry[key] ?? 0), 0);

export function classOverviewResponse(options) {
  return { asOfDate, weekStart, weekEnd, rows: permittedRows(options) };
}

export function scopedInsightsResponse(options, search) {
  // Each synthetic request owns its response so a narrow read cannot change
  // the global fixture's metric values on a later refresh.
  const response = structuredClone(insightsResponse(options, search.get('studentId')));
  if (isPersonal(options)) return response;
  const selected = scopedRows(options, search);
  const classLabel = selected[0]?.standardName;
  response.scopeLabel = search.get('divisionId') && selected[0]
    ? `${classLabel} ${selected[0].divisionName} · Synthetic school`
    : search.get('standardId') && classLabel
      ? `${classLabel} · Synthetic school`
      : 'All permitted divisions · Synthetic school';
  if (!search.get('standardId') || !options?.populated) return response;

  const setMetric = (sectionKey, metricKey, value) => {
    const metric = response.sections.find(({ key }) => key === sectionKey)?.metrics
      .find(({ key }) => key === metricKey);
    if (metric) metric.value = value;
  };
  setMetric('classrooms', 'divisions', selected.length);
  setMetric('classrooms', 'mapped', selected.filter(({ teacherMapped }) => teacherMapped).length);
  const recorded = selected.filter(({ recordedProgress }) => recordedProgress !== null);
  setMetric('curriculum', 'recorded-progress', recorded.length
    ? Math.round(total(recorded, 'recordedProgress') * 10 / recorded.length) / 10 : null);
  setMetric('student360', 'students', total(selected, 'enrolledStudents'));
  setMetric('timetable', 'timetables', total(selected, 'savedTimetables'));
  setMetric('lesson', 'plans', total(selected, 'savedLessonPlans'));
  setMetric('tasks', 'published-schedules', total(selected, 'publishedTaskSchedules'));
  const receivedByDivision = { '6a': 10, '6b': 9, '7a': 11 };
  const received = selected.reduce((sum, row) => sum + (receivedByDivision[row.divisionId] ?? 0), 0);
  const unreviewed = total(selected, 'submissionsWithoutRecordedReview');
  setMetric('evaluation', 'submissions', received);
  const review = response.sections.find(({ key }) => key === 'evaluation')?.series[0];
  if (review) review.points = review.points.map(point => ({
    ...point, value: point.key === 'reviewed' ? received - unreviewed : unreviewed,
  }));
  const examStagesByDivision = {
    '6a': { scheduled: 2, published: 1 },
    '6b': { scheduled: 1, published: 0 },
    '7a': { scheduled: 2, published: 1 },
  };
  const examStages = response.sections.find(({ key }) => key === 'exams')?.series[0];
  if (examStages) {
    examStages.points = examStages.points.map(point => ({
      ...point,
      value: selected.reduce((sum, row) => sum + (examStagesByDivision[row.divisionId]?.[point.key] ?? 0), 0),
    }));
    setMetric('exams', 'exams', examStages.points.reduce((sum, point) => sum + point.value, 0));
  }
  const reports = response.sections.find(({ key }) => key === 'reports');
  if (reports) {
    reports.status = 'unavailable';
    reports.summary = 'Stored export jobs do not preserve a verifiable class and division authorization snapshot.';
    reports.metrics = [];
    reports.series = [];
    reports.items = [];
  }
  const mapping = response.sections.find(({ key }) => key === 'classrooms')?.series[0];
  if (mapping) mapping.points = mapping.points.filter(({ key }) => selected.some(row => row.divisionId === key));
  const timetable = response.sections.find(({ key }) => key === 'timetable')?.series[0];
  if (timetable) {
    const count = total(selected, 'weeklyEntries');
    timetable.points = timetable.points.map((point, index, points) => ({
      ...point, value: Math.floor(count / points.length) + Number(index < count % points.length),
    }));
  }
  return response;
}

export function attentionResponse(options, search) {
  const selected = scopedRows(options, search);
  const classes = Array.from(new Set(selected.map(({ standardId }) => standardId))).flatMap(standardId => {
    const group = selected.filter(row => row.standardId === standardId);
    const count = total(group, 'overdueLessonPlans');
    return count ? [{ standardId, className: group[0].standardName, count }] : [];
  });
  const items = selected.flatMap(row => Array.from({ length: row.marksAwaitingReview ?? 0 }, (_, index) => ({
    examId: `exam-${row.divisionId}-${index}`,
    standardId: row.standardId,
    divisionId: row.divisionId,
    subjectId: 'science',
    examName: 'Science unit test',
    subjectName: 'Science',
    divisionLabel: `${row.standardName} ${row.divisionName}`,
    examDate: asOfDate,
    status: index % 2 ? 'underVerification' : 'submitted',
  })));
  return {
    date: asOfDate, status: 'ready',
    items: [
      { key: 'uncoveredPeriods', count: total(selected, 'uncoveredPeriods') },
      { key: 'missingLessonLogs', count: total(selected, 'missingLessonLogs') },
    ],
    marksReview: { count: items.length, items: items.slice(0, 5) },
    overdueLessonPlans: { count: total(selected, 'overdueLessonPlans'), classes },
  };
}

export function teachingWeekResponse(options, search) {
  const selected = scopedRows(options, search);
  return {
    weekStart, weekEnd, logDate: asOfDate, previousWeek: '2026-10-19', nextWeek: null,
    classes: Array.from(new Set(selected.map(({ standardId }) => standardId))).map(standardId => {
      const group = selected.filter(row => row.standardId === standardId);
      return {
        standardId, className: group[0].standardName,
        days: [26, 27, 28, 29, 30, 31].map((day, index) => ({
          date: `2026-10-${day}`, planned: index === 5 ? 0 : group.length * 3,
          taught: index > 3 ? 0 : group.length * 2 + Number(index === 2),
        })),
      };
    }),
  };
}
