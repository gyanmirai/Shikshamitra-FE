const registerScopeKeys = [
  'year',
  'board',
  'medium',
  'class',
  'division',
  'from',
  'to',
  'assignedOnly',
  'belowTarget',
];

export function readAttendanceReportView(params: Pick<URLSearchParams, 'get' | 'has'>) {
  const view = params.get('view');
  if (view === 'picker') return 'picker';
  if (view === 'register' || registerScopeKeys.some((key) => params.has(key))) return 'register';
  return 'history';
}
