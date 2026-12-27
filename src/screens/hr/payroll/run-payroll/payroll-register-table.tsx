import type { IColumn } from 'src/components/customizabaleTable/types';

import { useMemo } from 'react';
import { Box, LinearProgress } from '@mui/material';
import { useResponsive } from 'src/hooks/use-responsive';
import CustomizableTable from 'src/components/customizabaleTable';
import { useHrTableExport } from 'src/screens/hr/hooks/use-hr-table-export';

import { buildPayrollRegisterColumns } from './payroll-register-columns';
import {
  getPayrollRegisterQuery,
  getPayrollRegisterFilters,
  payrollRegisterSortFields,
} from './register-table-criteria';

import type { PayrollTableState } from './use-payroll-workbench';

export function PayrollRegisterTable({
  preview,
  selectedMonthKey,
  academicYearId,
  selectableRows,
  selectedIds,
  setSelectedEmployeeIds,
  setActiveRow,
  openingTableRows,
  showingOpeningRows,
  previewError,
  registerBodyLoading,
  isDataForSelectedMonth,
  tableData,
  registerBusy,
  registerProgressLabel,
  calculationProgress,
  showReviewsToRepeat,
  showMonthlyGroups,
  isFiltered,
  reviewAction,
}: PayrollTableState) {
  const isDesktop = useResponsive('up', 'md');
  const exportTable = useHrTableExport('payroll-monthly-workbench-table', {
    month: selectedMonthKey,
    academicYearId,
    search: preview.searchInput,
    ...preview.registerCriteria,
  });
  const columns = useMemo(
    () =>
      buildPayrollRegisterColumns(
        selectableRows,
        selectedIds,
        setSelectedEmployeeIds,
        setActiveRow,
        showReviewsToRepeat,
        showMonthlyGroups
      ),
    [selectableRows, selectedIds, setSelectedEmployeeIds, setActiveRow, showReviewsToRepeat, showMonthlyGroups]
  );

  const pagedColumns = useMemo(
    () =>
      columns.map((column) => ({
        ...column,
        isSort: Object.hasOwn(payrollRegisterSortFields, column.id),
        isFilter: column.id === 'status' || column.id === 'issueFilter',
        sticky: isDesktop && column.sticky,
      })),
    [columns, isDesktop]
  );
  const openingColumns = useMemo(
    () =>
      pagedColumns.map((column): IColumn => {
        if (column.id === 'employeeName') return column;
        return { ...column, render: () => null };
      }),
    [pagedColumns]
  );
  const registerSort = preview.registerCriteria?.sort;
  const sortedColumn = Object.keys(payrollRegisterSortFields).find(
    (column) => payrollRegisterSortFields[column] === registerSort
  );
  function emptyRegisterMessage() {
    if (previewError) return 'Payroll results are unavailable.';
    if (registerBusy) return registerProgressLabel;
    if (preview.searchInput) return 'No employees match your search.';
    if (isFiltered) return 'No staff match these filters.';
    if (!isDataForSelectedMonth && selectedMonthKey && academicYearId) {
      return preview.requestedRunId
        ? 'Recalculate payroll to see updated rows for this month.'
        : 'Generate payroll to see rows for this month.';
    }
    return 'No payroll preview rows found for this month.';
  }
  return (
    <>
      <Box sx={{ display: 'grid', alignItems: 'center', height: 16, flexShrink: 0, mx: 1 }}>
        {calculationProgress ? (
          <LinearProgress
            aria-label={calculationProgress.label}
            aria-valuetext={calculationProgress.percent !== undefined ? calculationProgress.label : undefined}
            variant={calculationProgress.percent === undefined ? 'indeterminate' : 'determinate'}
            value={calculationProgress.percent}
          />
        ) : registerBusy && !registerBodyLoading ? (
          <LinearProgress aria-label={reviewAction || registerProgressLabel} />
        ) : null}
      </Box>
      <CustomizableTable
        showColumns
        showExport={Boolean(preview.data)}
        showFullScreen
        exportScope="all"
        noDataText={emptyRegisterMessage()}
        tableId="payroll-monthly-workbench-table"
        tableTitle="Monthly payroll workbench"
        onExport={exportTable}
        isLoading={registerBodyLoading}
        isPagination={!showingOpeningRows}
        serverSidePagination
        serverSideSearch
        totalCount={preview.data?.totalCount || 0}
        page={preview.page}
        rowsPerPage={preview.pageSize}
        rowsPerPageOptions={[10, 25, 50, 100]}
        maxServerRowsPerPage={100}
        searchTerm={preview.searchInput}
        onSearchInputChange={preview.setSearchInput}
        onServerPagination={(page, pageSize) => {
          preview.updateQuery({ page: page - 1, pageSize });
        }}
        columns={showingOpeningRows ? openingColumns : pagedColumns}
        data={showingOpeningRows ? openingTableRows : tableData}
        wrapperProps={{
          sx: {
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            minHeight: 0,
          },
        }}
        tableContainerProps={{
          sx: {
            flex: 1,
            minHeight: 0,
            height: '100%',
            '& .MuiTableHead-root .MuiTableCell-root': {
              py: 1,
              px: 1.5,
            },
            '& .MuiTableBody-root .MuiTableCell-root': {
              py: 0.75,
              px: 1.5,
            },
            '& .MuiTableBody-root .MuiAvatar-root': {
              width: 24,
              height: 24,
              fontSize: 14,
            },
            '& .MuiTableBody-root .MuiTypography-subtitle2': {
              fontSize: '0.85rem',
              lineHeight: 1.2,
            },
            '& .MuiTableBody-root .MuiTypography-caption': {
              display: 'none',
            },
          },
        }}
        {...preview.tableProps}
        isFilter
        serverSideFilter
        serverSideSort
        serverSideSortMode="single"
        filters={getPayrollRegisterFilters(preview.registerCriteria)}
        sorts={
          sortedColumn
            ? [
                {
                  column: sortedColumn,
                  direction: preview.registerCriteria.descending ? 'desc' : 'asc',
                },
              ]
            : []
        }
        onServerFilter={(filters) => {
          setSelectedEmployeeIds([]);
          preview.updateQuery(getPayrollRegisterQuery(filters));
        }}
        onServerSort={(_, [sort]) => {
          setSelectedEmployeeIds([]);
          preview.updateQuery({
            registerSort: sort ? payrollRegisterSortFields[sort.column] : null,
            registerDirection: sort?.direction ?? null,
            page: 0,
          });
        }}
      />
    </>
  );
}
