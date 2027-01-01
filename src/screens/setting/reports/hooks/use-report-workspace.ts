import type { RootState } from 'src/redux/store';
import type { IParams , TableExportRequest } from 'src/components/customizabaleTable/types';

import { useStore, useSelector } from 'react-redux';
import { useRef, useState, useEffect } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import { hasGrantedPermission } from 'src/utils/permissions';
import { isAuthSessionOwnerCurrent, getAuthSessionCacheRevision } from 'src/redux/session-cache';
import {
  instituteReportsApi,
  useInstituteReportOptionsQuery, useInstituteReportHistoryQuery,
  useLazyInstituteReportJobQuery, useInstituteReportStatusesQuery,
  useInstituteReportExportMutation, useInstituteReportDownloadMutation, useInstituteReportRevokeMutation,
} from 'src/redux/InstituteSetup/instituteReportsApi';

import { reportError, reportActions } from '../types';
import { useHistoryExport } from './use-history-export';
import { canReadReport, permittedReportOptions } from '../report-source-permissions';
import { reportHistoryFilters, reportHistoryCriteria } from '../report-history-criteria';

import type { ReportHistoryRow, InstituteReportRequest } from '../types';

type AbortableReportRequest<T> = { abort: () => void; unwrap: () => Promise<T> };

const reportOwner = ({ sessionContext, user }: RootState['auth']) =>
  sessionContext?.tenantId && user?.sub ? `${sessionContext.tenantId}:${user.sub}` : undefined;
const selectReportOptions = instituteReportsApi.endpoints.instituteReportOptions.select(undefined);

export function useReportWorkspace() {
  const store = useStore<RootState>();
  const auth = useSelector((state: RootState) => state.auth);
  const { permissions, permissionsInitialized, initializationVersion } = auth;
  const owner = reportOwner(auth);
  const canView = permissionsInitialized && hasGrantedPermission(permissions, reportActions.view);
  const canAdd = canView && hasGrantedPermission(permissions, reportActions.add);
  const [mode, setMode] = useState<'history' | 'manual' | 'ai'>('history');
  const [preview, setPreview] = useState<InstituteReportRequest | null>(null);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(10);
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const searchDraft = useRef('');
  const [sorts, setSorts] = useState<IParams['sorts']>([]);
  const [filters, setFilters] = useState<IParams['filters']>([]);
  const [timeZone] = useState(() => Intl.DateTimeFormat().resolvedOptions().timeZone);
  const [loadJob, loadingJob] = useLazyInstituteReportJobQuery();
  const reportRequests = useRef(new Map<AbortController, () => boolean>());
  const catalogue = useInstituteReportOptionsQuery(undefined, { skip: !canView, refetchOnMountOrArgChange: true });
  const available = permittedReportOptions(catalogue.data, permissions);
  const options = { ...catalogue, data: available };
  const exportHistory = useHistoryExport(canView, available, timeZone);
  const saved = useInstituteReportHistoryQuery({ skipCount: page * size, maxResultCount: size,
    ...reportHistoryCriteria(search, sorts, filters, timeZone),
  }, {
    skip: !canView, refetchOnMountOrArgChange: true,
  });
  const pending = (saved.currentData?.items ?? []).filter((job) => job.status === 'Queued' || job.status === 'Processing').map((job) => job.id).sort();
  const statuses = useInstituteReportStatusesQuery(pending, {
    skip: !canView || pending.length === 0, pollingInterval: 3000, skipPollingIfUnfocused: true,
  });
  const allowed = (type: string) => Boolean(available?.reportTypes.some((definition) => definition.id === type));
  const history = { ...saved, data: saved.currentData ? {
    ...saved.currentData,
    items: saved.currentData.items.filter((job) => allowed(job.reportTypeId)).map((job) => statuses.currentData?.find((status) => status.id === job.id) ?? job),
  } : undefined, isLoading: saved.isLoading || catalogue.isLoading };
  const { refetch: refreshHistory } = saved;
  useEffect(() => {
    if (statuses.currentData?.some((job) => job.status !== 'Queued' && job.status !== 'Processing')) refreshHistory();
  }, [statuses.currentData, refreshHistory]);
  const [exportReport, exporting] = useInstituteReportExportMutation();
  const [downloadReport] = useInstituteReportDownloadMutation();
  const [revokeReport, revoking] = useInstituteReportRevokeMutation();
  const revokePending = useRef(false);

  useEffect(() => {
    const requests = reportRequests.current;
    return () => requests.forEach((_current, controller) => controller.abort());
  }, []);
  useEffect(() => {
    reportRequests.current.forEach((isCurrent, controller) => {
      if (!isCurrent()) controller.abort();
    });
  }, [owner, initializationVersion, permissions, permissionsInitialized, catalogue.data]);

  function beginReportAction(reportType: string, write = false) {
    if (!owner) return undefined;
    const revision = getAuthSessionCacheRevision();
    const controller = new AbortController();
    const canContinue = () => {
      const state = store.getState();
      const current = state.auth;
      const definition = selectReportOptions(state)
        .data?.reportTypes.find(({ id }) => id === reportType);
      return !controller.signal.aborted && getAuthSessionCacheRevision() === revision &&
        reportOwner(current) === owner && current.initializationVersion === initializationVersion &&
        current.permissionsInitialized && Boolean(definition && canReadReport(definition, current.permissions)) &&
        (!write || hasGrantedPermission(current.permissions, reportActions.add));
    };
    if (!canContinue()) return undefined;
    reportRequests.current.set(controller, canContinue);
    return {
      owner,
      isCurrent: () => canContinue() && isAuthSessionOwnerCurrent(revision, owner),
      async wait<T>(call: AbortableReportRequest<T>) {
        const abort = () => call.abort();
        controller.signal.addEventListener('abort', abort, { once: true });
        if (controller.signal.aborted) abort();
        try { return await call.unwrap(); }
        finally { controller.signal.removeEventListener('abort', abort); }
      },
      finish: () => reportRequests.current.delete(controller),
    };
  }

  function updateSearchInput(value: string) { searchDraft.current = value; setSearchInput(value); }
  function onQueued() { setPage(0); setMode('history'); }
  async function generate(request: InstituteReportRequest, action?: ReturnType<typeof beginReportAction>) {
    if (action ? !action.isCurrent() : (!canAdd || !allowed(request.reportType))) return;
    try {
      const call = exportReport({ ...request, expectedSessionOwner: action?.owner });
      if (action) {
        await action.wait(call);
        if (!action.isCurrent()) return;
      } else await call.unwrap();
      onQueued();
      setPreview(null);
      setMode('history');
      shikshaMitraToast.success({ message: 'Report queued. You can return here to download it.' });
    } catch (error) {
      if (!action || action.isCurrent()) shikshaMitraToast.error({ message: reportError(error) });
    }
  }
  async function revokeDownload(job: ReportHistoryRow) {
    if (!canAdd || revokePending.current || downloading || job.status !== 'Completed') return false;
    const action = beginReportAction(job.reportTypeId, true);
    if (!action) return false;
    revokePending.current = true;
    const call = revokeReport({ id: job.id, expectedSessionOwner: action.owner });
    try {
      await action.wait(call);
      if (!action.isCurrent()) return false;
      shikshaMitraToast.success({ message: 'Report download revoked.' });
      return true;
    } catch (error) {
      if (action.isCurrent()) shikshaMitraToast.error({ message: reportError(error) });
      return false;
    } finally {
      call.reset();
      action.finish();
      revokePending.current = false;
    }
  }
  async function download(job: ReportHistoryRow) {
    if (downloading || revokePending.current || job.status !== 'Completed') return;
    const action = beginReportAction(job.reportTypeId);
    if (!action) return;
    setDownloading(job.id);
    const call = downloadReport({ id: job.id, expectedSessionOwner: action.owner });
    try {
      const blob = await action.wait(call);
      if (!action.isCurrent()) return;
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = job.fileName ?? 'Institute_Setup_Report';
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      if (action.isCurrent()) shikshaMitraToast.error({ message: reportError(error) });
    } finally {
      call.reset();
      action.finish();
      setDownloading(null);
    }
  }
  async function openSaved(job: ReportHistoryRow, regenerate = false) {
    if (loadingJob.isFetching) return;
    const action = beginReportAction(job.reportTypeId, regenerate);
    if (!action) return;
    const call = loadJob({ id: job.id, expectedSessionOwner: action.owner }, false);
    try {
      const savedJob = await action.wait(call);
      if (!action.isCurrent() || savedJob.request.reportType !== job.reportTypeId) return;
      if (regenerate) await generate(savedJob.request, action);
      else setPreview(savedJob.request);
    } catch (error) {
      if (action.isCurrent()) shikshaMitraToast.error({ message: reportError(error) });
    } finally {
      call.unsubscribe();
      action.finish();
    }
  }
  return { canView, canAdd, ready: permissionsInitialized, options, history, mode, setMode, preview, setPreview,
    exportHistory: (request: TableExportRequest) => exportHistory({ ...request, searchTerm: searchDraft.current }),
    downloading, download, revokeDownload, revoking: revoking.isLoading, generate, openSaved, onQueued, opening: loadingJob.isFetching, page, size,
    search, searchInput, setSearchInput: updateSearchInput, sorts, filters,
    changeSearch: (value: string) => { setSearch(value); updateSearchInput(value); setPage(0); },
    changeSort: (value: IParams['sorts']) => { setSearch(searchDraft.current); setSorts(value); setPage(0); },
    changeFilters: (value: IParams['filters']) => {
      try { reportHistoryFilters(value); setSearch(searchDraft.current); setFilters(value); setPage(0); }
      catch (error) { shikshaMitraToast.error({ message: reportError(error) }); }
    },
    clearCriteria: () => { setSearch(''); updateSearchInput(''); setSorts([]); setFilters([]); setPage(0); },
    setPagination: (nextPage: number, nextSize: number) => { setPage(searchDraft.current === search ? nextPage : 0); setSearch(searchDraft.current); setSize(nextSize); },
    exporting: exporting.isLoading };
}
export type ReportWorkspace = ReturnType<typeof useReportWorkspace>;
