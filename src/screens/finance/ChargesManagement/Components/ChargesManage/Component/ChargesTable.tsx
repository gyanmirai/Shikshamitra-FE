'use client';

import { FinanceInsights } from 'src/screens/finance/components/FinanceInsights';
import type { IParams } from 'src/components/customizabaleTable/types';
import type { DateRange } from 'src/components/custom-date-range-picker';

import { useTabs } from 'src/hooks/use-tabs';
import { Label } from 'src/components/label';
import { fDate } from 'src/utils/format-time';
import { GlobalIcons } from 'src/utils/icons';
import { skipToken } from '@reduxjs/toolkit/query';
import { formatNumber } from 'src/utils/formate_number';
import CustomSelect from 'src/components/custom-select';
import React, { useMemo, useState, useEffect } from 'react';
import CustomizableTable from 'src/components/customizabaleTable';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { Box, Tab, Tabs, Alert, Stack, Button, Typography } from '@mui/material';
import { CustomDateRangePicker } from 'src/components/custom-date-range-picker';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import FinanceListActionRow from 'src/screens/finance/components/FinanceListActionRow';
import FinanceListFilterRow from 'src/screens/finance/components/FinanceListFilterRow';
import { useFinanceReviewFilter } from 'src/screens/finance/hooks/useFinanceReviewFilter';
import { useFinanceStatusCounts } from 'src/screens/finance/hooks/useFinanceStatusCounts';
import { feeReviewActionStyles } from 'src/screens/finance/components/feeReviewActionStyles';
import { ChargeWorkflowStatus, ChargeWorkflowStatusOptions } from 'src/enums/fee-charges-status';
import { useChargePermissions } from 'src/screens/finance/ChargesManagement/useChargePermissions';
import FinanceClassDivisionFilter from 'src/screens/finance/components/FinanceClassDivisionFilter';
import FinanceAcademicContextFilter from 'src/screens/finance/components/FinanceAcademicContextFilter';
import {
  useGetChargesQuery,
  useGetChargeCategoryOptionsQuery,
} from 'src/redux/finance/ChargeManagement/chargeApi';
import {
  useFinanceAcademicFilters,
  type UseFinanceAcademicFiltersResult,
} from 'src/screens/finance/hooks/useFinanceAcademicFilters';

import { serializeChargeTableFilters } from './chargeTableFilters';

import type { IChargeData } from './type';

const PENDING = ChargeWorkflowStatus.Pending;
const ALL_CATEGORIES = { id: 'all', name: 'All Categories' };
const chargeFilterSize = { width: 180, maxWidth: '100%' };
const EMPTY_DUE_DATES: DateRange = [null, null];

const ChargesTable = ({
  onView,
  onEdit,
  onApprove,
  onReject,
  onVoid,
  onRemove,
  academicFilters,
  selectedTab,
  setSelectedTab,
  primaryAction,
}: {
  onView: (data: IChargeData) => void;
  onEdit: (data: IChargeData) => void;
  onApprove: (data: IChargeData) => void;
  onReject: (data: IChargeData) => void;
  onVoid: (data: IChargeData) => void;
  onRemove: (data: IChargeData) => void;
  academicFilters?: UseFinanceAcademicFiltersResult;
  selectedTab: string | number;
  setSelectedTab: (value: string | number) => void;
  primaryAction?: React.ReactNode;
}) => {
  const localFilters = useFinanceAcademicFilters({ enabled: !academicFilters, includeWorkContext: false });
  const filters = academicFilters || localFilters;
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

  const tabs = useTabs(selectedTab);
  const permissions = useChargePermissions();
  const canReview = permissions.canApprove || permissions.canReject;
  const awaitingMyReview = useFinanceReviewFilter(canReview);
  const pageContext = JSON.stringify([
    tabs.value,
    awaitingMyReview,
    filterPayload?.academicYearId,
    filterSelectedBoard,
    filterSelectedMedium,
    filterPayload?.standardId,
    filterPayload?.divisionId,
  ]);
  const [pagination, setPagination] = useState({ context: pageContext, page: 1 });
  // A new academic scope or worklist must request page one on its first render.
  const page = pagination.context === pageContext ? pagination.page : 1;
  const setPage = (nextPage: number) => setPagination({ context: pageContext, page: nextPage });
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<{ academicYearId: string; id: string }>();
  const [dueDates, setDueDates] = useState<DateRange>(EMPTY_DUE_DATES);
  const [columnFilters, setColumnFilters] = useState<IParams['filters']>([]);
  const [sorts, setSorts] = useState<IParams['sorts']>([]);
  const serializedFilters = useMemo(
    () => serializeChargeTableFilters(columnFilters),
    [columnFilters]
  );

  const academicYearId = filterPayload?.academicYearId;
  const categoryOptions = useGetChargeCategoryOptionsQuery(
    filters.academicYearId || academicYearId || skipToken
  );
  const categoryId = category?.academicYearId === academicYearId ? category?.id : undefined;
  const [dueFrom, dueTo] = dueDates;
  const dueDateFrom = dueFrom?.startOf('day').toISOString();
  const dueDateBefore = dueTo?.add(1, 'day').startOf('day').toISOString();
  const hasChargeFilters = Boolean(categoryId || dueDateFrom || dueDateBefore);
  const resetChargeFilters = () => {
    setCategory(undefined);
    setDueDates(EMPTY_DUE_DATES);
    setPage(1);
  };

  useEffect(() => {
    setSelectedTab(tabs.value);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabs.value]);

  useEffect(() => {
    setPagination((current) =>
      current.context === pageContext ? current : { context: pageContext, page: 1 }
    );
  }, [pageContext]);

  const {
    currentData: chargesData,
    isLoading: chargesLoading,
    isFetching: chargesFetching,
    isError: chargesError,
    refetch,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetChargesQuery,
    params: {
      academicYearId,
      boardId: filterSelectedBoard,
      educationMediumId: filterSelectedMedium,
      standardId: filterPayload?.standardId,
      divisionId: filterPayload?.divisionId,
      status: tabs.value,
      awaitingMyReview: awaitingMyReview || undefined,
      page,
      pageSize,
      search: search || undefined,
      chargeCategoryId: categoryId,
      dueDateFrom,
      dueDateBefore,
      filters: serializedFilters,
      sortBy: sorts[0]?.column,
      sortOrder: sorts[0]?.direction,
    },
    options: {
      skip:
        !filterPayload?.academicYearId || !filterSelectedBoard || !filterSelectedMedium || !isReady,
    },
  });

  const responseCounts = useMemo(
    () =>
      chargesData
        ? {
            pending: chargesData.pendingCount ?? 0,
            inProcess: chargesData.inProcessCount ?? 0,
            completed: chargesData.completedCount ?? 0,
            rejected: chargesData.rejectedCount ?? 0,
          }
        : undefined,
    [chargesData]
  );
  const chargeCounts = useFinanceStatusCounts(
    JSON.stringify([
      filterPayload?.academicYearId,
      filterSelectedBoard,
      filterSelectedMedium,
      filterPayload?.standardId,
      filterPayload?.divisionId,
      awaitingMyReview,
      search,
      categoryId,
      dueDateFrom,
      dueDateBefore,
      serializedFilters,
    ]),
    responseCounts
  );

  const TABS = useMemo(
    () =>
      ChargeWorkflowStatusOptions.map((option) => ({
        ...option,
        count: [
          chargeCounts?.pending,
          chargeCounts?.inProcess,
          chargeCounts?.completed,
          chargeCounts?.rejected,
        ][option.value],
      })),
    [chargeCounts]
  );

  // Table data — backend already filters by status; no client-side status filter needed
  const chargeMetrics = TABS.map(({ label, count }) => [label, count] as const);
  const tableData = useMemo(
    () =>
      chargesData?.items?.map((item: IChargeData) => ({
        ...item,
        chargeId: item.chargeId || item.id || '',
        amount:
          item.amount !== undefined && item.amount !== null
            ? parseFloat(String(item.amount).replace(/,/g, ''))
            : 0,
        description: item.purposeDescription || '-',
        dueDate: item.dueDate,
      })),
    [chargesData?.items]
  );

  return (
    <>
      <FinanceListFilterRow>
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
        <CustomSelect
          label="Charge Category"
          options={[ALL_CATEGORIES, ...(categoryOptions.currentData ?? [])]}
          labelKey="name"
          valueKey="id"
          value={categoryId ?? ALL_CATEGORIES.id}
          isLoading={categoryOptions.isFetching && !categoryOptions.currentData}
          disabled={!academicYearId || !categoryOptions.currentData}
          error={categoryOptions.isError}
          onChange={(value) => {
            if (!academicYearId || typeof value !== 'string') return;
            setCategory(value === ALL_CATEGORIES.id ? undefined : { academicYearId, id: value });
            setPage(1);
          }}
          formControlProps={{ sx: chargeFilterSize }}
        />
        <Box sx={chargeFilterSize}>
          <CustomDateRangePicker
            label="Due Date"
            dateFormat="DD/MM/YYYY"
            placeholder="All dates"
            value={dueDates}
            onChange={(range) => {
              setDueDates(range);
              setPage(1);
            }}
            onClear={() => {
              setDueDates(EMPTY_DUE_DATES);
              setPage(1);
            }}
          />
        </Box>
        {categoryOptions.isError && (
          <Button size="small" onClick={() => categoryOptions.refetch()}>
            Retry loading categories
          </Button>
        )}
        {hasChargeFilters && (
          <Button size="small" onClick={resetChargeFilters} sx={{ alignSelf: 'center' }}>
            Clear charge filters
          </Button>
        )}
      </FinanceListFilterRow>
      <FinanceListActionRow action={
        <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
          <FinanceInsights
            title="Charge Insights"
            description="Charge counts for the current academic scope and worklist filters."
            guidance={!isReady ? 'Select a board and medium to view these insights.' : undefined}
            error={isReady && chargesError}
            loading={chargesFetching && !chargeCounts}
            onRetry={refetch}
            counts={chargeMetrics}
            comparison={{ title: 'Charges by Workflow', counts: chargeMetrics }}
          />
          {primaryAction}
        </Stack>
      }>
        <Tabs
          variant="scrollable"
          value={tabs.value}
          onChange={(event, value) => {
            tabs.onChange(event, value);
            setPage(1);
            setColumnFilters((current) =>
              current.filter((filter) => filter.column !== 'workflowStatus')
            );
          }}
          sx={{
            '& .MuiTabs-flexContainer': { gap: 2 },
            flexGrow: 1,
            px: 1,
          }}
        >
          {TABS.map((tab) => (
            <Tab
              key={tab.value}
              value={tab.value}
              sx={{ fontSize: '12px' }}
              label={
                <Box display="flex" justifyContent="center" gap={1} alignItems="center">
                  {tab.label}
                  <Label color={tab.color}>{tab.count ?? '-'}</Label>
                </Box>
              }
            />
          ))}
        </Tabs>
      </FinanceListActionRow>

      <CustomizableTable
        getRowAction={(row) =>
          permissions.canView
            ? {
                label: `Open ${row.chargeName || 'record'}`,
                onClick: () => {
                  onView(row as IChargeData);
                },
              }
            : undefined
        }
        tableId="charges-table"
        tableTitle="Charges"
        isLoading={chargesLoading || chargesFetching || filters.contextLoading}
        errorContent={
          chargesError ? (
            <Alert
              severity="error"
              action={
                <Button color="inherit" size="small" onClick={() => refetch()}>
                  Retry
                </Button>
              }
            >
              Could not load charges. Try again or clear the filters.
            </Alert>
          ) : undefined
        }
        noDataText={
          <Box component="span" display="flex" flexDirection="column" alignItems="center" gap={1}>
            {hasChargeFilters ? (
              <span>No charges match the selected filters.</span>
            ) : (
              <>
                <span>{awaitingMyReview ? 'No charges awaiting your review.' : 'No charges found.'}</span>
                {!awaitingMyReview && permissions.canAdd && primaryAction}
              </>
            )}
          </Box>
        }
        columns={[
          {
            id: 'chargeName',
            label: 'Charge Name',
            align: 'left',
            isFilter: true,
            filterType: 'string',
            width: 140,
            minWidth: 140,
            maxWidth: 220,
            sticky: true,
            stickyPosition: 'left',
            render: (value) => (
              <Typography variant="caption" fontSize="13px">
                {value || '-'}
              </Typography>
            ),
          },
          {
            id: 'studentCount',
            label: 'Students',
            align: 'left',
            filterType: 'number',
            isFilter: true,
            isSort: true,
            minWidth: 120,
            maxWidth: 180,
            render: (_value, row: any) => {
              const total: number = row.studentCount ?? 0;
              const processed: number = row.processedCount ?? 0;
              return (
                <Box>
                  <Typography variant="body2">{total} assigned</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {processed} reviewed
                  </Typography>
                </Box>
              );
            },
          },
          {
            id: 'paidStudentCount',
            label: 'Student Payment Status',
            align: 'left',
            // The combined progress display has no scalar column-filter contract.
            isFilter: false,
            filterType: 'number',
            isSort: true,
            minWidth: 230,
            exportValue: (_value, row) =>
              row.paidStudentCount == null ||
              row.outstandingStudentCount == null ||
              row.waivedStudentCount == null
                ? 'Payment progress unavailable'
                : `${row.paidStudentCount} paid · ${row.outstandingStudentCount} outstanding · ${row.waivedStudentCount} with waiver`,
            render: (_value, row) =>
              row.paidStudentCount == null ||
              row.outstandingStudentCount == null ||
              row.waivedStudentCount == null ? (
                <Typography variant="body2" color="text.secondary">
                  Payment progress unavailable
                </Typography>
              ) : (
                <Box>
                  <Typography variant="body2">
                    {row.paidStudentCount} paid · {row.outstandingStudentCount} outstanding
                  </Typography>
                  {!!row.waivedStudentCount && (
                    <Typography variant="caption" color="text.secondary">
                      {row.waivedStudentCount} with waiver
                    </Typography>
                  )}
                </Box>
              ),
          },
          {
            id: 'categoryName',
            label: 'Charge Category',
            align: 'left',
            isFilter: true,
            filterType: 'string',
            isSort: false,
            minWidth: 150,
            maxWidth: 220,
          },
          {
            cellSx: { textAlign: 'right' as const },
            id: 'amount',
            label: 'Amount',
            filterType: 'number',
            align: 'left',
            isFilter: true,
            minWidth: 100,
            maxWidth: 160,
            render: (value) => (value == null ? '—' : formatNumber(value, 'INR')),
          },
          {
            id: 'description',
            label: 'Description',
            align: 'left',
            filterType: 'string',
            isFilter: true,
            isSort: false,
            minWidth: 160,
            maxWidth: 280,
            cellSx: { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
            render: (value) => (
              <Typography
                variant="caption"
                fontSize="13px"
                sx={{
                  maxWidth: 250,
                  whiteSpace: 'nowrap',
                  textOverflow: 'ellipsis',
                  overflow: 'hidden',
                }}
              >
                {value || '-'}
              </Typography>
            ),
          },
          {
            id: 'dueDate',
            label: 'Due Date',
            align: 'left',
            filterType: 'date',
            isFilter: true,
            minWidth: 100,
            maxWidth: 150,
            render: (value) => (value ? fDate(value, 'DD-MM-YYYY') : '—'),
          },
          {
            id: 'workflowStatus',
            label: 'Status',
            align: 'left',
            sticky: true,
            stickyPosition: 'right',
            filterType: 'enum',
            enumOptions: [...ChargeWorkflowStatusOptions],
            isFilter: true,
            isSort: false,
            width: 110,
            minWidth: 110,
            render: (value) => {
              const option = ChargeWorkflowStatusOptions.find((item) => item.value === value);
              return <Label color={option?.color ?? 'default'}>{option?.label ?? 'Unknown'}</Label>;
            },
          },
          {
            id: 'actions',
            label: 'Actions',
            align: 'left',
            isSort: false,
            isFilter: false,
            width: 150,
            minWidth: 120,
            sticky: true,
            stickyPosition: 'right',
            excludeFromExport: true,
            render(_value, row: any) {
              const isPending = row.displayStatus === PENDING;
              const actions: string[] = row.availableActions ?? [];
              const canEdit = isPending && permissions.canEdit && actions.includes('Edit');
              const canDelete = isPending && permissions.canDelete && actions.includes('Delete');
              const canApprove = permissions.canApprove && actions.includes('Approve');
              const canReject = permissions.canReject && actions.includes('Reject');
              const canVoid = permissions.canVoid && actions.includes('Void');
              const showCancel =
                permissions.canVoid &&
                (canVoid ||
                  row.workflowStatus === ChargeWorkflowStatus.InProcess ||
                  row.workflowStatus === ChargeWorkflowStatus.Completed ||
                  row.paidStudentCount > 0 ||
                  row.outstandingStudentCount > 0 ||
                  row.waivedStudentCount > 0);
              const name = row.chargeName || 'charge';
              return (
                <AdaptiveThreeDotsActions
                  directActionLimit={3}
                  moreLabel={`More actions for ${name}`}
                  placement="right-top"
                  sx={{ justifyContent: 'flex-start' }}
                  actions={[
                    ...(canEdit
                      ? [
                          {
                            id: 'edit',
                            label: `Edit ${name}`,
                            icon: GlobalIcons.edit,
                            onClick: () => onEdit(row as IChargeData),
                          },
                        ]
                      : []),
                    ...(canApprove
                      ? [
                          {
                            id: 'approve',
                            label: `Approve ${name}`,
                            ...feeReviewActionStyles.approve,
                            onClick: () => onApprove(row as IChargeData),
                          },
                        ]
                      : []),
                    ...(canReject
                      ? [
                          {
                            id: 'reject',
                            label: `Reject ${name}`,
                            ...feeReviewActionStyles.reject,
                            onClick: () => onReject(row as IChargeData),
                          },
                        ]
                      : []),
                    ...(canDelete
                      ? [
                          {
                            id: 'delete',
                            label: 'Delete charge',
                            icon: GlobalIcons.delete,
                            color: 'error.main',
                            onClick: () => onRemove(row as IChargeData),
                          },
                        ]
                      : []),
                    ...(showCancel
                      ? [
                          {
                            id: 'void',
                            label: 'Cancel Charge',
                            disabled: !canVoid,
                            tooltip: canVoid
                              ? `Cancel ${name}`
                              : 'Collected charges cannot be cancelled. Reverse the collection through reconciliation or use the refund workflow.',
                            icon: 'mdi:cancel-circle-outline',
                            color: 'warning.main',
                            onClick: () => onVoid(row as IChargeData),
                          },
                        ]
                      : []),
                  ]}
                />
              );
            },
          },
        ]}
        data={tableData || []}
        serverSidePagination
        serverSideSearch
        totalCount={chargesData?.totalCount ?? 0}
        page={page - 1}
        rowsPerPage={pageSize}
        searchTerm={search}
        onServerPagination={(nextPage, nextPageSize) => {
          setPage(nextPage);
          setPageSize(nextPageSize);
        }}
        onServerSearch={(value) => {
          setSearch(value);
          setPage(1);
        }}
        serverSideFilter
        filters={columnFilters}
        onServerFilter={(nextFilters) => {
          setColumnFilters(nextFilters);
          setPage(1);
        }}
        serverSideSort
        serverSideSortMode="single"
        sorts={sorts}
        onServerSort={(_column, nextSorts) => {
          setSorts(nextSorts);
          setPage(1);
        }}
        wrapperProps={{ sx: { flex: 1, minHeight: 0 } }}
        tableContainerProps={{ sx: { height: 1 } }}
        searchFieldProps={{ placeholder: 'Search' }}
      />
    </>
  );
};

export default ChargesTable;
