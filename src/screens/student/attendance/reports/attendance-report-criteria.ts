import type { Board } from 'src/types/school';
import type { AttendanceReportType, AttendanceReportCriteria } from 'src/redux/student/attendance-management/report-api';

import { studentListScopeChoices } from '../../reports/utils/student-list-report-model';

export const attendanceScopeFields = [
  ['boardIds', 'boards', 'board', 'Board'],
  ['mediumIds', 'mediums', 'medium', 'Medium'],
  ['classIds', 'classes', 'class', 'Class'],
  ['divisionIds', 'divisions', 'division', 'Division'],
] as const;
type ScopeField = (typeof attendanceScopeFields)[number][0];
export type AttendanceCriteriaKey = keyof AttendanceReportCriteria;
type Choice = { value: string; label: string };
type ScopeItem = { id: string; name: string; parentId?: string };

const genderChoices = [
  { value: 'Male', label: 'Male' }, { value: 'Female', label: 'Female' },
  { value: 'Other', label: 'Other' }, { value: 'NotRecorded', label: 'Not Recorded' },
];

export function attendanceCriteriaFilters(type: AttendanceReportType): { key: AttendanceCriteriaKey; label: string; choices: Choice[] }[] {
  const filters: ReturnType<typeof attendanceCriteriaFilters> = [{ key: 'genders', label: 'Gender', choices: genderChoices }];
  if (type === 'MonthlyStrengthSummary' || type === 'MonthlyStrengthSummaryDateRange') return filters;
  const register = type === 'EligibleRegister';
  filters.push({ key: 'attendanceStatuses', label: 'Attendance Status', choices: register ? [
    { value: 'BelowTarget', label: 'Below Target' }, { value: 'MeetsTarget', label: 'Meets Target' },
    { value: 'Provisional', label: 'Provisional' }, { value: 'NotAvailable', label: 'Not Available' },
  ] : [
    { value: 'Present', label: 'Has Present' }, { value: 'Absent', label: 'Has Absent' },
    { value: 'ApprovedLeave', label: 'Has Approved Leave' }, { value: 'Unmarked', label: 'Has Unmarked' },
  ] });
  filters.push({ key: 'recordingStatuses', label: 'Recording Status', choices: register ? [
    { value: 'Complete', label: 'Complete' }, { value: 'Provisional', label: 'Provisional' }, { value: 'NotExpected', label: 'Not Expected' },
  ] : [{ value: 'NoUnmarked', label: 'No Unmarked' }, { value: 'HasUnmarked', label: 'Has Unmarked' }] });
  return filters;
}

function values(params: Pick<URLSearchParams, 'get'>, key: string, legacy?: string) {
  return Array.from(new Set((params.get(key) ?? (legacy ? params.get(legacy) : '') ?? '').split(',').filter(Boolean)));
}

export function readAttendanceCriteria(params: Pick<URLSearchParams, 'get'>, type: AttendanceReportType): AttendanceReportCriteria {
  const criteria: AttendanceReportCriteria = {
    boardIds: values(params, 'boards', 'board'), mediumIds: values(params, 'mediums', 'medium'),
    classIds: values(params, 'classes', 'class'), divisionIds: values(params, 'divisions', 'division'),
    genders: [], attendanceStatuses: [], recordingStatuses: [],
  };
  attendanceCriteriaFilters(type).forEach(({ key, choices }) => {
    const selected = values(params, key, key === 'genders' ? 'gender' : undefined);
    if (key === 'attendanceStatuses' && type === 'EligibleRegister' && params.get('belowTarget') === '1' && !selected.length) selected.push('BelowTarget');
    criteria[key] = selected.filter((value) => choices.some((choice) => choice.value === value));
  });
  return criteria;
}

export function attendanceScopeOptions(boards: Board[], criteria: AttendanceReportCriteria) {
  const boardItems = boards.map(({ id, name }) => ({ id, name }));
  const mediumItems = boards.flatMap((board) => (board.educationMediums ?? []).map(({ id, name }) => ({ id, name, parentId: board.id })));
  const classItems = boards.flatMap((board) => (board.educationMediums ?? []).flatMap((medium) =>
    (medium.educationMediumStages ?? []).flatMap((stage) => (stage.standards ?? []).map(({ id, name }) => ({ id, name, parentId: medium.id })))));
  const divisionItems = boards.flatMap((board) => (board.educationMediums ?? []).flatMap((medium) =>
    (medium.educationMediumStages ?? []).flatMap((stage) => (stage.standards ?? []).flatMap((standard) =>
      (standard.divisions ?? []).map(({ id, name }) => ({ id, name, parentId: standard.id }))))));
  const levels: ScopeItem[][] = [boardItems, mediumItems, classItems, divisionItems];
  const options = {} as Record<ScopeField, Choice[]>;
  const available: ScopeItem[][] = [];
  let parents = new Set<string>();
  attendanceScopeFields.forEach(([key], index) => {
    const level = levels[index].filter((item) => index === 0 || parents.has(item.parentId ?? ''));
    options[key] = studentListScopeChoices(level, available.slice().reverse());
    available.push(level);
    parents = new Set(level.filter((item) => !criteria[key].length || criteria[key].includes(item.id)).map((item) => item.id));
  });
  return options;
}

export function attendanceCriteriaQuery(criteria: AttendanceReportCriteria) {
  const query: Record<string, string | undefined> = { board: undefined, medium: undefined, class: undefined, division: undefined, gender: undefined, belowTarget: undefined };
  attendanceScopeFields.forEach(([key, param]) => { query[param] = criteria[key].join(',') || undefined; });
  (['genders', 'attendanceStatuses', 'recordingStatuses'] as const).forEach((key) => { query[key] = criteria[key].join(',') || undefined; });
  return query;
}
