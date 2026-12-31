import type {
  PayrollMonth,
  ApprovalStaffRequest,
  PayrollApprovalSettings,
} from 'src/redux/runPayroll/payroll-approval-api';

import { useState, useEffect } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import { useLinkedRecord } from 'src/screens/hr/hooks/use-linked-record';
import {
  usePayrollSubmissionQuery,
  usePayrollSubmissionsQuery,
  usePayrollSubmissionPageQuery,
  usePayrollSubmissionStaffQuery,
  usePayrollSubmissionSummaryQuery,
} from 'src/redux/runPayroll/payroll-approval-api';

import { canDecide, matchesBatch, withDecision, type DecisionReceipt } from './payroll-approval-guards';

const pageSize = 25;
const refresh = { refetchOnFocus: true, refetchOnMountOrArgChange: true };
const firstPage = (id: string, count: number): ApprovalStaffRequest => ({
  id,
  offset: 0,
  size: count > 100 ? pageSize : 100,
  search: '',
});

// Older deployments can lack these routes. Never retry a permission error as a different read.
function missingRoute(error: unknown) {
  return Boolean(
    error &&
    typeof error === 'object' &&
    'status' in error &&
    (error.status === 404 ||
      (error.status === 'PARSING_ERROR' &&
        'originalStatus' in error &&
        error.originalStatus === 404))
  );
}

export function usePayrollApprovalPages(
  period: PayrollMonth,
  sending: boolean,
  settings?: PayrollApprovalSettings
) {
  const [open, setOpen] = useState(false);
  const [receipt, setReceipt] = useState<DecisionReceipt>();
  const [selectedId, setSelectedId] = useState('');
  const [staff, setStaff] = useState(firstPage('', 0));
  const [linkedId, clearLinked] = useLinkedRecord('submission');
  const [page, setPage] = useState<{ offset: number; focusId?: string; manual?: boolean }>({
    offset: 0,
  });
  const needsPage = !settings || Boolean(linkedId || open);
  const progress = usePayrollSubmissionSummaryQuery(period, {
    ...refresh,
    skip: needsPage || sending,
  });
  const paged = usePayrollSubmissionPageQuery(
    {
      ...period,
      offset: page.offset,
      size: pageSize,
      sectionsOnly: !settings,
      focusId: linkedId || page.focusId,
    },
    { ...refresh, skip: !needsPage }
  );
  const legacy = needsPage && missingRoute(paged.error);
  const readList = sending || legacy || (!needsPage && missingRoute(progress.error));
  const history = usePayrollSubmissionsQuery(period, { ...refresh, skip: !readList });
  const batches = readList ? history : paged;
  const inbox = needsPage && !legacy && !paged.isError ? paged.currentData : undefined;
  const available =
    readList && !history.isError ? (history.currentData ?? []) : (inbox?.items ?? []);
  const scoped = settings ? available : available.filter((batch) => batch.stageId);
  const visibleBatches = receipt ? scoped.map((batch) => withDecision(batch, receipt)) : scoped;
  const waitingForPage = visibleBatches.some((batch, index) => batch !== scoped[index]);
  const counts =
    inbox?.summary ??
    (!needsPage && !readList && !progress.isError ? progress.currentData : undefined);
  const linkedExists = visibleBatches.some((batch) => batch.id === linkedId);
  const linkReady = Boolean(linkedId) && batches.isSuccess && !batches.isFetching;
  useEffect(() => {
    if (!linkReady) return;
    if (linkedExists) {
      setPage({ offset: 0, focusId: linkedId });
      setSelectedId(linkedId);
      setOpen(true);
    } else {
      setOpen(false);
      setSelectedId('');
      setPage({ offset: 0 });
      shikshaMitraToast.info({ message: 'This payroll batch is no longer available.' });
    }
    clearLinked();
  }, [linkReady, linkedExists, linkedId, clearLinked]);

  const pending = visibleBatches.filter((batch) => batch.state === 'Pending');
  const corrections = visibleBatches.find(
    (batch) => batch.state === 'Waiting' && batch.returnedEmployeeIds?.length
  );
  const preferred =
    !page.manual &&
    (inbox?.recommendedId ||
      pending.find((batch) => batch.allowedActions.length)?.id ||
      corrections?.id ||
      pending[0]?.id);
  const defaultId = preferred || visibleBatches[0]?.id || '';
  const defaultVisible = visibleBatches.some((batch) => batch.id === defaultId);
  useEffect(() => {
    if (!open || selectedId || linkedId || batches.isFetching || !defaultId) return;
    if (!defaultVisible) setPage({ offset: 0, focusId: defaultId });
    setSelectedId(defaultId);
  }, [open, selectedId, linkedId, batches.isFetching, defaultId, defaultVisible]);

  const summary = visibleBatches.find((batch) => batch.id === selectedId);
  const request = staff.id === selectedId ? staff : firstPage(selectedId, summary?.staffCount ?? 0);
  const missingSelection = Boolean(
    open && selectedId && !summary && batches.isSuccess && !batches.isFetching
  );
  const skip = !summary || !open;
  const staffPage = usePayrollSubmissionStaffQuery(request, { ...refresh, skip: skip || legacy });
  const full = legacy || missingRoute(staffPage.error);
  const original = usePayrollSubmissionQuery(selectedId, { ...refresh, skip: skip || !full });
  const detail = full ? original : staffPage;
  const refreshing = batches.isFetching || detail.isFetching;
  const data = detail.currentData ?? (detail.isFetching ? detail.data : undefined);
  const current =
    !detail.isError && summary && data?.submission.id === selectedId ? data : undefined;
  const totalStaff = full ? current?.items.length : staffPage.currentData?.totalCount;
  const complete =
    current &&
    totalStaff !== undefined &&
    (full
      ? totalStaff === summary?.staffCount
      : (request.search.trim() || totalStaff === summary?.staffCount) &&
        current.items.length === Math.min(request.size, Math.max(totalStaff - request.offset, 0)));
  const consistent =
    current &&
    !(waitingForPage && selectedId === receipt?.id) &&
    matchesBatch(current.submission, summary) &&
    (refreshing || complete);
  const actions =
    consistent && current && current.items.length > 0 && !refreshing && summary
      ? current.submission.allowedActions.filter(
          (action) =>
            canDecide(summary, action, settings) && canDecide(current.submission, action, settings)
        )
      : [];

  function showBatch(id = '') {
    if (!id) setPage({ offset: 0 });
    else if (!visibleBatches.some((batch) => batch.id === id)) setPage({ offset: 0, focusId: id });
    setStaff(firstPage('', 0));
    setSelectedId(id);
    setOpen(true);
  }

  function changePage(index: number) {
    setSelectedId('');
    setStaff(firstPage('', 0));
    setPage({ offset: index * pageSize, manual: true });
  }

  return {
    open,
    receipt,
    setReceipt,
    waitingForPage,
    setOpen,
    selectedId,
    batches,
    inbox,
    visibleBatches,
    showBatch,
    changePage,
    pageSize,
    detail,
    refreshing,
    summary,
    current,
    consistent,
    actions,
    request,
    setStaff,
    totalStaff,
    full,
    counts,
    pending,
    corrections,
    progress,
    missingSelection,
    readList: readList || needsPage,
  };
}
