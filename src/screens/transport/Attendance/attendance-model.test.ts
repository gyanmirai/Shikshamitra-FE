import type { AttendanceRider } from 'src/redux/transport/attendance-api';

import { it, expect, describe } from 'vitest';

import { riderStatus, attendanceCounts, attendanceRowActions } from './attendance-model';

const rider: AttendanceRider = {
  memberId: 'student-1',
  name: 'Student One',
  className: null,
  divisionName: null,
  boardingStopId: 'board-stop',
  dropStopId: 'drop-stop',
  boardedAt: null,
  droppedAt: null,
  didNotRideReason: null,
  lastMarkedAt: null,
};

const boardedAt = '2026-12-18T07:05:00+05:30';
const droppedAt = '2026-12-18T08:00:00+05:30';

describe('Transport attendance row actions', () => {
  it('keeps both attendance actions while the boarding outcome changes', () => {
    const before = attendanceRowActions(rider, true);
    const boarded = attendanceRowActions({ ...rider, boardedAt }, true);
    const absent = attendanceRowActions({ ...rider, didNotRideReason: 'On leave' }, true);

    expect(before.map((action) => action.id)).toEqual(['attendance-primary', 'attendance-absent']);
    expect(boarded.map((action) => action.id)).toEqual(before.map((action) => action.id));
    expect(absent.map((action) => action.id)).toEqual(before.map((action) => action.id));
    expect(before.map((action) => action.mark)).toEqual(['Board', 'DidNotRide']);
    expect(boarded[0].mark).toBe('UndoBoarding');
    expect(boarded[1].disabledReason).toContain('after boarding');
    expect(absent[0].mark).toBe('UndoDidNotRide');
    expect(absent[1].disabledReason).toContain('already marked absent');
  });

  it('only permits drop-off after boarding and requires undoing drop-off before boarding', () => {
    const pending = attendanceRowActions(rider, false);
    const boarded = attendanceRowActions({ ...rider, boardedAt }, false);
    const dropped = attendanceRowActions({ ...rider, boardedAt, droppedAt }, false);
    const boardingAfterDrop = attendanceRowActions({ ...rider, boardedAt, droppedAt }, true);

    expect(pending[0]).toMatchObject({
      mark: 'DropOff',
      disabledReason: 'Mark boarding before drop-off.',
    });
    expect(boarded[0].mark).toBe('DropOff');
    expect(boarded[0].disabledReason).toBeUndefined();
    expect(boarded[1].disabledReason).toBeDefined();
    expect(dropped[0].mark).toBe('UndoDropOff');
    expect(boardingAfterDrop[0]).toMatchObject({
      mark: 'UndoBoarding',
      disabledReason: 'Undo drop-off before undoing boarding.',
    });
  });

  it('uses actual absence records for Absent and ignores legacy flags', () => {
    const absent = { ...rider, didNotRideReason: 'On leave' };
    const flagged = { ...rider, flagReason: 'Check pickup' };

    expect(riderStatus(absent, true)).toBe('Absent');
    expect(riderStatus(flagged, true)).toBe('Unmarked');
    expect(attendanceRowActions(flagged, true).map((action) => action.mark)).toEqual([
      'Board',
      'DidNotRide',
    ]);
    expect(attendanceCounts([absent, flagged])).toMatchObject({ skipped: 1, unmarked: 1 });
    expect(attendanceCounts([absent, flagged])).not.toHaveProperty('flagged');
  });
});
