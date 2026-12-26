import { it, expect, describe } from 'vitest';
import {
  toAttendanceWireTime,
  TAKE_ATTENDANCE_STATUS,
  toAttendanceTableTimeValue,
  APPROVED_LEAVE_EDIT_REASON,
  MANUAL_ATTENDANCE_UI_STATUS,
  mapTakeAttendanceStatusToUi,
  restoreManualAttendanceRows,
  reapplyManualAttendanceDraft,
  getDirtyManualAttendanceRows,
  canMutateManualAttendanceDay,
  applyManualAttendanceRowStatus,
  mapManualAttendanceStatusToWire,
  applyManualAttendanceBulkStatus,
  MANUAL_CORRECTION_BLOCKED_REASON,
  getTimeBasedAttendanceTimeIssues,
  buildManualAttendanceSaveEntries,
  normalizeManualAttendanceRowsForSave,
  isManualAttendanceBulkStatusDisabled,
  mapManualAttendanceDayResponseToRows,
  getManualAttendanceStatusDisabledReason,
  MANUAL_ATTENDANCE_STATUS_FILTER_OPTIONS,
} from 'src/screens/hr/attendance/manual-attendance/status-mapper';

describe('manual attendance status mapper', () => {
  it('keeps own marks out of bulk actions and requires explicit administrator access', () => {
    const [own, admin] = mapManualAttendanceDayResponseToRows({
      isDayLocked: false,
      captureMode: 'manual_status',
      items: [false, true].map((canEditOwnAttendance, index) => ({
        employeeId: String(index), fullName: 'Operator', employeeCode: 'OP',
        isOwnAttendance: true, canEditOwnAttendance, status: TAKE_ATTENDANCE_STATUS.Present,
      })),
    });
    const absent = MANUAL_ATTENDANCE_UI_STATUS.Absent;
    expect(applyManualAttendanceBulkStatus([own, admin], absent)).toEqual([own, admin]);
    expect(applyManualAttendanceRowStatus(own, absent)).toEqual(own);
    expect(applyManualAttendanceRowStatus(admin, absent).status).toBe(absent);
    expect(buildManualAttendanceSaveEntries([{ ...own, status: absent }])).toEqual([]);
  });

  it('keeps staff on holiday out of bulk marks and withdraws a mistaken holiday mark', () => {
    const [working, away, saved] = mapManualAttendanceDayResponseToRows({
      isHoliday: true,
      holidayName: 'Local festival',
      captureMode: 'manual_status',
      items: [
        { employeeId: 'working', status: TAKE_ATTENDANCE_STATUS.NotMarked },
        { employeeId: 'away', status: TAKE_ATTENDANCE_STATUS.NotMarked, isHoliday: true },
        {
          employeeId: 'saved',
          status: TAKE_ATTENDANCE_STATUS.Present,
          isHoliday: true,
          hasSavedAttendance: true,
          requiresExplicitPunchEdit: true,
          holidayWorkReason: 'Exam duty',
        },
      ],
    });
    const { Present, Absent } = MANUAL_ATTENDANCE_UI_STATUS;
    expect(working.isHoliday).toBe(false);
    expect(
      applyManualAttendanceBulkStatus([working, away, saved], Absent).map((row) => row.status)
    ).toEqual([Absent, away.status, Present]);
    expect(applyManualAttendanceRowStatus(away, Absent)).toEqual(away);
    expect(
      buildManualAttendanceSaveEntries([applyManualAttendanceRowStatus(saved, Absent)])[0]
    ).toMatchObject({ statusWire: 'ABSENT', holidayWorkReason: 'Exam duty' });
    // A mark saved before the day became a holiday sends its status with the first reason.
    const earlier = { ...saved, savedHolidayWorkReason: '' };
    expect(buildManualAttendanceSaveEntries([earlier])[0]).toHaveProperty('statusWire', 'PRESENT');
    expect(buildManualAttendanceSaveEntries([saved])[0]).not.toHaveProperty('statusWire');
  });

  it.each([
    { hasCurrentData: true, isFetching: false, allowed: true },
    { hasCurrentData: false, isFetching: true, allowed: false },
  ])(
    'gates actions when current date data is available: $hasCurrentData',
    ({ hasCurrentData, isFetching, allowed }) => {
      expect(
        canMutateManualAttendanceDay({
          hasDate: true,
          hasCurrentData,
          isLoading: false,
          isFetching,
          isError: false,
        })
      ).toBe(allowed);
    }
  );

  it.each(['Present', 'HalfDay', 'Absent', 'OnLeave'] as const)(
    'maps numeric %s to UI status',
    (key) => {
      expect(mapTakeAttendanceStatusToUi(TAKE_ATTENDANCE_STATUS[key])).toBe(
        MANUAL_ATTENDANCE_UI_STATUS[key]
      );
    }
  );

  it('maps unknown status to pending', () => {
    expect(mapTakeAttendanceStatusToUi(undefined)).toBe(MANUAL_ATTENDANCE_UI_STATUS.Pending);
    expect(mapTakeAttendanceStatusToUi(999)).toBe(MANUAL_ATTENDANCE_UI_STATUS.Pending);
  });

  it('maps a refetched backend half-day row into clean grid state after save', () => {
    const rows = mapManualAttendanceDayResponseToRows({
      isDayLocked: false,
      captureMode: 'manual_with_time',
      items: [
        {
          employeeId: 'employee-1',
          fullName: 'Akshay Patel',
          employeeCode: 'EMP-1',
          inTime: '2026-06-04T08:35:00Z',
          outTime: '2026-06-04T17:30:00Z',
          shiftStartTime: '08:00:00',
          shiftEndTime: '17:30:00',
          status: TAKE_ATTENDANCE_STATUS.HalfDay,
          warnings: ['Auto-marked Half Day: late arrival exceeded grace time.'],
        },
      ],
    });

    expect(rows).toEqual([
      expect.objectContaining({
        id: 'employee-1',
        employeeId: 'employee-1',
        fullName: 'Akshay Patel',
        timeIn: '08:35',
        timeOut: '17:30',
        captureMode: 'manual_with_time',
        status: MANUAL_ATTENDANCE_UI_STATUS.HalfDay,
        warnings: ['Auto-marked Half Day: late arrival exceeded grace time.'],
      }),
    ]);
  });

  it('maps UI statuses to backend wire statuses', () => {
    expect(mapManualAttendanceStatusToWire(MANUAL_ATTENDANCE_UI_STATUS.Present)).toBe('PRESENT');
    expect(mapManualAttendanceStatusToWire(MANUAL_ATTENDANCE_UI_STATUS.HalfDay)).toBe('HALF_DAY');
    expect(mapManualAttendanceStatusToWire(MANUAL_ATTENDANCE_UI_STATUS.Absent)).toBe('ABSENT');
  });

  it('does not send pending rows to the save endpoint', () => {
    const entries = buildManualAttendanceSaveEntries([
      { employeeId: 'employee-1', status: MANUAL_ATTENDANCE_UI_STATUS.Present },
      { employeeId: 'employee-2', status: MANUAL_ATTENDANCE_UI_STATUS.Pending },
    ]);

    expect(entries).toEqual([
      {
        employeeId: 'employee-1',
        statusWire: 'PRESENT',
        inTime: null,
        outTime: null,
        remarks: '',
      },
    ]);
  });

  it('does not send unchanged on-leave rows to the save endpoint', () => {
    const entries = buildManualAttendanceSaveEntries([
      { employeeId: 'employee-1', status: MANUAL_ATTENDANCE_UI_STATUS.OnLeave },
    ]);

    expect(entries).toEqual([]);
  });

  it('maps on-leave rows to approved-leave source when source is omitted', () => {
    const rows = mapManualAttendanceDayResponseToRows({
      items: [
        {
          employeeId: 'employee-1',
          status: TAKE_ATTENDANCE_STATUS.OnLeave,
          isApprovedLeave: true,
        },
      ],
    });

    expect(rows[0]).toMatchObject({
      status: MANUAL_ATTENDANCE_UI_STATUS.OnLeave,
      source: 'approved_leave',
    });
  });

  it('sends editable rows with normal save wires', () => {
    const entries = buildManualAttendanceSaveEntries([
      { employeeId: 'employee-1', status: MANUAL_ATTENDANCE_UI_STATUS.Present },
    ]);

    expect(entries).toEqual([
      {
        employeeId: 'employee-1',
        statusWire: 'PRESENT',
        inTime: null,
        outTime: null,
        remarks: '',
      },
    ]);
  });

  it('preserves on-leave rows when applying a bulk status', () => {
    const rows = applyManualAttendanceBulkStatus(
      [
        { employeeId: 'employee-1', status: MANUAL_ATTENDANCE_UI_STATUS.OnLeave },
        { employeeId: 'employee-2', status: MANUAL_ATTENDANCE_UI_STATUS.Pending },
      ],
      MANUAL_ATTENDANCE_UI_STATUS.Absent
    );

    expect(rows).toEqual([
      { employeeId: 'employee-1', status: MANUAL_ATTENDANCE_UI_STATUS.OnLeave },
      {
        employeeId: 'employee-2',
        status: MANUAL_ATTENDANCE_UI_STATUS.Absent,
        savedStatus: MANUAL_ATTENDANCE_UI_STATUS.Pending,
      },
    ]);
  });

  it.each([
    MANUAL_ATTENDANCE_UI_STATUS.OnLeave,
    MANUAL_ATTENDANCE_UI_STATUS.Present,
    MANUAL_ATTENDANCE_UI_STATUS.HalfDay,
    MANUAL_ATTENDANCE_UI_STATUS.Absent,
  ])('keeps approved-leave %s rows unchanged when applying pending', (status) => {
    const row = applyManualAttendanceRowStatus(
      {
        employeeId: 'employee-1',
        status,
        isApprovedLeave: true,
      },
      MANUAL_ATTENDANCE_UI_STATUS.Pending
    );

    expect(row).toEqual({
      employeeId: 'employee-1',
      status,
      isApprovedLeave: true,
    });
  });

  it('allows an unsaved mark on an originally pending row to return to pending', () => {
    const row = applyManualAttendanceRowStatus(
      {
        employeeId: 'employee-1',
        status: MANUAL_ATTENDANCE_UI_STATUS.Present,
        savedStatus: MANUAL_ATTENDANCE_UI_STATUS.Pending,
      },
      MANUAL_ATTENDANCE_UI_STATUS.Pending
    );

    expect(row).toEqual({
      employeeId: 'employee-1',
      status: MANUAL_ATTENDANCE_UI_STATUS.Pending,
      savedStatus: MANUAL_ATTENDANCE_UI_STATUS.Pending,
    });
  });

  it('clears stale time values when time-based rows move to pending', () => {
    const row = applyManualAttendanceRowStatus(
      {
        employeeId: 'employee-1',
        status: MANUAL_ATTENDANCE_UI_STATUS.Present,
        savedStatus: MANUAL_ATTENDANCE_UI_STATUS.Pending,
        captureMode: 'manual_with_time',
        shiftStartTime: '09:00:00',
        shiftEndTime: '17:00:00',
        timeIn: '09:00',
        timeOut: '17:00',
      },
      MANUAL_ATTENDANCE_UI_STATUS.Pending
    );

    expect(row).toEqual(
      expect.objectContaining({
        status: MANUAL_ATTENDANCE_UI_STATUS.Pending,
        timeIn: '',
        timeOut: '',
      })
    );
  });

  it('fills full shift times when applying present to time-based rows', () => {
    const rows = applyManualAttendanceBulkStatus(
      [
        {
          employeeId: 'employee-1',
          status: MANUAL_ATTENDANCE_UI_STATUS.Pending,
          captureMode: 'manual_with_time',
          shiftStartTime: '09:00:00',
          shiftEndTime: '17:00:00',
        },
        {
          employeeId: 'employee-2',
          status: MANUAL_ATTENDANCE_UI_STATUS.Pending,
          captureMode: 'integrated',
          shiftStartTime: '08:30:00',
          shiftEndTime: '16:30:00',
        },
        {
          employeeId: 'employee-3',
          status: MANUAL_ATTENDANCE_UI_STATUS.Pending,
          captureMode: 'manual_status',
          shiftStartTime: '10:00:00',
          shiftEndTime: '18:00:00',
        },
      ],
      MANUAL_ATTENDANCE_UI_STATUS.Present
    );

    expect(rows).toEqual([
      expect.objectContaining({
        status: MANUAL_ATTENDANCE_UI_STATUS.Present,
        timeIn: '09:00',
        timeOut: '17:00',
      }),
      expect.objectContaining({
        status: MANUAL_ATTENDANCE_UI_STATUS.Present,
        timeIn: '08:30',
        timeOut: '16:30',
      }),
      expect.objectContaining({
        status: MANUAL_ATTENDANCE_UI_STATUS.Present,
        timeIn: '',
        timeOut: '',
      }),
    ]);
  });

  it('fills first-half shift times when applying half day to time-based rows', () => {
    const rows = applyManualAttendanceBulkStatus(
      [
        {
          employeeId: 'employee-1',
          status: MANUAL_ATTENDANCE_UI_STATUS.Pending,
          captureMode: 'manual_with_time',
          shiftStartTime: '09:00:00',
          shiftEndTime: '17:00:00',
        },
        {
          employeeId: 'employee-2',
          status: MANUAL_ATTENDANCE_UI_STATUS.Pending,
          captureMode: 'integrated',
          shiftStartTime: '08:30:00',
          shiftEndTime: '16:30:00',
        },
      ],
      MANUAL_ATTENDANCE_UI_STATUS.HalfDay
    );

    expect(rows).toEqual([
      expect.objectContaining({
        status: MANUAL_ATTENDANCE_UI_STATUS.HalfDay,
        timeIn: '09:00',
        timeOut: '13:00',
      }),
      expect.objectContaining({
        status: MANUAL_ATTENDANCE_UI_STATUS.HalfDay,
        timeIn: '08:30',
        timeOut: '12:30',
      }),
    ]);
  });

  it('does not auto-fill overnight or invalid shift ranges', () => {
    const rows = applyManualAttendanceBulkStatus(
      [
        {
          employeeId: 'employee-1',
          status: MANUAL_ATTENDANCE_UI_STATUS.Pending,
          captureMode: 'manual_with_time',
          shiftStartTime: '22:00:00',
          shiftEndTime: '06:00:00',
        },
        {
          employeeId: 'employee-2',
          status: MANUAL_ATTENDANCE_UI_STATUS.Pending,
          captureMode: 'integrated',
          shiftStartTime: '09:00:00',
          shiftEndTime: '09:00:00',
        },
      ],
      MANUAL_ATTENDANCE_UI_STATUS.HalfDay
    );

    expect(rows).toEqual([
      expect.objectContaining({
        status: MANUAL_ATTENDANCE_UI_STATUS.HalfDay,
        timeIn: '',
        timeOut: '',
      }),
      expect.objectContaining({
        status: MANUAL_ATTENDANCE_UI_STATUS.HalfDay,
        timeIn: '',
        timeOut: '',
      }),
    ]);
  });

  it('applies single-row status defaults and fills zero times for absent', () => {
    const present = applyManualAttendanceRowStatus(
      {
        employeeId: 'employee-1',
        status: MANUAL_ATTENDANCE_UI_STATUS.Pending,
        captureMode: 'manual_with_time',
        shiftStartTime: '09:00:00',
        shiftEndTime: '17:00:00',
      },
      MANUAL_ATTENDANCE_UI_STATUS.Present
    );
    const absent = applyManualAttendanceRowStatus(
      {
        ...present,
        status: MANUAL_ATTENDANCE_UI_STATUS.Present,
      },
      MANUAL_ATTENDANCE_UI_STATUS.Absent
    );

    expect(present).toMatchObject({ timeIn: '09:00', timeOut: '17:00' });
    expect(absent).toMatchObject({
      status: MANUAL_ATTENDANCE_UI_STATUS.Absent,
      timeIn: '00:00',
      timeOut: '00:00',
    });
  });

  it('sends zero attendance times for absent time-based rows', () => {
    const entries = buildManualAttendanceSaveEntries([
      {
        employeeId: 'employee-1',
        status: MANUAL_ATTENDANCE_UI_STATUS.Absent,
        captureMode: 'manual_with_time',
        timeIn: '00:00',
        timeOut: '00:00',
      },
    ]);

    expect(entries).toEqual([
      {
        employeeId: 'employee-1',
        statusWire: 'ABSENT',
        inTime: '00:00:00',
        outTime: '00:00:00',
        remarks: '',
      },
    ]);
  });

  it('normalizes dirty rows before save so valid shift times are present', () => {
    const rows = normalizeManualAttendanceRowsForSave([
      {
        employeeId: 'employee-1',
        status: MANUAL_ATTENDANCE_UI_STATUS.Present,
        captureMode: 'manual_with_time' as const,
        shiftStartTime: '09:00:00',
        shiftEndTime: '17:00:00',
        timeIn: '',
        timeOut: '',
      },
      {
        employeeId: 'employee-2',
        status: MANUAL_ATTENDANCE_UI_STATUS.HalfDay,
        captureMode: 'integrated' as const,
        shiftStartTime: '08:30:00',
        shiftEndTime: '16:30:00',
        timeIn: '',
        timeOut: '',
      },
      {
        employeeId: 'employee-3',
        status: MANUAL_ATTENDANCE_UI_STATUS.Absent,
        captureMode: 'manual_with_time' as const,
        shiftStartTime: '09:00:00',
        shiftEndTime: '17:00:00',
        timeIn: '',
        timeOut: '',
      },
    ]);

    expect(rows).toEqual([
      expect.objectContaining({ timeIn: '09:00', timeOut: '17:00' }),
      expect.objectContaining({ timeIn: '08:30', timeOut: '12:30' }),
      expect.objectContaining({ timeIn: '00:00', timeOut: '00:00' }),
    ]);
    expect(getTimeBasedAttendanceTimeIssues(rows)).toEqual([]);
  });

  it('preserves manually edited present and half-day times during save normalization', () => {
    const rows = normalizeManualAttendanceRowsForSave([
      {
        employeeId: 'employee-1',
        status: MANUAL_ATTENDANCE_UI_STATUS.Present,
        captureMode: 'manual_with_time' as const,
        shiftStartTime: '09:00:00',
        shiftEndTime: '17:00:00',
        timeIn: '09:15',
        timeOut: '16:45',
      },
      {
        employeeId: 'employee-2',
        status: MANUAL_ATTENDANCE_UI_STATUS.HalfDay,
        captureMode: 'integrated' as const,
        shiftStartTime: '08:30:00',
        shiftEndTime: '16:30:00',
        timeIn: '10:00',
        timeOut: '13:00',
      },
    ]);

    expect(rows).toEqual([
      expect.objectContaining({ timeIn: '09:15', timeOut: '16:45' }),
      expect.objectContaining({ timeIn: '10:00', timeOut: '13:00' }),
    ]);
  });

  it('restores deliberate times when toggling away from and back to a status', () => {
    const halfDay = {
      employeeId: 'employee-1',
      status: MANUAL_ATTENDANCE_UI_STATUS.HalfDay,
      captureMode: 'manual_with_time' as const,
      shiftStartTime: '07:00:00',
      shiftEndTime: '17:30:00',
      timeIn: '07:00',
      timeOut: '12:01',
    };

    const present = applyManualAttendanceRowStatus(halfDay, MANUAL_ATTENDANCE_UI_STATUS.Present);
    const restoredHalfDay = applyManualAttendanceRowStatus(
      present,
      MANUAL_ATTENDANCE_UI_STATUS.HalfDay
    );

    expect(present).toMatchObject({
      status: MANUAL_ATTENDANCE_UI_STATUS.Present,
      timeIn: '07:00',
      timeOut: '17:30',
    });
    expect(restoredHalfDay).toMatchObject({
      status: MANUAL_ATTENDANCE_UI_STATUS.HalfDay,
      timeIn: '07:00',
      timeOut: '12:01',
    });
  });

  it('preserves the loaded approved-leave snapshot on an attempted override and reset', () => {
    const originalRows = mapManualAttendanceDayResponseToRows({
      items: [
        {
          employeeId: 'employee-on-leave',
          status: TAKE_ATTENDANCE_STATUS.OnLeave,
          isApprovedLeave: true,
          approvedLeaveLabel: 'On Leave',
        },
      ],
    });
    const overriddenRows = originalRows.map((row) =>
      applyManualAttendanceRowStatus(row, MANUAL_ATTENDANCE_UI_STATUS.Present)
    );

    expect(overriddenRows[0]).toEqual(originalRows[0]);
    expect(restoreManualAttendanceRows(originalRows)[0]).toMatchObject({
      status: MANUAL_ATTENDANCE_UI_STATUS.OnLeave,
      isApprovedLeave: true,
      approvedLeaveLabel: 'On Leave',
    });
  });

  it('fills only the missing side when save-normalizing partial manual time edits', () => {
    const rows = normalizeManualAttendanceRowsForSave([
      {
        employeeId: 'employee-1',
        status: MANUAL_ATTENDANCE_UI_STATUS.Present,
        captureMode: 'manual_with_time' as const,
        shiftStartTime: '09:00:00',
        shiftEndTime: '17:00:00',
        timeIn: '09:20',
        timeOut: '',
      },
      {
        employeeId: 'employee-2',
        status: MANUAL_ATTENDANCE_UI_STATUS.HalfDay,
        captureMode: 'integrated' as const,
        shiftStartTime: '08:30:00',
        shiftEndTime: '16:30:00',
        timeIn: '',
        timeOut: '13:15',
      },
    ]);

    expect(rows).toEqual([
      expect.objectContaining({ timeIn: '09:20', timeOut: '17:00' }),
      expect.objectContaining({ timeIn: '08:30', timeOut: '13:15' }),
    ]);
  });

  it.each([
    MANUAL_ATTENDANCE_UI_STATUS.Present,
    MANUAL_ATTENDANCE_UI_STATUS.HalfDay,
    MANUAL_ATTENDANCE_UI_STATUS.Absent,
    MANUAL_ATTENDANCE_UI_STATUS.Pending,
  ])(
    'rejects an approved-leave override to %s without dirtying or submitting the row',
    (status) => {
      const original = {
        employeeId: 'employee-1',
        status: MANUAL_ATTENDANCE_UI_STATUS.OnLeave,
        isApprovedLeave: true,
        warnings: ['Existing warning'],
      };
      const row = applyManualAttendanceRowStatus(original, status);
      expect(row).toBe(original);
      expect(getDirtyManualAttendanceRows([row], [original])).toEqual([]);
      expect(buildManualAttendanceSaveEntries([row])).toEqual([]);
      expect(getManualAttendanceStatusDisabledReason(row, status)).toBe(APPROVED_LEAVE_EDIT_REASON);
    }
  );

  it.each([
    TAKE_ATTENDANCE_STATUS.Present,
    TAKE_ATTENDANCE_STATUS.Absent,
    TAKE_ATTENDANCE_STATUS.HalfDay,
  ])('blocks persisted status %s from silently becoming an unsavable pending draft', (status) => {
    const [original] = mapManualAttendanceDayResponseToRows({
      items: [{ employeeId: 'employee-1', status, captureMode: 'manual_status' }],
    });
    const row = applyManualAttendanceRowStatus(original, MANUAL_ATTENDANCE_UI_STATUS.Pending);
    expect(row).toBe(original);
    expect(getDirtyManualAttendanceRows([row], [original])).toEqual([]);
    expect(
      getManualAttendanceStatusDisabledReason(row, MANUAL_ATTENDANCE_UI_STATUS.Pending)
    ).toContain('Saved attendance');
  });

  it('retains valid staff edits when bulk status skips approved leave even with a recorded status', () => {
    const originals = mapManualAttendanceDayResponseToRows({
      items: [
        { employeeId: 'on-leave', status: TAKE_ATTENDANCE_STATUS.Present, isApprovedLeave: true },
        {
          employeeId: 'editable',
          status: TAKE_ATTENDANCE_STATUS.NotMarked,
          captureMode: 'manual_status',
        },
      ],
    });
    const rows = applyManualAttendanceBulkStatus(originals, MANUAL_ATTENDANCE_UI_STATUS.Absent);
    expect(rows[0]).toBe(originals[0]);
    expect(buildManualAttendanceSaveEntries(getDirtyManualAttendanceRows(rows, originals))).toEqual(
      [{ employeeId: 'editable', statusWire: 'ABSENT', inTime: null, outTime: null, remarks: '' }]
    );
    expect(
      isManualAttendanceBulkStatusDisabled([originals[0]], MANUAL_ATTENDANCE_UI_STATUS.Absent, {})
    ).toBe(true);
  });

  it('restores an originally pending status after marking, and treats the next saved response as persisted', () => {
    const [original] = mapManualAttendanceDayResponseToRows({
      items: [
        {
          employeeId: 'employee-1',
          status: TAKE_ATTENDANCE_STATUS.NotMarked,
          captureMode: 'manual_status',
        },
      ],
    });
    const present = applyManualAttendanceRowStatus(original, MANUAL_ATTENDANCE_UI_STATUS.Present);
    const pending = applyManualAttendanceRowStatus(present, MANUAL_ATTENDANCE_UI_STATUS.Pending);
    expect(getDirtyManualAttendanceRows([pending], [original])).toEqual([]);
    const [saved] = mapManualAttendanceDayResponseToRows({
      items: [
        {
          employeeId: 'employee-1',
          status: TAKE_ATTENDANCE_STATUS.Present,
          captureMode: 'manual_status',
        },
      ],
    });
    expect(applyManualAttendanceRowStatus(saved, MANUAL_ATTENDANCE_UI_STATUS.Pending)).toBe(saved);
  });

  it('sends explicit punch intent for new timed rows when canonical writing is enabled', () => {
    const [timed, statusOnly] = mapManualAttendanceDayResponseToRows({
      items: [
        { employeeId: 'timed', status: TAKE_ATTENDANCE_STATUS.NotMarked, captureMode: 'manual_with_time' },
        { employeeId: 'status-only', status: TAKE_ATTENDANCE_STATUS.NotMarked, captureMode: 'manual_status' },
      ],
    });

    const present = applyManualAttendanceRowStatus(timed, MANUAL_ATTENDANCE_UI_STATUS.Present);
    expect(buildManualAttendanceSaveEntries([{ ...present, timeIn: '09:05:30' }])).toEqual([
      {
        employeeId: 'timed',
        statusWire: 'PRESENT',
        inPunchEdit: { operation: 'replace', value: '09:05:30' },
        outPunchEdit: { operation: 'keep' },
        remarks: '',
      },
    ]);
    expect(statusOnly.requiresExplicitPunchEdit).toBeUndefined();
  });

  it('preserves an existing ordinary timed row during a remarks edit', () => {
    const [row] = mapManualAttendanceDayResponseToRows({
      items: [{
        employeeId: 'timed', status: TAKE_ATTENDANCE_STATUS.Present,
        captureMode: 'manual_with_time', hasSavedAttendance: true,
        inTime: '2026-10-01T09:00:17.123456+05:30',
      }],
    });
    const dirty = normalizeManualAttendanceRowsForSave([{ ...row, remarks: 'Ordinary remarks' }]);
    expect(getTimeBasedAttendanceTimeIssues(dirty)).toEqual([]);
    expect(buildManualAttendanceSaveEntries(dirty)).toEqual([{
      employeeId: 'timed',
      inPunchEdit: { operation: 'keep' },
      outPunchEdit: { operation: 'keep' },
      remarks: 'Ordinary remarks',
    }]);
  });

  it('strips times from manual status rows before saving', () => {
    const entries = buildManualAttendanceSaveEntries([
      {
        employeeId: 'employee-1',
        status: MANUAL_ATTENDANCE_UI_STATUS.Present,
        captureMode: 'manual_status',
        timeIn: '09:00',
        timeOut: '17:00',
      },
      {
        employeeId: 'employee-2',
        status: MANUAL_ATTENDANCE_UI_STATUS.Present,
        captureMode: 'manual_with_time',
        timeIn: '09:00',
        timeOut: '17:00',
      },
    ]);

    expect(entries).toEqual([
      {
        employeeId: 'employee-1',
        statusWire: 'PRESENT',
        inTime: null,
        outTime: null,
        remarks: '',
      },
      {
        employeeId: 'employee-2',
        statusWire: 'PRESENT',
        inTime: '09:00:00',
        outTime: '17:00:00',
        remarks: '',
      },
    ]);
  });

  it('reports time-based present and half-day rows missing shift or attendance times', () => {
    const issues = getTimeBasedAttendanceTimeIssues([
      {
        employeeId: 'employee-1',
        status: MANUAL_ATTENDANCE_UI_STATUS.Present,
        captureMode: 'manual_with_time',
        shiftStartTime: '09:00:00',
        shiftEndTime: '17:00:00',
        timeIn: '',
        timeOut: '',
      },
      {
        employeeId: 'employee-2',
        status: MANUAL_ATTENDANCE_UI_STATUS.HalfDay,
        captureMode: 'integrated',
        shiftStartTime: '17:00:00',
        shiftEndTime: '17:00:00',
        timeIn: '',
        timeOut: '',
      },
      {
        employeeId: 'employee-3',
        status: MANUAL_ATTENDANCE_UI_STATUS.Present,
        captureMode: 'manual_status',
      },
      {
        employeeId: 'employee-4',
        status: MANUAL_ATTENDANCE_UI_STATUS.Absent,
        captureMode: 'manual_with_time',
      },
      {
        employeeId: 'employee-5',
        status: MANUAL_ATTENDANCE_UI_STATUS.Present,
        captureMode: 'integrated',
        shiftStartTime: '09:00:00',
        shiftEndTime: '17:00:00',
        timeIn: '09:00',
        timeOut: '17:00',
      },
    ]);

    expect(issues).toHaveLength(2);
    expect(issues[0]).toMatchObject({
      missingShiftTime: false,
      invalidShiftTime: false,
      missingAttendanceTime: true,
    });
    expect(issues[1]).toMatchObject({
      missingShiftTime: false,
      invalidShiftTime: true,
      missingAttendanceTime: true,
    });
  });

  it('rejects impossible clock values from shift and attendance time inputs', () => {
    expect(toAttendanceTableTimeValue('25:00:00')).toBe('');
    expect(toAttendanceTableTimeValue('09:99:00')).toBe('');
    expect(toAttendanceWireTime('17:60')).toBeNull();
    expect(toAttendanceWireTime('24:00:00')).toBeNull();
    expect(toAttendanceWireTime('23:59:59')).toBe('23:59:00');
  });

  it('does not auto-fill present times when shift clock values are impossible', () => {
    const row = applyManualAttendanceRowStatus(
      {
        employeeId: 'employee-1',
        status: MANUAL_ATTENDANCE_UI_STATUS.Pending,
        captureMode: 'manual_with_time',
        shiftStartTime: '25:00:00',
        shiftEndTime: '26:00:00',
      },
      MANUAL_ATTENDANCE_UI_STATUS.Present
    );

    expect(row).toEqual(
      expect.objectContaining({
        status: MANUAL_ATTENDANCE_UI_STATUS.Present,
        timeIn: '',
        timeOut: '',
      })
    );
    expect(getTimeBasedAttendanceTimeIssues([row])).toEqual([
      expect.objectContaining({
        missingShiftTime: true,
        invalidShiftTime: false,
        missingAttendanceTime: true,
      }),
    ]);
  });

  it('returns only dirty manual attendance rows before saving', () => {
    const originalRows = [
      {
        employeeId: 'employee-1',
        status: MANUAL_ATTENDANCE_UI_STATUS.Present,
        remarks: '',
        timeIn: '09:00',
        timeOut: '17:00',
      },
      {
        employeeId: 'employee-2',
        status: MANUAL_ATTENDANCE_UI_STATUS.Absent,
        remarks: 'Sick',
      },
    ];

    const dirtyRows = getDirtyManualAttendanceRows(
      [
        { ...originalRows[0] },
        { ...originalRows[1], remarks: 'Personal work' },
        { employeeId: 'employee-3', status: MANUAL_ATTENDANCE_UI_STATUS.Present },
      ],
      originalRows
    );

    expect(dirtyRows.map((row) => row.employeeId)).toEqual(['employee-2', 'employee-3']);
  });

  it('builds save entries from dirty rows only and ignores unchanged invalid page rows', () => {
    const originalRows = [
      {
        employeeId: 'employee-1',
        status: MANUAL_ATTENDANCE_UI_STATUS.Present,
        captureMode: 'manual_with_time' as const,
        shiftStartTime: '09:00:00',
        shiftEndTime: '17:00:00',
        timeIn: '',
        timeOut: '',
      },
      {
        employeeId: 'employee-2',
        status: MANUAL_ATTENDANCE_UI_STATUS.Absent,
        captureMode: 'manual_status' as const,
        remarks: '',
      },
    ];

    const dirtyRows = getDirtyManualAttendanceRows(
      [{ ...originalRows[0] }, { ...originalRows[1], remarks: 'Out' }],
      originalRows
    );

    expect(getTimeBasedAttendanceTimeIssues(dirtyRows)).toEqual([]);
    expect(buildManualAttendanceSaveEntries(dirtyRows)).toEqual([
      {
        employeeId: 'employee-2',
        statusWire: 'ABSENT',
        inTime: null,
        outTime: null,
        remarks: 'Out',
      },
    ]);
  });

  it('includes outside-academic-year in bulk status disabled checks', () => {
    const rows = [{ employeeId: 'employee-1', status: MANUAL_ATTENDANCE_UI_STATUS.Pending }];

    expect(
      isManualAttendanceBulkStatusDisabled(rows, MANUAL_ATTENDANCE_UI_STATUS.Present, {
        isOutsideAcademicYear: true,
      })
    ).toBe(true);
    expect(
      isManualAttendanceBulkStatusDisabled(rows, MANUAL_ATTENDANCE_UI_STATUS.Present, {
        isOutsideAcademicYear: false,
      })
    ).toBe(false);
  });

  it('exposes status filter options for locked read-only attendance tables', () => {
    expect(MANUAL_ATTENDANCE_STATUS_FILTER_OPTIONS).toEqual([
      { label: 'Present', value: MANUAL_ATTENDANCE_UI_STATUS.Present },
      { label: 'Half Day', value: MANUAL_ATTENDANCE_UI_STATUS.HalfDay },
      { label: 'Absent', value: MANUAL_ATTENDANCE_UI_STATUS.Absent },
      { label: 'On Leave', value: MANUAL_ATTENDANCE_UI_STATUS.OnLeave },
      { label: 'Pending', value: MANUAL_ATTENDANCE_UI_STATUS.Pending },
    ]);
  });

  it('keeps a mark the policy protects, except its remarks', () => {
    const [saved] = mapManualAttendanceDayResponseToRows({
      items: [
        { employeeId: 'e1', status: 1, hasSavedAttendance: true, manualCorrectionBlocked: true },
      ],
    });
    const absent = MANUAL_ATTENDANCE_UI_STATUS.Absent;
    expect(getManualAttendanceStatusDisabledReason(saved, absent)).toBe(
      MANUAL_CORRECTION_BLOCKED_REASON
    );
    expect(applyManualAttendanceBulkStatus([saved], absent)).toEqual([saved]);
    expect(isManualAttendanceBulkStatusDisabled([saved], absent, {})).toBe(true);
    // Another person saved the mark while this draft was open.
    const open = { ...saved, status: MANUAL_ATTENDANCE_UI_STATUS.Pending };
    const [kept] = reapplyManualAttendanceDraft(
      [saved],
      [{ ...open, status: absent, remarks: 'Side gate' }],
      [open]
    );
    expect(kept).toMatchObject({ status: saved.status, remarks: 'Side gate' });
    expect(buildManualAttendanceSaveEntries([kept])).toEqual([
      {
        employeeId: 'e1',
        inPunchEdit: { operation: 'keep' },
        outPunchEdit: { operation: 'keep' },
        remarks: 'Side gate',
      },
    ]);
  });
});
