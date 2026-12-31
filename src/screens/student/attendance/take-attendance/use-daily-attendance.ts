import type { AppDispatch, RootState } from 'src/redux/store';
import type { AcademicYear } from 'src/types/school';
import type { TableExportRequest } from 'src/components/customizabaleTable/types';
import type {
  AttendanceDay,
  AttendanceMark,
  AttendanceContext,
  AttendanceStudent,
} from 'src/redux/student/take-attendance/attendance-types';

import dayjs from 'dayjs';
import { useDispatch, useSelector } from 'react-redux';
import { toDateOnly } from 'src/utils/date-only';
import { shikshaMitraToast } from 'src/components/toast';
import { hasGrantedPermission } from 'src/utils/permissions';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { AttendanceStatus } from 'src/enums/student-attendace-status';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import { useRef, useMemo, useState, useEffect, useCallback } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { exportTable } from 'src/components/customizabaleTable/table-export';
import { renderUnsavedConfirmation } from 'src/components/confirm-dialog/render-unsaved-confirmation';
import {
  StudentTakeAttendanceApi,
  useMarkAttendanceMutation,
  useLockAttendanceMutation,
  useGetAttendanceContextQuery,
  useGetAttendanceByFilterQuery,
  useGetAttendanceWorkspaceQuery,
} from 'src/redux/student/take-attendance/take-attendace-api';

import { readAttendanceTableQuery } from './attendance-url-state';
import { attendanceStatusLabel, buildAttendanceColumns } from './attendance-register-columns';
import {
  getAttendanceCounts,
  hasAttendanceChanges,
  changeAttendanceMark,
  canEditAttendanceRow,
  attendanceStudentName,
  normalizeAttendanceRows,
  canBulkMarkAttendanceRow,
  getAttendanceMarkRestriction,
} from './attendance-draft';

import type { AttendanceMarkChoice } from './attendance-draft';

type Selection = {
  date: string;
  board: string;
  medium: string;
  standard: string;
  division: string;
};

const attendanceTableRow = (row: AttendanceStudent, className?: string, divisionName?: string) => ({
  ...row,
  id: row.studentId,
  name: attendanceStudentName(row),
  grNumber: row.grNumber || String(row.grNo ?? ''),
  classDivision:
    [row.standardName || className, row.divisionName || divisionName]
      .filter(Boolean)
      .join(' / ') || '—',
  statusLabel: attendanceStatusLabel(row),
});

const readSelection = (query: string): Selection => {
  const p = new URLSearchParams(query);
  return {
    date: p.get('date') || '',
    board: p.get('board') || '',
    medium: p.get('medium') || '',
    standard: p.get('class') || '',
    division: p.get('division') || '',
  };
};

function defaultRegisterScope(
  context: AttendanceContext,
  selection: Selection,
  preferredBoard?: string,
  preferredMedium?: string
) {
  const { options } = context;
  const assigned = new Map(
    context.assignedClasses.map((item) => [item.divisionId, item.standardId])
  );
  const candidates = options.standards.flatMap((standard) => {
    if (selection.standard && selection.standard !== standard.id) return [];
    const medium = options.mediums.find((item) => item.id === standard.parentId);
    if (!medium || (selection.medium && selection.medium !== medium.id)) return [];
    const board = options.boards.find((item) => item.id === medium.parentId);
    if (!board || (selection.board && selection.board !== board.id)) return [];
    const division = options.divisions.find(
      (item) =>
        item.parentId === standard.id && (context.isAdmin || assigned.get(item.id) === standard.id)
    );
    return division
      ? [{ board: board.id, medium: medium.id, standard: standard.id, division: division.id }]
      : [];
  });
  return (
    candidates.find((scope) => scope.medium === preferredMedium) ??
    candidates.find((scope) => scope.board === preferredBoard) ??
    candidates[0]
  );
}

export function useDailyAttendance(academicYearOverride?: AcademicYear) {
  const dispatch = useDispatch<AppDispatch>();
  const router = useRouter();
  const pathname = usePathname();
  const queryString = useSearchParams().toString();
  const globals = useSelector((state: RootState) => state.globalState);
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const [academicContext, setAcademicContext] = useState({
    year: academicYearOverride ?? globals.currentYear,
    board: globals.currentBoard,
    medium: globals.currentMedium,
  });
  const { year } = academicContext;
  const [selection, setSelection] = useState(() => readSelection(queryString));
  const tableQuery = useMemo(() => readAttendanceTableQuery(queryString), [queryString]);
  const [snapshot, setSnapshot] = useState<AttendanceDay | null>(null);
  const [rows, setRows] = useState<AttendanceStudent[]>([]);
  const [failure, setFailure] = useState<{ message: string; attempt: number } | null>(null);
  const failureAttempt = useRef(0);
  const [correctionReason, setCorrectionReason] = useState('');
  const [retryPayload, setRetryPayload] = useState<AttendanceMark | null>(null);
  const [decision, setDecision] = useState<'submit' | 'lock' | null>(null);
  const [mark, { isLoading: saving }] = useMarkAttendanceMutation();
  const [lock, { isLoading: locking }] = useLockAttendanceMutation();
  const busy = saving || locking;
  const dirty = snapshot ? hasAttendanceChanges(rows, snapshot.students) : false;
  const { requestNavigation, confirmation } = useUnsavedNavigation(dirty, {
    push: router.push,
    blockNavigation: busy,
    guardContextChanges: true,
    renderConfirmation: renderUnsavedConfirmation,
  });
  const lastApplied = useRef<AttendanceDay | undefined>(undefined);
  const seenUrl = useRef(queryString);
  const [initializedYear, setInitializedYear] = useState('');
  const initializing = Boolean(year?.id && initializedYear !== year.id);
  const globalKey = `${globals.currentYear?.id}/${globals.currentBoard?.id}/${globals.currentMedium?.id}`;
  const seenGlobal = useRef(globalKey);
  const contextQuery = useGetAttendanceContextQuery(
    { academicYearId: year?.id || '' },
    {
      skip: !year?.id,
      refetchOnMountOrArgChange: true,
      refetchOnFocus: true,
      refetchOnReconnect: true,
    }
  );
  const context = !contextQuery.isError ? contextQuery.currentData : undefined;
  const options = context?.options;
  const schoolToday = context?.schoolToday.slice(0, 10) || '';
  const validDate =
    !!schoolToday &&
    /^\d{4}-\d{2}-\d{2}$/.test(selection.date) &&
    dayjs(selection.date).isValid() &&
    toDateOnly(dayjs(selection.date)) === selection.date &&
    selection.date <= schoolToday &&
    (!year?.startDate || selection.date >= toDateOnly(year.startDate)) &&
    (!year?.endDate || selection.date <= toDateOnly(year.endDate));
  const mediums = (options?.mediums || []).filter(
    (m) => !selection.board || m.parentId === selection.board
  );
  const classes = (options?.standards || [])
    .filter((s) => !selection.medium || s.parentId === selection.medium)
    .filter((s) => !selection.board || mediums.some((m) => m.id === s.parentId));
  const divisions = (options?.divisions || [])
    .filter((d) => !selection.standard || d.parentId === selection.standard)
    .filter(
      (d) => (!selection.board && !selection.medium) || classes.some((s) => s.id === d.parentId)
    );
  const validFilters =
    !!options &&
    (!selection.medium || !!selection.board) &&
    (!selection.standard || !!selection.medium) &&
    (!selection.division || !!selection.standard) &&
    (!selection.board || options.boards.some((b) => b.id === selection.board)) &&
    (!selection.medium || mediums.some((m) => m.id === selection.medium)) &&
    (!selection.standard || classes.some((s) => s.id === selection.standard)) &&
    (!selection.division || divisions.some((d) => d.id === selection.division));
  const validSelection = !!year?.id && validDate && validFilters;
  const classRegister = validSelection && !!selection.standard && !!selection.division;
  const rosterQuery = useGetAttendanceByFilterQuery(
    {
      AcademicYearId: year?.id || '',
      StandardId: selection.standard,
      DivisionId: selection.division,
      Date: selection.date,
      IncludeCumulativeSummary: false,
    },
    {
      skip: initializing || !classRegister,
      refetchOnMountOrArgChange: true,
      refetchOnFocus: true,
      refetchOnReconnect: true,
    }
  );
  const workspaceInput = {
    academicYearId: year?.id || '',
    date: selection.date,
    boardId: selection.board || undefined,
    mediumId: selection.medium || undefined,
    standardId: selection.standard || undefined,
    divisionId: selection.division || undefined,
    search: tableQuery.searchTerm,
    sorting:
      tableQuery.sorts[0] && tableQuery.sorts[0].column !== 'rollNo'
        ? `${tableQuery.sorts[0].column} ${tableQuery.sorts[0].direction}`
        : undefined,
    skipCount: tableQuery.page * tableQuery.rowsPerPage,
    maxResultCount: tableQuery.rowsPerPage,
  };
  const workspaceQuery = useGetAttendanceWorkspaceQuery(workspaceInput, {
    skip: initializing || !validSelection || classRegister,
    refetchOnMountOrArgChange: true,
    refetchOnFocus: true,
    refetchOnReconnect: true,
  });
  const clearDraft = useCallback(() => {
    lastApplied.current = undefined;
    setSnapshot(null);
    setRows([]);
    setFailure(null);
    setRetryPayload(null);
    setCorrectionReason('');
    setDecision(null);
  }, []);
  const updateUrl = useCallback(
    (values: Record<string, string | number | undefined>) => {
      const next = new URLSearchParams(queryString);
      Object.entries(values).forEach(([key, value]) =>
        value === undefined || value === '' ? next.delete(key) : next.set(key, String(value))
      );
      const href = `${pathname}${next.size ? `?${next.toString()}` : ''}`;
      if (href !== `${pathname}${queryString ? `?${queryString}` : ''}`)
        router.replace(href, { scroll: false });
    },
    [pathname, queryString, router]
  );
  const replaceSelection = useCallback(
    (next: Selection) => {
      clearDraft();
      setSelection(next);
      updateUrl({
        date: next.date,
        board: next.board,
        medium: next.medium,
        class: next.standard,
        division: next.division,
        organization: undefined,
        page: 0,
      });
    },
    [clearDraft, updateUrl]
  );
  const changeSelection = (changes: Partial<Selection>) =>
    requestNavigation(() => {
      const next = { ...selection, ...changes };
      if (context && changes.standard && changes.standard !== selection.standard && !next.division) {
        next.division = defaultRegisterScope(context, next)?.division ?? '';
      }
      replaceSelection(next);
    });
  useEffect(() => {
    if (seenUrl.current === queryString) return;
    seenUrl.current = queryString;
    const next = readSelection(queryString);
    if (
      Object.keys(next).every(
        (key) => next[key as keyof Selection] === selection[key as keyof Selection]
      )
    )
      return;
    clearDraft();
    setSelection(next);
  }, [queryString, selection, clearDraft]);
  useEffect(() => {
    if (!context || !year?.id || !initializing) return;
    setInitializedYear(year.id);
    let next = { ...selection, date: selection.date || schoolToday };
    // Older register bookmarks contain only class/division. Restore their known ancestors
    // without replacing an explicit (possibly invalid) parent choice.
    const bookmarkedDivision = context.options.divisions.find(
      (item) => item.id === selection.division
    );
    const bookmarkedStandard = context.options.standards.find(
      (item) => item.id === (selection.standard || bookmarkedDivision?.parentId)
    );
    const bookmarkedMedium = context.options.mediums.find(
      (item) => item.id === (selection.medium || bookmarkedStandard?.parentId)
    );
    next = {
      ...next,
      board: selection.board || bookmarkedMedium?.parentId || '',
      medium: selection.medium || bookmarkedMedium?.id || '',
      standard: selection.standard || bookmarkedStandard?.id || '',
    };
    if (!next.division) {
      const scope = defaultRegisterScope(
        context,
        next,
        academicContext.board?.id,
        academicContext.medium?.id
      );
      if (scope) next = { ...next, ...scope };
    }
    if (JSON.stringify(next) !== JSON.stringify(selection)) replaceSelection(next);
  }, [
    context,
    year,
    initializing,
    schoolToday,
    selection,
    replaceSelection,
    academicContext.board?.id,
    academicContext.medium?.id,
  ]);
  const switchContext = () =>
    requestNavigation(() => {
      clearDraft();
      setInitializedYear('');
      setAcademicContext({
        year: globals.currentYear,
        board: globals.currentBoard,
        medium: globals.currentMedium,
      });
      replaceSelection({ date: '', board: '', medium: '', standard: '', division: '' });
    });
  useEffect(() => {
    if (!academicYearOverride || academicYearOverride.id === academicContext.year?.id) return;
    requestNavigation(() => {
      clearDraft();
      setInitializedYear('');
      setAcademicContext({
        year: academicYearOverride,
        board: globals.currentBoard,
        medium: globals.currentMedium,
      });
      setSelection(readSelection(queryString));
    });
  }, [
    academicYearOverride,
    academicContext.year?.id,
    requestNavigation,
    clearDraft,
    globals.currentBoard,
    globals.currentMedium,
    queryString,
  ]);
  useEffect(() => {
    if (academicYearOverride) return;
    if (seenGlobal.current === globalKey) return;
    seenGlobal.current = globalKey;
    // The application shell hydrates its academic context after a full page load.
    // Keep the requested register in the URL during that initial hydration.
    if (!academicContext.year?.id && globals.currentYear?.id) {
      setAcademicContext({
        year: globals.currentYear,
        board: globals.currentBoard,
        medium: globals.currentMedium,
      });
      return;
    }
    requestNavigation(() => {
      clearDraft();
      setInitializedYear('');
      setAcademicContext({
        year: globals.currentYear,
        board: globals.currentBoard,
        medium: globals.currentMedium,
      });
      replaceSelection({ date: '', board: '', medium: '', standard: '', division: '' });
    });
  }, [
    globalKey,
    academicYearOverride,
    globals.currentYear,
    globals.currentBoard,
    globals.currentMedium,
    academicContext.year?.id,
    requestNavigation,
    clearDraft,
    replaceSelection,
  ]);
  const currentData = !rosterQuery.isError && classRegister ? rosterQuery.currentData : undefined;
  useEffect(() => {
    if (!currentData || dirty || busy || lastApplied.current === currentData) return;
    lastApplied.current = currentData;
    setSnapshot({ ...currentData, students: normalizeAttendanceRows(currentData.students) });
    setRows(normalizeAttendanceRows(currentData.students));
  }, [currentData, dirty, busy]);
  const authoritative = currentData || snapshot;
  const stale =
    !!snapshot &&
    !!currentData &&
    (snapshot.revision !== currentData.revision ||
      snapshot.rosterRevision !== currentData.rosterRevision);
  const counts = useMemo(() => getAttendanceCounts(rows), [rows]);
  const canAdd = hasGrantedPermission(permissions, 'Students.Attendance.MarkAttendance.Add');
  const canManageLock = context?.canManageLock === true && canAdd;
  const editable =
    !!snapshot &&
    !!authoritative?.canMark &&
    canAdd &&
    !authoritative.isLocked &&
    authoritative.isExpected &&
    classRegister &&
    !contextQuery.isFetching &&
    !contextQuery.isError &&
    !rosterQuery.isError &&
    !busy &&
    !stale;
  const needsCreditCorrection = rows.some((row) => row.needsCreditCorrection);
  const leaveConflict = rows.some(
    (row) =>
      row.isExpected &&
      !row.needsCreditCorrection &&
      row.approvedLeaveId &&
      row.status === AttendanceStatus.Present
  );
  const reasonRequired =
    dirty &&
    ((snapshot?.isSubmitted && snapshot.policy.sameDayCorrectionRequiresReason !== false) ||
      leaveConflict);
  const reasonValid = !reasonRequired || Boolean(correctionReason.trim());
  const canSave = editable && dirty && reasonValid;
  const canSubmit =
    editable &&
    authoritative?.canSubmit === true &&
    counts.expected > 0 &&
    counts.unmarked === 0 &&
    !needsCreditCorrection &&
    (!snapshot?.isSubmitted || snapshot.needsReview || dirty) &&
    reasonValid;
  const canLock =
    canManageLock &&
    authoritative?.canLock === true &&
    snapshot?.isSubmitted &&
    !snapshot.needsReview &&
    !!snapshot.attendanceDayId &&
    counts.unmarked === 0 &&
    counts.expected > 0 &&
    !needsCreditCorrection &&
    !dirty &&
    !stale &&
    !busy &&
    classRegister &&
    !contextQuery.isFetching &&
    !contextQuery.isError &&
    !rosterQuery.isError;
  const updateRow = useCallback(
    (studentId: string, change: (row: AttendanceStudent) => AttendanceStudent) => {
      if (!editable) return;
      setRetryPayload(null);
      setRows((previous) =>
        previous.map((row) =>
          row.studentId === studentId && canEditAttendanceRow(row) ? change(row) : row
        )
      );
    },
    [editable]
  );
  const submitted = snapshot?.isSubmitted ?? false;
  const allowHalfDay = snapshot?.policy.allowHalfDay;
  const bulkCounts = useMemo(
    () => getAttendanceCounts(rows.filter(canBulkMarkAttendanceRow)),
    [rows]
  );
  const canBulkMark = editable && bulkCounts.expected > 0;
  const selectedBulkMark = canBulkMark
    ? ([
        ['full', bulkCounts.present],
        ['half', bulkCounts.halfDay],
        ['pending', bulkCounts.unmarked],
        ['absent', bulkCounts.absent],
      ] as const).find(([, count]) => count === bulkCounts.expected)?.[0]
    : undefined;
  const updateAllMarks = useCallback(
    (choice: AttendanceMarkChoice) => {
      if (!canBulkMark || getAttendanceMarkRestriction(choice, allowHalfDay, submitted)) return;
      setRetryPayload(null);
      setRows((previous) =>
        previous.map((row) =>
          canBulkMarkAttendanceRow(row) ? changeAttendanceMark(row, choice) : row
        )
      );
    },
    [allowHalfDay, canBulkMark, submitted]
  );
  const reportFailure = (problem: unknown) => {
    failureAttempt.current += 1;
    setFailure({
      message: parseApiProblemDetail(problem).detail,
      attempt: failureAttempt.current,
    });
  };
  const save = async (submit: boolean) => {
    if (!(submit ? canSubmit : canSave) || !snapshot || !year) return;
    const payload: AttendanceMark =
      retryPayload && retryPayload.submit === submit
        ? retryPayload
        : {
            academicYearId: year.id,
            standardId: selection.standard,
            divisionId: selection.division,
            date: selection.date,
            revision: snapshot.revision,
            rosterRevision: snapshot.rosterRevision,
            submit,
            operationId: crypto.randomUUID(),
            correctionReason: correctionReason.trim() || undefined,
            entries: rows
              .filter((row) => row.isExpected && !row.needsCreditCorrection)
              .map((row) => ({
                studentId: row.studentId,
                enrollmentId: row.enrollmentId,
                status: row.status,
                late: row.late,
                halfDay: row.halfDay,
                remarks: row.remarks || '',
              })),
          };
    setFailure(null);
    setRetryPayload(payload);
    try {
      const result = await mark(payload).unwrap();
      setSnapshot({
        ...snapshot,
        students: rows,
        attendanceDayId: result.attendanceDayId || snapshot.attendanceDayId,
        revision: result.revision,
        isSubmitted: result.isSubmitted,
      });
      setRetryPayload(null);
      setCorrectionReason('');
      setDecision(null);
      shikshaMitraToast.success({
        message: submit ? 'Attendance submitted.' : 'Attendance draft saved.',
      });
      rosterQuery.refetch();
    } catch (problem) {
      reportFailure(problem);
    }
  };
  const lockSubmitted = async () => {
    if (!canLock || !year) return;
    setFailure(null);
    try {
      await lock({
        academicYearId: year.id,
        standardId: selection.standard,
        divisionId: selection.division,
        date: selection.date,
      }).unwrap();
      setDecision(null);
      shikshaMitraToast.success({ message: 'Attendance locked.' });
      rosterQuery.refetch();
    } catch (problem) {
      reportFailure(problem);
    }
  };
  const refresh = () =>
    requestNavigation(() => {
      clearDraft();
      if (classRegister) rosterQuery.refetch();
      else if (validSelection) workspaceQuery.refetch();
    });
  const activeQuery = classRegister ? rosterQuery : workspaceQuery;
  const blockingError = contextQuery.isError || (validSelection && activeQuery.isError);
  const blockedStatus = (contextQuery.error || activeQuery.error) as
    { status?: number } | undefined;
  const denied = blockedStatus?.status === 401 || blockedStatus?.status === 403;
  const loadError = blockingError
    ? parseApiProblemDetail(contextQuery.error || activeQuery.error).detail
    : '';
  const registerNotExpectedReason =
    authoritative?.isExpected === false ? (authoritative.notExpectedReason ?? '') : undefined;
  const columns = useMemo(
    () =>
      buildAttendanceColumns({
        counts,
        editable,
        canBulkMark,
        selectedBulkMark,
        broad: !classRegister,
        registerNotExpectedReason,
        submitted,
        policy: snapshot?.policy,
        onChange: updateRow,
        onBulkMark: updateAllMarks,
      }),
    [
      counts,
      editable,
      canBulkMark,
      selectedBulkMark,
      classRegister,
      registerNotExpectedReason,
      submitted,
      snapshot?.policy,
      updateRow,
      updateAllMarks,
    ]
  );
  const className = options?.standards.find((s) => s.id === selection.standard)?.name;
  const divisionName = options?.divisions.find((d) => d.id === selection.division)?.name;
  const tableRows = useMemo(() => {
    if (!validSelection || blockingError) return [];
    return (classRegister ? rows : workspaceQuery.currentData?.items || []).map((row) =>
      attendanceTableRow(
        row,
        classRegister ? className : undefined,
        classRegister ? divisionName : undefined
      )
    );
  }, [
    validSelection,
    blockingError,
    classRegister,
    rows,
    workspaceQuery.currentData,
    className,
    divisionName,
  ]);
  const classTable = useMemo(() => {
    const search = tableQuery.searchTerm.trim().toLocaleLowerCase();
    const filtered = search
      ? tableRows.filter((row) =>
          [row.name, row.grNumber, row.rollNo].some((value) =>
            String(value ?? '')
              .toLocaleLowerCase()
              .includes(search)
          )
        )
      : tableRows;
    const sort = tableQuery.sorts[0];
    const sorted = sort
      ? [...filtered].sort((a, b) => {
          const key =
            sort.column === 'grNumber' ? 'grNumber' : sort.column === 'rollNo' ? 'rollNo' : 'name';
          const compare = String(a[key] ?? '').localeCompare(String(b[key] ?? ''), undefined, {
            numeric: true,
            sensitivity: 'base',
          });
          return (
            (sort.direction === 'desc' ? -compare : compare) ||
            a.studentId.localeCompare(b.studentId)
          );
        })
      : filtered;
    return {
      total: sorted.length,
      allRows: sorted,
      rows: sorted.slice(
        tableQuery.page * tableQuery.rowsPerPage,
        (tableQuery.page + 1) * tableQuery.rowsPerPage
      ),
    };
  }, [tableRows, tableQuery]);

  const exportAttendance = async ({
    format,
    columns: selectedColumns,
    signal,
  }: TableExportRequest) => {
    if (!validSelection || blockingError || stale || busy || activeQuery.isFetching) {
      throw new Error('Refresh the attendance register before exporting.');
    }
    const exportColumns = selectedColumns.map((column) => ({
      ...column,
      label: column.visibilityLabel ?? column.label,
    }));
    if (!exportColumns.length) throw new Error('Show at least one data column before exporting.');
    const exportRows = classRegister ? [...classTable.allRows] : [];
    if (!classRegister) {
      const studentIds = new Set<string>();
      let expectedCount: number | undefined;
      do {
        signal?.throwIfAborted();
        const query = dispatch(
          StudentTakeAttendanceApi.endpoints.getAttendanceWorkspace.initiate(
            { ...workspaceInput, skipCount: exportRows.length, maxResultCount: 100 },
            { subscribe: false, forceRefetch: true }
          )
        );
        const abortQuery = () => query.abort();
        signal?.addEventListener('abort', abortQuery, { once: true });
        let page;
        try {
          // eslint-disable-next-line no-await-in-loop
          page = await query.unwrap();
        } finally {
          signal?.removeEventListener('abort', abortQuery);
          query.unsubscribe();
        }
        signal?.throwIfAborted();
        expectedCount ??= page.totalCount;
        if (
          !Number.isInteger(expectedCount) ||
          expectedCount < 0 ||
          expectedCount > 500000 ||
          page.totalCount !== expectedCount ||
          exportRows.length + page.items.length > expectedCount ||
          (!page.items.length && exportRows.length < expectedCount)
        ) {
          throw new Error('The attendance roster changed or is too large. Refresh and try again.');
        }
        if (
          format === 'pdf' &&
          (expectedCount > 10000 || expectedCount * exportColumns.length > 200000)
        ) {
          throw new Error('Use Excel or narrow the filters to export this roster.');
        }
        page.items.forEach((student) => {
          if (!student.studentId || studentIds.has(student.studentId)) {
            throw new Error('The attendance roster changed during export. Refresh and try again.');
          }
          studentIds.add(student.studentId);
          exportRows.push(attendanceTableRow(student));
        });
      } while (exportRows.length < expectedCount);
    }
    signal?.throwIfAborted();
    await exportTable({
      format,
      columns: exportColumns,
      columnVisibility: Object.fromEntries(exportColumns.map((column) => [column.id, true])),
      rows: exportRows,
      tableTitle: 'Daily attendance students',
      context: [
        `Date: ${selection.date}`,
        options?.boards.find((board) => board.id === selection.board)?.name || '',
        options?.mediums.find((medium) => medium.id === selection.medium)?.name || '',
        className || '',
        divisionName || '',
        tableQuery.searchTerm ? `Search: ${tableQuery.searchTerm}` : '',
        classRegister && dirty ? 'Includes unsaved attendance marks' : '',
      ].filter(Boolean),
      beforeDownload: () => signal?.throwIfAborted(),
      excelWorkerSignal: signal,
    });
  };
  const hasFilters = Boolean(
    selection.board ||
    selection.medium ||
    selection.standard ||
    selection.division ||
    tableQuery.searchTerm
  );
  const clearFilters = () =>
    requestNavigation(() => {
      clearDraft();
      setSelection({ ...selection, board: '', medium: '', standard: '', division: '' });
      updateUrl({
        board: undefined,
        medium: undefined,
        class: undefined,
        division: undefined,
        organization: undefined,
        search: undefined,
        page: 0,
      });
    });
  const contextChanged =
    !academicYearOverride &&
    globalKey !==
      `${academicContext.year?.id}/${academicContext.board?.id}/${academicContext.medium?.id}`;
  const dateError =
    context && selection.date && !validDate
      ? selection.date > schoolToday
        ? 'Attendance cannot be taken for a future date.'
        : 'Choose a valid date within the academic year.'
      : '';
  const emptyMessage = !year
    ? 'Select an academic year to view attendance.'
    : context && !validDate
      ? 'Choose a date to view attendance.'
      : context && !validFilters
        ? 'Choose filters available in your academic scope.'
        : context && !context.isAdmin && !context.assignedClasses.length
          ? 'No active class-teacher assignment is available for this academic year.'
          : hasFilters
            ? 'No students match your search or filters.'
            : 'No active students in this academic year.';
  return {
    year,
    initializing,
    selection,
    tableQuery,
    context,
    options,
    schoolToday,
    validSelection,
    classRegister,
    contextQuery,
    rosterQuery,
    workspaceQuery,
    snapshot,
    busy,
    saving,
    locking,
    retryPayload,
    editable,
    canBulkMark,
    counts,
    stale,
    needsCreditCorrection,
    leaveConflict,
    reasonRequired,
    reasonValid,
    correctionReason,
    failure,
    decision,
    canSave,
    canSubmit,
    canLock,
    canManageLock,
    columns,
    tableRows,
    classTable,
    exportAttendance,
    hasFilters,
    contextChanged,
    dateError,
    emptyMessage,
    submissionAvailable: authoritative?.canSubmit === true,
    blockingError,
    denied,
    loadError,
    activeQuery,
    changeSelection,
    updateUrl,
    setDecision,
    save,
    lockSubmitted,
    refresh,
    clearFilters,
    switchContext,
    confirmation,
    changeReason: (value: string) => {
      setCorrectionReason(value);
      setRetryPayload(null);
    },
  };
}
