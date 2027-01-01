import type { Dayjs } from 'dayjs';
import type { ReactNode, MouseEvent } from 'react';
import type { Theme, SxProps } from '@mui/material/styles';
import type {
  BoxProps,
  TableRowProps,
  TextFieldProps,
  TableContainerProps,
  TablePaginationProps,
} from '@mui/material';

// Add this interface to your existing interfaces
export interface IColumnFilterAnchor {
  element: HTMLElement;
  column: IColumn;
}

export interface IColumn {
  id: string;
  label: React.ReactNode; // allow rich header content
  /** A separately focusable header action, such as a help button. */
  headerAction?: ReactNode;
  /** Plain label for Columns when the table header is a control. */
  visibilityLabel?: string;
  filterType?: 'string' | 'number' | 'date' | 'dateTime' | 'enum' | 'formattedNumber';
  /** Restrict operators to predicates supported by the owning server endpoint. */
  filterOperators?: string[];
  /** Override filter data for computed cells; null excludes a value from numeric/date predicates. */
  filterValue?: (value: unknown, row: IData) => unknown;
  /** Display and interpret date-time filter input in the same time zone as the column. */
  dateTimeZone?: string;
  /** Explicit domain ordering for computed cells, independent of their display/export value. */
  sortValue?: (value: unknown, row: IData) => string | number | null;
  /** Numeric filters accept decimals unless a column explicitly requires an integer or other step. */
  filterStep?: number | 'any';
  isFilter?: boolean;
  /** Open a domain-specific menu from the standard column filter button. */
  onFilterClick?: (event: MouseEvent<HTMLButtonElement>) => void;
  width?: number | string;
  minWidth?: number | string;
  maxWidth?: number | string;
  align?: 'right' | 'left' | 'center';
  /** Headings stay left aligned independently of numeric or action cell alignment. */
  headerAlign?: 'right' | 'left' | 'center';
  /** Identify each record with a semantic body-row header, without changing cell styling. */
  rowHeader?: boolean;
  /** Exclude this cell from pointer-based row actions. */
  disableRowAction?: boolean;
  headerSx?: SxProps<Theme>;
  cellSx?: SxProps<Theme>;
  render?: (value: any, row: IData) => React.ReactNode;
  searchValue?: (value: unknown, row: IData) => string;
  renderColumn?: (col: IColumn) => React.ReactNode; // header specific custom render
  children?: (row: IData) => React.ReactNode;
  onSort?: (a: any, b: any) => any[];
  isSort?: boolean;
  sticky?: boolean;
  stickyPosition?: 'left' | 'right';
  stickyOnMobile?: boolean;
  isDateFilter?: boolean;
  isDateRangeFilter?: boolean;
  enumOptions?: { label: string; value: any }[];
  defaultHidden?: boolean;
  excludeFromExport?: boolean;
  exportValue?: (value: unknown, row: IData) => string | number | boolean | Date | null;
  valueType?: 'text' | 'number' | 'money' | 'date' | 'datetime' | 'boolean';
  originalId?: string;
}

export interface IData {
  [key: string]: any;
}

export interface TableRowAction {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  pending?: boolean;
  pendingLabel?: string;
}

export type CustomizableTableRowProps = TableRowProps & {
  [key: `data-${string}`]: string | number | boolean | undefined;
};

export type CustomizableTableContainerProps = TableContainerProps & {
  [key: `data-${string}`]: string | number | boolean | undefined;
};

export interface ICustomizableTableProps {
  /** Explicit, server-owned field capabilities for an operational query adapter. */
  serverColumnTypes?: Record<string, 'string' | 'number' | 'money' | 'date' | 'datetime'>;
  tableContainerProps?: CustomizableTableContainerProps;
  columns: IColumn[];
  data: IData[];
  /** Display-only totals supplied by the owner; excluded from record actions and pagination. */
  summaryRow?: { label: ReactNode; values: Record<string, ReactNode> };
  tableTitle?: ReactNode;
  /** Content above the toolbar in the workspace card. */
  headerContent?: ReactNode;
  /** Right-aligned footer controls for server paging that uses cursors instead of page numbers. */
  footerActions?: ReactNode;
  exportLabel?: string;
  exportContext?: string[];
  exportScope?: 'all' | 'loaded';
  onExport?: (request: TableExportRequest) => Promise<void>;
  exportFormats?: TableExportFormat[];
  exportBusy?: boolean;
  exportBusyIndicator?: 'spinner' | 'skeleton';
  exportDisabled?: boolean;
  showColumns?: boolean;
  columnsControl?: ReactNode;
  showExport?: boolean;
  showFullScreen?: boolean;
  /** Compact tables flow with their host section and use tighter toolbar and cell spacing. */
  variant?: 'workspace' | 'embedded' | 'compact';
  paginationMode?: 'known' | 'unknown';
  hasNextPage?: boolean;
  serverSide?: boolean;
  serverSidePagination?: boolean;
  serverSideSearch?: boolean;
  serverSideSort?: boolean;
  serverSideSortMode?: 'single' | 'multiple';
  clientSideSortMode?: 'single' | 'multiple';
  serverSideFilter?: boolean;
  onServerSort?: (
    column: string,
    sortData: Array<{ column: string; direction: 'asc' | 'desc'; originalId?: string }>
  ) => void;
  /** Reports zero-based pages for URL-backed client pagination. */
  onPaginationChange?: (page: number, rowsPerPage: number) => void;
  /** Reports one-based server pages; the controlled `page` prop is zero-based. */
  onServerPagination?: (page: number, rowsPerPage: number) => void;
  onSearchInputChange?: (searchTerm: string) => void;
  onServerSearch?: (searchTerm: string) => void;
  /** Controlled visibility by column ID, with unspecified columns using their defaults. */
  columnVisibility?: IParams['columnVisibility'];
  onColumnVisibilityChange?: (columnVisibility: IParams['columnVisibility']) => void;
  onVisibleColumnsChange?: (columns: string[]) => void;
  onServerFilter?: (filters: IParams['filters']) => void;
  onSortChange?: (sorts: IParams['sorts']) => void;
  onFiltersChange?: (filters: IParams['filters']) => void;
  /** Atomically clear search and column filters when the owning server query controls both. */
  onClearCriteria?: () => void;
  totalCount?: number;
  maxServerRowsPerPage?: number;
  handleRowClick?: (row: IData, index: number) => void;
  /** Primary record action, available by clicking the row or pressing Enter/Space. */
  getRowAction?: (row: IData, index: number) => TableRowAction | undefined;
  isLoading?: boolean;
  /** Same-scope refetch. The refresh indicator controls how the table presents pending data. */
  isRefreshing?: boolean;
  /** Defaults to skeleton rows. Use 'none' to retain safe rows during a silent refresh. */
  refreshIndicator?: 'skeleton' | 'linear' | 'circular' | 'none';
  isPagination?: boolean;
  isFilter?: boolean;
  isSearch?: boolean;
  isScrollbar?: boolean;
  isShowedDense?: boolean;
  rowProps?: (row: IData, index: number) => CustomizableTableRowProps;
  getRowKey?: (row: IData) => string | number;
  renderExpandedRow?: (row: IData, index: number) => ReactNode;
  showToolbar?: boolean;
  tableId: string;
  defaultSearchTerm?: string;
  defaultRowsPerPage?: number;
  page?: number;
  rowsPerPage?: number;
  paginationDisabled?: boolean;
  searchTerm?: string;
  filters?: IParams['filters'];
  sorts?: IParams['sorts'];
  rowsPerPageOptions?: TablePaginationProps['rowsPerPageOptions'];
  showCheckbox?: boolean;
  onSendNotification?: (data: any) => void;
  searchFieldProps?: TextFieldProps;
  toolbarFilters?: ReactNode;
  searchableFields?: string[];
  noDataText?: React.ReactNode;
  /** Compact presentation for small table workspaces. */
  emptyStatePresentation?: { icon: ReactNode; description?: string };
  /** Action for an unfiltered, successfully loaded empty table. */
  emptyAction?: ReactNode;
  /** Criteria owned by the screen, such as a category or event selector. */
  externalFiltersActive?: boolean;
  errorContent?: ReactNode;
  error?: unknown;
  onRetry?: () => void;
  wrapperProps?: BoxProps;
}

export type TableExportFormat = 'csv' | 'excel' | 'pdf';
export type TableExportRequest = {
  signal?: AbortSignal;
  format: TableExportFormat;
  columns: IColumn[];
  searchTerm: string;
  filters: IParams['filters'];
  sorts: IParams['sorts'];
};

export type IParams = {
  page: number;
  rowsPerPage: number;
  searchTerm: string;
  filterColumn: string;
  filterType: string;
  dense: boolean;
  columnSearchTerm: string;
  filters: Array<{
    column: string;
    type: string;
    value: any;
    valueType: string;
    label?: ReactNode;
    displayValue?: ReactNode;
  }>;
  sorts: Array<{ column: string; direction: 'asc' | 'desc'; originalId?: string }>;
  dateFilter: null | Dayjs;
  dateRangeFilter: { start: null | Dayjs; end: null | Dayjs };
  filterValue: string;
  columnVisibility: Record<string, boolean>;
};
