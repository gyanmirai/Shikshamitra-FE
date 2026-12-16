import { useState, useEffect } from 'react';
import { skipToken } from '@reduxjs/toolkit/query';
import { useGetEmployeeSalarySlipQuery } from 'src/redux/runPayroll/runPayrollApi';
import {
  useGetPayslipDocumentsQuery,
  useGetPayslipDeliveriesQuery,
} from 'src/redux/hr/payslip-api';

import { type PayslipSelection, payslipMatchesSelection } from './payslip-selection';

function accessDenied(result: { isError: boolean; error?: unknown }) {
  const { error } = result;
  return (
    result.isError &&
    !!error &&
    typeof error === 'object' &&
    'status' in error &&
    (error.status === 401 || error.status === 403)
  );
}

export function usePayslipDocuments(selection: PayslipSelection | null, canView: boolean) {
  const args =
    selection && canView
      ? { employeeId: selection.employeeId, monthYear: selection.monthYear }
      : skipToken;
  const versions = useGetPayslipDocumentsQuery(args, {
    refetchOnMountOrArgChange: true,
    refetchOnFocus: true,
  });
  const documentStatusKnown = versions.isSuccess && !versions.isFetching && !versions.isError;
  const currentDocument = versions.currentData?.find((version) => version.isCurrent);
  const slips = useGetEmployeeSalarySlipQuery(currentDocument ? args : skipToken);
  const selectionKey = selection?.key;
  const [deniedSelections, setDeniedSelections] = useState<
    Map<
      string,
      { documentRequestId?: string; deliveryRequestId?: string; summaryRequestId?: string }
    >
  >(() => new Map());
  // Keep an access denial attached to its selection until a new document request succeeds.
  const documentReadDenied = accessDenied(versions);
  const recordedDenial = selectionKey ? deniedSelections.get(selectionKey) : undefined;
  const documentAccessRestored =
    !!recordedDenial &&
    documentStatusKnown &&
    !!versions.requestId &&
    versions.requestId !== recordedDenial.documentRequestId;
  const documentQueryAccessDenied =
    documentReadDenied || (!!recordedDenial && !documentAccessRestored);
  const summaryReadDenied =
    accessDenied(slips) &&
    (!documentAccessRestored || slips.requestId !== recordedDenial?.summaryRequestId);
  const unknownDocumentStatus = versions.isFetching ? 'Refreshing status' : 'Status unavailable';
  const slip = payslipMatchesSelection(slips.currentData, selection) ? slips.currentData : null;
  const [viewedVersion, setViewedVersion] = useState<{ selection: string; id: string } | null>(
    null
  );
  const displayedDocument =
    viewedVersion && viewedVersion.selection === selection?.key
      ? (versions.currentData?.find((version) => version.id === viewedVersion.id) ??
        currentDocument)
      : currentDocument;
  const viewingCurrent = !!displayedDocument?.isCurrent && documentStatusKnown;
  const deliveries = useGetPayslipDeliveriesQuery(
    canView && !documentQueryAccessDenied && !summaryReadDenied
      ? (currentDocument?.salarySlipId ?? skipToken)
      : skipToken,
    {
      pollingInterval: 5000,
      skipPollingIfUnfocused: true,
      refetchOnMountOrArgChange: true,
    }
  );
  const deliveryReadDenied =
    accessDenied(deliveries) &&
    (!documentAccessRestored || deliveries.requestId !== recordedDenial?.deliveryRequestId);
  const documentAccessDenied = documentQueryAccessDenied || deliveryReadDenied || summaryReadDenied;
  const canReadDocument = canView && !documentAccessDenied;
  useEffect(() => {
    if (!selectionKey) return;
    if (documentReadDenied || deliveryReadDenied || summaryReadDenied) {
      setDeniedSelections((previous) => {
        const existing = previous.get(selectionKey);
        const deliveryRequestId = deliveries.requestId ?? existing?.deliveryRequestId;
        const summaryRequestId = slips.requestId ?? existing?.summaryRequestId;
        if (
          existing &&
          existing.documentRequestId === versions.requestId &&
          existing.deliveryRequestId === deliveryRequestId &&
          existing.summaryRequestId === summaryRequestId
        )
          return previous;
        const next = new Map(previous);
        next.set(selectionKey, {
          documentRequestId: versions.requestId,
          deliveryRequestId,
          summaryRequestId,
        });
        return next;
      });
    } else if (
      documentAccessRestored &&
      (!currentDocument ||
        (slips.isSuccess && !slips.isFetching && deliveries.isSuccess && !deliveries.isFetching))
    ) {
      setDeniedSelections((previous) => {
        if (!previous.has(selectionKey)) return previous;
        const next = new Map(previous);
        next.delete(selectionKey);
        return next;
      });
    }
  }, [
    selectionKey,
    documentReadDenied,
    deliveryReadDenied,
    summaryReadDenied,
    documentAccessRestored,
    currentDocument,
    versions.requestId,
    slips.requestId,
    slips.isSuccess,
    slips.isFetching,
    deliveries.requestId,
    deliveries.isSuccess,
    deliveries.isFetching,
  ]);
  return {
    versions,
    documentStatusKnown,
    currentDocument,
    slips,
    selectionKey,
    unknownDocumentStatus,
    slip,
    setViewedVersion,
    displayedDocument,
    viewingCurrent,
    deliveries,
    documentAccessDenied,
    canReadDocument,
  };
}
