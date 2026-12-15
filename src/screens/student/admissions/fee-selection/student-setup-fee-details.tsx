import type { ReactNode } from 'react';
import type { AdmissionFeeCollectionSummary } from 'src/redux/student/admissions/admission-fee-collection-types';

import { useId, useState } from 'react';
import { Iconify } from 'src/components/iconify';
import { fCurrency } from 'src/utils/format-number';
import { CustomTabs } from 'src/components/custom-tabs';
import { Box, Tab, Stack, Typography } from '@mui/material';
import CustomizableTable from 'src/components/customizabaleTable';

export default function StudentSetupFeeDetails({
  summary,
  showingDatePreview,
  canViewReceipts,
  receipts,
}: {
  summary: AdmissionFeeCollectionSummary;
  showingDatePreview: boolean;
  canViewReceipts: boolean;
  receipts: ReactNode;
}) {
  const id = useId();
  const [selectedTab, setSelectedTab] = useState<'breakdown' | 'receipts'>('breakdown');
  const tab = canViewReceipts ? selectedTab : 'breakdown';
  const amount = (value: number) => fCurrency(value, { currency: summary.currency });
  const feeBreakdown = showingDatePreview ? (
    <Typography variant="body2" color="text.secondary">
      Save the fee calculation to update the breakdown by head.
    </Typography>
  ) : (
    <CustomizableTable
      tableId="student-setup-fee-breakdown"
      tableTitle="Fee Breakdown by Head"
      data={summary.feeHeads.map((head) => ({ ...head, id: head.feeHeadId }))}
      showToolbar={false}
      isPagination={false}
      isShowedDense={false}
      isSearch={false}
      isFilter={false}
      wrapperProps={{ sx: { minWidth: 0, minHeight: 0 } }}
      tableContainerProps={{ 'aria-label': 'Fee Breakdown by Head', sx: { minWidth: 0 } }}
      noDataText="No fee heads are available for this assignment."
      columns={[
        {
          id: 'feeHeadName',
          label: 'Fee head',
          rowHeader: true,
          isSort: false,
          isFilter: false,
          render: (_, row) => (
            <Stack spacing={0.25}>
              <Typography variant="body2" fontWeight={600}>
                {row.feeHeadName}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {row.refundedAmount
                  ? `Retained ${amount(row.paidAmount)} · Refunded ${amount(row.refundedAmount)}`
                  : `${row.refundedAmount == null ? 'Net confirmed' : 'Confirmed'} ${amount(row.paidAmount)}`}
                {' · Balance '}
                {amount(row.outstandingAmount)}
              </Typography>
            </Stack>
          ),
        },
        {
          id: 'totalAmount',
          label: 'Assigned',
          align: 'right',
          isSort: false,
          isFilter: false,
          cellSx: { fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' },
          render: (_, row) => amount(row.totalAmount),
        },
      ]}
    />
  );

  if (!canViewReceipts) return feeBreakdown;

  return (
    <Stack spacing={1} sx={{ minWidth: 0 }}>
      <CustomTabs
        value={tab}
        onChange={(_, value: typeof selectedTab) => setSelectedTab(value)}
        aria-label="Fee details"
        density="compact"
        guardUnsavedChanges={false}
        variant="scrollable"
        scrollButtons="auto"
      >
        <Tab
          id={`${id}-breakdown-tab`}
          aria-controls={`${id}-breakdown-panel`}
          value="breakdown"
          label="Fee Breakdown"
          icon={<Iconify icon="mdi:format-list-bulleted" width={18} />}
          iconPosition="start"
        />
        <Tab
          id={`${id}-receipts-tab`}
          aria-controls={`${id}-receipts-panel`}
          value="receipts"
          label="Receipts"
          icon={<Iconify icon="mdi:receipt-text-outline" width={18} />}
          iconPosition="start"
        />
      </CustomTabs>
      <Box
        id={`${id}-breakdown-panel`}
        role="tabpanel"
        aria-labelledby={`${id}-breakdown-tab`}
        hidden={tab !== 'breakdown'}
      >
        {tab === 'breakdown' && feeBreakdown}
      </Box>
      <Box
        id={`${id}-receipts-panel`}
        role="tabpanel"
        aria-labelledby={`${id}-receipts-tab`}
        hidden={tab !== 'receipts'}
      >
        {tab === 'receipts' &&
          (receipts ?? (
            <Typography variant="body2" color="text.secondary">
              No receipts have been recorded.
            </Typography>
          ))}
      </Box>
    </Stack>
  );
}
