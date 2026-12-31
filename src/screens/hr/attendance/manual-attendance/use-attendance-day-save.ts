import type { Dayjs } from 'dayjs';

import { useRef, useState } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { useSaveDayAttendanceMutation } from 'src/redux/hr/attendanceApi';
import { attendanceSetupMessage } from 'src/screens/hr/recovery/hr-failure';

import { buildManualAttendanceSaveEntries } from './status-mapper';

import type { ManualAttendanceSaveRow, ManualAttendanceApiDayResponse } from './status-mapper';

type SaveDayOptions = {
  date: Dayjs;
  rows: ManualAttendanceSaveRow[];
  selfEditReason?: string;
  reload: () => Promise<ManualAttendanceApiDayResponse>;
  apply: (day: ManualAttendanceApiDayResponse) => void;
  refreshDraft: () => Promise<void>;
};

export function useAttendanceDaySave() {
  const [write] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useSaveDayAttendanceMutation,
    popupConfig: { error: false },
  });
  const [isUpdating, setUpdating] = useState(false);
  const pending = useRef(false);

  const saveDay = async ({ date, rows, selfEditReason, reload, apply, refreshDraft }: SaveDayOptions): Promise<boolean> => {
    if (pending.current) return false;
    const entries = buildManualAttendanceSaveEntries(rows);
    const own = rows.find((row) => row.isOwnAttendance);
    const reason = own ? selfEditReason?.trim() : undefined;
    if (own && (!own.canEditOwnAttendance || !reason || reason.length > 256)) {
      shikshaMitraToast.error({
        message: own.canEditOwnAttendance
          ? 'Enter a reason of up to 256 characters for changing your attendance.'
          : 'Ask another authorized staff member to record your attendance.',
      });
      return false;
    }
    pending.current = true;
    setUpdating(true);
    try {
      if (entries.length) {
        try {
          await write({
            attendanceDate: date.format('YYYY-MM-DD'),
            entries,
            ...(reason && { selfEditReason: reason }),
          }).unwrap();
        } catch (error) {
          const { errorCode } = parseApiProblemDetail(error);
          if (errorCode === 'HR:Attendance:TakeAttendanceEditorRefreshRequired') {
            try {
              await refreshDraft();
              shikshaMitraToast.warning({
                message: 'Attendance changed while you were editing. Review your draft against the refreshed day before saving.',
              });
            } catch {
              shikshaMitraToast.error({
                message: 'The day could not be refreshed. Your draft is still open.',
              });
            }
            return false;
          }
          let message = attendanceSetupMessage(errorCode);
          if (errorCode === 'HR:Attendance:WritesPaused') {
            message = 'Attendance and leave writes are paused for this school.';
          }
          if (errorCode === 'HR:Attendance:020326') {
            message =
              'The attendance policy does not allow changing saved marks by hand. Undo those changes, then save again.';
          }
          if (errorCode === 'HR:Attendance:AvailabilityUnavailable') {
            message = 'The school’s HR availability could not be verified. Try again shortly.';
          }
          shikshaMitraToast.error({
            message: message ?? 'Attendance could not be confirmed. Check your changes before trying again.',
          });
          return false;
        }
      }
      // A failed read after a committed write must never prompt a second save or allow a lock.
      let refreshed: ManualAttendanceApiDayResponse;
      try {
        refreshed = await reload();
      } catch {
        shikshaMitraToast.warning({
          message: entries.length
            ? 'Attendance was saved, but the updated day could not be loaded. Retry loading attendance.'
            : 'Attendance could not be loaded. Retry loading attendance.',
        });
        return false;
      }
      apply(refreshed);
      if (entries.length) {
        shikshaMitraToast.success({
          message: `Attendance updated successfully for ${date.format('DD-MM-YYYY')}`,
        });
      } else {
        shikshaMitraToast.info({ message: 'No attendance changes to save.' });
      }
      return true;
    } finally {
      pending.current = false;
      setUpdating(false);
    }
  };
  return { saveDay, isUpdating };
}
