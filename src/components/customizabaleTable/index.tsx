'use client';

import type { ReactNode } from 'react';

import _ from 'lodash';
import { useTheme } from '@mui/material/styles';
import { useBoolean } from 'src/hooks/use-boolean';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import React, { useRef, useMemo, useState, useEffect, useContext, useCallback } from 'react';
import {
  Box,
  Card,
  Paper,
  Table,
  Button,
  Switch,
  TableRow,
  TableCell,
  TableFooter,
  TableContainer,
  LinearProgress,
  TablePagination,
  CircularProgress,
  FormControlLabel,
} from '@mui/material';

import { Scrollbar } from '../scrollbar';
import CustomDialog from '../customDialog';
import { exportTable } from './table-export';
import { shikshaMitraToast } from '../toast';
import { getExportableColumns } from './utils';
import { TableBody } from './components/TableBody';
import { ComponentBlock } from '../component-block';
import { useTableData } from './hooks/useTableData';
import { TableExportContext } from './export-context';
import { getColumnSizeSx } from './utils/columnSizing';
import { TableHeader } from './components/TableHeader';
import { FilterChips } from './components/FilterChips';
import { TableToolbar } from './components/TableToolbar';
import { StudentScopedFeedback } from '../student-feedback';
import { useStickyColumns } from './hooks/useStickyColumns';
import { ColumnFilterMenu } from './components/ColumnFilterMenu';
import { TableRefreshIndicatorContext } from './refresh-indicator-context';
import {
  useTableConfig,
  getNextTableSorts,
  getNextSingleTableSort,
  reconcileColumnVisibility,
} from './hooks/useTableConfig';

import type { IParams, IColumnFilterAnchor, ICustomizableTableProps } from './types';

const CustomizableTable: React.FC<ICustomizableTableProps> = ({
  columns,
  serverColumnTypes,
  data,
  summaryRow,
  tableTitle = 'Table View',
  headerContent,
  footerActions,
  exportLabel = 'Export',
  exportContext: tableExportContext = [],
  exportScope = 'loaded',
  onExport,
  exportFormats = ['excel', 'pdf'],
  exportBusy = false,
  exportBusyIndicator = 'spinner',
  exportDisabled = false,
  showColumns,
  showExport,
  showFullScreen,
  variant = 'workspace',
  paginationMode = 'known',
  hasNextPage = false,
  serverSide = false,
  serverSidePagination = false,
  serverSideSearch = false,
  serverSideSort = false,
  serverSideSortMode = 'multiple',
  clientSideSortMode = 'multiple',
  serverSideFilter = false,
  onServerSort,
  onServerPagination,
  onPaginationChange,
  onSearchInputChange,
  onServerSearch,
  columnVisibility: controlledColumnVisibility,
  onColumnVisibilityChange,
  columnsControl,
  onVisibleColumnsChange,
  onServerFilter,
  onSortChange,
  onFiltersChange,
  onClearCriteria,
  totalCount,
  maxServerRowsPerPage,
  handleRowClick = () => {},
  getRowAction,
  isLoading = false,
  isRefreshing = false,
  refreshIndicator: requestedRefreshIndicator = 'skeleton',
  isPagination = true,
  isFilter = true,
  isSearch = true,
  tableContainerProps = {},
  isShowedDense = true,
  rowProps = () => ({}),
  getRowKey,
  renderExpandedRow,
  showToolbar = true,
  tableId,
  defaultSearchTerm = '',
  defaultRowsPerPage = 10,
  page: controlledPage,
  rowsPerPage: controlledRowsPerPage,
  paginationDisabled = false,
  searchTerm: controlledSearchTerm,
  filters: controlledFilters,
  sorts: controlledSorts,
  rowsPerPageOptions: configuredRowsPerPageOptions,
  showCheckbox = false,
  onSendNotification = () => {},
  searchFieldProps = {},
  toolbarFilters,
  searchableFields,
  noDataText = <>No data available</>,
  emptyAction,
  emptyStatePresentation,
  externalFiltersActive = false,
  errorContent: customErrorContent,
  error: queryError,
  onRetry,
  wrapperProps = {},
}) => {
  const { sx, ...other } = tableContainerProps;
  const { sx: boxSx, ...boxOther } = wrapperProps;
  const tableUniqId = `customizable-table-card-${tableId}`;
  const [preparingExport, setPreparingExport] = useState(false);
  const [exportError, setExportError] = useState('');
  const exportLock = useRef(false);
  const exportController = useRef<AbortController | null>(null);
  useEffect(() => () => exportController.current?.abort(), []);
  const exportContext = useContext(TableExportContext);
  const refreshIndicator = useContext(TableRefreshIndicatorContext) ?? requestedRefreshIndicator;
  const errorContent = useMemo(
    () =>
      customErrorContent ||
      (queryError ? (
        <StudentScopedFeedback
          notificationKey={`student-table:${tableId}:load`}
          presentation="persistent"
          severity="error"
          action={
            onRetry ? (
              <Button size="small" color="inherit" onClick={onRetry}>
                Retry
              </Button>
            ) : undefined
          }
        >
          {parseApiProblemDetail(queryError).detail || 'The table could not be loaded.'}
        </StudentScopedFeedback>
      ) : undefined),
    [customErrorContent, queryError, onRetry, tableId]
  );
  const incompleteExport = exportScope === 'all' && serverSidePagination && !onExport;
  const canUseColumnFilters = !serverSidePagination || Boolean(onServerFilter || onFiltersChange);
  const shouldUseServerFilter = serverSideFilter || Boolean(onServerFilter);

  // Memoize columns to ensure stability (especially if not memoized by parent)
  const memoizedColumns = useMemo(
    () =>
      columns.map((col) => {
        const type = serverColumnTypes?.[col.id];
        if (serverColumnTypes)
          return {
            ...col,
            isSort: col.isSort !== false && Boolean(type && onServerSort),
            isFilter: col.isFilter !== false && Boolean(type && canUseColumnFilters),
            filterType:
              col.filterType === 'enum' && col.enumOptions?.length
                ? ('enum' as const)
                : type === 'money' || type === 'number'
                  ? ('number' as const)
                  : type === 'date'
                    ? ('date' as const)
                    : type === 'datetime'
                      ? ('dateTime' as const)
                      : ('string' as const),
            filterOperators: col.filterOperators,
          };
        return {
          ...col,
          isSort: serverSidePagination && !onServerSort && !onSortChange ? false : col.isSort,
          isFilter: canUseColumnFilters ? (col.isFilter ?? true) : false,
        };
      }),
    [
      canUseColumnFilters,
      columns,
      serverColumnTypes,
      serverSidePagination,
      onServerSort,
      onSortChange,
    ]
  );

  const { tableConfig, setTableConfig, handleChangeParams } = useTableConfig({
    columns: memoizedColumns,
    defaultSearchTerm: controlledSearchTerm ?? defaultSearchTerm,
    defaultRowsPerPage,
  });

  const { page, rowsPerPage, searchTerm, filters, sorts, dense } = tableConfig;
  const isColumnVisibilityControlled = controlledColumnVisibility !== undefined;
  const columnVisibility = useMemo(
    () =>
      controlledColumnVisibility
        ? reconcileColumnVisibility(memoizedColumns, controlledColumnVisibility)
        : tableConfig.columnVisibility,
    [controlledColumnVisibility, memoizedColumns, tableConfig.columnVisibility]
  );
  const visibleColumnIds = memoizedColumns
    .filter((column) => columnVisibility[column.id] !== false && column.id !== 'actions')
    .map((column) => column.id)
    .join('\u001f');
  const visibleColumnsCallback = useRef(onVisibleColumnsChange);
  visibleColumnsCallback.current = onVisibleColumnsChange;
  useEffect(() => {
    visibleColumnsCallback.current?.(visibleColumnIds ? visibleColumnIds.split('\u001f') : []);
  }, [visibleColumnIds]);
  const onServerSearchRef = useRef(onServerSearch);

  useEffect(() => {
    onServerSearchRef.current = onServerSearch;
  }, [onServerSearch]);

  const { filteredData, sortedData, paginatedData } = useTableData({
    data,
    config: isColumnVisibilityControlled ? { ...tableConfig, columnVisibility } : tableConfig,
    columns: memoizedColumns,
    serverSideFilter: shouldUseServerFilter,
    serverSideSearch,
    serverSideSort,
    serverSidePagination: serverSidePagination || !isPagination,
    searchableFields,
  });
  const showLoadingRows =
    isLoading || (isRefreshing && refreshIndicator === 'skeleton' && !errorContent);
  const isEmpty = !showLoadingRows && !errorContent && paginatedData.length === 0;

  const rowsPerPageOptions = useMemo(() => {
    if (configuredRowsPerPageOptions) {
      return configuredRowsPerPageOptions;
    }

    const maximum = serverSidePagination ? maxServerRowsPerPage : undefined;
    const baseOptions = [...new Set([10, 25, 50, 100, rowsPerPage])]
      .filter((value) => value > 0 && (!maximum || value <= maximum))
      .sort((a, b) => a - b);
    if (!baseOptions.length && maximum) baseOptions.push(maximum);
    const rowCount = serverSidePagination ? totalCount || 0 : filteredData.length;

    if (rowCount <= 0 || paginationMode === 'unknown') {
      return baseOptions;
    }

    if (serverSidePagination && maxServerRowsPerPage && rowCount > maxServerRowsPerPage) {
      return baseOptions;
    }

    return baseOptions.includes(rowCount)
      ? baseOptions
      : [...baseOptions, { value: rowCount, label: 'All' }];
  }, [
    configuredRowsPerPageOptions,
    filteredData.length,
    maxServerRowsPerPage,
    serverSidePagination,
    totalCount,
    rowsPerPage,
    paginationMode,
  ]);

  const isPageControlled = controlledPage !== undefined;
  useEffect(() => {
    if (controlledSearchTerm === undefined) return;
    setTableConfig((current) =>
      controlledSearchTerm === current.searchTerm
        ? current
        : {
            ...current,
            searchTerm: controlledSearchTerm,
            page: isPageControlled ? current.page : 0,
          }
    );
  }, [controlledSearchTerm, isPageControlled, setTableConfig]);

  useEffect(() => {
    setTableConfig((current) => {
      const changes: Partial<IParams> = {};
      if (
        controlledFilters &&
        JSON.stringify(controlledFilters) !== JSON.stringify(current.filters)
      ) {
        changes.filters = controlledFilters;
        if (controlledPage === undefined) changes.page = 0;
      }

      if (controlledSorts && !_.isEqual(controlledSorts, current.sorts)) {
        changes.sorts = controlledSorts;
        if (controlledPage === undefined) changes.page = 0;
      }

      if (controlledRowsPerPage !== undefined && controlledRowsPerPage !== current.rowsPerPage) {
        changes.rowsPerPage = controlledRowsPerPage;
      }

      // Apply an explicitly controlled page last so a deep-linked search or
      // filter never resets the visible paginator while the parent still owns
      // the server request offset.
      if (controlledPage !== undefined && controlledPage !== current.page) {
        changes.page = controlledPage;
      }

      return Object.keys(changes).length ? { ...current, ...changes } : current;
    });
  }, [controlledFilters, controlledPage, controlledRowsPerPage, controlledSorts, setTableConfig]);

  const [headerRefs, setHeaderRefs] = useState<number[]>([]);
  const [tableRef, setTableRef] = useState<number>(0);

  // For empty content width
  const fullScreenDialog = useBoolean();
  const wasFullScreen = useRef(false);
  useEffect(() => {
    if (wasFullScreen.current && !fullScreenDialog.value)
      document
        .getElementById(tableUniqId)
        ?.querySelector<HTMLButtonElement>('[aria-label="Full screen"]')
        ?.focus();
    wasFullScreen.current = fullScreenDialog.value;
  }, [fullScreenDialog.value, tableUniqId]);

  const { getStickyStyle } = useStickyColumns({
    columns: memoizedColumns,
    columnVisibility,
    headerRefs,
    paginatedData,
    isLoading: showLoadingRows,
    tableUniqId,
  });

  useEffect(() => {
    const tableElement = document.getElementById(tableUniqId);

    if (!tableElement) return;

    const observer = new ResizeObserver(() => {
      setTableRef(tableElement?.getBoundingClientRect?.()?.width);
    });

    observer.observe(tableElement);

    // eslint-disable-next-line consistent-return
    return () => observer.disconnect();
  }, [tableUniqId]);

  const [filterAnchorEl, setFilterAnchorEl] = useState<IColumnFilterAnchor | null>(null);
  const [expandedRows, setExpandedRows] = useState<Record<string | number, boolean>>({});

  const handleExpandRow = useCallback((key: string | number) => {
    setExpandedRows((prev) => ({ ...prev, [key]: prev[key] !== true }));
  }, []);

  const handlePageChange = useCallback(
    (event: unknown, newPage: number) => {
      handleChangeParams({ page: newPage });
      onPaginationChange?.(newPage, rowsPerPage);
      if (serverSidePagination && onServerPagination) {
        onServerPagination(newPage + 1, rowsPerPage);
      }
    },
    [handleChangeParams, serverSidePagination, onServerPagination, onPaginationChange, rowsPerPage]
  );

  const handleRowsPerPageChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const newRowsPerPage = +event.target.value;
      handleChangeParams({ rowsPerPage: newRowsPerPage, page: 0 });
      onPaginationChange?.(0, newRowsPerPage);
      if (serverSidePagination && onServerPagination) {
        onServerPagination(1, newRowsPerPage);
      }
    },
    [handleChangeParams, serverSidePagination, onServerPagination, onPaginationChange]
  );

  const handleTableSort = useCallback(
    (column: string, originalId?: string) => {
      const previousSorts =
        !serverSideSort && clientSideSortMode === 'single'
          ? sorts.filter((sort) => sort.column === column)
          : sorts;
      const nextSorts =
        serverSideSort && serverSideSortMode === 'single'
          ? getNextSingleTableSort(sorts, column, originalId)
          : getNextTableSorts(previousSorts, column, originalId);
      handleChangeParams({ sorts: nextSorts, page: 0 });
      onSortChange?.(nextSorts);
      if (serverSideSort) onServerSort?.(column, nextSorts);
    },
    [
      clientSideSortMode,
      handleChangeParams,
      onServerSort,
      onSortChange,
      serverSideSort,
      serverSideSortMode,
      sorts,
    ]
  );

  const handleSearch = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const newSearchTerm = event.target.value.trim() ? event.target.value : '';
      handleChangeParams({ searchTerm: newSearchTerm, page: 0 });
      onSearchInputChange?.(newSearchTerm);
      if (serverSideSearch && onServerSearch) {
        // Debounce managed by effect
      }
    },
    [handleChangeParams, onSearchInputChange, serverSideSearch, onServerSearch]
  );

  const handleClearSearch = useCallback(() => {
    handleChangeParams({ searchTerm: '', page: 0 });
    onSearchInputChange?.('');
  }, [handleChangeParams, onSearchInputChange]);

  // The parent has already requested its initial unfiltered page. Replaying that
  // empty search after a page change can send the user straight back to page one.
  const skipInitialEmptySearch = useRef(
    serverSidePagination && isPageControlled && controlledSearchTerm === ''
  );
  useEffect(() => {
    if (searchTerm) skipInitialEmptySearch.current = false;
    if (skipInitialEmptySearch.current) return undefined;
    if (serverSideSearch && onServerSearchRef.current) {
      const handler = setTimeout(() => {
        onServerSearchRef.current?.(searchTerm);
      }, 500);
      return () => clearTimeout(handler);
    }
    return undefined;
  }, [searchTerm, serverSideSearch]);

  const applyColumnVisibility = useCallback(
    (nextVisibility: IParams['columnVisibility']) => {
      if (!isColumnVisibilityControlled) {
        handleChangeParams({ columnVisibility: nextVisibility });
      }
      onColumnVisibilityChange?.(nextVisibility);
    },
    [handleChangeParams, isColumnVisibilityControlled, onColumnVisibilityChange]
  );

  const handleColumnVisibilityChange = useCallback(
    (columnId: string, isVisible: boolean) => {
      applyColumnVisibility({ ...columnVisibility, [columnId]: isVisible });
    },
    [applyColumnVisibility, columnVisibility]
  );

  const handleResetColumns = useCallback(() => {
    applyColumnVisibility(Object.fromEntries(memoizedColumns.map(({ id }) => [id, true])));
  }, [applyColumnVisibility, memoizedColumns]);

  const handleRemoveFilter = useCallback(
    (index: number) => {
      const nextFilters = filters.filter((filterItem, i) => i !== index);
      handleChangeParams({ filters: nextFilters, page: 0 });
      onFiltersChange?.(nextFilters);
      onServerFilter?.(nextFilters);
    },
    [filters, handleChangeParams, onServerFilter, onFiltersChange]
  );

  const handleClearAllFilters = useCallback(() => {
    handleChangeParams({ filters: [], page: 0 });
    onFiltersChange?.([]);
    onServerFilter?.([]);
  }, [handleChangeParams, onServerFilter, onFiltersChange]);

  const handleApplyColumnFilter = useCallback(
    (
      columnId: string,
      filterType: string,
      value: any,
      valueType: string,
      label?: ReactNode,
      displayValue?: ReactNode
    ) => {
      const newFilter = {
        column: columnId,
        type: filterType,
        value,
        valueType,
        label,
        displayValue,
      };
      const nextFilters = [...filters, newFilter];
      handleChangeParams({ filters: nextFilters, page: 0 });
      onFiltersChange?.(nextFilters);
      onServerFilter?.(nextFilters);
      setFilterAnchorEl(null);
    },
    [filters, handleChangeParams, onServerFilter, onFiltersChange]
  );

  useEffect(() => {
    if (isColumnVisibilityControlled) return;
    setTableConfig((current) => {
      const nextColumnVisibility = reconcileColumnVisibility(
        memoizedColumns,
        current.columnVisibility
      );

      return _.isEqual(nextColumnVisibility, current.columnVisibility)
        ? current
        : { ...current, columnVisibility: nextColumnVisibility };
    });
  }, [isColumnVisibilityControlled, memoizedColumns, setTableConfig]);

  const theme = useTheme();
  const refreshLabel =
    isRefreshing && !showLoadingRows && !errorContent
      ? `Refreshing ${typeof tableTitle === 'string' ? tableTitle : 'table'}`
      : undefined;

  const tableContent = useMemo(
    () => (
      <Box
        sx={{
          // pt: 1,
          display: 'flex',
          flexDirection: 'column',
          flex: 1,
          minHeight: 0,
          ...boxSx,
        }}
        {...boxOther}
      >
        <Card
          ref={(el) => setTableRef(el?.getBoundingClientRect()?.width || 0)}
          id={tableUniqId}
          data-testid={tableId}
          sx={{
            // boxShadow: theme.customShadows?.z20 || '0px 4px 20px rgba(0, 0, 0, 0.05)',
            borderRadius: 2,
            display: 'flex',
            flexDirection: 'column',
            flex: 1,
            minHeight: 0,
            border: `1px solid ${theme.palette.divider}`,
          }}
        >
          {!fullScreenDialog.value && headerContent}
          {showToolbar && (
            <TableToolbar
              compact={variant === 'compact'}
              showRefreshSlot={refreshIndicator === 'circular'}
              refreshLabel={refreshLabel}
              exportLabel={exportLabel}
              isSearch={isSearch}
              showColumns={showColumns ?? isFilter}
              columnsControl={columnsControl}
              showExport={showExport ?? isFilter}
              showFullScreen={showFullScreen ?? isFilter}
              exportFormats={exportFormats}
              exportBusy={exportBusy || preparingExport}
              exportBusyIndicator={exportBusyIndicator}
              onCancelExport={
                preparingExport && onExport ? () => exportController.current?.abort() : undefined
              }
              exportDisabled={
                exportDisabled || incompleteExport || showLoadingRows || Boolean(errorContent)
              }
              exportDisabledReason={
                incompleteExport ? 'Complete export requires a server export source.' : undefined
              }
              searchValue={searchTerm}
              onSearch={handleSearch}
              onClearSearch={handleClearSearch}
              columns={memoizedColumns}
              columnVisibility={columnVisibility}
              onColumnVisibilityChange={handleColumnVisibilityChange}
              onResetColumns={handleResetColumns}
              onExport={async (format) => {
                if (exportLock.current || exportBusy || incompleteExport || exportDisabled) return;
                exportLock.current = true;
                const controller = new AbortController();
                exportController.current = controller;
                setPreparingExport(true);
                setExportError('');
                try {
                  if (onExport)
                    await onExport({
                      signal: controller.signal,
                      format,
                      columns: getExportableColumns(memoizedColumns, columnVisibility),
                      searchTerm,
                      filters,
                      sorts,
                    });
                  else
                    await exportTable({
                      format,
                      columns: memoizedColumns,
                      columnVisibility,
                      rows: sortedData,
                      tableTitle,
                      context: [
                        ...tableExportContext,
                        ...exportContext,
                        searchTerm ? `Search: ${searchTerm}` : '',
                        ...filters.map(
                          (filter) => `${filter.column}: ${filter.type} ${filter.value ?? ''}`
                        ),
                        ...sorts.map((sort) => `${sort.column}: ${sort.direction}`),
                      ].filter(Boolean),
                    });
                } catch (error) {
                  if (controller.signal.aborted) return;
                  setExportError(
                    parseApiProblemDetail(error).detail ||
                      'The table could not be exported. Please try again.'
                  );
                  shikshaMitraToast.error({
                    message: 'The table could not be exported. Please try again.',
                  });
                } finally {
                  exportController.current = null;
                  exportLock.current = false;
                  setPreparingExport(false);
                }
              }}
              searchFieldProps={searchFieldProps}
              toolbarFilters={toolbarFilters}
              isFullScreen={fullScreenDialog.value}
              onToggleFullScreen={fullScreenDialog.onToggle}
            />
          )}
          {!showToolbar && refreshIndicator === 'circular' && (
            <Box
              sx={{
                height: 24,
                flexShrink: 0,
                display: 'flex',
                justifyContent: 'flex-end',
                alignItems: 'center',
                px: 1,
              }}
            >
              <Box data-testid="table-refresh-slot" sx={{ width: 16, height: 16 }}>
                {refreshLabel && (
                  <CircularProgress
                    size={16}
                    color="inherit"
                    aria-label={refreshLabel}
                    sx={{
                      '@media (prefers-reduced-motion: reduce)': {
                        animation: 'none',
                        '& .MuiCircularProgress-circle': { animation: 'none' },
                      },
                    }}
                  />
                )}
              </Box>
            </Box>
          )}
          {exportError && (
            <StudentScopedFeedback
              notificationKey={`student-table:${tableId}:export`}
              presentation="inline"
              severity="error"
              onClose={() => setExportError('')}
            >
              {exportError}
            </StudentScopedFeedback>
          )}

          <FilterChips
            filters={filters}
            onRemoveFilter={handleRemoveFilter}
            onClearAll={handleClearAllFilters}
          />

          <ColumnFilterMenu
            anchorEl={filterAnchorEl}
            onClose={() => setFilterAnchorEl(null)}
            onApplyFilter={handleApplyColumnFilter}
          />

          <ComponentBlock
            sx={{
              px: 0,
              py: 0,
              boxShadow: 'none',
              gap: 0.5,
              display: 'flex',
              flexDirection: 'column',
              flexWrap: 'nowrap',
              alignItems: 'stretch',
              justifyContent: 'flex-start',
              flex: variant === 'compact' && !fullScreenDialog.value ? '0 0 auto' : 1,
              minHeight: 0,
              position: 'relative',
              isolation: 'isolate',
            }}
          >
            {refreshIndicator === 'linear' && refreshLabel && (
              <LinearProgress
                aria-label={refreshLabel}
                sx={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  zIndex: 1,
                  '@media (prefers-reduced-motion: reduce)': {
                    '& .MuiLinearProgress-bar1': { animation: 'none', left: 0, width: '30%' },
                    '& .MuiLinearProgress-bar2': { display: 'none' },
                  },
                }}
              />
            )}
            <TableContainer
              component={Scrollbar}
              fillContent={isEmpty}
              autoHide={variant !== 'compact'}
              sx={{
                flex: 1,
                minHeight: 0,
                height: variant === 'compact' && !fullScreenDialog.value ? 'auto' : '100%',
                '&:focus-visible': {
                  outline: '2px solid',
                  outlineColor: 'primary.main',
                  outlineOffset: -2,
                },
                '& .simplebar-content-wrapper:focus-visible,td:focus-visible': {
                  outline: '2px solid',
                  outlineColor: 'primary.main',
                  outlineOffset: -2,
                },
                ...sx,
              }}
              {...other}
            >
              <Table
                stickyHeader
                aria-label={`${tableTitle} table`}
                aria-busy={(isLoading || isRefreshing) && !errorContent ? true : undefined}
                size={dense ? 'small' : 'medium'}
                sx={{
                  flexGrow: isEmpty ? 1 : undefined,
                  height:
                    summaryRow && !showLoadingRows && !errorContent && paginatedData.length
                      ? '100%'
                      : !errorContent && (data.length > 0 || showLoadingRows)
                        ? 'auto'
                        : '100%',
                  '&:focus-visible': {
                    outline: '2px solid',
                    outlineColor: 'primary.main',
                    outlineOffset: -2,
                  },
                  ...(variant === 'compact' && {
                    '& .MuiTableCell-head, & .MuiTableCell-body:not([colspan])': {
                      px: 0.75,
                      py: 0.5,
                    },
                  }),
                }}
              >
                <TableHeader
                  columns={memoizedColumns}
                  columnVisibility={columnVisibility}
                  sorts={sorts}
                  onSort={handleTableSort}
                  filters={filters}
                  onColumnFilterClick={(e, col) => {
                    e.stopPropagation();
                    setFilterAnchorEl({ element: e.currentTarget as HTMLElement, column: col });
                  }}
                  headerRefs={headerRefs}
                  setHeaderRef={setHeaderRefs}
                  getStickyStyle={getStickyStyle}
                  tableUniqId={tableUniqId}
                />
                <TableBody
                  isLoading={showLoadingRows}
                  data={paginatedData}
                  columns={memoizedColumns}
                  columnVisibility={columnVisibility}
                  getStickyStyle={getStickyStyle}
                  dense={dense}
                  onRowClick={handleRowClick}
                  getRowAction={getRowAction}
                  rowProps={rowProps}
                  getRowKey={getRowKey}
                  renderExpandedRow={renderExpandedRow}
                  expandedRows={expandedRows}
                  onExpandRow={handleExpandRow}
                  noDataText={noDataText}
                  emptyAction={emptyAction}
                  emptyStatePresentation={emptyStatePresentation}
                  errorContent={errorContent}
                  tableRef={tableRef}
                  rowsPerPage={rowsPerPage}
                  searchTerm={searchTerm}
                  hasActiveFilters={externalFiltersActive || filters.length > 0}
                  onClearCriteria={() => {
                    if (onClearCriteria) {
                      handleChangeParams({ searchTerm: '', filters: [], page: 0 });
                      onClearCriteria();
                    } else {
                      handleClearSearch();
                      handleClearAllFilters();
                    }
                  }}
                />
                {summaryRow && !showLoadingRows && !errorContent && paginatedData.length > 0 && (
                  <Box component="tbody" aria-hidden="true" sx={{ height: '100%' }}>
                    <TableRow>
                      <TableCell
                        colSpan={
                          memoizedColumns.filter((column) => columnVisibility[column.id]).length +
                          Number(memoizedColumns.some((column) => column.children))
                        }
                        sx={{ p: 0, border: 0 }}
                      />
                    </TableRow>
                  </Box>
                )}
                {summaryRow && !showLoadingRows && !errorContent && (
                  <TableFooter>
                    <TableRow>
                      {memoizedColumns.some((column) => column.children) && <TableCell />}
                      {memoizedColumns
                        .filter((column) => columnVisibility[column.id])
                        .map((column, index) => (
                          <TableCell
                            key={column.id}
                            component={index === 0 ? 'th' : 'td'}
                            scope={index === 0 ? 'row' : undefined}
                            align={column.align}
                            sx={{
                              ...getColumnSizeSx(column),
                              ...getStickyStyle(column),
                              ...column.cellSx,
                              position: 'sticky',
                              bottom: 0,
                              zIndex: column.sticky ? 13 : 12,
                              bgcolor: 'background.paper',
                              color: 'text.primary',
                              fontSize: 'inherit',
                              fontWeight: 700,
                              borderTop: '2px solid',
                              borderColor: 'divider',
                              py: dense ? 1.5 : 2,
                              px: 2,
                            }}
                          >
                            {index === 0 && (
                              <Box component="span" sx={{ display: 'block' }}>
                                {summaryRow.label}
                              </Box>
                            )}
                            {summaryRow.values[column.id]}
                          </TableCell>
                        ))}
                    </TableRow>
                  </TableFooter>
                )}
              </Table>
            </TableContainer>
            {(isShowedDense || isPagination || footerActions) && (
              <Paper
                elevation={0}
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  p: variant === 'workspace' ? 2 : 1,
                  flexWrap: 'wrap',
                  gap: 1,
                  flexShrink: 0,
                  width: '100%',
                  borderTop: `1px dashed ${theme.vars.palette.divider}`,
                }}
              >
                {isShowedDense && (
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    {isShowedDense && (
                      <FormControlLabel
                        control={
                          <Switch
                            size="small"
                            checked={dense}
                            onChange={(e) => handleChangeParams({ dense: e.target.checked })}
                          />
                        }
                        label="Dense"
                        sx={{
                          ml: 0,
                          mr: 0,
                          minHeight: 40,
                          '& .MuiTypography-root': { fontSize: '13px', fontWeight: 500 },
                        }}
                      />
                    )}
                  </Box>
                )}
                {footerActions && (
                  <Box sx={{ ml: 'auto', minWidth: 0, maxWidth: 1 }}>{footerActions}</Box>
                )}
                {isPagination && (
                  <TablePagination
                    disabled={paginationDisabled}
                    rowsPerPageOptions={rowsPerPageOptions}
                    component="div"
                    count={
                      paginationMode === 'unknown'
                        ? -1
                        : serverSidePagination
                          ? totalCount || 0
                          : filteredData.length
                    }
                    labelDisplayedRows={
                      showLoadingRows
                        ? () => ''
                        : paginationMode === 'unknown'
                          ? () => `Page ${page + 1}`
                          : undefined
                    }
                    slotProps={
                      paginationMode === 'unknown'
                        ? {
                            actions: {
                              nextButton: { disabled: paginationDisabled || !hasNextPage },
                            },
                          }
                        : undefined
                    }
                    rowsPerPage={rowsPerPage}
                    page={page}
                    onPageChange={handlePageChange}
                    onRowsPerPageChange={handleRowsPerPageChange}
                    sx={{
                      width: { xs: '100%', sm: 'auto' },
                      maxWidth: '100%',
                      ml: 'auto',
                      flex: '0 1 auto',
                      '& .MuiTablePagination-toolbar': {
                        height: 'auto',
                        minHeight: 40,
                        flexWrap: 'wrap',
                        justifyContent: 'flex-end',
                        rowGap: 1,
                        pl: 0,
                        pr: 0,
                      },
                      '& .MuiTablePagination-spacer': { display: 'none' },
                      '& .MuiTablePagination-actions': { ml: 1 },
                      '& .MuiTablePagination-selectLabel': { fontSize: '13px' },
                      '& .MuiTablePagination-input': { fontSize: '13px' },
                      '& .MuiTablePagination-displayedRows': { fontSize: '13px' },
                    }}
                  />
                )}
              </Paper>
            )}
          </ComponentBlock>
        </Card>
      </Box>
    ),
    [
      boxSx,
      boxOther,
      tableUniqId,
      theme.palette.divider,
      theme.vars.palette.divider,
      isSearch,
      isFilter,
      exportLabel,
      searchTerm,
      handleSearch,
      handleClearSearch,
      memoizedColumns,
      columnVisibility,
      handleColumnVisibilityChange,
      handleResetColumns,
      searchFieldProps,
      toolbarFilters,
      fullScreenDialog.value,
      fullScreenDialog.onToggle,
      filters,
      handleRemoveFilter,
      handleClearAllFilters,
      onClearCriteria,
      filterAnchorEl,
      handleApplyColumnFilter,
      sx,
      other,
      dense,
      sorts,
      handleTableSort,
      headerRefs,
      getStickyStyle,
      isLoading,
      showLoadingRows,
      isEmpty,
      isRefreshing,
      refreshIndicator,
      refreshLabel,
      paginatedData,
      handleRowClick,
      getRowAction,
      rowProps,
      getRowKey,
      renderExpandedRow,
      showToolbar,
      expandedRows,
      handleExpandRow,
      noDataText,
      emptyAction,
      emptyStatePresentation,
      errorContent,
      tableRef,
      rowsPerPage,
      isShowedDense,
      isPagination,
      serverSidePagination,
      totalCount,
      rowsPerPageOptions,
      filteredData.length,
      page,
      handlePageChange,
      handleRowsPerPageChange,
      handleChangeParams,
      tableTitle,
      headerContent,
      footerActions,
      tableId,
      sortedData,
      data.length,
      summaryRow,
      exportContext,
      tableExportContext,
      onExport,
      exportFormats,
      exportBusy,
      exportBusyIndicator,
      exportDisabled,
      preparingExport,
      incompleteExport,
      exportError,
      externalFiltersActive,
      showColumns,
      columnsControl,
      showExport,
      showFullScreen,
      variant,
      paginationMode,
      hasNextPage,
      paginationDisabled,
    ]
  );

  const handleCloseFullScreen = useCallback(() => {
    fullScreenDialog.onFalse();
  }, [fullScreenDialog]);

  return fullScreenDialog.value ? (
    <CustomDialog
      open
      fullScreen
      hasForm={false}
      guardUnsavedChanges={false}
      title={tableTitle}
      handleClose={handleCloseFullScreen}
    >
      {tableContent}
    </CustomDialog>
  ) : (
    tableContent
  );
};

export default CustomizableTable;
