'use client';

import { FinanceInsights } from 'src/screens/finance/components/FinanceInsights';
import type { RootState } from 'src/redux/store';
import type { LabelColor } from 'src/components/label';
import type { IColumn } from 'src/components/customizabaleTable/types';

import dayjs from 'dayjs';
import { useSelector } from 'react-redux';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { formatNumber } from 'src/utils/formate_number';
import { financePermissions } from 'src/constants/finance-menu';
import { Box, Tab, Tabs, Typography } from '@mui/material';
import CustomizableTable from 'src/components/customizabaleTable';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import React, { useRef, useMemo, useEffect, useCallback } from 'react';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import { useGetAdjustmentApplicationsQuery } from 'src/redux/finance/adjustments/adjustmentApi';

import FinanceListActionRow from '../../components/FinanceListActionRow';
import FinanceListFilterRow from '../../components/FinanceListFilterRow';
import { feeReviewActionStyles } from '../../components/feeReviewActionStyles';
import { useFinanceReviewFilter } from '../../hooks/useFinanceReviewFilter';
import { useFinancePermissions } from '../../hooks/useFinancePermissions';
import { useFinanceStatusCounts } from '../../hooks/useFinanceStatusCounts';
import { mapAdjustmentApplicationItem } from '../utils/mapAdjustmentApplication';
import { useAdjustmentWorklistQuery } from '../hooks/useAdjustmentWorklistQuery';
import { serializeFinanceTableFilters } from '../../components/financeTableQuery';
import { useFinanceAcademicFilters } from '../../hooks/useFinanceAcademicFilters';
import { AdjustmentTabEnum, AdjustmentStatusEnum } from '../enums/adjustment.enum';
import FinanceClassDivisionFilter from '../../components/FinanceClassDivisionFilter';
import FinanceAcademicContextFilter from '../../components/FinanceAcademicContextFilter';
import {
  ADJUSTMENT_TABS,
  ADJUSTMENT_STATUS_COLORS,
  formatAdjustmentStatusLabel,
} from '../constants/adjustmentOptions';

import type { AdjustmentRequest, IAdjustmentTableProps } from '../types/adjustment.types';

const AdjustmentTableContent: React.FC<IAdjustmentTableProps> = ({
  activeTab = AdjustmentTabEnum.Pending,
  onTabChange,
  tabCounts,
  onView,
  onApprove,
  onReject,
  onEdit,
  onDelete,
  academicFilters,
  primaryAction,
}) => {
  const access = useFinancePermissions(financePermissions.fees.adjustment);
  const canReview = access.canApprove || access.canReject;
  const awaitingMyReview = useFinanceReviewFilter(canReview);
  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const currentUserId = useSelector((state: RootState) => state.auth.user?.sub);

  const filters = academicFilters!;

  // Use the finance academic filters hook
  const {
    boards,
    mediums,
    selectedBoard: filterSelectedBoard,
    selectedMedium: filterSelectedMedium,
    selectedStandardId,
    selectedDivisionId,
    isReady,
    classOptions,
    divisionOptions,
    isDivisionDisabled,
    filterPayload,
    setSelectedBoard: setFilterBoard,
    setSelectedMedium: setFilterMedium,
    setSelectedStandardId,
    setSelectedDivisionId,
    academicOptionsLoading,
    classesLoading,
  } = filters;

  const [tableQuery, setTableQuery] = useAdjustmentWorklistQuery(activeTab);
  const tabs = { value: tableQuery.tab };
  const scope = JSON.stringify([currentYear?.id, filterPayload, awaitingMyReview]);
  const previousScope = useRef<string | null>(null);
  const page =
    previousScope.current !== null && previousScope.current !== scope ? 0 : tableQuery.page;
  useEffect(() => {
    if (!isReady) return;
    if (
      previousScope.current !== null &&
      previousScope.current !== scope &&
      tableQuery.page !== 0
    ) {
      setTableQuery((previous) => ({ ...previous, page: 0 }), true);
    }
    previousScope.current = scope;
  }, [scope, isReady, tableQuery.page, setTableQuery]);

  const listParams = useMemo(() => {
    if (!isReady || !filterPayload || !currentYear?.id) return null;

    const base = {
      boardId: filterPayload.boardId,
      educationMediumId: filterPayload.educationMediumId,
      academicYearId: currentYear.id,
      awaitingMyReview: awaitingMyReview || undefined,
      standardId: filterPayload.standardId,
      divisionId: filterPayload.divisionId,
      page: page + 1,
      pageSize: tableQuery.pageSize,
      filter: tableQuery.search || undefined,
      filters: serializeFinanceTableFilters(tableQuery.filters, { studentName: 'studentNameOnly' }),
    };

    if (tabs.value === AdjustmentTabEnum.Pending) {
      return { ...base, status: 0 };
    }
    if (tabs.value === AdjustmentTabEnum.Rejected) {
      return { ...base, status: 1 };
    }
    return { ...base, completedOnly: true };
  }, [
    currentYear?.id,
    filterPayload,
    awaitingMyReview,
    isReady,
    tabs.value,
    page,
    tableQuery.pageSize,
    tableQuery.search,
    tableQuery.filters,
  ]);

  const {
    currentData: applicationsData,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetAdjustmentApplicationsQuery,
    params: listParams,
    options: { skip: !listParams || !access.canView },
  });

  const data = useMemo(
    () => (applicationsData?.items ?? []).map(mapAdjustmentApplicationItem),
    [applicationsData?.items]
  );
  const fallbackCounts = awaitingMyReview ? undefined : tabCounts;
  const responseCounts = useMemo(
    () =>
      applicationsData
        ? {
            [AdjustmentTabEnum.Pending]:
              applicationsData?.pendingCount ?? fallbackCounts?.[AdjustmentTabEnum.Pending] ?? 0,
            [AdjustmentTabEnum.Approved]:
              applicationsData?.appliedCount != null ||
              applicationsData?.partiallyAppliedCount != null
                ? (applicationsData.appliedCount ?? 0) +
                  (applicationsData.partiallyAppliedCount ?? 0)
                : (fallbackCounts?.[AdjustmentTabEnum.Approved] ?? 0),
            [AdjustmentTabEnum.Rejected]:
              applicationsData?.rejectedCount ?? fallbackCounts?.[AdjustmentTabEnum.Rejected] ?? 0,
          }
        : fallbackCounts,
    [applicationsData, fallbackCounts]
  );

  const counts = useFinanceStatusCounts(
    JSON.stringify([scope, tableQuery.search, serializeFinanceTableFilters(tableQuery.filters, { studentName: 'studentNameOnly' })]),
    responseCounts
  );

  const canApproveRow = useCallback(
    (row: AdjustmentRequest) =>
      Boolean(
        currentUserId &&
        row.requestedByUserId !== currentUserId &&
        access.canApprove &&
        row.availableActions?.includes('Approve') &&
        (row.status === AdjustmentStatusEnum.Pending ||
          row.status === AdjustmentStatusEnum.PartiallyApplied) &&
        onApprove
      ),
    [access.canApprove, currentUserId, onApprove]
  );
  const canRejectRow = useCallback(
    (row: AdjustmentRequest) =>
      Boolean(
        currentUserId &&
        row.requestedByUserId !== currentUserId &&
        access.canReject &&
        row.availableActions?.includes('Reject') &&
        row.status === AdjustmentStatusEnum.Pending &&
        onReject
      ),
    [access.canReject, currentUserId, onReject]
  );
  const canEditRow = useCallback(
    (row: AdjustmentRequest) =>
      Boolean(onEdit && access.canAdd && row.availableActions?.includes('Edit')),
    [access.canAdd, onEdit]
  );
  const canDeleteRow = useCallback(
    (row: AdjustmentRequest) =>
      Boolean(onDelete && access.canDelete && row.availableActions?.includes('Delete')),
    [access.canDelete, onDelete]
  );
  const showActionsColumn = data.some(
    (row: AdjustmentRequest) =>
      canApproveRow(row) || canRejectRow(row) || canEditRow(row) || canDeleteRow(row)
  );
  const renderActions = useCallback(
    (params: { row: AdjustmentRequest }) => {
      const { row } = params;
      const isPartial = row.status === AdjustmentStatusEnum.PartiallyApplied;
      return (
        <AdaptiveThreeDotsActions
          directActionLimit={2}
          moreLabel={`More adjustment actions for ${row.studentName}`}
          placement="right-top"
          actions={[
            ...(canApproveRow(row)
              ? [
                  {
                    id: 'approve',
                    label: `${isPartial ? 'Apply remaining' : 'Approve'} for ${row.studentName}`,
                    ...feeReviewActionStyles.approve,
                    onClick: () => onApprove?.(row),
                  },
                ]
              : []),
            ...(canRejectRow(row)
              ? [
                  {
                    id: 'reject',
                    label: `Reject for ${row.studentName}`,
                    ...feeReviewActionStyles.reject,
                    onClick: () => onReject?.(row),
                  },
                ]
              : []),
            ...(canEditRow(row)
              ? [
                  {
                    id: 'edit',
                    label: `Edit for ${row.studentName}`,
                    icon: GlobalIcons.edit,
                    onClick: () => onEdit?.(row),
                  },
                ]
              : []),
            ...(canDeleteRow(row)
              ? [
                  {
                    id: 'delete',
                    label: `Delete for ${row.studentName}`,
                    icon: GlobalIcons.delete,
                    color: 'error.main',
                    onClick: () => onDelete?.(row),
                  },
                ]
              : []),
          ]}
        />
      );
    },
    [canApproveRow, canRejectRow, canEditRow, canDeleteRow, onApprove, onReject, onEdit, onDelete]
  );

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <FinanceListFilterRow action={primaryAction}>
        <FinanceAcademicContextFilter
          boards={boards}
          mediums={mediums}
          selectedBoard={filterSelectedBoard}
          selectedMedium={filterSelectedMedium}
          onBoardChange={setFilterBoard}
          onMediumChange={setFilterMedium}
          isLoading={academicOptionsLoading}
        />
        <FinanceClassDivisionFilter
          classOptions={classOptions}
          divisionOptions={divisionOptions}
          selectedStandardId={selectedStandardId}
          selectedDivisionId={selectedDivisionId}
          isDivisionDisabled={isDivisionDisabled}
          onClassChange={setSelectedStandardId}
          onDivisionChange={setSelectedDivisionId}
          classesLoading={classesLoading}
        />
      </FinanceListFilterRow>
      <FinanceListActionRow action={
        access.canView && <FinanceInsights
            title="Adjustment Insights"
            description="Matching requests follow the active worklist. Counts by status use the same academic scope and filters."
            guidance={!listParams ? 'Select the required academic filters to view adjustment insights.' : undefined}
            error={isError}
            loading={isFetching && !applicationsData}
            onRetry={refetch}
            counts={[['Matching requests', applicationsData?.totalCount], ...([
              ['Pending', applicationsData?.pendingCount],
              ['Applied', applicationsData?.appliedCount],
              ['Partially applied', applicationsData?.partiallyAppliedCount],
              ['Rejected', applicationsData?.rejectedCount],
            ] as const)]}
            comparison={{ title: 'Adjustments by Status', counts: [
              ['Pending', applicationsData?.pendingCount],
              ['Applied', applicationsData?.appliedCount],
              ['Partially applied', applicationsData?.partiallyAppliedCount],
              ['Rejected', applicationsData?.rejectedCount],
            ] }}
          />
      }>
        <Tabs
          variant="scrollable"
          value={tabs.value}
          onChange={(_e, value) => {
            setTableQuery((previous) => ({
              ...previous,
              tab: value,
              page: 0,
              filters: previous.filters.filter((filter) => filter.column !== 'status'),
            }));
            onTabChange?.(value as AdjustmentTabEnum);
          }}
          aria-label="Adjustment status"
          sx={{ '& .MuiTabs-flexContainer': { gap: 2 }, px: 1 }}
        >
          {ADJUSTMENT_TABS.map((tab) => (
            <Tab
              key={tab.value}
              value={tab.value}
              label={
                <Box display="flex" justifyContent="center" gap={1} alignItems="center">
                  {tab.label}
                  <Label color={tab.color as LabelColor}>{counts?.[tab.value] ?? '-'}</Label>
                </Box>
              }
            />
          ))}
        </Tabs>
      </FinanceListActionRow>

      <Box sx={{ display: 'flex', flex: 1, minHeight: 0, overflow: 'hidden' }}>
        <CustomizableTable
          getRowAction={(row) =>
            access.canView
              ? {
                  label: `Open ${row.studentName || 'record'}`,
                  onClick: () => {
                    onView(row as Parameters<typeof onView>[0]);
                  },
                }
              : undefined
          }
          tableId="adjustment-table"
          tableTitle="Fee adjustments"
          serverSidePagination
          serverSideSearch
          serverSideFilter
          page={page}
          rowsPerPage={tableQuery.pageSize}
          searchTerm={tableQuery.search}
          filters={tableQuery.filters}
          totalCount={applicationsData?.totalCount ?? 0}
          maxServerRowsPerPage={100}
          exportScope="loaded"
          onServerPagination={(nextPage, pageSize) =>
            setTableQuery((previous) => ({ ...previous, scope, page: nextPage - 1, pageSize }))
          }
          onServerSearch={(search) =>
            setTableQuery((previous) => ({ ...previous, scope, page: 0, search }))
          }
          onServerFilter={(nextFilters) =>
            setTableQuery((previous) => ({ ...previous, scope, page: 0, filters: nextFilters }))
          }
          onClearCriteria={() =>
            setTableQuery((previous) => ({ ...previous, scope, page: 0, search: '', filters: [] }))
          }
          isLoading={
            !applicationsData && (isLoading || isFetching || academicOptionsLoading || filters.contextLoading)
          }
          isRefreshing={Boolean(applicationsData && (isFetching || filters.contextLoading))}
          refreshIndicator="linear"
          error={isError ? { message: 'Could not load adjustments. Please try again.' } : undefined}
          onRetry={refetch}
          wrapperProps={{ sx: { flex: 1, minHeight: 0, width: 1 } }}
          tableContainerProps={{ sx: { height: 1 } }}
          noDataText={
            listParams
              ? (awaitingMyReview ? 'No adjustments awaiting your review.' : 'No adjustment records found.')
              : 'Select an academic context to load adjustments.'
          }
          columns={[
            {
              id: 'rollNumber',
              isSort: false,
              label: 'Roll No.',
              align: 'left',
              isFilter: true,
              filterType: 'string',
              width: 100,
              minWidth: 100,
              maxWidth: 130,
              sticky: true,
              stickyPosition: 'left',
            },
            {
              stickyPosition: 'left',
              id: 'studentName',
              isSort: false,
              label: 'Student Name',
              isFilter: true,
              filterType: 'string',
              align: 'left',
              width: 150,
              minWidth: 150,
              maxWidth: 220,
              sticky: true,
            },
            {
              id: 'studentGrNo',
              label: 'GR No.',
              filterType: 'string',
              minWidth: 130,
              isFilter: true,
              isSort: false,
            },
            {
              id: 'className',
              isSort: false,
              label: 'Class / Division',
              isFilter: true,
              filterType: 'string',
              align: 'left',
              width: 130,
              minWidth: 80,
              maxWidth: 150,
              render: (_v: any, row: any) =>
                row.className && row.divisionName
                  ? `${row.className} / ${row.divisionName}`
                  : row.className || '-',
            },
            {
              cellSx: { textAlign: 'right' as const },
              id: 'adjustmentAmount',
              isSort: false,
              label: 'Requested amount',
              align: 'left',
              isFilter: true,
              filterType: 'number',
              valueType: 'money',
              width: 130,
              minWidth: 110,
              maxWidth: 160,
              render: (value: number | null) =>
                value == null ? '—' : formatNumber(value, 'INR', { fractionDigits: 2 }),
            },
            {
              id: 'requestedBy',
              isSort: false,
              label: 'Requested by',
              isFilter: true,
              filterType: 'string',
              align: 'left',
              width: 140,
              minWidth: 120,
              maxWidth: 170,
            },
            {
              id: 'createdAt',
              isSort: false,
              label: 'Requested on',
              align: 'left',
              isFilter: true,
              filterType: 'date',
              width: 180,
              minWidth: 130,
              maxWidth: 180,
              render: (value: any) => (
                <Typography variant="body2">
                  {value ? dayjs(value).format('DD-MM-YYYY') : '-'}
                </Typography>
              ),
            },
            {
              stickyPosition: 'right',
              id: 'status',
              isSort: false,
              label: 'Status',
              align: 'left',
              isFilter: true,
              filterType: 'string',
              width: 110,
              minWidth: 90,
              maxWidth: 140,
              sticky: true,
              render: (value: any) => {
                const statusKey = value as keyof typeof ADJUSTMENT_STATUS_COLORS;
                const color = (ADJUSTMENT_STATUS_COLORS[statusKey] ?? 'default') as LabelColor;
                return (
                  <Label color={color}>
                    {typeof value === 'number' ? formatAdjustmentStatusLabel(value) : value}
                  </Label>
                );
              },
            } as IColumn,
            ...(showActionsColumn
              ? [
                  {
                    stickyPosition: 'right',
                    excludeFromExport: true,
                    id: 'actions',
                    label: 'Actions',
                    isFilter: false,
                    isSort: false,
                    align: 'left',
                    width: 140,
                    minWidth: 120,
                    sticky: true,
                    render: (_v: any, row: any) => renderActions({ row }),
                  } as IColumn,
                ]
              : []),
          ]}
          data={data}
          searchFieldProps={{ placeholder: 'Search' }}
        />
      </Box>
    </Box>
  );
};

function AdjustmentTableWithLocalFilters(props: IAdjustmentTableProps) {
  const academicFilters = useFinanceAcademicFilters({ reuseAcademicHierarchy: true });
  return <AdjustmentTableContent {...props} academicFilters={academicFilters} />;
}

export default function AdjustmentTable(props: IAdjustmentTableProps) {
  const { academicFilters } = props;
  return academicFilters ? (
    <AdjustmentTableContent {...props} />
  ) : (
    <AdjustmentTableWithLocalFilters {...props} />
  );
}
