import type { AttendanceImportItem } from 'src/redux/hr/attendanceImportApi';

import { it, vi, expect, afterEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';

import { useImportRowDownloads } from './use-import-row-downloads';

const requests = vi.hoisted(() => ({ file: vi.fn(), report: vi.fn(), error: vi.fn() }));

vi.mock('src/redux/hr/attendanceImportApi', () => ({
  useDownloadAttendanceImportFileMutation: () => [requests.file],
  useDownloadAttendanceImportErrorReportMutation: () => [requests.report],
}));
vi.mock('src/redux/customQueryAndMutation', () => ({
  default: ({ currentQueryAndMutation }: { currentQueryAndMutation: () => unknown }) =>
    currentQueryAndMutation(),
}));
vi.mock('src/components/toast', () => ({ shikshaMitraToast: { error: requests.error } }));

const row = {
  id: 'batch-1',
  fileName: 'records.xlsx',
  canDownloadFile: true,
  hasFullBatchScope: true,
  invalidRows: 1,
} as AttendanceImportItem;

afterEach(() => {
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

it('checks the file and full-batch grants independently before each request', async () => {
  const { result } = renderHook(useImportRowDownloads);
  await act(async () => {
    await result.current.download({ ...row, canDownloadFile: false }, 'file');
    await result.current.download({ ...row, hasFullBatchScope: false }, 'error');
    await result.current.download({ ...row, invalidRows: 0 }, 'error');
  });
  expect(requests.file).not.toHaveBeenCalled();
  expect(requests.report).not.toHaveBeenCalled();
});

it('prevents overlapping downloads for a batch and allows retry after a failed request', async () => {
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  requests.file.mockReturnValue({ unwrap: async () => Promise.reject(new Error('offline')) });
  requests.report.mockReturnValue({ unwrap: async () => new Blob(['synthetic']) });
  const { result } = renderHook(useImportRowDownloads);

  await act(async () => {
    const pending = result.current.download(row, 'file');
    await result.current.download(row, 'error');
    await pending;
  });
  expect(requests.file).toHaveBeenCalledWith({ importId: row.id });
  expect(requests.report).not.toHaveBeenCalled();
  expect(requests.error).toHaveBeenCalledOnce();
  expect(result.current.downloadingRows.size).toBe(0);
  await act(() => result.current.download(row, 'error'));
  expect(requests.report).toHaveBeenCalledOnce();
  expect(click).toHaveBeenCalledOnce();
});
