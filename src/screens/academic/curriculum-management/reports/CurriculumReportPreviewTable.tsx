import type { ReactNode } from 'react';

import { Fragment } from 'react';
import { Iconify } from 'src/components/iconify';
import { formatReportCellValue, formatReportColumnLabel } from 'src/utils/report-display';
import {
  Box,
  Table,
  TableRow,
  Skeleton,
  TableBody,
  TableCell,
  TableHead,
  Typography,
  TableContainer,
  TableSortLabel,
} from '@mui/material';

import type { PreviewColumn } from './CurriculumReportPreview.types';

interface CurriculumReportPreviewTableProps {
  columns: PreviewColumn[];
  isLoading: boolean;
  rows: Record<string, string | null>[];
  rowsPerPage: number;
  label?: string;
  isRefreshing?: boolean;
  emptyText?: string;
  renderCell?: (columnId: string, value: string) => ReactNode;
  groupHeadings?: Record<number, { label: string; depth: number }[]>;
  sort?: {
    columnId?: string;
    direction: 'asc' | 'desc';
    onSort: (columnId: string) => void;
  };
}

export function CurriculumReportPreviewTable({
  columns,
  isLoading,
  rows,
  rowsPerPage,
  label,
  isRefreshing = false,
  emptyText = 'No data found for the selected filters',
  renderCell,
  groupHeadings,
  sort,
}: CurriculumReportPreviewTableProps) {
  return (
    <TableContainer sx={{ flex: 1, minHeight: 0, minWidth: 0, overflow: 'auto' }}>
      <Table stickyHeader size="small" aria-label={label} aria-busy={isLoading || isRefreshing}>
        <TableHead>
          <TableRow>
            {isLoading
              ? Array.from({ length: 5 }).map((_, index) => (
                  <TableCell key={index} sx={{ fontWeight: 700 }}>
                    <Skeleton width={80} height={20} />
                  </TableCell>
                ))
              : columns.map((column) => (
                  <TableCell
                    key={column.id}
                    sortDirection={sort && sort.columnId === column.id ? sort.direction : false}
                    sx={{
                      fontWeight: 700,
                      whiteSpace: 'nowrap',
                      color: 'text.primary',
                      fontSize: '0.78rem',
                    }}
                  >
                    {sort && column.sortable && column.id ? (
                      <TableSortLabel
                        active={sort.columnId === column.id}
                        direction={sort.columnId === column.id ? sort.direction : 'asc'}
                        hideSortIcon
                        onClick={() => {
                          if (column.id) sort.onSort(column.id);
                        }}
                      >
                        {formatReportColumnLabel(column.label)}
                      </TableSortLabel>
                    ) : (
                      formatReportColumnLabel(column.label)
                    )}
                  </TableCell>
                ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {isLoading ? (
            Array.from({ length: rowsPerPage }).map((_, rowIndex) => (
              <TableRow key={rowIndex}>
                {Array.from({ length: 5 }).map((__, columnIndex) => (
                  <TableCell key={columnIndex}>
                    <Skeleton height={18} />
                  </TableCell>
                ))}
              </TableRow>
            ))
          ) : rows.length === 0 ? (
            <TableRow>
              <TableCell colSpan={columns.length || 1} align="center" sx={{ py: 8 }}>
                <Box
                  sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 1,
                  }}
                >
                  <Iconify icon="mdi:table-off" width={48} sx={{ color: 'text.secondary' }} />
                  <Typography variant="body2" color="text.secondary">
                    {emptyText}
                  </Typography>
                </Box>
              </TableCell>
            </TableRow>
          ) : (
            rows.map((row, rowIndex) => (
              <Fragment key={rowIndex}>
                {groupHeadings?.[rowIndex]?.map(({ label: heading, depth }) => (
                  <TableRow key={depth}>
                    <TableCell
                      colSpan={columns.length}
                      sx={{ pl: 2 + depth * 2, fontWeight: 700, bgcolor: 'action.selected' }}
                    >
                      {heading}
                    </TableCell>
                  </TableRow>
                ))}
                <TableRow hover sx={{ bgcolor: rowIndex % 2 === 1 ? 'action.hover' : undefined }}>
                  {columns.map((column) => {
                    const value = column.id
                      ? formatReportCellValue(column.label, row[column.id], row)
                      : '—';
                    return (
                      <TableCell
                        key={column.id}
                        align={column.align}
                        sx={{
                          fontSize: '0.8rem',
                          whiteSpace: column.wrap ? 'pre-line' : 'nowrap',
                          overflowWrap: column.wrap ? 'anywhere' : undefined,
                          maxWidth: 220,
                          overflow: column.wrap ? undefined : 'hidden',
                          textOverflow: column.wrap ? undefined : 'ellipsis',
                        }}
                      >
                        {column.id && renderCell ? renderCell(column.id, value) : value}
                      </TableCell>
                    );
                  })}
                </TableRow>
              </Fragment>
            ))
          )}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
