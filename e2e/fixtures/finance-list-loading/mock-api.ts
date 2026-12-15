import { useEffect, useState, useSyncExternalStore } from 'react';
const noop = () => undefined;
let medium = 'medium-1';
let referenceLoading = true;
let selectedClass = 'All Classes';
let selectedDivision = 'All Divisions';
const notify = () => window.dispatchEvent(new Event('finance-reference-change'));
const subscribe = (listener: () => void) => {
  window.addEventListener('finance-reference-change', listener);
  return () => window.removeEventListener('finance-reference-change', listener);
};
export const finishReferences = () => {
  referenceLoading = false;
  notify();
};
export const changeScope = () => {
  medium = medium === 'medium-1' ? 'medium-2' : 'medium-1';
  referenceLoading = true;
  selectedClass = 'All Classes';
  selectedDivision = 'All Divisions';
  notify();
};
export const resolveRequests = () => window.dispatchEvent(new Event('finance-resolve'));
export const refreshRequests = () => window.dispatchEvent(new Event('finance-refresh'));
export function useFinanceAcademicFilters() {
  useSyncExternalStore(subscribe, () =>
    JSON.stringify([medium, referenceLoading, selectedClass, selectedDivision])
  );
  return {
    boards: [{ id: 'board', name: 'CBSE' }],
    mediums: [{ id: medium, name: medium === 'medium-1' ? 'English' : 'Gujarati' }],
    selectedBoard: 'board',
    selectedMedium: medium,
    selectedStandardId: selectedClass,
    selectedDivisionId: selectedDivision,
    isReady: true,
    contextLoading: false,
    classesLoading: referenceLoading,
    classOptions: [
      { id: 'All Classes', name: 'All Classes' },
      { id: 'class', name: 'Class 1' },
    ],
    divisionOptions: [
      { id: 'All Divisions', name: 'All Divisions' },
      { id: 'division', name: 'A' },
    ],
    isDivisionDisabled: selectedClass === 'All Classes',
    filterPayload: {
      academicYearId: 'year',
      boardId: 'board',
      educationMediumId: medium,
      standardId: selectedClass === 'class' ? 'class' : undefined,
      divisionId: selectedDivision === 'division' ? 'division' : undefined,
    },
    setSelectedBoard: noop,
    setSelectedMedium: changeScope,
    setSelectedStandardId: (id: string) => {
      selectedClass = id;
      selectedDivision = 'All Divisions';
      notify();
    },
    setSelectedDivisionId: (id: string) => {
      selectedDivision = id;
      notify();
    },
  };
}
function response(kind: string, params: any) {
  const pending =
    kind === 'concession'
      ? params.tab === 'pending'
      : Number(params.status ?? 0) === 0 && !params.completedOnly;
  const items = pending
    ? [1, 2].map((n) => ({
        id: 'synthetic-' + n,
        chargeId: 'synthetic-' + n,
        studentId: 'student-' + n,
        studentName: 'Synthetic student ' + n,
        grNumber: '100' + n,
        studentGrNo: '100' + n,
        rollNo: String(n),
        standardName: 'Class 1',
        divisionName: 'A',
        voucherNumber: 'SYNTHETIC-REF-' + n,
        originalReceiptNumber: 'SYNTHETIC-REC-' + n,
        refundMethod: 'Cash',
        workflowVersion: 1,
        chargeName: 'Synthetic charge ' + n,
        amount: 500,
        purposeDescription: 'Loading verification',
          dueDate: '2026-12-15T00:00:00Z',
        workflowStatus: 0,
        displayStatus: 0,
        concessionTypeName: 'Synthetic concession',
        concessionAmount: 500,
        requestedAmount: 500,
        calculatedAmount: 500,
        approvedAmount: 0,
        appliedAmount: 0,
        remainingAmount: 500,
        status: 0,
        availableActions: [],
        settlements: [],
        requestedByName: 'Synthetic maker',
        requestedByUserId: 'maker',
        requesterId: 'maker',
        creationTime: '2026-12-01T10:00:00Z',
        createdAt: '2026-12-01T10:00:00Z',
      }))
    : [];
  return {
    items,
    totalCount: items.length,
    statusCounts: { 0: 2, 2: 0, 3: 0, 7: 0, 8: 0 },
    pendingCount: 2,
    draftCount: 0,
    approvedCount: 0,
    rejectedCount: 0,
    cancelledCount: 0,
    partiallyReversedCount: 0,
    reversedCount: 0,
    inProcessCount: 0,
    completedCount: 0,
    appliedCount: 0,
    partiallyAppliedCount: 0,
  };
}
function useManualQuery(kind: string, params: any) {
  const key = JSON.stringify([kind, params]);
  const [resolvedKey, setResolvedKey] = useState<string | null>(null);
  const [previous, setPrevious] = useState<any>();
  useEffect(() => {
    const resolve = () => {
      setResolvedKey(key);
      setPrevious(response(kind, params));
    };
    const refresh = () => setResolvedKey(null);
    window.addEventListener('finance-resolve', resolve);
    window.addEventListener('finance-refresh', refresh);
    return () => {
      window.removeEventListener('finance-resolve', resolve);
      window.removeEventListener('finance-refresh', refresh);
    };
  }, [key]);
  return {
    data: previous,
    currentData: resolvedKey === key ? previous : undefined,
    isLoading: !previous,
    isFetching: resolvedKey !== key,
    isError: false,
    refetch: refreshRequests,
  };
}
export const useGetFeeRefundsQuery = (params: any) => useManualQuery('refund', params);
const chargeCategories = [
  { id: 'kits', name: 'Kits' },
  { id: 'trips', name: 'Trips' },
];
export const useGetChargeCategoryOptionsQuery = () => ({ currentData: chargeCategories });

function chargeFilterResponse(params: any) {
  const fixtures = [
    ['Cricket kit', 'kits', 0, '2026-12-10T12:00:00Z', 'class', 'division'],
    ['Cricket kit renewal', 'kits', 0, '2026-12-13T12:00:00Z', 'class', 'division'],
    ['Sports trip', 'trips', 0, '2026-12-10T12:00:00Z', 'class', 'division'],
    ['Chess kit', 'kits', 1, '2026-12-12T12:00:00Z', 'class', 'division'],
    ['Cricket kit completed', 'kits', 2, '2026-12-11T12:00:00Z', 'class', 'division'],
    ['Cricket kit rejected', 'kits', 3, '2026-12-12T12:00:00Z', 'other-class', 'other-division'],
  ] as const;
  const matches = fixtures
    .map(([chargeName, chargeCategoryId, workflowStatus, dueDate, standardId, divisionId], index) => ({
      chargeId: String(index),
      chargeName,
      chargeCategoryId,
      workflowStatus,
      dueDate,
      standardId,
      divisionId,
      categoryName: chargeCategories.find((item) => item.id === chargeCategoryId)?.name,
      amount: 150,
      studentCount: 1,
      purposeDescription: 'Filter verification',
      availableActions: [],
    }))
    .filter((charge) =>
      (!params.chargeCategoryId || charge.chargeCategoryId === params.chargeCategoryId) &&
      (!params.standardId || charge.standardId === params.standardId) &&
      (!params.divisionId || charge.divisionId === params.divisionId) &&
      (!params.dueDateFrom || charge.dueDate >= params.dueDateFrom) &&
      (!params.dueDateBefore || charge.dueDate < params.dueDateBefore) &&
      (!params.search || charge.chargeName.toLowerCase().includes(params.search.toLowerCase()))
    );
  const [pendingCount, inProcessCount, completedCount, rejectedCount] = [0, 1, 2, 3].map(
    (status) => matches.filter((item) => item.workflowStatus === status).length
  );
  const items = matches.filter((item) => item.workflowStatus === params.status);
  return {
    currentData: {
      items,
      totalCount: items.length,
      pendingCount,
      inProcessCount,
      completedCount,
      rejectedCount,
    },
  };
}

const useChargeFilterQuery = (params: any) => chargeFilterResponse(params);
export const useGetChargesQuery = new URLSearchParams(window.location.search).has('chargeFilters')
  ? useChargeFilterQuery
  : (params: any) => useManualQuery('charges', params);
export const useGetConcessionApplicationsQuery = (params: any) =>
  useManualQuery('concession', params);
export const useGetAdjustmentApplicationsQuery = (params: any) =>
  useManualQuery('adjustment', params);
const mutation = () => [() => ({ unwrap: async () => undefined }), { isLoading: false }];
export const concessionManagementApi = {};
export const useCancelConcessionRequestMutation = mutation;
export const useDeleteConcessionApplicationMutation = mutation;
export const useApproveConcessionRequestMutation = mutation;
export const usePreviewConcessionApprovalMutation = mutation;
export const useLazyGetConcessionApprovalContextQuery = mutation;
export const useGetConcessionApprovalContextQuery = () => ({});
export default function useQueryAndMutation(options: any): any {
  return options.type === 'mutation'
    ? mutation()
    : options.currentQueryAndMutation(options.params, options.options);
}
