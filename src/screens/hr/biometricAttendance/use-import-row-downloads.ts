import type { AttendanceImportItem } from 'src/redux/hr/attendanceImportApi';

import { useRef, useState, useCallback } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import {
  useDownloadAttendanceImportFileMutation,
  useDownloadAttendanceImportErrorReportMutation,
} from 'src/redux/hr/attendanceImportApi';

import {
  downloadAttendanceImportBlob,
  buildAttendanceImportDownloadFileName,
  buildAttendanceImportErrorReportFileName,
} from './attendance-import-download-utils';

export function useImportRowDownloads() {
  const [downloadAttendanceImportFile] = useQueryAndMutation({
    type: 'mutation',
    popupConfig: { error: false },
    currentQueryAndMutation: useDownloadAttendanceImportFileMutation,
  });
  const [downloadAttendanceImportErrorReport] = useQueryAndMutation({
    type: 'mutation',
    popupConfig: { error: false },
    currentQueryAndMutation: useDownloadAttendanceImportErrorReportMutation,
  });
  const active = useRef(new Set<string>());
  const [downloadingRows, setDownloadingRows] = useState<ReadonlySet<string>>(new Set());

  const download = useCallback(
    async (row: AttendanceImportItem, kind: 'file' | 'error') => {
      const isFile = kind === 'file';
      const allowed = isFile ? row.canDownloadFile : row.hasFullBatchScope && row.invalidRows > 0;
      if (!allowed || active.current.has(row.id)) return;

      active.current.add(row.id);
      setDownloadingRows(new Set(active.current));
      const request = isFile ? downloadAttendanceImportFile : downloadAttendanceImportErrorReport;
      try {
        await downloadAttendanceImportBlob({
          row,
          download: async ({ id }) => request({ importId: id }).unwrap(),
          getFileName: isFile
            ? buildAttendanceImportDownloadFileName
            : buildAttendanceImportErrorReportFileName,
          onError: () =>
            shikshaMitraToast.error({
              message: isFile
                ? 'Failed to download attendance import file. Please try again.'
                : 'Failed to download attendance error report. Please try again.',
            }),
        });
      } finally {
        active.current.delete(row.id);
        setDownloadingRows(new Set(active.current));
      }
    },
    [downloadAttendanceImportFile, downloadAttendanceImportErrorReport]
  );

  return { downloadingRows, download };
}
