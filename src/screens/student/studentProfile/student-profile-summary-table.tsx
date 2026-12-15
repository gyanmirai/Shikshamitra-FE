import type { ReactNode } from 'react';

import { Table, TableRow, TableBody, TableCell, TableHead, TableContainer } from '@mui/material';

export function StudentProfileSummaryTable({
  label,
  columns,
  children,
}: {
  label: string;
  columns: string[];
  children: ReactNode;
}) {
  return (
    <TableContainer sx={{ border: 1, borderColor: 'divider', borderRadius: 1 }}>
      <Table
        size="small"
        aria-label={label}
        sx={{
          '& .MuiTableCell-root': {
            px: { xs: 0.75, sm: 1.5 },
            py: 0.75,
            borderColor: 'divider',
            overflowWrap: 'anywhere',
          },
          '& .MuiTableCell-head': { overflowWrap: 'normal' },
          '& .MuiTableBody-root .MuiTableRow-root:last-of-type > *': { borderBottom: 0 },
        }}
      >
        <TableHead>
          <TableRow>
            {columns.map((column) => (
              <TableCell key={column} scope="col">
                {column}
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>{children}</TableBody>
      </Table>
    </TableContainer>
  );
}
