import type { RecordsReportJob } from 'src/redux/student/records/student-record-reports-api';

import { act, renderHook } from '@testing-library/react';
import { vi, it, expect, afterEach, beforeEach } from 'vitest';

import { useStudentReportHistory } from './use-student-report-history';

const mocks = vi.hoisted(() => ({
  download: vi.fn(),
  error: vi.fn(),
  jobs: vi.fn(),
  replace: vi.fn(),
  params: new URLSearchParams(),
  permissions: ['Students.Records.Reports.View', 'Students.Records.StudentList.View'],
  subject: 'first',
}));

vi.mock('next/navigation', () => ({
  usePathname: () => '/student/reports',
  useRouter: () => ({ replace: mocks.replace }),
  useSearchParams: () => mocks.params,
}));
vi.mock('react-redux', () => ({
  useSelector: (selector: (state: object) => unknown) =>
    selector({
      auth: {
        permissions: mocks.permissions.map((name) => ({ name, isGranted: true })),
        sessionContext: { tenantId: 'school' },
        user: { sub: mocks.subject },
      },
    }),
}));
vi.mock('src/redux/session-cache', () => ({
  getAuthSessionCacheRevision: () => 1,
  isAuthSessionOwnerCurrent: (_revision: number, owner: string) =>
    owner === `school:${mocks.subject}`,
}));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { error: mocks.error, success: vi.fn() },
}));
vi.mock('src/redux/student/records/student-record-reports-api', () => ({
  useGetRecordsReportJobsQuery: mocks.jobs,
  useCancelRecordsReportMutation: () => [vi.fn(), { isLoading: false }],
  useCreateRecordsReportMutation: () => [vi.fn(), { isLoading: false }],
  useDownloadRecordsReportMutation: () => [mocks.download, { isLoading: false }],
}));

const pdfJob: RecordsReportJob = {
  id: 'saved-job',
  reportType: 'AddressLabels',
  format: 'pdf',
  fileName: 'address-labels.pdf',
  status: 'Completed',
  creationTime: '2026-12-01T04:00:00Z',
  expiresAt: '2026-12-02T04:00:00Z',
  canDownload: true,
  request: { reportType: 'AddressLabels' },
};
const excelJob: RecordsReportJob = {
  ...pdfJob,
  id: 'excel-job',
  format: 'excel',
  fileName: 'address-labels.xlsx',
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.subject = 'first';
  mocks.permissions = ['Students.Records.Reports.View', 'Students.Records.StudentList.View'];
  mocks.params = new URLSearchParams();
  mocks.jobs.mockReturnValue({});
});

afterEach(() => vi.restoreAllMocks());

it('applies history criteria on the server using the selected page and resets the page on search', () => {
  mocks.params = new URLSearchParams(
    'view=history&type=AddressLabels&search=address&page=2&size=10&sort=rowCount&direction=desc'
  );
  const { result } = renderHook(useStudentReportHistory);

  expect(mocks.jobs).toHaveBeenCalledWith(
    {
      skipCount: 20,
      maxResultCount: 10,
      reportType: 'AddressLabels',
      search: 'address',
      sorting: 'rowCount desc',
      expectedSessionOwner: 'school:first',
    },
    expect.anything()
  );
  act(() => result.current.setSearch('missing label'));
  const [newUrl] = mocks.replace.mock.lastCall!;
  expect(Object.fromEntries(new URL(newUrl, 'https://test.invalid').searchParams)).toEqual({
    view: 'history',
    type: 'AddressLabels',
    search: 'missing label',
    size: '10',
    sort: 'rowCount',
    direction: 'desc',
  });

  act(() => result.current.setSort({ column: 'creationTime', direction: 'asc' }));
  const sortParams = new URL(mocks.replace.mock.lastCall![0], 'https://test.invalid').searchParams;
  expect(sortParams.get('sort')).toBe('creationTime');
  expect(sortParams.get('direction')).toBe('asc');
  expect(sortParams.get('page')).toBeNull();
  expect(sortParams.get('search')).toBe('address');
});

it('keeps the accepted job while the first page loads and uses the authoritative row when it arrives', () => {
  const recentJob = { ...pdfJob, status: 'Queued', canDownload: false } as const;
  const onHistoryLoaded = vi.fn();
  mocks.jobs.mockReturnValue({ isFetching: true });
  const { result, rerender } = renderHook(() =>
    useStudentReportHistory({ recentJob, onHistoryLoaded })
  );

  expect(result.current.rows).toEqual([recentJob]);
  expect(result.current.pendingCount).toBe(1);
  expect(onHistoryLoaded).not.toHaveBeenCalled();

  mocks.jobs.mockReturnValue({
    currentData: { items: [pdfJob], totalCount: 1 },
    isFetching: false,
  });
  rerender();
  expect(result.current.rows).toEqual([pdfJob]);
  expect(result.current.totalCount).toBe(1);
  expect(result.current.pendingCount).toBe(0);
  expect(onHistoryLoaded).toHaveBeenCalledOnce();
});

it('blocks a fresh preview after losing access to the original source report', () => {
  const { result, rerender } = renderHook(useStudentReportHistory);
  expect(result.current.actions(pdfJob).view).toBe(true);

  mocks.permissions = ['Students.Records.Reports.View'];
  rerender();
  expect(result.current.actions(pdfJob).view).toBe(false);
});

it('opens the saved PDF in a new tab without requesting an Excel download', () => {
  const file = new Blob(['pdf bytes'], { type: 'application/pdf' });
  mocks.download.mockReturnValue({ abort: vi.fn(), unwrap: () => Promise.resolve(file) });
  const open = vi.spyOn(window, 'open').mockReturnValue(null);
  const { result } = renderHook(useStudentReportHistory);

  act(() => {
    result.current.openPdf({ ...pdfJob, id: 'saved+job' });
  });
  expect(open).toHaveBeenCalledExactlyOnceWith(
    '/api/student-records-reports/saved%2Bjob/pdf',
    '_blank',
    'noopener,noreferrer'
  );
  expect(mocks.download).not.toHaveBeenCalled();
});

it('aborts Excel downloads and discards late bytes after the account changes', async () => {
  let resolveFile!: (file: Blob) => void;
  const filePromise = new Promise<Blob>((resolve) => {
    resolveFile = resolve;
  });
  const abort = vi.fn();
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  mocks.download.mockReturnValue({ abort, unwrap: () => filePromise });
  const { result, rerender } = renderHook(useStudentReportHistory);
  act(() => {
    result.current.downloadFile(excelJob);
  });
  expect(mocks.download).toHaveBeenCalledExactlyOnceWith({ id: 'excel-job', owner: 'school:first' });

  mocks.subject = 'second';
  rerender();
  await act(async () => {
    resolveFile(new Blob(['old Excel file']));
  });

  expect(abort).toHaveBeenCalledOnce();
  expect(click).not.toHaveBeenCalled();
  expect(mocks.error).not.toHaveBeenCalled();
});

it('does not open a PDF once its authoritative row becomes unavailable', () => {
  const open = vi.spyOn(window, 'open').mockReturnValue(null);
  mocks.jobs.mockReturnValue({
    currentData: { items: [{ ...pdfJob, status: 'Expired', canDownload: false }], totalCount: 1 },
  });
  const { result } = renderHook(useStudentReportHistory);
  act(() => {
    result.current.openPdf(pdfJob);
  });
  expect(open).not.toHaveBeenCalled();
  expect(mocks.download).not.toHaveBeenCalled();
});

it('does not open the original account’s PDF after the authenticated owner changes', () => {
  const open = vi.spyOn(window, 'open').mockReturnValue(null);
  mocks.download.mockReturnValue({
    abort: vi.fn(),
    unwrap: () => Promise.resolve(new Blob()),
  });
  const { result } = renderHook(useStudentReportHistory);

  mocks.subject = 'second';
  act(() => {
    result.current.openPdf(pdfJob);
  });

  expect(open).not.toHaveBeenCalled();
  expect(mocks.download).not.toHaveBeenCalled();
});
