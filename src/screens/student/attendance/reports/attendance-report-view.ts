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

export function isAttendanceRegisterLink(params: Pick<URLSearchParams, 'get' | 'has'>) {
  return params.get('view') === 'register' || registerScopeKeys.some((key) => params.has(key));
}

export function readAttendanceReportView(params: Pick<URLSearchParams, 'get' | 'has'>) {
  return params.get('view') === 'picker' || isAttendanceRegisterLink(params) ? 'picker' : 'history';
}
