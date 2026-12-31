import { FinanceInsights } from 'src/screens/finance/components/FinanceInsights';
import type { RootState } from 'src/redux/store';
import type { IColumn, IParams } from 'src/components/customizabaleTable/types';
import type {
  FeeReceiptListItem,
  GetFeeReceiptListParams,
} from 'src/redux/invoiceAndReceipt/feeReceiptApi';

import dayjs from 'dayjs';
import { Alert, Box, Button } from '@mui/material';
import { useSelector } from 'react-redux';
import { formatNumber } from 'src/utils/formate_number';
import CustomSelect from 'src/components/custom-select';
import React, { lazy, Suspense, useMemo, useState, useCallback } from 'react';
import CustomizableTable from 'src/components/customizabaleTable';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { useFinanceAcademicFilters } from 'src/screens/finance/hooks/useFinanceAcademicFilters';
import FinanceClassDivisionFilter from 'src/screens/finance/components/FinanceClassDivisionFilter';
import { serializeFinanceTableFilters } from 'src/screens/finance/components/financeTableQuery';
import FinanceAcademicContextFilter from 'src/screens/finance/components/FinanceAcademicContextFilter';
import { FinanceDocumentSkeleton } from 'src/screens/finance/components/FinanceContentSkeletons';
import {
  FeeReceiptKind,
  FEE_RECEIPT_KIND_LABELS,
  useGetFeeReceiptListQuery,
  FeeReceiptVerificationStatus,
  FEE_RECEIPT_VERIFICATION_LABELS,
} from 'src/redux/invoiceAndReceipt/feeReceiptApi';

const ReceiptPreviewDialog = lazy(() => import('./Components/ReceiptPreviewDialog'));

const RECEIPT_KIND_OPTIONS = [
  { label: 'All', value: 'All' },
  { label: FEE_RECEIPT_KIND_LABELS[FeeReceiptKind.FinalFee], value: FeeReceiptKind.FinalFee },
  { label: FEE_RECEIPT_KIND_LABELS[FeeReceiptKind.FinalCharge], value: FeeReceiptKind.FinalCharge },
  {
    label: FEE_RECEIPT_KIND_LABELS[FeeReceiptKind.ProvisionalFee],
    value: FeeReceiptKind.ProvisionalFee,
  },
  {
    label: FEE_RECEIPT_KIND_LABELS[FeeReceiptKind.ProvisionalCharge],
    value: FeeReceiptKind.ProvisionalCharge,
  },
];

const DEFAULT_PAGE_SIZE = 20;
const MONTH_OPTIONS = [
  { label: 'All months', value: 'All' },
  ...Array.from({ length: 12 }, (_, index) => ({
    label: dayjs().month(index).format('MMMM'),
    value: String(index + 1),
  })),
];

const ReceiptManagement = () => {
  const { currentYear } = useSelector((state: RootState) => state.globalState);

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
  } = useFinanceAcademicFilters();

  const [selectedMonth, setSelectedMonth] = useState('All');
  const [selectedKind, setSelectedKind] = useState<string>('All');
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<IParams['filters']>([]);

  React.useEffect(() => {
    setSelectedMonth('All');
    setSkipCount(0);
  }, [currentYear?.id]);

  // ── Pagination state ──────────────────────────────────────────────────────

  const [skipCount, setSkipCount] = useState(0);
  const [maxResultCount, setMaxResultCount] = useState(DEFAULT_PAGE_SIZE);

  // ── Preview state ──────────────────────────────────────────────────────────

  const [previewReceiptId, setPreviewReceiptId] = useState<string | null>(null);

  const resetPagination = useCallback(() => setSkipCount(0), []);

  const handleBoardChange = useCallback(
    (boardId: string) => {
      setSelectedBoard(boardId);
      resetPagination();
    },
    [resetPagination, setSelectedBoard]
  );

  const handleMediumChange = useCallback(
    (mediumId: string) => {
      setSelectedMedium(mediumId);
      resetPagination();
    },
    [resetPagination, setSelectedMedium]
  );

  const handleClassChange = useCallback(
    (standardId: string) => {
      setSelectedStandardId(standardId);
      resetPagination();
    },
    [resetPagination, setSelectedStandardId]
  );

  const handleDivisionChange = useCallback(
    (divisionId: string) => {
      setSelectedDivisionId(divisionId);
      resetPagination();
    },
    [resetPagination, setSelectedDivisionId]
  );

  // ── RTK Query ─────────────────────────────────────────────────────────────

  const queryParams = useMemo<GetFeeReceiptListParams | null>(() => {
    if (!currentYear?.id || !isReady || !filterPayload) return null;
    return {
      academicYearId: currentYear.id,
      boardId: filterPayload.boardId,
      educationMediumId: filterPayload.educationMediumId,
      standardId: filterPayload.standardId,
      divisionId: filterPayload.divisionId,
      month: selectedMonth === 'All' ? undefined : Number(selectedMonth),
      receiptKind:
        selectedKind && selectedKind !== 'All'
          ? (Number(selectedKind) as FeeReceiptKind)
          : undefined,
      search: search || undefined,
      filters: serializeFinanceTableFilters(filters, { studentName: 'studentNameOnly' }),
      skipCount,
      maxResultCount,
    };
  }, [currentYear?.id, isReady, filterPayload, selectedMonth, selectedKind, search, filters, skipCount, maxResultCount]);

  const {
    currentData,
    isLoading: isReceiptListLoading,
    isFetching: isReceiptListFetching,
    error: receiptListError,
    refetch: refetchReceipts,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetFeeReceiptListQuery,
    params: queryParams,
    options: { skip: queryParams === null, refetchOnMountOrArgChange: 15 },
    popupConfig: { error: false },
  });

  const tableData = useMemo<FeeReceiptListItem[]>(
    () => (currentData?.items ?? []).map((item: FeeReceiptListItem) => ({
      ...item,
      grNumber: item.grNumber ?? (item.grNo == null ? undefined : String(item.grNo)),
    })),
    [currentData?.items]
  );
  const totalCount: number = currentData?.totalCount ?? 0;
  const receiptKinds = new Map<string, number>();
  for (const receipt of tableData) {
    receiptKinds.set(receipt.receiptKindLabel, (receiptKinds.get(receipt.receiptKindLabel) ?? 0) + 1);
  }
  const receiptMetrics = [['Matching receipts', currentData?.totalCount] as const, ...receiptKinds];

  // ── Columns ───────────────────────────────────────────────────────────────

  const columns: IColumn[] = useMemo(
    () => [
      {
        id: 'rollNo',
        isFilter: true,
        filterType: 'string',
        label: 'Roll No.',
        align: 'left',
        width: 96,
        minWidth: 100,
        maxWidth: 120,
        render: (value) => value ?? '—',
        sticky: true,
        stickyPosition: 'left',
        stickyOnMobile: false,
      },
      {
        stickyPosition: 'left',
        id: 'studentName',
        isFilter: true,
        filterType: 'string',
        label: 'Student Name',
        align: 'left',
        width: 150,
        minWidth: 150,
        maxWidth: 200,
        sticky: true,
        stickyOnMobile: false,
      },
      {
        id: 'grNumber',
        label: 'GR No.',
        filterType: 'string',
        minWidth: 130,
        isFilter: true,
        isSort: false,
      },
      {
        stickyPosition: 'left',
        id: 'receiptNumber',
        isFilter: true,
        filterType: 'string',
        label: 'Receipt No.',
        align: 'left',
        width: 140,
        minWidth: 120,
        maxWidth: 160,
        sticky: true,
      },
      {
        id: 'receiptKind',
        isFilter: true,
        filterType: 'string',
        label: 'Receipt Type',
        align: 'left',
        width: 140,
        minWidth: 140,
        maxWidth: 200,
        render: (value, row) => {
          const label = row.receiptKindLabel || FEE_RECEIPT_KIND_LABELS[value as FeeReceiptKind] || '—';
          return label.replace(/^(Provisional )?Receipt \(([^)]+)\)$/, '$1$2 Receipt');
        },
      },
      {
        id: 'paymentMethodLabel',
        isFilter: true,
        filterType: 'string',
        label: 'Payment Method',
        minWidth: 140,
        render: (value) => value || 'Not recorded',
      },
      {
        id: 'verificationStatus',
        isFilter: true,
        filterType: 'string',
        label: 'Verification',
        minWidth: 140,
        render: (value, row) => row.linkedFinalReceiptNumber
          ? `Final receipt: ${row.linkedFinalReceiptNumber}`
          : FEE_RECEIPT_VERIFICATION_LABELS[value as FeeReceiptVerificationStatus] || 'Not required',
      },
      {
        id: 'receiptDate',
        label: 'Receipt Date',
        align: 'left',
        width: 120,
        filterType: 'date',
        minWidth: 110,
        maxWidth: 160,
        render: (value) => {
          const d = new Date(value);
          return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString('en-IN');
        },
      },
      {
        id: 'totalPaidAmount',
        label: 'Paid Amount',
        align: 'right',
        cellSx: { fontVariantNumeric: 'tabular-nums' },
        width: 144,
        minWidth: 136,
        maxWidth: 144,
        filterType: 'number',
        sticky: true,
        stickyPosition: 'right',
        render: (value) => formatNumber(value ?? 0, 'INR'),
      },
    ],
    []
  );

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <FinanceInsights
        inHeader
        title="Receipt Insights"
        description="Matching receipts follow the active filters. Receipt kinds on the chart cover the current table page."
        showDescriptionInBody={false}
        guidance={queryParams === null ? 'Select an academic year, board and medium to view receipt insights.' : undefined}
        loading={isReceiptListFetching && !currentData}
        error={Boolean(receiptListError)}
        onRetry={refetchReceipts}
        counts={receiptMetrics}
        comparison={{ title: 'Receipt Kinds on This Page', counts: receiptMetrics.slice(1) }}
      />
      {/* ── Filter bar ──────────────────────────────────────────────────────── */}
      <Box
        display="flex"
        flexWrap="wrap"
        gap={1}
        sx={{
          borderRadius: 2,
          bgcolor: 'background.paper',
          boxShadow: 'var(--shadows-3)',
          mt: 1,
          mb: 1,
          p: 1,
        }}
      >
        <FinanceAcademicContextFilter
          boards={boards}
          mediums={mediums}
          selectedBoard={selectedBoard}
          selectedMedium={selectedMedium}
          onBoardChange={handleBoardChange}
          onMediumChange={handleMediumChange}
          isLoading={academicOptionsLoading}
        />
        <FinanceClassDivisionFilter
          classOptions={classOptions}
          divisionOptions={divisionOptions}
          selectedStandardId={selectedStandardId}
          selectedDivisionId={selectedDivisionId}
          isDivisionDisabled={isDivisionDisabled}
          onClassChange={handleClassChange}
          onDivisionChange={handleDivisionChange}
          classesLoading={classesLoading}
        />
        <CustomSelect
          label="Month"
          options={MONTH_OPTIONS}
          value={selectedMonth}
          onChange={(value) => {
            setSelectedMonth(String(value));
            resetPagination();
          }}
          labelKey="label"
          valueKey="value"
          formControlProps={{ sx: { maxWidth: 160, width: '100%' } }}
        />
        <CustomSelect
          options={RECEIPT_KIND_OPTIONS}
          label="Receipt Type"
          value={selectedKind}
          onChange={(val) => {
            setSelectedKind(val as string);
            resetPagination();
          }}
          labelKey="label"
          valueKey="value"
          formControlProps={{ sx: { maxWidth: 160, width: '100%' } }}
        />
      </Box>

      {receiptListError && currentData && (
        <Alert
          severity="error"
          action={<Button color="inherit" size="small" onClick={() => refetchReceipts()}>Retry</Button>}
        >
          Unable to refresh receipts. Showing the last loaded results.
        </Alert>
      )}

      {/* ── Table ────────────────────────────────────────────────────────────── */}
      <CustomizableTable
        getRowAction={(row) => ({
          label: `Open ${row.receiptNumber || 'record'}`,
          onClick: () => {
            setPreviewReceiptId(row.id);
          },
        })}
        tableId="fee-receipts"
        tableTitle="Receipts"
        columns={columns}
        data={tableData}
        isLoading={
          (!isReady && academicOptionsLoading) ||
          isReceiptListLoading ||
          (isReceiptListFetching && !currentData)
        }
        error={currentData ? undefined : receiptListError}
        onRetry={() => refetchReceipts()}
        serverSidePagination
        serverSideSearch
        serverSideFilter
        filters={filters}
        onServerFilter={(value) => {
          setFilters(value);
          resetPagination();
        }}
        searchTerm={search}
        rowsPerPage={maxResultCount}
        defaultRowsPerPage={DEFAULT_PAGE_SIZE}
        searchFieldProps={{ placeholder: 'Search' }}
        onServerSearch={(value) => {
          setSearch(value);
          resetPagination();
        }}
        page={Math.floor(skipCount / maxResultCount)}
        onServerPagination={(page: number, rowsPerPage: number) => {
          setSkipCount((page - 1) * rowsPerPage);
          setMaxResultCount(rowsPerPage);
        }}
        totalCount={totalCount}
        maxServerRowsPerPage={100}
        noDataText={
          !isReady ? (
            <>Select a Board and Medium to view receipts</>
          ) : (
            <>No receipts found for the selected filters</>
          )
        }
      />

      {/* ── Preview dialog ────────────────────────────────────────────────────── */}
      {previewReceiptId && (
        <Suspense
          fallback={
            <CustomDialog
              open
              title="Receipt Preview"
              handleClose={() => setPreviewReceiptId(null)}
              hasForm={false}
              guardUnsavedChanges={false}
            >
              <DialogScrollContent>
                <FinanceDocumentSkeleton label="Loading receipt preview" />
              </DialogScrollContent>
            </CustomDialog>
          }
        >
          <ReceiptPreviewDialog
            receiptId={previewReceiptId}
            onClose={() => setPreviewReceiptId(null)}
            onSelectReceipt={setPreviewReceiptId}
          />
        </Suspense>
      )}
    </Box>
  );
};

export default ReceiptManagement;
