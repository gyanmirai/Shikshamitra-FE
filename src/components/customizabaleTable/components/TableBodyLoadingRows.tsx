import type { CSSProperties } from 'react';

import { useTheme } from '@mui/material/styles';
import { TableRow, Skeleton, TableCell, TableBody as MuiTableBody } from '@mui/material';

import { getColumnSizeSx } from '../utils/columnSizing';

import type { IColumn } from '../types';

interface Props {
  columns: IColumn[];
  columnVisibility: Record<string, boolean>;
  getStickyStyle: (column: IColumn) => CSSProperties;
  dense: boolean;
  rowsPerPage: number;
}

export default function TableBodyLoadingRows({
  columns,
  columnVisibility,
  getStickyStyle,
  dense,
  rowsPerPage,
}: Props) {
  const theme = useTheme();
  const hasExpandColumn = columns.some((column) => column.children);
  const loadingColumns: IColumn[] = columns.length
    ? columns.filter((column) => columnVisibility[column.id])
    : [{ id: 'loading', label: '' }];

  return (
    <MuiTableBody>
      {[...Array(Math.min(rowsPerPage, 10))].map((_row, rowIndex) => (
        <TableRow key={rowIndex}>
          {hasExpandColumn && (
            <TableCell>
              <Skeleton variant="circular" width={24} height={24} />
            </TableCell>
          )}
          {loadingColumns.map((column) => (
            <TableCell
              key={column.id}
              sx={{
                py: dense ? 1.5 : 2,
                px: 2,
                borderBottom: `1px dashed ${theme.vars.palette.divider}`,
                backgroundColor: column.sticky ? 'background.paper' : undefined,
                ...getColumnSizeSx(column),
                ...getStickyStyle(column),
                ...column.cellSx,
              }}
            >
              <Skeleton variant="text" width="100%" />
            </TableCell>
          ))}
        </TableRow>
      ))}
    </MuiTableBody>
  );
}
