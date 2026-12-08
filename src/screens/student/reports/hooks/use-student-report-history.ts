import type { RootState } from 'src/redux/store';
import type {
  RecordsReportJob,
  RecordsReportType,
} from 'src/redux/student/records/student-record-reports-api';

import { useSelector } from 'react-redux';
import { useRef, useState, useEffect } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import { hasGrantedPermission } from 'src/utils/permissions';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { studentRecordsReportPdfPath } from 'src/constants/student-record-report-paths';
import { isAuthSessionOwnerCurrent, getAuthSessionCacheRevision } from 'src/redux/session-cache';
import {
  useGetRecordsReportJobsQuery,
  useCreateRecordsReportMutation,
  useCancelRecordsReportMutation,
  useDownloadRecordsReportMutation,
} from 'src/redux/student/records/student-record-reports-api';

import { recordsQueryUrl, positivePageValue } from '../../records/records-url-state';
import { studentReportJobFormat, downloadStudentReportFile } from '../utils/student-report-file';
import {
  reportJobActions,
  getStudentReportError,
  reportRegenerationInput,
  studentReportSourceGrants,
  scopedStudentReportDefinitions,
} from '../utils/compliance-report-model';

export const historyPageSizes = [10, 25, 50, 100];
export const defaultHistoryPageSize = 25;
const sortableHistoryColumns = [
  'reportType',
  'fileName',
  'creationTime',
  'completedAt',
  'expiresAt',
  'rowCount',
  'status',
];
const legacyReportTypes: RecordsReportType[] = ['Directory', 'Changes', 'Documents', 'Transitions'];
export const historyReportTypes = [
  ...legacyReportTypes,
  ...(Object.keys(scopedStudentReportDefinitions) as RecordsReportType[]),
];

export function useStudentReportHistory({
  recentJob,
  onHistoryLoaded,
}: { recentJob?: RecordsReportJob | null; onHistoryLoaded?: () => void } = {}) {
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const owner = useSelector(
    (state: RootState) =>
      `${state.auth.sessionContext?.tenantId ?? ''}:${state.auth.user?.sub ?? ''}`
  );
  const renderedSessionRevision = getAuthSessionCacheRevision();
  const hasReportAccess = hasGrantedPermission(permissions, 'Students.Records.Reports.View');
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const search = (params.get('search') ?? '').slice(0, 128);
  const reportType = historyReportTypes.find((type) => type === params.get('type'));
  const page = positivePageValue(params.get('page'), 0, 100000);
  const sortColumn = sortableHistoryColumns.find((column) => column === params.get('sort'));
  const direction = params.get('direction') === 'desc' ? ('desc' as const) : ('asc' as const);
  const sorts = sortColumn ? [{ column: sortColumn, direction }] : [];
  const requestedSize = Number(params.get('size'));
  const size = historyPageSizes.includes(requestedSize) ? requestedSize : defaultHistoryPageSize;
  const update = (changes: Record<string, string | number | undefined>) =>
    router.replace(recordsQueryUrl(pathname, params.toString(), changes), { scroll: false });
  const [pollingInterval, setPollingInterval] = useState(0);
  const jobs = useGetRecordsReportJobsQuery(
    {
      skipCount: page * size,
      maxResultCount: size,
      reportType,
      search: search.trim() || undefined,
      sorting: sortColumn ? `${sortColumn} ${direction}` : undefined,
      expectedSessionOwner: owner,
    },
    {
      skip: !hasReportAccess,
      pollingInterval,
      skipPollingIfUnfocused: true,
      refetchOnMountOrArgChange: true,
      refetchOnFocus: true,
    }
  );
  const accessDenied =
    jobs.error && 'status' in jobs.error && [401, 403].includes(Number(jobs.error.status));
  const canView = hasReportAccess && !accessDenied;
  const canGenerate = canView && hasGrantedPermission(permissions, 'Students.Records.Reports.Add');
  const data = canView ? jobs.currentData : undefined;
  const isFiltered = Boolean(search.trim() || reportType);
  const acceptedJob =
    canView &&
    recentJob &&
    !page &&
    !isFiltered &&
    !sortColumn &&
    (!data || jobs.isFetching) &&
    !data?.items.some(({ id }) => id === recentJob.id)
      ? recentJob
      : null;
  const rows = acceptedJob
    ? [acceptedJob, ...(data?.items ?? [])].slice(0, size)
    : (data?.items ?? []);
  const totalCount = (data?.totalCount ?? 0) + Number(Boolean(acceptedJob));
  const pendingCount = rows.filter(
    ({ status }) => status === 'Queued' || status === 'Generating'
  ).length;

  useEffect(() => {
    setPollingInterval(pendingCount ? 4000 : 0);
  }, [pendingCount]);
  useEffect(() => {
    if (recentJob && (!canView || (data && !jobs.isFetching))) onHistoryLoaded?.();
  }, [canView, data, jobs.isFetching, onHistoryLoaded, recentJob]);

  const [create, creating] = useCreateRecordsReportMutation();
  const [cancel, cancelling] = useCancelRecordsReportMutation();
  const [download, downloading] = useDownloadRecordsReportMutation();
  const [decision, setDecision] = useState<{
    kind: 'cancel' | 'generate';
    job: RecordsReportJob;
    owner: string;
    sessionRevision: number;
    clientKey?: string;
  } | null>(null);
  const [selectedJob, setSelectedJob] = useState<{
    job: RecordsReportJob;
    owner: string;
    sessionRevision: number;
    kind: 'preview' | 'scope';
  } | null>(null);
  const pending = useRef(false);
  const fileRequest = useRef<ReturnType<typeof download> | null>(null);
  useEffect(
    () => () => {
      fileRequest.current?.abort();
      fileRequest.current = null;
    },
    [owner, canView]
  );
  const canReadSource = (type: RecordsReportType) => {
    const grants = studentReportSourceGrants(type);
    return grants.length > 0 && grants.every((grant) => hasGrantedPermission(permissions, grant));
  };
  const actions = (job: RecordsReportJob) => {
    const canRead = canReadSource(job.reportType);
    const allowed = reportJobActions(job.status, canView && job.canDownload, canGenerate, canRead);
    return {
      ...allowed,
      regenerate:
        allowed.regenerate &&
        (job.status !== 'Completed' ||
          (!allowed.download && !Object.hasOwn(scopedStudentReportDefinitions, job.reportType))),
      view: canView && canRead,
    };
  };
  const currentJob = (job: RecordsReportJob) => rows.find(({ id }) => id === job.id) ?? job;
  const selected =
    selectedJob?.owner === owner && isAuthSessionOwnerCurrent(selectedJob.sessionRevision, owner)
      ? currentJob(selectedJob.job)
      : null;
  const previewJob =
    selected && selectedJob?.kind === 'preview' && actions(selected).view ? selected : null;
  const scopeJob = selected && selectedJob?.kind === 'scope' && canView ? selected : null;
  const openJob = (job: RecordsReportJob, kind: 'preview' | 'scope') => {
    if (!canView || (kind === 'preview' && !actions(job).view)) return;
    setSelectedJob({ job, kind, owner, sessionRevision: getAuthSessionCacheRevision() });
  };
  const canOpenPdf = (job: RecordsReportJob) =>
    studentReportJobFormat(job) === 'pdf' && actions(job).download && canReadSource(job.reportType);
  const openPdf = (job: RecordsReportJob) => {
    if (!canOpenPdf(currentJob(job)) || !isAuthSessionOwnerCurrent(renderedSessionRevision, owner)) {
      return;
    }
    window.open(studentRecordsReportPdfPath(job.id), '_blank', 'noopener,noreferrer');
  };
  const activeDecision =
    decision?.owner === owner && isAuthSessionOwnerCurrent(decision.sessionRevision, owner)
      ? decision
      : null;
  const decisionAllowed = Boolean(
    activeDecision &&
    actions(currentJob(activeDecision.job))[
      activeDecision.kind === 'cancel' ? 'cancel' : 'regenerate'
    ]
  );
  const openDecision = (kind: 'cancel' | 'generate', job: RecordsReportJob) => {
    if (!actions(currentJob(job))[kind === 'cancel' ? 'cancel' : 'regenerate']) return;
    setDecision({
      kind,
      job,
      owner,
      sessionRevision: getAuthSessionCacheRevision(),
      clientKey: kind === 'generate' ? crypto.randomUUID() : undefined,
    });
  };
  const confirm = async () => {
    if (!activeDecision || pending.current || !decisionAllowed) return;
    const { job, kind, clientKey, sessionRevision } = activeDecision;
    pending.current = true;
    try {
      if (kind === 'cancel') await cancel(job.id).unwrap();
      else
        await create({
          ...reportRegenerationInput(job.request),
          format: studentReportJobFormat(job),
          clientKey,
          expectedSessionOwner: owner,
        }).unwrap();
      if (!isAuthSessionOwnerCurrent(sessionRevision, owner)) return;
      shikshaMitraToast.success({
        message:
          kind === 'cancel'
            ? 'Report generation cancelled.'
            : 'Report queued. Return here to download it when ready.',
      });
      setDecision(null);
    } catch (error) {
      if (!isAuthSessionOwnerCurrent(sessionRevision, owner)) return;
      shikshaMitraToast.error({
        message: getStudentReportError(
          error,
          'The report action could not be completed. Refresh its status and retry.'
        ),
      });
    } finally {
      pending.current = false;
    }
  };
  const downloadFile = async (job: RecordsReportJob) => {
    const latest = currentJob(job);
    if (pending.current || studentReportJobFormat(latest) !== 'excel' || !actions(latest).download) return;
    pending.current = true;
    const sessionRevision = getAuthSessionCacheRevision();
    const request = download({ id: job.id, owner });
    fileRequest.current = request;
    try {
      const file = await request.unwrap();
      if (fileRequest.current !== request || !isAuthSessionOwnerCurrent(sessionRevision, owner))
        return;
      downloadStudentReportFile(file, latest);
    } catch (error) {
      if (fileRequest.current !== request || !isAuthSessionOwnerCurrent(sessionRevision, owner))
        return;
      shikshaMitraToast.error({
        message: getStudentReportError(
          error,
          'The file could not be downloaded. Refresh the report status and access, then retry.'
        ),
      });
    } finally {
      if (fileRequest.current === request) fileRequest.current = null;
      pending.current = false;
    }
  };
  return {
    jobs,
    canView,
    page,
    size,
    search,
    reportType,
    sorts,
    isFiltered,
    rows,
    totalCount,
    pendingCount,
    isLoading: jobs.isFetching && !data && !acceptedJob,
    isRefreshing: jobs.isFetching && Boolean(data || acceptedJob),
    setPagination: (nextPage: number, nextSize: number) =>
      update({
        page: nextPage > 1 ? nextPage - 1 : undefined,
        size: nextSize === defaultHistoryPageSize ? undefined : nextSize,
      }),
    setSearch: (value: string) => {
      if (value !== search) update({ search: value, page: undefined });
    },
    setReportType: (value: string) =>
      update({
        type: historyReportTypes.find((type) => type === value),
        page: undefined,
      }),
    setSort: (sort?: { column: string; direction: 'asc' | 'desc' }) =>
      update({ sort: sort?.column, direction: sort?.direction, page: undefined }),
    clearCriteria: () => update({ search: undefined, type: undefined, page: undefined }),
    actions,
    decision: activeDecision,
    openDecision,
    closeDecision: () => setDecision(null),
    scopeJob,
    previewJob,
    openJob,
    closeJob: () => setSelectedJob(null),
    confirm,
    downloadFile,
    canOpenPdf,
    openPdf,
    decisionAllowed,
    isDownloading: downloading.isLoading,
    downloadJobId: downloading.originalArgs?.id,
    busy: creating.isLoading || cancelling.isLoading || downloading.isLoading,
  };
}
