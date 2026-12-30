import React, { useState, useEffect, useSyncExternalStore } from 'react';

export const stages = [
  { id: 'division-a', label: 'Primary / English' },
  { id: 'division-b', label: 'Secondary / English' },
  { id: 'division-c', label: 'Higher Secondary / Gujarati' },
];
export const useAcademicOrganizationOptions = () => ({ options: stages, isLoading: false });
const staff = Array.from({ length: 65 }, (_, index) => ({
  id: `staff-${index + 1}`,
  employeeId: `staff-${index + 1}`,
  employeeName: `Synthetic Staff ${String(index + 1).padStart(2, '0')}`,
  employeeCode: `S${index + 1}`,
  educationMediumStageId: stages[index % 3].id,
  educationMediumStageName: stages[index % 3].label,
  department: index % 2 ? 'Administration' : 'Science',
  employeeGroup: index % 2 ? 'NonTeaching' : 'Teaching',
}));
let revision = 0;
const listeners = new Set<() => void>();
const edits = new Map<string, any>();
const fixture = { query: {} as any, details: [] as string[], export: null as any, adjustments: [] as any[] };
const responses = new Map<string, ReturnType<typeof buildRegister>>();
(window as any).attendanceFixture = fixture;
export const useSearchParams = () => new URLSearchParams(window.location.search);
export const usePathname = () => '/hr/attendance-tracking';
export const useRouter = () => ({ push() {}, replace() {}, prefetch() {} });
export default function queryOrLink(props: any) {
  if (props.currentQueryAndMutation)
    return props.currentQueryAndMutation(props.params, props.options);
  const { children, ...link } = props;
  return <a {...link}>{children}</a>;
}
export const shikshaMitraToast = { error: console.error, success() {}, warning() {}, info() {} };
export const useLazyGetEmployeeQuery = () => [
  React.useCallback(
    (query: any) => ({
      unwrap: async () => {
        const matches = staff.filter((row) =>
          row.employeeName.toLowerCase().includes(query.search.toLowerCase())
        );
        return {
          items: matches.slice((query.page - 1) * query.pageSize, query.page * query.pageSize),
          totalCount: matches.length,
        };
      },
    }),
    []
  ),
];
export function useGetGroupedAttendanceRegisterQuery(query: any, options?: { skip?: boolean }) {
  const failFirst = new URLSearchParams(window.location.search).has('failFirst');
  const [loadState, setLoadState] = useState(failFirst ? 'pending' : 'ready');
  useEffect(() => {
    if (loadState !== 'pending' || options?.skip) return undefined;
    const timer = setTimeout(() => setLoadState('failed'), 800);
    return () => clearTimeout(timer);
  }, [loadState, options?.skip]);
  useSyncExternalStore(
    (callback) => {
      listeners.add(callback);
      return () => listeners.delete(callback);
    },
    () => revision
  );
  if (options?.skip) return { isFetching: false };
  if (loadState === 'pending') return { isLoading: true, isFetching: true };
  if (loadState === 'failed')
    return {
      isFetching: false,
      error: { status: 'TIMEOUT_ERROR' },
      refetch: () => setLoadState('ready'),
    };
  if (!query.includeDays) fixture.query = structuredClone(query);
  const currentData = readRegister(query);
  return {
    currentData,
    data: currentData,
    isLoading: false,
    isFetching: false,
    fulfilledTimeStamp: revision,
    refetch: () => ({ unwrap: async () => readRegister(query) }),
  };
}

export const useLazyGetGroupedAttendanceRegisterQuery = () => [
  (query: any) => ({ unwrap: async () => readRegister(query) }),
];

function readRegister(query: any) {
  const key = JSON.stringify(query);
  const cached = responses.get(key);
  if (cached) return cached;
  if (query.includeDays) fixture.details.push(query.employeeId);
  const response = buildRegister(query);
  responses.set(key, response);
  return response;
}

function buildRegister(query: any) {
  let rows = staff
    .filter(
      (row) =>
        (!query.educationMediumStageIds?.length ||
          query.educationMediumStageIds.includes(row.educationMediumStageId)) &&
        (!query.employeeId || row.id === query.employeeId) &&
        (!query.department || row.department.includes(query.department)) &&
        (!query.employeeGroup || row.employeeGroup === query.employeeGroup) &&
        (!query.search ||
          `${row.employeeName} ${row.employeeCode}`
            .toLowerCase()
            .includes(query.search.toLowerCase()))
    )
    .map((row) => {
      const day = {
        attendanceId: `${row.id}-day`,
        ...row,
        attendanceDate: query.startDate,
        payrollMonth: query.startDate.slice(0, 7),
        inTime: '09:00:00',
        outTime: '17:00:00',
        status: 'Present',
        canEdit: true,
        isDayLocked: false,
        isPayrollLocked: false,
        captureMode: 'manual_with_time',
        ...(row.id === 'staff-1' && new URLSearchParams(window.location.search).has('timing') && {
          requiresExplicitPunchEdit: true,
          isMarked: true,
          timing: {
            expectedStart: '09:00:00',
            expectedEnd: '17:00:00',
            schoolLocalTimeIn: '09:07:30.123456',
            schoolLocalTimeOut: '17:00:00',
            countedMissedSeconds: 450.123456,
            countedLateSeconds: 450.123456,
            countedEarlySeconds: 0,
            reason: 'timingAvailable',
            earlyExitState: 'enabled',
            attendanceCoverageReviewRequired: false,
          },
        }),
        ...edits.get(`${row.id}-day`),
      };
      return {
        ...row,
        days: [day],
        recordedDays: 1,
        present: day.status === 'Present' ? 1 : 0,
        absent: day.status === 'FullDayLeave' ? 1 : 0,
        halfDay: 0,
        editable: 1,
        locked: 0,
        missingPunch: 0,
        hasExceptions: day.status !== 'Present',
      };
    });
  if (query.status) rows = rows.filter((row) => row.days[0].status === query.status);
  if (
    query.payrollState === 'Locked' ||
    query.exceptionFilter === 'Locked' ||
    query.exceptionFilter === 'MissingPunch'
  )
    rows = [];
  if (query.exceptionFilter === 'NeedsAttention' || query.exceptionFilter === 'Absent')
    rows = rows.filter((row) => row.absent > 0);
  if (query.sorting) {
    const [key, direction] = query.sorting.split(' ');
    rows.sort(
      (a: any, b: any) =>
        String(a[key]).localeCompare(String(b[key])) * (direction === 'desc' ? -1 : 1)
    );
  }
  return {
    totalCount: rows.length,
    items: rows.slice(query.skipCount, query.skipCount + query.maxResultCount)
      .map((row) => (query.includeDays === false ? { ...row, days: [] } : row)),
  };
}
const mutate = (body: any) => ({
  unwrap: async () => {
    fixture.adjustments.push(body);
    const ids = body.attendanceIds || [body.attendanceId];
    ids.forEach((id: string) => {
      if (id)
        edits.set(id, {
          ...(body.statusWire && { status: body.statusWire === 'ABSENT' ? 'FullDayLeave' : 'Present' }),
          remarks: body.remarks,
        });
    });
    responses.clear();
    revision += 1;
    listeners.forEach((listener) => listener());
    return {
      updatedCount: ids.length,
      skippedCount: 0,
      rows: ids.map((attendanceId: string) => ({ attendanceId, updated: true })),
    };
  },
});
export const useAdjustAttendanceRegisterMutation = () => [mutate, { isLoading: false }];
export const useBulkAdjustAttendanceRegisterMutation = useAdjustAttendanceRegisterMutation;
export const useHrTableExport = (_table: string, query: any) => async (request: any) => {
  fixture.export = { query: structuredClone(query), request: { ...request, signal: undefined } };
};

export const useHrOperationalTableQuery = () => ({ isFetching: false });
