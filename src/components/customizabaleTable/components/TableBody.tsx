import _ from 'lodash';
import React from 'react';
import { useTheme } from '@mui/material/styles';
import { ExpandLess as ExpandLessIcon, ExpandMore as ExpandMoreIcon } from '@mui/icons-material';
import {
  Box,
  TableRow,
  Collapse,
  TableCell,
  IconButton,
  CircularProgress,
  TableBody as MuiTableBody,
} from '@mui/material';

import TableEmptyState from './TableEmptyState';
import { getColumnSizeSx } from '../utils/columnSizing';
import TableBodyLoadingRows from './TableBodyLoadingRows';

import type { IData, IColumn, TableRowAction } from '../types';

interface TableBodyProps {
  isLoading: boolean;
  data: IData[];
  columns: IColumn[];
  columnVisibility: Record<string, boolean>;
  getStickyStyle: (col: IColumn) => React.CSSProperties;
  dense: boolean;
  onRowClick: (row: IData, index: number) => void;
  getRowAction?: (row: IData, index: number) => TableRowAction | undefined;
  rowProps: (row: IData, index: number) => any;
  getRowKey?: (row: IData) => string | number;
  renderExpandedRow?: (row: IData, index: number) => React.ReactNode;
  expandedRows: Record<string | number, boolean>;
  onExpandRow: (key: string | number) => void;
  noDataText?: React.ReactNode;
  emptyAction?: React.ReactNode;
  emptyStatePresentation?: { icon: React.ReactNode; description?: string };
  errorContent?: React.ReactNode;
  tableRef: number;
  rowsPerPage?: number;
  searchTerm?: string;
  hasActiveFilters?: boolean;
  onClearCriteria?: () => void;
}

export const TableBody = ({
  isLoading,
  data,
  columns,
  columnVisibility,
  getStickyStyle,
  dense,
  onRowClick,
  getRowAction,
  rowProps,
  getRowKey,
  renderExpandedRow,
  expandedRows,
  onExpandRow,
  noDataText = 'No data available',
  emptyAction,
  emptyStatePresentation,
  errorContent,
  tableRef,
  rowsPerPage = 10,
  searchTerm = '',
  hasActiveFilters = false,
  onClearCriteria,
}: TableBodyProps) => {
  const theme = useTheme();

  if (errorContent) {
    return (
      <MuiTableBody>
        <TableRow>
          <TableCell colSpan={columns.length} sx={{ p: 0 }}>
            <Box
              sx={{
                width: tableRef || '100%',
                position: 'sticky',
                left: 0,
                height: '100%',
                minHeight: 240,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                p: 2,
              }}
            >
              {errorContent}
            </Box>
          </TableCell>
        </TableRow>
      </MuiTableBody>
    );
  }

  if (isLoading) {
    return (
      <TableBodyLoadingRows
        columns={columns}
        columnVisibility={columnVisibility}
        getStickyStyle={getStickyStyle}
        dense={dense}
        rowsPerPage={rowsPerPage}
      />
    );
  }

  if (data.length === 0) {
    return (
      <MuiTableBody>
        <TableRow sx={{ height: '100%' }}>
          <TableCell colSpan={columns.length} sx={{ p: 0, verticalAlign: 'middle' }}>
            <TableEmptyState
              noDataText={noDataText}
              emptyAction={emptyAction}
              emptyStatePresentation={emptyStatePresentation}
              tableWidth={tableRef}
              searchTerm={searchTerm}
              hasActiveFilters={hasActiveFilters}
              onClearCriteria={onClearCriteria}
            />
          </TableCell>
        </TableRow>
      </MuiTableBody>
    );
  }

  const detailColumns = columns.filter((column) => column.children);
  const visibleColumns = columns.filter((column) => columnVisibility[column.id]);
  const feedbackColumn = visibleColumns.find((column) => column.rowHeader) ?? visibleColumns[0];
  const colSpan = visibleColumns.length + Number(detailColumns.length > 0);

  return (
    <MuiTableBody>
      {data.map((row, index) => {
        const rowKey = getRowKey?.(row);
        const expansionKey = rowKey ?? index;
        const expanded = expandedRows[expansionKey] === true;
        const action = getRowAction?.(row, index);
        const clickable = Boolean(action && !action.disabled && !action.pending);
        const props = rowProps(row, index);
        return (
          <React.Fragment key={rowKey ?? row.id ?? index}>
            <TableRow
              hover
              data-row-id={typeof row?.id === 'string' ? row.id : undefined}
              {...props}
              tabIndex={clickable ? 0 : (props?.tabIndex ?? -1)}
              aria-label={action?.label ?? props?.['aria-label']}
              aria-busy={action?.pending || props?.['aria-busy']}
              onClick={(event: React.MouseEvent<HTMLTableRowElement>) => {
                if (
                  event.defaultPrevented ||
                  (event.target instanceof Element &&
                    event.target.closest(
                      'button, a, input, select, textarea, [role="button"], [role="checkbox"], [role="switch"], [role="combobox"], [contenteditable="true"]'
                    ))
                )
                  return;
                props?.onClick?.(event);
                if (event.defaultPrevented) return;
                if (getRowAction) {
                  if (clickable) {
                    event.currentTarget.focus();
                    action?.onClick();
                  }
                } else {
                  onRowClick(row, index);
                }
              }}
              onKeyDown={(event: React.KeyboardEvent<HTMLTableRowElement>) => {
                // A row shortcut must never consume an inline control's native key behavior.
                if (
                  event.target !== event.currentTarget ||
                  event.repeat ||
                  event.nativeEvent.isComposing
                )
                  return;
                if (action?.pending || action?.disabled) return;
                props?.onKeyDown?.(event);
                if (
                  !event.defaultPrevented &&
                  clickable &&
                  event.target === event.currentTarget &&
                  (event.key === 'Enter' || event.key === ' ')
                ) {
                  event.preventDefault();
                  action?.onClick();
                }
              }}
              sx={{
                ...props?.sx,
                ...(clickable && {
                  cursor: 'pointer',
                  '&:focus-visible': {
                    outline: '2px solid',
                    outlineColor: 'primary.main',
                    outlineOffset: -2,
                  },
                }),
              }}
            >
              {detailColumns.length > 0 && (
                <TableCell>
                  <IconButton
                    size="small"
                    aria-label={`${expanded ? 'Collapse' : 'Expand'} row ${index + 1}`}
                    aria-expanded={expanded}
                    onClick={(e) => {
                      e.stopPropagation();
                      onExpandRow(expansionKey);
                    }}
                  >
                    {expanded ? <ExpandLessIcon /> : <ExpandMoreIcon />}
                  </IconButton>
                </TableCell>
              )}
              {columns.map((column) => {
                const disableRowAction =
                  column.disableRowAction || column.id === 'action' || column.id === 'actions';
                return (
                  columnVisibility[column.id] && (
                    <TableCell
                      key={column.id}
                      component={column.rowHeader ? 'th' : 'td'}
                      scope={column.rowHeader ? 'row' : undefined}
                      align={column.align}
                      onClick={disableRowAction ? (event) => event.stopPropagation() : undefined}
                      sx={{
                        verticalAlign: 'middle',
                        // fontSize: '14px',
                        py: dense ? 1.5 : 2,
                        px: 2,
                        color: 'text.primary',
                        borderBottom: `1px dashed ${theme.vars.palette.divider}`,
                        position: column.sticky ? 'sticky' : 'static',
                        zIndex: column.sticky ? 10 : 2,
                        backgroundColor: column.sticky ? 'background.paper' : 'transparent',
                        boxShadow: column.sticky ? '0px 0 4px rgba(0,0,0,0.08)' : 'none',
                        ...getColumnSizeSx(column),
                        ...getStickyStyle(column),
                        ...(disableRowAction && clickable && { cursor: 'default' }),
                        ...column.cellSx,
                      }}
                    >
                      {column.render
                        ? column.render(_.get(row, column.id, '-') ?? '-', row)
                        : (_.get(row, column.id, '-') ?? '-')}
                      {action?.pending && feedbackColumn?.id === column.id && (
                        <Box
                          component="span"
                          role="status"
                          aria-label={action.pendingLabel || 'Opening Record'}
                          sx={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 0.75,
                            mt: 0.5,
                            typography: 'caption',
                            color: 'text.secondary',
                          }}
                        >
                          <CircularProgress size={12} aria-hidden="true" />
                          {action.pendingLabel || 'Opening…'}
                        </Box>
                      )}
                    </TableCell>
                  )
                );
              })}
            </TableRow>
            {renderExpandedRow && (
              <ExpandedRow content={renderExpandedRow(row, index)} colSpan={colSpan} />
            )}
            {detailColumns.length > 0 && (
              <TableRow>
                <TableCell style={{ paddingBottom: 0, paddingTop: 0 }} colSpan={colSpan}>
                  <Collapse in={expanded} timeout="auto" unmountOnExit>
                    <RowDetails columns={detailColumns} row={row} />
                  </Collapse>
                </TableCell>
              </TableRow>
            )}
          </React.Fragment>
        );
      })}
    </MuiTableBody>
  );
};

// Collapse mounts its children on expansion. Calling renderers above it builds every hidden row.
function RowDetails({ columns, row }: { columns: IColumn[]; row: IData }) {
  return (
    <Box sx={{ margin: 1 }}>
      {columns.map((column) => (
        <React.Fragment key={column.id}>{column.children?.(row)}</React.Fragment>
      ))}
    </Box>
  );
}

function ExpandedRow({ content, colSpan }: { content: React.ReactNode; colSpan: number }) {
  return content ? (
    <TableRow>
      <TableCell colSpan={colSpan} sx={{ p: 0 }}>
        {content}
      </TableCell>
    </TableRow>
  ) : null;
}
