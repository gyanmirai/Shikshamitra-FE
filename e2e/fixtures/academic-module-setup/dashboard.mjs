import {
  classOverviewResponse, scopedInsightsResponse, attentionResponse, teachingWeekResponse,
} from './class-overview.mjs';

const responses = {
  '/api/academic/dashboard/context': {
    defaultMode: 'admin',
    availableModes: ['admin'],
    supportsSectionDashboard: true,
    displayName: 'Synthetic Academic administrator',
    classAssignments: [],
  },
  '/api/academic/dashboard/admin/curriculum': {
    curriculumCompletion: 0,
    totalStudents: 0,
    totalTeachers: 0,
    assignedSubjects: 0,
    electiveGroups: 0,
    pendingElectiveGroups: 0,
    insights: [],
    configurationStatus: [],
  },
  '/api/academic/dashboard/admin/timetable': {
    timetableRate: 0,
    activeTimetables: 0,
    pendingTimetables: 0,
    conflictsCount: 0,
    insights: [],
    configurationStatus: [],
    operationalStatus: [],
  },
  '/api/academic/dashboard/admin/assessment': {
    readinessRate: 0,
    pendingGradeEntries: 0,
    pendingEvaluations: 0,
    upcomingExams: 0,
    insights: [],
    operationalStatus: [],
  },
  '/api/academic/dashboard/admin/analytics': {
    recentActivities: [],
    subjectPassFailChart: { subjectNames: [], passCounts: [], failCounts: [] },
    classSyllabusProgressChart: { classNames: [], completionPercentages: [] },
  },
};

export function handleDashboard(url, method, send, fixture) {
  const insightsPath = '/api/academic/dashboard/insights';
  const reads = {
    [insightsPath]: scopedInsightsResponse,
    [`${insightsPath}/class-overview`]: classOverviewResponse,
    [`${insightsPath}/attention`]: attentionResponse,
    [`${insightsPath}/teaching-week`]: teachingWeekResponse,
  };
  const read = reads[url.pathname];
  if (method === 'GET' && read) {
    fixture.state.requests.push({
      method,
      path: url.pathname,
      query: Object.fromEntries(url.searchParams),
    });
    const options = fixture.state.insights ?? {};
    const personal = options.role === 'parent' || options.role === 'student';
    if (personal && url.pathname !== insightsPath) {
      send(403, { title: 'Academic staff insights are unavailable for this account.' });
      return true;
    }
    send(200, read(options, url.searchParams));
    return true;
  }
  const data = responses[url.pathname];
  if (method !== 'GET' || !data) return false;
  fixture.state.requests.push({ method, path: url.pathname });
  send(200, data);
  return true;
}
