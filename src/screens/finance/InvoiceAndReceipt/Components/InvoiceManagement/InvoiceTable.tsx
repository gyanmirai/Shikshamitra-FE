import type { LabelColor } from 'src/components/label';

import React from 'react';
import { Label } from 'src/components/label';
import { Box } from '@mui/material';

import CustomizableTable from 'src/components/customizabaleTable';
import { InvoiceStatusColors, InvoiceStatusOptions } from 'src/enums/finance-invoice-status';

import type { InvoiceData } from './type';

const InvoiceTable = ({
  data,
  onView,
}: {
  data: InvoiceData[];
  onView: (data: InvoiceData) => void;
}) => (
  <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
    <CustomizableTable
      getRowAction={(row) => ({
        label: `Open ${row.invoiceNumber || 'record'}`,
        onClick: () => {
          onView(row as InvoiceData);
        },
      })}
      tableId="invoice-table"
      tableTitle="Invoices"
      noDataText={<>No Invoice Data Found</>}
      columns={[
        {
          id: 'rollNumber',
          label: 'Roll No.',
          align: 'left',
          width: 96,
          minWidth: 80,
          maxWidth: 120,
          sticky: true,
          stickyPosition: 'left',
        },
        {
          stickyPosition: 'left',
          id: 'student',
          label: 'Student Name',
          align: 'left',
          width: 220,
          minWidth: 180,
          maxWidth: 260,
          sticky: true,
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
          stickyPosition: 'left',
          id: 'invoiceNumber',
          label: 'Invoice #',
          align: 'left',
          width: 140,
          minWidth: 120,
          maxWidth: 160,
          sticky: true,
        },
        {
          id: 'billingCycle',
          label: 'Billing Cycle',
          align: 'left',
          width: 140,
          minWidth: 120,
          maxWidth: 160,
        },
        {
          cellSx: { textAlign: 'right' as const },
          id: 'totalAmount',
          label: 'Total',
          align: 'left',
          filterType: 'number',
          width: 120,
          minWidth: 100,
          maxWidth: 160,
          render: (value: number) => `₹ ${value.toLocaleString()}`,
        },
        {
          cellSx: { textAlign: 'right' as const },
          id: 'paidAmount',
          label: 'Paid',
          align: 'left',
          filterType: 'number',
          width: 120,
          minWidth: 100,
          maxWidth: 160,
          render: (value: number) => `₹ ${value.toLocaleString()}`,
        },
        {
          stickyPosition: 'right',
          id: 'status',
          label: 'Status',
          align: 'left',
          width: 100,
          minWidth: 84,
          maxWidth: 130,
          filterType: 'enum',
          sticky: true,
          enumOptions: InvoiceStatusOptions,
          isSort: false,
          render(value: string) {
            const color = (InvoiceStatusColors[value] || 'default') as LabelColor;
            return <Label color={color}>{value}</Label>;
          },
        },
      ]}
      data={data || []}
      searchFieldProps={{ placeholder: 'Search' }}
    />
  </Box>
);

export default InvoiceTable;
