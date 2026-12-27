import type {
  PayrollPreviewPage,
  PayrollPreviewStatus,
} from 'src/redux/runPayroll/payroll-preview-run-api';

import { useRef, useState, useEffect, useCallback } from 'react';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { useHrTableQuery } from 'src/screens/hr/hooks/use-hr-table-query';
import {
  usePayrollRegisterQuery,
  usePayrollRegisterRowsQuery,
  usePayrollPreviewLookupQuery,
  usePayrollPreviewStatusQuery,
  usePayrollRegisterQueryState,
  useStartPayrollPreviewMutation,
  usePayrollPreviewEmployeesQuery,
} from 'src/redux/runPayroll/payroll-preview-run-api';

import { usePayrollPreviewLocation } from './use-payroll-preview-location';
import {
  type PreviewFailure,
  getPayrollPreviewState,
  normalizePreviewFailure,
} from './payroll-preview-state';

type PreviewRequest = { context: { key: string }; id: string; awaitingUrl: boolean };
type ReadState = { isError?: boolean; error?: unknown };

function resolvePreviewRead({
  useRegister,
  succeeded,
  currentPage,
  previousPage,
  lookupFailed,
  lookupQuery,
  statusQuery,
  pageQuery,
}: {
  useRegister: boolean;
  succeeded: boolean;
  currentPage?: PayrollPreviewPage;
  previousPage?: PayrollPreviewPage;
  lookupFailed: boolean;
  lookupQuery: ReadState;
  statusQuery: ReadState;
  pageQuery: ReadState;
}) {
  const data = (useRegister ? pageQuery.isError : lookupFailed)
    ? undefined
    : currentPage || previousPage;
  const queryError =
    (lookupFailed ? lookupQuery.error : undefined) ||
    (statusQuery.isError ? statusQuery.error : undefined) ||
    ((useRegister || succeeded) && pageQuery.isError ? pageQuery.error : undefined);

  return { data, queryError };
}

export function usePayrollPreviewRun(month: string, academicYearId: string, useRegister = false) {
  const {
    urlRunId,
    page,
    pageSize,
    search,
    registerCriteria,
    searchInput,
    setSearchInput,
    updateQuery,
  } = usePayrollPreviewLocation(month);
  const key = `${academicYearId}:${month}`;
  const context = useRef({ key });
  if (context.current.key !== key) context.current = { key };
  const renderedContext = context.current;
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const registerArgs = { month, academicYearId, page, pageSize, search, ...registerCriteria };
  const canReadRegister = Boolean(useRegister && month && academicYearId);
  const cachedRegister = usePayrollRegisterQueryState(registerArgs, { skip: !canReadRegister });
  // A fast register already contains the authorized status. For slower reads, show
  // identities and discover progress independently without holding up the full page.
  const registerKey = JSON.stringify(registerArgs);
  const waitingForRegister = canReadRegister && !cachedRegister.currentData && !cachedRegister.isError;
  const [slowRegister, setSlowRegister] = useState('');
  useEffect(() => {
    if (!waitingForRegister) {
      setSlowRegister('');
      return undefined;
    }
    const timer = setTimeout(() => setSlowRegister(registerKey), 220);
    return () => clearTimeout(timer);
  }, [registerKey, waitingForRegister]);
  const delayed = waitingForRegister && slowRegister === registerKey;
  const openWithRows = delayed && page === 0;
  const openingRows = usePayrollRegisterRowsQuery(
    { ...registerArgs, pageSize: Math.min(pageSize, 25) },
    { skip: !openWithRows }
  );
  const waitingForOpeningRows =
    openWithRows && !openingRows.currentData && !openingRows.isError && !cachedRegister.isError;
  const [display, setDisplay] = useState<{ key: string; data: PayrollPreviewPage } | null>(null);
  const [failure, setFailure] = useState<(PreviewFailure & { key: string }) | null>(null);
  const [request, setRequest] = useState<PreviewRequest | null>(null);
  const requestLock = useRef<{ key: string } | null>(null);
  const pendingCommand = useRef<{ context: { key: string }; refresh: boolean; key: string } | null>(
    null
  );
  const [pollingInterval, setPollingInterval] = useState(2000);
  const [refreshingContext, setRefreshingContext] = useState<{ key: string } | null>(null);
  const statusRefreshRequest = useRef<{ key: string } | null>(null);
  const refreshingStatus = refreshingContext === context.current;
  const [start, startState] = useStartPayrollPreviewMutation();
  const activeRequest = request?.context === context.current ? request : null;
  const embedded = canReadRegister && !cachedRegister.isError
    ? cachedRegister.currentData?.preview
    : undefined;
  const readLookup = !urlRunId && !embedded && (!waitingForRegister || delayed);
  const lookupQuery = usePayrollPreviewLookupQuery(
    { month, academicYearId },
    {
      skip: !month || !academicYearId || !readLookup,
      refetchOnFocus: true,
      refetchOnMountOrArgChange: true,
    }
  );
  const lookupFailed = readLookup && Boolean(lookupQuery.isError);
  const lookup = embedded ?? (readLookup ? lookupQuery.currentData : undefined);
  const discoveredRun = lookupFailed ? null : lookup?.currentRun;
  const requestedRunId =
    (activeRequest?.awaitingUrl && activeRequest.id) || urlRunId || discoveredRun?.id || '';
  const isLookingUp = Boolean(
    month && academicYearId && !requestedRunId && !lookupFailed &&
    ((waitingForRegister && !delayed) || (readLookup && lookupQuery.isFetching))
  );
  const useSavedStatus = Boolean(
    !urlRunId && !activeRequest && embedded?.currentRun?.status === 'SUCCEEDED' &&
    embedded.currentRun.id === requestedRunId && cachedRegister.currentData?.previewRunId === requestedRunId
  );
  const statusQuery = usePayrollPreviewStatusQuery(requestedRunId, {
    skip: !requestedRunId || !academicYearId || useSavedStatus,
    pollingInterval,
    skipPollingIfUnfocused: true,
    refetchOnFocus: true,
    refetchOnMountOrArgChange: true,
  });
  const status =
    (useSavedStatus ? discoveredRun : statusQuery.currentData) ||
    (discoveredRun?.id === requestedRunId ? (discoveredRun ?? undefined) : undefined);
  const matches = status?.month === month && status.academicYearId === academicYearId;
  const obsoleteUrlRun = Boolean(
    urlRunId &&
    requestedRunId === urlRunId &&
    ((status && !matches) ||
      (statusQuery.isError &&
        parseApiProblemDetail(statusQuery.error).errorCode === 'PAYROLL_PREVIEW_NOT_FOUND'))
  );
  useEffect(() => {
    if (obsoleteUrlRun) updateQuery({ previewRunId: null });
  }, [obsoleteUrlRun, updateQuery]);
  const matchingStatus = matches ? status : undefined;
  const running = matchingStatus?.status === 'QUEUED' || matchingStatus?.status === 'RUNNING';
  const succeeded = matchingStatus?.status === 'SUCCEEDED';
  const startingRequest = Boolean(activeRequest && startState.isLoading);
  const busy =
    activeRequest?.id === '' ||
    startingRequest ||
    Boolean(requestedRunId && !statusQuery.isError && (!status || running));
  const previousPage = display?.key === key ? display.data : undefined;
  const completedId = succeeded
    ? requestedRunId
    : matchingStatus?.lastCompletedRunId || previousPage?.previewRunId || '';
  const registerQuery = usePayrollRegisterQuery(registerArgs, {
    skip: !canReadRegister,
    refetchOnFocus: true,
    refetchOnMountOrArgChange: true,
  });
  const employeesQuery = usePayrollPreviewEmployeesQuery(
    { id: completedId, page, pageSize, search },
    { skip: useRegister || !completedId, refetchOnFocus: true, refetchOnMountOrArgChange: true }
  );
  const pageQuery = useHrTableQuery(
    {
      table: 'payroll-monthly-workbench-table',
      query: useRegister ? { month, academicYearId, search } : { runId: completedId, search },
      page,
      size: pageSize,
      resetPage: () => updateQuery({ page: 0 }),
      skip: useRegister || !completedId,
    },
    useRegister ? registerQuery : employeesQuery
  );

  const currentPage =
    useRegister || pageQuery.currentData?.previewRunId === completedId
      ? pageQuery.currentData
      : undefined;
  useRegisterReconciliation({
    month,
    registerKey,
    requestedRunId,
    renderedContext,
    statusRefreshRequest,
    currentPage,
    status: useRegister ? matchingStatus : undefined,
    readFailed: lookupFailed || statusQuery.isError || registerQuery.isError,
    fetching: registerQuery.isFetching,
    refetchRegister: registerQuery.refetch,
    updateQuery,
  });
  const { data, queryError } = resolvePreviewRead({
    useRegister,
    succeeded,
    currentPage,
    previousPage,
    lookupFailed,
    lookupQuery,
    statusQuery,
    pageQuery,
  });
  const { isStarting, isStale, error, isPreparing, isCalculating, isCurrent } =
    getPayrollPreviewState({
      status: matchingStatus,
      requestedRunId,
      currentPage,
      previousPage,
      busy,
      fetching: pageQuery.isFetching,
      activeRequestId: activeRequest?.id,
      startingRequest,
      failure: failure?.key === key ? failure : undefined,
      queryError,
    });
  const hasError = Boolean(error);
  const canRequestPreview =
    !waitingForOpeningRows &&
    !lookupFailed &&
    !statusQuery.isError &&
    !waitingForRegister &&
    (matches || (!requestedRunId && !isLookingUp && lookup?.currentRun === null));

  const loadPreview = useCallback(
    async (refresh = false): Promise<PayrollPreviewStatus | null> => {
      if (
        !mounted.current ||
        context.current !== renderedContext ||
        !month ||
        !academicYearId ||
        !canRequestPreview ||
        requestLock.current === context.current ||
        (!hasError && running)
      )
        return null;
      const requestedContext = renderedContext;
      const stillCurrent = () => mounted.current && context.current === requestedContext;
      requestLock.current = requestedContext;
      setRequest({ context: requestedContext, id: '', awaitingUrl: true });
      setFailure(null);
      try {
        if (
          pendingCommand.current?.context !== requestedContext ||
          pendingCommand.current.refresh !== refresh
        )
          pendingCommand.current = { context: requestedContext, refresh, key: crypto.randomUUID() };
        const result = await start({
          month,
          academicYearId,
          refresh,
          commandKey: pendingCommand.current.key,
        }).unwrap();
        if (!stillCurrent()) return null;
        pendingCommand.current = null;
        setRequest({
          context: requestedContext,
          id: result.id,
          awaitingUrl: result.id !== urlRunId,
        });
        setPollingInterval(2000);
        updateQuery({ month, previewRunId: result.id });
        if (result.id === urlRunId) {
          statusQuery.refetch();
          if (completedId && !useRegister) pageQuery.refetch();
        }
        return result;
      } catch (caught) {
        if (!stillCurrent()) return null;
        setFailure({ key, ...normalizePreviewFailure(caught) });
        setRequest(null);
        requestLock.current = null;
        return null;
      }
    },
    [
      academicYearId,
      canRequestPreview,
      completedId,
      hasError,
      key,
      running,
      month,
      renderedContext,
      pageQuery,
      start,
      statusQuery,
      updateQuery,
      urlRunId,
      useRegister,
    ]
  );

  useEffect(() => {
    if (currentPage && !pageQuery.isFetching) setDisplay({ key, data: currentPage });
  }, [currentPage, key, pageQuery.isFetching]);
  useEffect(() => {
    if (!matches) return;
    setPollingInterval(running ? 5000 : 0);
  }, [matches, running, status]);
  useEffect(() => {
    if (activeRequest?.awaitingUrl && activeRequest.id === urlRunId) {
      setRequest((previous) => (previous ? { ...previous, awaitingUrl: false } : null));
    }
    if (activeRequest?.id && !activeRequest.awaitingUrl && !isPreparing) {
      setRequest(null);
      requestLock.current = null;
    }
  }, [activeRequest, isPreparing, urlRunId]);
  const refreshStatus = async () => {
    if (!month || !academicYearId || busy || statusRefreshRequest.current === context.current)
      return false;
    const requestedContext = context.current;
    statusRefreshRequest.current = requestedContext;
    setRefreshingContext(requestedContext);
    setFailure(null);
    try {
      if (useSavedStatus || (embedded && !requestedRunId)) {
        const rows = await pageQuery.refetch();
        if (!mounted.current || context.current !== requestedContext || rows.error) return false;
        if (!requestedRunId) return true;
        const latest = rows.data?.preview?.currentRun;
        return Boolean(
          latest?.id === requestedRunId && latest?.isCurrent && latest.status === 'SUCCEEDED' &&
          rows.data?.previewRunId === requestedRunId && rows.data.isCurrent
        );
      }
      if (!requestedRunId) {
        const refreshedLookup = await lookupQuery.refetch();
        if (!mounted.current || context.current !== requestedContext || refreshedLookup.error) return false;
        if (useRegister) {
          const rows = await pageQuery.refetch();
          return mounted.current && context.current === requestedContext && !rows.error;
        }
        return true;
      }
      const result = await statusQuery.refetch();
      if (!mounted.current || context.current !== requestedContext) return false;
      if (result.error) {
        setFailure({ key, ...normalizePreviewFailure(result.error) });
        return false;
      }
      if (result.data?.status !== 'SUCCEEDED' || !completedId) return false;

      const rows = await pageQuery.refetch();
      if (!mounted.current || context.current !== requestedContext) return false;
      if (rows.error) {
        setFailure({ key, ...normalizePreviewFailure(rows.error) });
        return false;
      }
      return Boolean(
        result.data.isCurrent && rows.data?.previewRunId === completedId && rows.data.isCurrent
      );
    } catch (caught) {
      if (mounted.current && context.current === requestedContext)
        setFailure({ key, ...normalizePreviewFailure(caught) });
      return false;
    } finally {
      if (statusRefreshRequest.current === requestedContext) statusRefreshRequest.current = null;
      if (mounted.current)
        setRefreshingContext((current) => (current === requestedContext ? null : current));
    }
  };

  return {
    data,
    openingRows:
      !data && !queryError && openWithRows ? openingRows.currentData?.registerRows : undefined,
    tableProps: useRegister ? { isFilter: false, serverSideSort: true } : pageQuery.tableProps,
    registerCriteria,
    runId: completedId,
    requestedRunId,
    busy,
    isLookingUp,
    isCalculating,
    lookupFailed,
    readFailed: Boolean(queryError) && !isStarting,
    canRequestPreview,
    fetching: waitingForRegister || pageQuery.isFetching,
    error,
    status,
    isPreparing,
    isStale,
    isCurrent,
    loadPreview,
    refreshStatus,
    refreshingStatus,
    page,
    pageSize,
    searchInput,
    setSearchInput,
    updateQuery,
  };
}

type ReconciliationInputs = {
  month: string;
  registerKey: string;
  requestedRunId: string;
  renderedContext: { key: string };
  statusRefreshRequest: { current: { key: string } | null };
  currentPage?: PayrollPreviewPage;
  status?: PayrollPreviewStatus;
  readFailed: boolean;
  fetching: boolean;
  refetchRegister: () => void;
  updateQuery: ReturnType<typeof usePayrollPreviewLocation>['updateQuery'];
};

function useRegisterReconciliation({
  month,
  registerKey,
  requestedRunId,
  renderedContext,
  statusRefreshRequest,
  currentPage,
  status,
  readFailed,
  fetching,
  refetchRegister,
  updateQuery,
}: ReconciliationInputs) {
  useEffect(() => {
    if (
      status?.status === 'SUCCEEDED' &&
      !status.isCurrent &&
      currentPage?.isCurrent &&
      currentPage.previewRunId &&
      currentPage.previewRunId !== requestedRunId
    ) {
      updateQuery({ month, previewRunId: currentPage.previewRunId });
    }
  }, [currentPage, month, requestedRunId, status, updateQuery]);
  // The register resolves its own generation. Discovery alone must not re-read the
  // same page, but an in-flight page can predate a newly completed current run.
  const reconciledRegister = useRef<{ context: typeof renderedContext; signature: string } | null>(
    null
  );
  const needsReconciliation = Boolean(
    status?.status === 'SUCCEEDED' &&
    status.isCurrent &&
    !readFailed &&
    !fetching &&
    currentPage &&
    currentPage.previewRunId !== requestedRunId
  );
  useEffect(() => {
    if (!needsReconciliation || statusRefreshRequest.current === renderedContext) return;
    const signature = JSON.stringify([registerKey, requestedRunId]);
    if (
      reconciledRegister.current?.context === renderedContext &&
      reconciledRegister.current.signature === signature
    )
      return;
    reconciledRegister.current = { context: renderedContext, signature };
    refetchRegister();
  }, [
    needsReconciliation,
    refetchRegister,
    registerKey,
    renderedContext,
    requestedRunId,
    statusRefreshRequest,
  ]);
}
