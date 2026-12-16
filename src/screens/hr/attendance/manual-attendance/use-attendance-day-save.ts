import type { Dayjs } from 'dayjs';

import { useRef, useState } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { useSaveDayAttendanceMutation } from 'src/redux/hr/attendanceApi';

import { buildManualAttendanceSaveEntries } from './status-mapper';

import type { ManualAttendanceSaveRow, ManualAttendanceApiDayResponse } from './status-mapper';

type SaveDayOptions = {
  date: Dayjs;
  rows: ManualAttendanceSaveRow[];
  reload: () => Promise<ManualAttendanceApiDayResponse>;
  apply: (day: ManualAttendanceApiDayResponse) => void;
};

export function useAttendanceDaySave() {
  const [write] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useSaveDayAttendanceMutation,
    popupConfig: { error: false },
  });
  const [isUpdating, setUpdating] = useState(false);
  const pending = useRef(false);

  const saveDay = async ({ date, rows, reload, apply }: SaveDayOptions): Promise<boolean> => {
    if (pending.current) return false;
    const entries = buildManualAttendanceSaveEntries(rows);
    pending.current = true;
    setUpdating(true);
    try {
      if (entries.length) {
        try {
          await write({ attendanceDate: date.format('YYYY-MM-DD'), entries }).unwrap();
        } catch {
          shikshaMitraToast.error({
            message: 'Attendance could not be confirmed. Check your changes before trying again.',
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
