'use client';

import { FinanceInsights } from 'src/screens/finance/components/FinanceInsights';
import type { RootState } from 'src/redux/store';
import type { IColumn, IParams } from 'src/components/customizabaleTable/types';
import type { FeeRefundRequestDto } from 'src/redux/finance/RefundManagement/feeRefundManage';

import { useSelector } from 'react-redux';
import { Label } from 'src/components/label';
import { fDate } from 'src/utils/format-time';
import { useSearchParams } from 'next/navigation';
import { formatNumber } from 'src/utils/formate_number';
import { Box, Tab, Tabs } from '@mui/material';
import React, { useMemo, useState } from 'react';
import { hasGrantedPermission } from 'src/utils/permissions';
import { financePermissions } from 'src/constants/finance-menu';
import CustomizableTable from 'src/components/customizabaleTable';
import { FeeRefundStatusType } from 'src/enums/feeRefund-status-type';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import FinanceListActionRow from 'src/screens/finance/components/FinanceListActionRow';
import FinanceListFilterRow from 'src/screens/finance/components/FinanceListFilterRow';
import { useFinanceReviewFilter } from 'src/screens/finance/hooks/useFinanceReviewFilter';
import { useFinanceStatusCounts } from 'src/screens/finance/hooks/useFinanceStatusCounts';
import { useGetFeeRefundsQuery } from 'src/redux/finance/RefundManagement/feeRefundManage';
import { feeReviewActionStyles } from 'src/screens/finance/components/feeReviewActionStyles';
import { useFinanceAcademicFilters } from 'src/screens/finance/hooks/useFinanceAcademicFilters';
import FinanceClassDivisionFilter from 'src/screens/finance/components/FinanceClassDivisionFilter';
import FinanceAcademicContextFilter from 'src/screens/finance/components/FinanceAcademicContextFilter';

import { serializeRefundWorklistFilters } from './refundWorklistFilters';

import type { IStudentFeeData } from '../type';

const STATUSES = [
  { value: FeeRefundStatusType.Pending, label: 'Pending', color: 'warning' },
  { value: FeeRefundStatusType.Approved, label: 'Approved', color: 'info' },
  { value: FeeRefundStatusType.Processed, label: 'Completed', color: 'success' },
  { value: FeeRefundStatusType.Rejected, label: 'Rejected', color: 'error' },
  { value: FeeRefundStatusType.Failed, label: 'Failed', color: 'error' },
] as const;

const linkedStatuses = new Map([
  ['approved', FeeRefundStatusType.Approved],
  ['completed', FeeRefundStatusType.Processed],
  ['failed', FeeRefundStatusType.Failed],
]);

const historicalLabels: Record<number, string> = {
  0: 'Submitted',
  1: 'Under review',
  2: 'Approved',
  3: 'Rejected',
  4: 'Cancelled',
  5: 'Draft',
  6: 'Processing',
  7: 'Completed',
  8: 'Failed',
  9: 'Reversed',
};

type WorklistProps = {
  primaryAction?: React.ReactNode;
  savedStatus?: FeeRefundStatusType;
  filters: ReturnType<typeof useFinanceAcademicFilters>;
  onView: (row: IStudentFeeData) => void;
  onEdit: (row: IStudentFeeData) => void;
  onApprove: (row: IStudentFeeData) => void;
  onReject: (row: IStudentFeeData) => void;
  onRecord: (row: IStudentFeeData) => void;
  onReplace: (row: IStudentFeeData) => void;
  onReturn: (row: IStudentFeeData) => void;
};

function toRow(item: FeeRefundRequestDto, index: number): IStudentFeeData {
  const payout = item.settlements?.[item.settlements.length - 1];
  return {
    id: index + 1,
    name: item.payerName || item.studentName || 'Payer unavailable',
    board: item.boardName ?? '',
    medium: item.educationMediumName ?? '',
    class: item.standardName ?? '',
    division: item.divisionName ?? '',
    classDivision: `${item.standardName || '—'} / ${item.divisionName || '—'}`,
    grNo: String(item.studentGrNumber ?? item.studentGrNo ?? ''),
    rollNo: String(item.studentRollNo ?? ''),
    totalPaidFees: 0,
    totalPendingFees: 0,
    refundAmount: item.approvedAmount || item.calculatedAmount,
    refundMethod: item.refundMethod ?? '',
    requestOrigin: item.requestOrigin ?? 'Staff',
    reason: item.reason ?? undefined,
    paymentDetails: item.paymentDetails ?? undefined,
    status: item.status,
    requestDate: item.submittedAt || item.creationTime,
    _refundRequestId: item.id,
    _studentId: item.studentId ?? undefined,
    _payerKind: item.employeeId ? 'Staff' : item.studentId ? 'Student' : 'Applicant',
    _availableActions: item.availableActions,
    _approvedAmount: item.approvedAmount,
    _refundMethod: item.refundMethod ?? undefined,
    _allowedPayoutMethods: item.allowedPayoutMethods,
    _expenseCategoryId: item.expenseCategoryId ?? undefined,
    _expenseCategoryName: item.expenseCategoryName ?? undefined,
    _payingBankAccountId: item.payingBankAccountId ?? undefined,
    _payingBankLabel: item.payingBankLabel ?? undefined,
    _defaultExpenseCategoryId: item.defaultExpenseCategoryId ?? undefined,
    _defaultPayingBankAccountId: item.defaultPayingBankAccountId ?? undefined,
    _settlementId: payout?.id,
    _voucherNumber: item.voucherNumber,
    _receiptNumber:
      item.sourceReceipts?.map((receipt) => receipt.receiptNumber).join(', ') ||
      item.originalReceiptNumber ||
      '',
    _payoutPending: payout?.status === 0,
    _payoutReference: payout?.externalReference,
    _paymentDate: payout?.settlementDate,
    _workflowVersion: item.workflowVersion,
  };
}

export default function RefundWorklist({
  primaryAction,
  savedStatus,
  filters,
  onView,
  onEdit,
  onApprove,
  onReject,
  onRecord,
  onReplace,
  onReturn,
}: WorklistProps) {
  const searchParams = useSearchParams();
  const linkedStatus = linkedStatuses.get(searchParams?.get('status') ?? '') ?? FeeRefundStatusType.Pending;
  const [selection, setSelection] = useState({ linkedStatus, status: savedStatus ?? linkedStatus });
  const status = selection.linkedStatus === linkedStatus ? selection.status : linkedStatus;
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState('');
  const [columnFilters, setColumnFilters] = useState<IParams['filters']>([]);
  const serializedFilters = useMemo(
    () => serializeRefundWorklistFilters(columnFilters),
    [columnFilters]
  );
  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const { refundActions } = financePermissions.fees;
  const can = (permission: string) => hasGrantedPermission(permissions, permission);
  const canReview = can(refundActions.approve) || can(refundActions.reject);
  const awaitingMyReview = useFinanceReviewFilter(canReview && status === FeeRefundStatusType.Pending);
  const scopeKey = JSON.stringify([
    currentYear?.id,
    awaitingMyReview,
    status,
    filters.filterPayload?.boardId,
    filters.filterPayload?.educationMediumId,
    filters.filterPayload?.standardId,
    filters.filterPayload?.divisionId,
    search,
    serializedFilters,
  ]);
  const [pagination, setPagination] = useState({ scopeKey, page: 0 });
  const page = pagination.scopeKey === scopeKey ? pagination.page : 0;
  // Reset before the query subscribes to the new scope, so an old page is never requested.
  if (pagination.scopeKey !== scopeKey) setPagination({ scopeKey, page: 0 });
  const setPage = (nextPage: number) => setPagination({ scopeKey, page: nextPage });
  const {
    currentData: data,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useGetFeeRefundsQuery(
    {
      academicYearId: currentYear?.id,
      boardId: filters.filterPayload?.boardId,
      academicMediumId: filters.filterPayload?.educationMediumId,
      standardId: filters.filterPayload?.standardId,
      divisionId: filters.filterPayload?.divisionId,
      status,
      awaitingMyReview: awaitingMyReview || undefined,
      summaryOnly: true,
      legacyHistory: false,
      workflowVersion: 1,
      search,
      filters: serializedFilters,
      skipCount: page * pageSize,
      maxResultCount: pageSize,
    },
    { skip: !filters.isReady || !currentYear?.id }
  );
  const statusCounts = useFinanceStatusCounts(
    JSON.stringify([currentYear?.id, filters.filterPayload, search, serializedFilters, awaitingMyReview]),
    data?.statusCounts
  );
  const tabCounts = STATUSES.map((entry) =>
    statusCounts ? (statusCounts[entry.value] ?? 0) : undefined
  );
  const refundMetrics = STATUSES.map(({ label }, index) => [label, tabCounts[index]] as const);
  const rows = useMemo(() => (data?.items ?? []).map(toRow), [data?.items]);
  const action = (
    row: IStudentFeeData,
    name: string,
    style: { icon: string; color?: string },
    handler: (row: IStudentFeeData) => void
  ) => ({ id: name, label: `${name} for ${row.name}`, ...style, onClick: () => handler(row) });

  return (
    <Box sx={{ display: 'flex', flex: 1, minHeight: 0, flexDirection: 'column', gap: 1 }}>
      <FinanceListFilterRow action={primaryAction} sx={{ mb: 0 }}>
        <FinanceAcademicContextFilter
          boards={filters.boards}
          mediums={filters.mediums}
          selectedBoard={filters.selectedBoard}
          selectedMedium={filters.selectedMedium}
          onBoardChange={filters.setSelectedBoard}
          onMediumChange={filters.setSelectedMedium}
          isLoading={filters.academicOptionsLoading}
        />
        <FinanceClassDivisionFilter
          classOptions={filters.classOptions}
          divisionOptions={filters.divisionOptions}
          selectedStandardId={filters.selectedStandardId}
          selectedDivisionId={filters.selectedDivisionId}
          isDivisionDisabled={filters.isDivisionDisabled}
          onClassChange={filters.setSelectedStandardId}
          onDivisionChange={filters.setSelectedDivisionId}
          classesLoading={filters.classesLoading}
        />
      </FinanceListFilterRow>
      <FinanceListActionRow action={
        <FinanceInsights
            title="Refund Insights"
            description="Refund counts by workflow status for the current academic scope and filters."
            showDescriptionInBody={false}
            guidance={!filters.isReady || !currentYear?.id ? 'Select an academic year, board and medium to view refund insights.' : undefined}
            error={isError}
            loading={isFetching && !statusCounts}
            onRetry={refetch}
            counts={refundMetrics}
            comparison={{ title: 'Refunds by Status', counts: refundMetrics }}
          />
      }>
        <Tabs
          value={status}
          onChange={(_, value) => {
            setSelection({ linkedStatus, status: value });
            setPage(0);
            setColumnFilters((current) => current.filter((filter) => filter.column !== 'status'));
          }}
          variant="scrollable"
          sx={{
            '& .MuiTabs-flexContainer': { gap: 2 },
            flexGrow: 1,
            px: 1,
          }}
        >
          {STATUSES.map((entry, index) => (
            <Tab
              key={entry.value}
              value={entry.value}
              label={
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  {entry.label}
                  <Label color={entry.color}>{tabCounts[index] ?? '-'}</Label>
                </Box>
              }
            />
          ))}
        </Tabs>
      </FinanceListActionRow>
      <Box sx={{ display: 'flex', flex: 1, minHeight: 0, overflow: 'hidden' }}>
        <CustomizableTable
          getRowAction={(row) => ({
            label: `Open refund for ${row.name}`,
            onClick: () => onView(row as IStudentFeeData),
          })}
          tableId="fee-refunds"
          tableTitle="Fee refunds"
          data={rows}
          columns={(
            [
              {
                id: 'rollNo',
                label: 'Roll No.',
                minWidth: 100,
                filterType: 'string',
                isFilter: true,
                isSort: false,
                sticky: true,
                stickyPosition: 'left',
              },
              {
                id: 'name',
                label: 'Student Name',
                minWidth: 180,
                sticky: true,
                stickyPosition: 'left',
                filterType: 'string',
                isFilter: true,
                isSort: false,
              },
              {
                id: 'grNo',
                label: 'GR No.',
                filterType: 'string',
                minWidth: 130,
                isFilter: true,
                isSort: false,
              },
              {
                id: '_voucherNumber',
                label: 'Refund no.',
                minWidth: 135,
                filterType: 'string',
                isFilter: true,
                isSort: false,
              },
              {
                id: 'classDivision',
                label: 'Class / Division',
                minWidth: 150,
                filterType: 'string',
                isFilter: true,
                isSort: false,
              },
              {
                id: '_receiptNumber',
                label: 'Original receipt',
                minWidth: 150,
                filterType: 'string',
                isFilter: true,
                isSort: false,
              },
              {
                cellSx: { textAlign: 'right' as const },
                id: 'refundAmount',
                label: 'Amount',
                minWidth: 125,
                filterType: 'formattedNumber',
                isFilter: true,
                isSort: false,
                render: (value) => (value == null ? '—' : formatNumber(value, 'INR')),
              },
              {
                id: 'refundMethod',
                label: 'Method',
                minWidth: 130,
                filterType: 'string',
                isFilter: true,
                isSort: false,
                render: (value, row) =>
                  value || (row.requestOrigin === 'Parent' &&
                    [FeeRefundStatusType.Pending, FeeRefundStatusType.UnderReview].includes(row.status)
                    ? 'To be assigned' : '—'),
              },
              {
                id: 'requestOrigin',
                label: 'Requested by',
                minWidth: 120,
                isFilter: false,
                isSort: false,
                render: (value) => (
                  <Label color={value === 'Parent' ? 'info' : 'default'}>{value}</Label>
                ),
              },
              {
                id: 'requestDate',
                label: 'Requested',
                minWidth: 115,
                filterType: 'date',
                isFilter: true,
                isSort: false,
                render: (value) => (value ? fDate(value, 'DD-MM-YYYY') : '—'),
              },
              {
                id: 'status',
                label: 'Status',
                minWidth: 125,
                sticky: true,
                stickyPosition: 'right',
                filterType: 'enum',
                isFilter: true,
                isSort: false,
                enumOptions: STATUSES.map(({ value, label }) => ({ value, label })),
                render: (value, row) => {
                  const entry = STATUSES.find((item) => item.value === value);
                  return (
                    <Box>
                      <Label
                        color={row._workflowVersion === 0 ? 'default' : (entry?.color ?? 'default')}
                      >
                        {row._workflowVersion === 0
                          ? (historicalLabels[Number(value)] ?? 'Historical')
                          : (entry?.label ?? 'Historical')}
                      </Label>
                    </Box>
                  );
                },
              },
              {
                align: 'left',
                id: 'actions',
                label: 'Actions',
                sticky: true,
                stickyPosition: 'right',
                isFilter: false,
                isSort: false,
                excludeFromExport: true,
                minWidth: 150,
                render: (_, row) => {
                  const actions: string[] = row._availableActions ?? [];
                  const refund = row as IStudentFeeData;
                  return (
                    <AdaptiveThreeDotsActions
                      directActionLimit={3}
                      moreLabel={`More refund actions for ${row.name}`}
                      placement="right-top"
                      actions={[
                        ...(can(refundActions.edit) && actions.includes('edit')
                          ? [action(refund, 'Edit', { icon: 'solar:pen-bold' }, onEdit)]
                          : []),
                        ...(can(refundActions.approve) && actions.includes('approve')
                          ? [action(refund, 'Approve', feeReviewActionStyles.approve, onApprove)]
                          : []),
                        ...(can(refundActions.reject) &&
                        actions.includes('reject') &&
                        (refund.status === FeeRefundStatusType.Pending ||
                          refund.status === FeeRefundStatusType.UnderReview)
                          ? [action(refund, 'Reject', feeReviewActionStyles.reject, onReject)]
                          : []),
                        ...(can(refundActions.process) && actions.includes('recordPayout')
                          ? [action(refund, 'Record payment', { icon: 'mdi:bank-transfer-out' }, onRecord)]
                          : []),
                        ...(can(refundActions.add) && actions.includes('createReplacement')
                          ? [action(refund, 'Create linked request', { icon: 'mdi:content-copy' }, onReplace)]
                          : []),
                        ...(can(refundActions.reverse) && actions.includes('returnPayout')
                          ? [
                              action(
                                refund,
                                'Record returned payment',
                                { icon: 'mdi:undo-variant' },
                                onReturn
                              ),
                            ]
                          : []),
                      ]}
                    />
                  );
                },
              },
            ] satisfies IColumn[]
          ).filter(
            (column) =>
              ![
                FeeRefundStatusType.Processed,
                FeeRefundStatusType.Rejected,
                FeeRefundStatusType.Failed,
              ].includes(status) || column.id !== 'actions'
          )}
          isLoading={isLoading || isFetching || filters.contextLoading}
          noDataText={
            isError
              ? 'Could not load refunds. Retry the page.'
              : awaitingMyReview ? 'No refunds awaiting your review.' : 'No refunds found.'
          }
          serverSide
          serverSidePagination
          serverSideSearch
          serverSideFilter
          filters={columnFilters}
          onServerFilter={(nextFilters) => {
            setColumnFilters(nextFilters);
            setPage(0);
          }}
          totalCount={data?.totalCount ?? 0}
          page={page}
          rowsPerPage={pageSize}
          searchTerm={search}
          onServerPagination={(nextPage, nextSize) => {
            setPage(nextPage - 1);
            setPageSize(nextSize);
          }}
          onServerSearch={(value) => {
            setSearch(value);
            setPage(0);
          }}
          wrapperProps={{ sx: { flex: 1, minHeight: 0, width: '100%' } }}
          tableContainerProps={{ sx: { height: 1 } }}
          searchFieldProps={{ placeholder: 'Search' }}
        />
      </Box>
    </Box>
  );
}
