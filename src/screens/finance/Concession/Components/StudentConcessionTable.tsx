'use client';

import { FinanceInsights } from 'src/screens/finance/components/FinanceInsights';
import type { RootState } from 'src/redux/store';
import type { LabelColor } from 'src/components/label';
import type { IColumn, IParams } from 'src/components/customizabaleTable/types';
import type {
  ConcessionApplication,
  ConcessionApprovalPreview,
} from 'src/redux/finance/ConcessionManagement/types';

import dayjs from 'dayjs';
import { useSelector } from 'react-redux';
import { useTabs } from 'src/hooks/use-tabs';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import { formatNumber } from 'src/utils/formate_number';
import { hasGrantedPermission } from 'src/utils/permissions';
import { FinanceImpactDialog } from 'src/screens/finance/components/FinanceImpactDialog';
import { financePermissions } from 'src/constants/finance-menu';
import { useConfirmWithUndo } from 'src/hooks/useConfirmWithUndo';
import CustomizableTable from 'src/components/customizabaleTable';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import React, { useRef, useMemo, useState, useEffect } from 'react';
import { ConcessionStatusType } from 'src/enums/concession-status-type';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import { isFinanceAdministratorSession } from 'src/utils/finance-admin-auto-approval';
import FinanceListActionRow from 'src/screens/finance/components/FinanceListActionRow';
import FinanceListFilterRow from 'src/screens/finance/components/FinanceListFilterRow';
import { useFinanceReviewFilter } from 'src/screens/finance/hooks/useFinanceReviewFilter';
import { useFinanceStatusCounts } from 'src/screens/finance/hooks/useFinanceStatusCounts';
import { feeReviewActionStyles } from 'src/screens/finance/components/feeReviewActionStyles';
import { serializeFinanceTableFilters } from 'src/screens/finance/components/financeTableQuery';
import FinanceClassDivisionFilter from 'src/screens/finance/components/FinanceClassDivisionFilter';
import FinanceAcademicContextFilter from 'src/screens/finance/components/FinanceAcademicContextFilter';
import { useConcessionApprovalPreflight } from 'src/screens/finance/hooks/useConcessionApprovalPreflight';
import { Box, Tab, Tabs, Alert, Stack, Button, Typography } from '@mui/material';
import {
  useFinanceAcademicFilters,
  type UseFinanceAcademicFiltersResult,
} from 'src/screens/finance/hooks/useFinanceAcademicFilters';
import {
  concessionManagementApi,
  useGetConcessionApplicationsQuery,
  useDeleteConcessionApplicationMutation,
} from 'src/redux/finance/ConcessionManagement/concessionManagementApi';

import ConcessionApprovalDialog from './ConcessionApprovalDialog';
import ConcessionDialogStudentDetails from './ConcessionDialogStudentDetails';
import { canDecideConcession } from '../concessionDecisionEligibility';
import {
  concessionStatusTab,
  toConcessionTableRow,
  concessionStatusLabel,
  concessionStatusColor,
  concessionStatusOptions,
  expandConcessionStatusFilters,
} from './concessionTablePresentation';

import type { IStudentInfo } from '../type';

interface ICombinedProps {
  onRequestConcession?: (student: IStudentInfo) => void;
  onReject: (request: ConcessionApplication) => void;
  onAddConcession: () => void;
  onViewConcession?: (student: IStudentInfo) => void;
  onEditConcession?: (student: IStudentInfo) => void;
  onViewAllConcession?: (student: IStudentInfo) => void;
}

interface StudentConcessionTableProps extends ICombinedProps {
  primaryAction?: React.ReactNode;
  academicFilters?: UseFinanceAcademicFiltersResult;
  initialTab?: 'pending' | 'approved';
}

const StudentConcessionTable: React.FC<StudentConcessionTableProps> = ({
  onReject,
  onAddConcession,
  onRequestConcession,
  onViewConcession,
  onEditConcession,
  onViewAllConcession,
  academicFilters,
  primaryAction,
  initialTab = 'pending',
}) => {
  const localFilters = useFinanceAcademicFilters({ enabled: !academicFilters });
  const filters = academicFilters || localFilters;
  const {
    boards,
    mediums,
    selectedBoard,
    selectedMedium,
    selectedStandardId,
    selectedDivisionId,
    isReady,
    classOptions,
    divisionOptions,
    isDivisionDisabled,
    filterPayload,
    setSelectedBoard,
    setSelectedMedium,
    setSelectedStandardId,
    setSelectedDivisionId,
    academicOptionsLoading,
    classesLoading,
  } = filters;
  const tabs = useTabs(initialTab);
  const currentYear = useSelector((state: RootState) => state.globalState.currentYear);
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const actions = financePermissions.fees.concessionActions;
  const canApprove = hasGrantedPermission(permissions, actions.approve);
  const canReject = hasGrantedPermission(permissions, actions.reject);
  const canReview = canApprove || canReject;
  const awaitingMyReview = useFinanceReviewFilter(canReview);
  const scopeKey = JSON.stringify([filterPayload, tabs.value, awaitingMyReview]);
  const [tableQuery, setTableQuery] = useState<{
    page: number;
    rowsPerPage: number;
    search: string;
    filters: IParams['filters'];
    sorts: IParams['sorts'];
    scopeKey: string;
  }>({ page: 0, rowsPerPage: 10, search: '', filters: [], sorts: [], scopeKey });
  const page = tableQuery.scopeKey === scopeKey ? tableQuery.page : 0;
  useEffect(() => {
    setTableQuery((previous) =>
      previous.scopeKey === scopeKey ? previous : { ...previous, page: 0, scopeKey }
    );
  }, [scopeKey]);
  const currentUser = useSelector((state: RootState) => state.auth.user);
  const currentUserId = currentUser?.sub as string | undefined;
  const isAdministrator = isFinanceAdministratorSession({ profile: currentUser });
  const canAdd = hasGrantedPermission(permissions, actions.add);
  const canEdit = hasGrantedPermission(permissions, actions.edit);
  const canDelete = hasGrantedPermission(permissions, actions.delete);
  const [selectedConcession, setSelectedConcession] = useState<ConcessionApplication | null>(null);
  const [approvalRequest, setApprovalRequest] = useState<{
    request: ConcessionApplication;
    preview: ConcessionApprovalPreview;
  } | null>(null);
  const canConfirmApproval =
    approvalRequest &&
    canApprove &&
    canDecideConcession(
      currentUserId,
      approvalRequest.request.requesterId,
      approvalRequest.request.submittedById,
      isAdministrator
    );
  const { prepareApproval, isCheckingApproval } = useConcessionApprovalPreflight();
  const deleteCommandKey = useRef('');
  const removeConcessionDialog = useBoolean();
  const { confirmWithUndo } = useConfirmWithUndo();
  const [deleteConcessionRequest] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useDeleteConcessionApplicationMutation,
  });

  const {
    currentData: allConcessionData,
    isLoading: isLoadingConcessionData,
    isFetching: isFetchingConcessionData,
    isError: concessionError,
    refetch: refetchConcessions,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetConcessionApplicationsQuery,
    params: {
      academicYearId: filterPayload?.academicYearId,
      boardId: filterPayload?.boardId,
      educationMediumId: filterPayload?.educationMediumId,
      standardId:
        filterPayload?.standardId === 'All Classes' ? undefined : filterPayload?.standardId,
      divisionId:
        filterPayload?.divisionId === 'All Divisions' ? undefined : filterPayload?.divisionId,
      tab: tabs.value,
      awaitingMyReview: awaitingMyReview || undefined,
      page: page + 1,
      pageSize: tableQuery.rowsPerPage,
      search: tableQuery.search || undefined,
      filters: serializeFinanceTableFilters(expandConcessionStatusFilters(tableQuery.filters)),
      sortBy: tableQuery.sorts[0]?.column,
      sortOrder: tableQuery.sorts[0]?.direction,
    },
    options: {
      skip: !isReady,
      refetchOnMountOrArgChange: 30,
    },
  });

  const tableData = useMemo(
    () => (allConcessionData?.items || []).map(toConcessionTableRow),
    [allConcessionData?.items]
  );

  const responseCounts = useMemo(
    () =>
      allConcessionData
        ? {
            pending: (allConcessionData?.pendingCount ?? 0) + (allConcessionData?.draftCount ?? 0),
            approved:
              (allConcessionData?.approvedCount ?? 0) +
              (allConcessionData?.partiallyReversedCount ?? 0) +
              (allConcessionData?.reversedCount ?? 0),
            rejected:
              (allConcessionData?.rejectedCount ?? 0) + (allConcessionData?.cancelledCount ?? 0),
          }
        : undefined,
    [allConcessionData]
  );

  const concessionCounts = useFinanceStatusCounts(
    JSON.stringify([
      filterPayload,
      awaitingMyReview,
      tableQuery.search,
      serializeFinanceTableFilters(expandConcessionStatusFilters(tableQuery.filters)),
    ]),
    responseCounts
  );

  const TABS = useMemo(
    () => [
      {
        label: 'Pending',
        value: 'pending',
        count: concessionCounts?.pending,
        color: 'warning',
      },
      {
        label: 'Approved',
        value: 'approved',
        count: concessionCounts?.approved,
        color: 'success',
      },
      {
        label: 'Rejected',
        value: 'rejected',
        count: concessionCounts?.rejected,
        color: 'error',
      },
    ],
    [concessionCounts]
  );

  return (
    <>
      <FinanceListFilterRow action={primaryAction}>
        <FinanceAcademicContextFilter
          boards={boards}
          mediums={mediums}
          selectedBoard={selectedBoard}
          selectedMedium={selectedMedium}
          onBoardChange={setSelectedBoard}
          onMediumChange={setSelectedMedium}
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
        <FinanceInsights
            title="Concession Insights"
            description="Request counts for the current academic scope and filters. The groups match the worklist tabs."
            showDescriptionInBody={false}
            guidance={!isReady ? 'Select a board and medium to view these insights.' : undefined}
            error={isReady && concessionError}
            loading={isFetchingConcessionData && !concessionCounts}
            onRetry={refetchConcessions}
            counts={TABS.map(({ label, count }) => [label, count])}
            comparison={{ title: 'Concession Worklists', counts: TABS.map(({ label, count }) => [label, count]) }}
          />
      }>
        <Tabs
          variant="scrollable"
          value={tabs.value}
          onChange={(event, value) => {
            tabs.onChange(event, value);
            setTableQuery((previous) => ({
              ...previous,
              page: 0,
              filters: previous.filters.filter((filter) => filter.column !== 'status'),
            }));
          }}
          sx={{
            '& .MuiTabs-flexContainer': { gap: 2 },
            flexGrow: 1,
            px: 1,
          }}
        >
          {TABS.map((tab) => (
            <Tab
              key={String(tab.value)}
              value={tab.value}
              sx={{ fontSize: '12px' }}
              label={
                <Box display="flex" justifyContent="center" gap={1} alignItems="center">
                  {tab.label}
                  <Label color={tab.color as LabelColor}>{tab.count ?? '-'}</Label>
                </Box>
              }
            />
          ))}
        </Tabs>
      </FinanceListActionRow>
      <CustomizableTable
        getRowAction={(row) =>
          onViewConcession
            ? {
                label: `Open ${row.studentIdentity || 'record'}`,
                onClick: () => {
                  onViewConcession?.(row as IStudentInfo);
                },
              }
            : undefined
        }
        tableId="student-concession-table"
        tableTitle="Concessions"
        wrapperProps={{ sx: { flex: 1, minHeight: 0 } }}
        tableContainerProps={{ sx: { height: 1 } }}
        isLoading={isLoadingConcessionData || isFetchingConcessionData || filters.contextLoading}
        serverSidePagination
        maxServerRowsPerPage={100}
        serverSideSearch
        serverSideFilter
        serverSideSort
        serverSideSortMode="single"
        page={page}
        rowsPerPage={tableQuery.rowsPerPage}
        filters={tableQuery.filters}
        sorts={tableQuery.sorts}
        totalCount={allConcessionData?.totalCount ?? 0}
        onServerPagination={(nextPage, rowsPerPage) =>
          setTableQuery((previous) => ({ ...previous, page: nextPage - 1, rowsPerPage, scopeKey }))
        }
        onServerSearch={(search) => setTableQuery((previous) => ({ ...previous, page: 0, search }))}
        onServerFilter={(columnFilters) => {
          const statusFilters = columnFilters.filter((filter) => filter.column === 'status');
          const statusFilter = statusFilters[statusFilters.length - 1];
          const nextTab = statusFilter && concessionStatusTab(Number(statusFilter.value));
          if (nextTab) tabs.setValue(nextTab);
          const nextFilters = statusFilter
            ? [...columnFilters.filter((filter) => filter.column !== 'status'), statusFilter]
            : columnFilters;
          setTableQuery((previous) => ({ ...previous, page: 0, filters: nextFilters }));
        }}
        onServerSort={(_column, sorts) =>
          setTableQuery((previous) => ({ ...previous, page: 0, sorts }))
        }
        errorContent={
          concessionError ? (
            <Alert
              severity="error"
              action={<Button onClick={() => refetchConcessions()}>Retry</Button>}
            >
              Could not load concessions. Try again or clear the filters.
            </Alert>
          ) : undefined
        }
        columns={(
          [
            {
              id: 'rollNo',
              label: 'Roll No.',
              align: 'left',
              width: 140,
              minWidth: 140,
              maxWidth: 120,
              filterType: 'string',
              isFilter: true,
              render: (value) => (
                <Typography variant="caption" fontSize="13px">
                  {value ?? '-'}
                </Typography>
              ),
              sticky: true,
              stickyPosition: 'left',
            },
            {
              id: 'studentName',
              label: 'Student Name',
              filterType: 'string',
              isFilter: true,
              align: 'left',
              sticky: true,
              stickyPosition: 'left',
              minWidth: 200,
            },
            {
              id: 'grNumber',
              label: 'GR No.',
              filterType: 'string',
              minWidth: 130,
              isFilter: true,
              isSort: true,
            },
            {
              id: 'classDivision',
              label: 'Class/Division',
              filterType: 'string',
              isFilter: true,
              align: 'left',
              minWidth: 150,
              render: (value, row) => (
                <Typography variant="caption" fontSize="13px">
                  {value || '-'}
                </Typography>
              ),
            },
            {
              id: 'concessionTypeName',
              label: 'Concession Type',
              filterType: 'string',
              isFilter: true,
              align: 'left',
              width: 160,
              minWidth: 140,
              maxWidth: 200,
            },
            {
              cellSx: { textAlign: 'right' as const },
              id: 'concessionAmount',
              label: 'Amount',
              filterType: 'number',
              isFilter: true,
              width: 130,
              minWidth: 110,
              maxWidth: 160,
              render: (value) => (
                <Typography variant="caption" fontSize="13px">
                  {value == null ? '-' : formatNumber(value, 'INR')}
                </Typography>
              ),
            },
            {
              id: 'createdAt',
              label: 'Requested On',
              filterType: 'date',
              isFilter: true,
              align: 'left',
              width: 180,
              minWidth: 180,
              maxWidth: 160,
              render: (value) =>
                value ? (
                  <Typography variant="caption" fontSize="13px">
                    {dayjs(value).format('DD-MM-YYYY')}
                  </Typography>
                ) : (
                  '-'
                ),
            },
            {
              id: 'status',
              label: 'Status',
              filterType: 'enum',
              enumOptions: concessionStatusOptions(),
              isFilter: true,
              isSort: false,
              sticky: true,
              stickyPosition: 'right',
              minWidth: 140,
              width: 140,
              render: (value) => (
                <Label color={concessionStatusColor(value)}>{concessionStatusLabel(value)}</Label>
              ),
            },
            {
              id: 'actions',
              label: 'Actions',
              align: 'left',
              width: 150,
              minWidth: 140,
              isSort: false,
              isFilter: false,
              excludeFromExport: true,
              sticky: true,
              stickyPosition: 'right',
              render: (value, row) => {
                const request = row as ConcessionApplication;
                const isDraft = row.status === ConcessionStatusType.Draft;
                const isPending = row.status === ConcessionStatusType.Pending;
                const isOwnRequest = Boolean(
                  currentUserId &&
                  (currentUserId.toLowerCase() === row.requesterId?.toLowerCase() ||
                    currentUserId.toLowerCase() === row.submittedById?.toLowerCase())
                );
                const canDecide = canDecideConcession(
                  currentUserId,
                  row.requesterId,
                  row.submittedById,
                  isAdministrator
                );
                const decisionTooltip =
                  !currentUserId || !row.requesterId
                    ? 'Decision identity is unavailable'
                    : 'You cannot approve or reject your own request';
                const serverAllows = (action: string) =>
                  row.availableActions?.includes(action) === true;
                const canReplaceRow =
                  canAdd &&
                  serverAllows('create-replacement') &&
                  (row.status === ConcessionStatusType.Rejected ||
                    row.status === ConcessionStatusType.Cancelled);
                return (
                  <AdaptiveThreeDotsActions
                    directActionLimit={3}
                    placement="right-top"
                    moreLabel={`More actions for ${row.studentIdentity}`}
                    sx={{ justifyContent: 'flex-start' }}
                    actions={[
                      ...((isPending || isDraft) &&
                      canApprove &&
                      (serverAllows('approve') || isOwnRequest)
                        ? [
                            {
                              id: 'approve',
                              label: `Approve ${row.studentIdentity}`,
                              ...feeReviewActionStyles.approve,
                              disabled:
                                isCheckingApproval ||
                                !canDecide ||
                                !serverAllows('approve'),
                              tooltip: !canDecide
                                ? decisionTooltip
                                : !serverAllows('approve')
                                  ? 'Approval is unavailable for this request. Refresh to check its current state.'
                                  : undefined,
                              onClick: async () => {
                                if (!canDecide || !serverAllows('approve')) return;
                                const preview = await prepareApproval(row.id);
                                if (preview) {
                                  setApprovalRequest({ request, preview });
                                }
                              },
                            },
                          ]
                        : []),
                      ...((isPending || isDraft) &&
                      canReject &&
                      (serverAllows('reject') || isOwnRequest)
                        ? [
                            {
                              id: 'reject',
                              label: `Reject ${row.studentIdentity}`,
                              ...feeReviewActionStyles.reject,
                              disabled: !canDecide || !serverAllows('reject'),
                              tooltip: !canDecide
                                ? decisionTooltip
                                : !serverAllows('reject')
                                  ? 'Rejection is unavailable for this request. Refresh to check its current state.'
                                  : undefined,
                              onClick: () => {
                                if (canDecide && serverAllows('reject')) onReject(request);
                              },
                            },
                          ]
                        : []),
                      ...((isDraft || isPending) && canEdit && serverAllows('edit')
                        ? [
                            {
                              id: 'edit',
                              label: `Edit ${row.studentIdentity}`,
                              icon: GlobalIcons.edit,
                              onClick: () => onEditConcession?.(row as IStudentInfo),
                            },
                          ]
                        : []),
                      ...(isDraft && canDelete && serverAllows('delete')
                        ? [
                            {
                              id: 'delete',
                              label: 'Delete',
                              ariaLabel: `Delete ${row.studentIdentity}`,
                              icon: GlobalIcons.delete,
                              color: 'error.main',
                              onClick: () => {
                                setSelectedConcession(row as ConcessionApplication);
                                deleteCommandKey.current = window.crypto.randomUUID();
                                removeConcessionDialog.onTrue();
                              },
                            },
                          ]
                        : []),
                      ...(canReplaceRow
                        ? [
                            {
                              id: 'replace',
                              label: `Create replacement for ${row.studentIdentity}`,
                              icon: 'solar:copy-bold',
                              onClick: () =>
                                onRequestConcession?.({
                                  ...(row as unknown as IStudentInfo),
                                  id: undefined,
                                  concessionRequestId: undefined,
                                  studentConcessionTypeRequestId: undefined,
                                  sourceRequestId: row.id,
                                }),
                            },
                          ]
                        : []),
                    ]}
                  />
                );
              },
            },
          ] satisfies IColumn[]
        ).filter((column) => column.id !== 'actions' || tabs.value === 'pending')}
        data={tableData}
        noDataText={awaitingMyReview ? 'No concessions awaiting your review in this tab.' : 'No concessions in this tab.'}
        emptyAction={
          canAdd ? (
            <Button
              variant="contained"
              size="small"
              startIcon={<Iconify icon={GlobalIcons.addIcon} />}
              aria-label="Add concession request"
              onClick={onAddConcession}
            >
              Add Concession Request
            </Button>
          ) : undefined
        }
        searchFieldProps={{ placeholder: 'Search' }}
      />

      {canConfirmApproval && (
        <ConcessionApprovalDialog
          academicYearId={filterPayload?.academicYearId}
          academicYearName={
            currentYear?.id === filterPayload?.academicYearId ? currentYear?.name : undefined
          }
          requestId={approvalRequest.request.id}
          student={approvalRequest.request}
          concessionName={approvalRequest.request.concessionTypeName}
          policyCode={approvalRequest.request.concessionPolicyCode}
          initialPreview={approvalRequest.preview}
          refreshPreview={() => prepareApproval(approvalRequest.request.id)}
          onClose={() => setApprovalRequest(null)}
        />
      )}

      <FinanceImpactDialog
        open={removeConcessionDialog.value}
        onClose={() => {
          setSelectedConcession(null);
          removeConcessionDialog.onFalse();
        }}
        title="Delete Concession Draft?"
        disableBackdropClick
        content={
          <Stack spacing={2}>
            <ConcessionDialogStudentDetails student={selectedConcession} />
            <Typography variant="body2">Delete this concession draft?</Typography>
          </Stack>
        }
        action={
          <Button
            type="button"
            startIcon={<Iconify icon="mdi:delete-outline" />}
            variant="contained"
            color="error"
            size="small"
            onClick={() => {
              removeConcessionDialog.onFalse();
              if (selectedConcession) {
                confirmWithUndo({
                  item: selectedConcession,
                  onOptimisticRemove: (dispatchFn, setDeleteIndex) => {
                    dispatchFn(
                      concessionManagementApi.util.updateQueryData(
                        'getConcessionApplications',
                        {
                          boardId: selectedBoard,
                          educationMediumId: selectedMedium,
                        },
                        (draft) => {
                          const index = draft?.items?.findIndex(
                            (item: any) => item.id === selectedConcession.id
                          );
                          if (index !== -1) {
                            setDeleteIndex(index);
                            draft.items.splice(index, 1);
                          }
                        }
                      )
                    );
                    setSelectedConcession(null);
                  },
                  onUndoRestore: () => {},
                  onCommit: () => {
                    if (!deleteCommandKey.current) {
                      deleteCommandKey.current = window.crypto.randomUUID();
                    }

                    return deleteConcessionRequest({
                      concessionRequestId: selectedConcession.id,
                      requestConcurrencyStamp: selectedConcession.concurrencyStamp,
                      idempotencyKey: deleteCommandKey.current,
                    });
                  },
                });
              }
            }}
          >
            Delete draft
          </Button>
        }
      />
    </>
  );
};

export default StudentConcessionTable;
