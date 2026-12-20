import type { PayslipAttendanceEdit, PayslipPunchOperation, PayslipCorrectionAttendance } from 'src/redux/hr/payslip-api';

import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';

dayjs.extend(utc);

export type CorrectionAttendanceDraft = Omit<PayslipCorrectionAttendance, 'timeIn' | 'timeOut'> & {
  timeIn: string;
  timeOut: string;
  inOperation?: PayslipPunchOperation;
  outOperation?: PayslipPunchOperation;
};

const clock = (value: string | null) => value ? dayjs(value).utc().format('HH:mm') : '';

export function correctionAttendanceDraft(records: PayslipCorrectionAttendance[]): CorrectionAttendanceDraft[] {
  return records.filter((record) => record.recordPresent !== false || record.hasApprovedHalfDay)
    .map((record) => ({ ...record, timeIn: record.schoolLocalTimeIn ?? clock(record.timeIn), timeOut: record.schoolLocalTimeOut ?? clock(record.timeOut) }));
}

export function frozenCorrectionAttendanceEdits(
  drafts: CorrectionAttendanceDraft[], recorded: PayslipCorrectionAttendance[]
): PayslipAttendanceEdit[] {
  const original = new Map(recorded.map((record) => [record.date, record]));
  return drafts.flatMap<PayslipAttendanceEdit>((draft) => {
    const saved = original.get(draft.date);
    const protectedDate = saved?.requiresExplicitPunchEdit || saved?.hasApprovedHalfDay;
    if (draft.attendanceReadOnly) {
      if (!protectedDate || !saved) return [];
      return [{
        date: saved.date,
        status: saved.recordPresent === false ? null : saved.status,
        recordPresent: saved.recordPresent !== false,
        inPunchEdit: { operation: 'keep' },
        outPunchEdit: { operation: 'keep' },
      }];
    }
    const inOperation = draft.inOperation ?? 'keep';
    const outOperation = draft.outOperation ?? 'keep';
    if (!protectedDate && saved?.recordPresent && draft.status === saved.status &&
      inOperation === 'keep' && outOperation === 'keep')
      return [];
    return [{
      date: draft.date,
      status: draft.status,
      recordPresent: true,
      inPunchEdit: { operation: inOperation, ...(inOperation === 'replace' && { value: draft.timeIn.trim() }) },
      outPunchEdit: { operation: outOperation, ...(outOperation === 'replace' && { value: draft.timeOut.trim() }) },
    }];
  });
}

export function correctionAttendancePayload(drafts: CorrectionAttendanceDraft[], recorded: PayslipCorrectionAttendance[]): PayslipCorrectionAttendance[] {
  const source = new Map(recorded.map((record) => [record.date, record]));
  return drafts.map((draft) => {
    const original = source.get(draft.date);
    const timestamp = (value: string, previous: string | null | undefined) =>
      value === clock(previous ?? null) ? previous ?? null : value ? `${draft.date}T${value}:00Z` : null;
    return { date: draft.date, status: draft.status,
      timeIn: timestamp(draft.timeIn, original?.timeIn), timeOut: timestamp(draft.timeOut, original?.timeOut) };
  });
}
